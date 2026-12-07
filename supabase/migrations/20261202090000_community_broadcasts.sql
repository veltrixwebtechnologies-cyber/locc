-- Apply once to the shared LocalShore Supabase project.
CREATE TABLE public.community_posts (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  shop_id uuid NOT NULL REFERENCES public.sellers(id),
  publisher_user_id uuid NOT NULL REFERENCES auth.users(id),
  title text NOT NULL CHECK (length(trim(title)) BETWEEN 3 AND 160),
  description text NOT NULL CHECK (length(trim(description)) BETWEEN 1 AND 5000),
  category text NOT NULL CHECK (category IN ('special_offer','new_arrival','product_update','shop_announcement','event','important_notice','general_update')),
  media_urls jsonb NOT NULL DEFAULT '[]' CHECK (jsonb_typeof(media_urls) = 'array'),
  offer_details jsonb NOT NULL DEFAULT '{}' CHECK (jsonb_typeof(offer_details) = 'object'),
  location text,
  contact_details text,
  status text NOT NULL DEFAULT 'draft' CHECK (status IN ('draft','published','archived','expired')),
  visibility text NOT NULL DEFAULT 'all_users' CHECK (visibility = 'all_users'),
  starts_at timestamptz,
  published_at timestamptz,
  expires_at timestamptz,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now(),
  CHECK (expires_at IS NULL OR starts_at IS NULL OR expires_at > starts_at)
);
CREATE INDEX community_posts_feed_idx ON public.community_posts(published_at DESC, id DESC) WHERE status = 'published';
CREATE INDEX community_posts_shop_idx ON public.community_posts(shop_id, created_at DESC);

CREATE TABLE public.post_enquiries (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  post_id uuid NOT NULL REFERENCES public.community_posts(id),
  shop_id uuid NOT NULL REFERENCES public.sellers(id),
  customer_id uuid NOT NULL REFERENCES auth.users(id),
  status text NOT NULL DEFAULT 'pending' CHECK (status IN ('pending','replied','closed','archived')),
  last_message_at timestamptz NOT NULL DEFAULT now(),
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now(),
  UNIQUE(post_id, customer_id)
);
CREATE INDEX post_enquiries_shop_idx ON public.post_enquiries(shop_id, last_message_at DESC);
CREATE INDEX post_enquiries_customer_idx ON public.post_enquiries(customer_id, last_message_at DESC);

CREATE TABLE public.enquiry_messages (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  enquiry_id uuid NOT NULL REFERENCES public.post_enquiries(id),
  sender_user_id uuid NOT NULL REFERENCES auth.users(id),
  message text NOT NULL CHECK (length(trim(message)) BETWEEN 1 AND 4000),
  is_read boolean NOT NULL DEFAULT false,
  created_at timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX enquiry_messages_thread_idx ON public.enquiry_messages(enquiry_id, created_at DESC);
CREATE INDEX enquiry_messages_unread_idx ON public.enquiry_messages(enquiry_id, sender_user_id) WHERE NOT is_read;

CREATE TABLE public.post_reactions (
  post_id uuid NOT NULL REFERENCES public.community_posts(id) ON DELETE CASCADE,
  user_id uuid NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  reaction_type text NOT NULL DEFAULT 'like' CHECK (reaction_type = 'like'),
  created_at timestamptz NOT NULL DEFAULT now(),
  PRIMARY KEY(post_id, user_id)
);

CREATE TABLE public.post_views (
  post_id uuid NOT NULL REFERENCES public.community_posts(id) ON DELETE CASCADE,
  user_id uuid NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  viewed_at timestamptz NOT NULL DEFAULT now(),
  PRIMARY KEY(post_id, user_id)
);

CREATE OR REPLACE FUNCTION public.community_owns_shop(p_shop_id uuid)
RETURNS boolean LANGUAGE sql STABLE SECURITY DEFINER SET search_path = '' AS $$
  SELECT EXISTS (SELECT 1 FROM public.sellers s WHERE s.id = p_shop_id AND s.user_id = (SELECT auth.uid()) AND s.status::text = 'approved');
$$;
CREATE OR REPLACE FUNCTION public.community_can_read_enquiry(p_enquiry_id uuid)
RETURNS boolean LANGUAGE sql STABLE SECURITY DEFINER SET search_path = '' AS $$
  SELECT EXISTS (SELECT 1 FROM public.post_enquiries e WHERE e.id = p_enquiry_id
    AND (e.customer_id = (SELECT auth.uid()) OR public.community_owns_shop(e.shop_id)));
$$;

CREATE OR REPLACE FUNCTION public.community_guard_post() RETURNS trigger
LANGUAGE plpgsql SET search_path = '' AS $$
BEGIN
  IF TG_OP = 'UPDATE' AND (NEW.shop_id <> OLD.shop_id OR NEW.publisher_user_id <> OLD.publisher_user_id) THEN
    RAISE EXCEPTION 'Publisher identity cannot change';
  END IF;
  IF TG_OP = 'UPDATE' THEN
    NEW.created_at := OLD.created_at;
    NEW.published_at := OLD.published_at;
  END IF;
  IF NEW.status = 'published' AND (TG_OP = 'INSERT' OR OLD.status <> 'published') THEN
    NEW.published_at := now();
  END IF;
  NEW.updated_at := now();
  RETURN NEW;
END $$;
CREATE TRIGGER community_guard_post BEFORE INSERT OR UPDATE ON public.community_posts
FOR EACH ROW EXECUTE FUNCTION public.community_guard_post();

CREATE OR REPLACE FUNCTION public.community_guard_enquiry() RETURNS trigger
LANGUAGE plpgsql SECURITY DEFINER SET search_path = '' AS $$
DECLARE p public.community_posts;
BEGIN
  IF TG_OP = 'UPDATE' THEN
    IF NEW.post_id <> OLD.post_id OR NEW.shop_id <> OLD.shop_id OR NEW.customer_id <> OLD.customer_id THEN
      RAISE EXCEPTION 'Enquiry participants cannot change';
    END IF;
    IF pg_trigger_depth() <= 1 AND
       (NEW.last_message_at IS DISTINCT FROM OLD.last_message_at OR NEW.created_at IS DISTINCT FROM OLD.created_at) THEN
      RAISE EXCEPTION 'Message activity is managed by the server';
    END IF;
  ELSE
    SELECT * INTO p FROM public.community_posts WHERE id = NEW.post_id;
    IF p.id IS NULL OR p.status <> 'published' OR (p.expires_at IS NOT NULL AND p.expires_at <= now()) THEN
      RAISE EXCEPTION 'Broadcast is unavailable';
    END IF;
    NEW.shop_id := p.shop_id;
    NEW.customer_id := auth.uid();
    IF NEW.customer_id IS NULL OR public.community_owns_shop(p.shop_id) THEN
      RAISE EXCEPTION 'Customer account required';
    END IF;
  END IF;
  NEW.updated_at := now();
  RETURN NEW;
END $$;
CREATE TRIGGER community_guard_enquiry BEFORE INSERT OR UPDATE ON public.post_enquiries
FOR EACH ROW EXECUTE FUNCTION public.community_guard_enquiry();

CREATE OR REPLACE FUNCTION public.community_on_message() RETURNS trigger
LANGUAGE plpgsql SECURITY DEFINER SET search_path = '' AS $$
DECLARE e public.post_enquiries; recipient uuid; recipient_audience text; post_title text;
BEGIN
  SELECT * INTO e FROM public.post_enquiries WHERE id = NEW.enquiry_id;
  IF e.id IS NULL OR NOT (e.customer_id = auth.uid() OR public.community_owns_shop(e.shop_id)) OR NEW.sender_user_id <> auth.uid() THEN
    RAISE EXCEPTION 'Not an enquiry participant';
  END IF;
  IF e.status IN ('closed','archived') THEN RAISE EXCEPTION 'Conversation is closed'; END IF;
  UPDATE public.post_enquiries SET last_message_at = NEW.created_at,
    status = CASE WHEN NEW.sender_user_id = e.customer_id THEN 'pending' ELSE 'replied' END,
    updated_at = now() WHERE id = e.id;
  SELECT title INTO post_title FROM public.community_posts WHERE id = e.post_id;
  IF NEW.sender_user_id = e.customer_id THEN
    SELECT user_id INTO recipient FROM public.sellers WHERE id = e.shop_id;
    recipient_audience := 'seller';
  ELSE
    recipient := e.customer_id; recipient_audience := 'customer';
  END IF;
  IF recipient IS NOT NULL AND recipient <> NEW.sender_user_id THEN
    INSERT INTO public.notifications(recipient_user_id,audience,seller_id,title,body,kind,link,event_key)
    VALUES (recipient,recipient_audience,e.shop_id,
      CASE WHEN recipient_audience = 'seller' THEN 'New customer enquiry' ELSE 'Shop reply' END,
      CASE WHEN recipient_audience = 'seller' THEN 'New question about ' ELSE 'Reply about ' END || post_title,
      'community_enquiry',
      CASE WHEN recipient_audience = 'seller' THEN '/seller/enquiries' ELSE '/messages?category=shop-enquiries' END,
      'enquiry-message:' || NEW.id::text)
    ON CONFLICT (event_key) DO NOTHING;
  END IF;
  RETURN NEW;
END $$;
CREATE TRIGGER community_on_message AFTER INSERT ON public.enquiry_messages
FOR EACH ROW EXECUTE FUNCTION public.community_on_message();

CREATE OR REPLACE FUNCTION public.community_guard_message_update() RETURNS trigger
LANGUAGE plpgsql SET search_path = '' AS $$
BEGIN
  IF NEW.id <> OLD.id OR NEW.enquiry_id <> OLD.enquiry_id OR
     NEW.sender_user_id <> OLD.sender_user_id OR NEW.message <> OLD.message OR
     NEW.created_at <> OLD.created_at OR NEW.is_read = false THEN
    RAISE EXCEPTION 'Only read state may be changed';
  END IF;
  RETURN NEW;
END $$;
CREATE TRIGGER community_guard_message_update BEFORE UPDATE ON public.enquiry_messages
FOR EACH ROW EXECUTE FUNCTION public.community_guard_message_update();

CREATE OR REPLACE FUNCTION public.community_on_publish() RETURNS trigger
LANGUAGE plpgsql SECURITY DEFINER SET search_path = '' AS $$
BEGIN
  IF NEW.status = 'published' AND (TG_OP = 'INSERT' OR OLD.status <> 'published') THEN
    INSERT INTO public.notifications(recipient_user_id,audience,seller_id,title,body,kind,link,event_key)
    SELECT u.id,'customer',NEW.shop_id,'New shop broadcast',NEW.title,'community_broadcast',
      '/community','broadcast:' || NEW.id::text || ':' || u.id::text
    FROM auth.users u WHERE u.id <> NEW.publisher_user_id
    ON CONFLICT (event_key) DO NOTHING;
  END IF;
  RETURN NEW;
END $$;
CREATE TRIGGER community_on_publish AFTER INSERT OR UPDATE OF status ON public.community_posts
FOR EACH ROW EXECUTE FUNCTION public.community_on_publish();

ALTER TABLE public.community_posts ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.post_enquiries ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.enquiry_messages ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.post_reactions ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.post_views ENABLE ROW LEVEL SECURITY;
CREATE POLICY community_posts_read ON public.community_posts FOR SELECT TO authenticated
USING ((status = 'published' AND (expires_at IS NULL OR expires_at > now())
  AND EXISTS (SELECT 1 FROM public.sellers s WHERE s.id = shop_id AND s.status::text = 'approved'))
  OR public.community_owns_shop(shop_id));
CREATE POLICY community_posts_insert ON public.community_posts FOR INSERT TO authenticated
WITH CHECK (publisher_user_id = auth.uid() AND public.community_owns_shop(shop_id));
CREATE POLICY community_posts_update ON public.community_posts FOR UPDATE TO authenticated
USING (publisher_user_id = auth.uid() AND public.community_owns_shop(shop_id))
WITH CHECK (publisher_user_id = auth.uid() AND public.community_owns_shop(shop_id));
CREATE POLICY community_posts_delete ON public.community_posts FOR DELETE TO authenticated
USING (publisher_user_id = auth.uid() AND public.community_owns_shop(shop_id));
CREATE POLICY enquiries_read ON public.post_enquiries FOR SELECT TO authenticated
USING (customer_id = auth.uid() OR public.community_owns_shop(shop_id));
CREATE POLICY enquiries_insert ON public.post_enquiries FOR INSERT TO authenticated
WITH CHECK (customer_id = auth.uid() AND NOT public.community_owns_shop(shop_id));
CREATE POLICY enquiries_update ON public.post_enquiries FOR UPDATE TO authenticated
USING (customer_id = auth.uid() OR public.community_owns_shop(shop_id))
WITH CHECK (customer_id = auth.uid() OR public.community_owns_shop(shop_id));
CREATE POLICY messages_read ON public.enquiry_messages FOR SELECT TO authenticated
USING (public.community_can_read_enquiry(enquiry_id));
CREATE POLICY messages_insert ON public.enquiry_messages FOR INSERT TO authenticated
WITH CHECK (sender_user_id = auth.uid() AND public.community_can_read_enquiry(enquiry_id));
CREATE POLICY messages_mark_read ON public.enquiry_messages FOR UPDATE TO authenticated
USING (sender_user_id <> auth.uid() AND public.community_can_read_enquiry(enquiry_id))
WITH CHECK (sender_user_id <> auth.uid() AND public.community_can_read_enquiry(enquiry_id));
CREATE POLICY reactions_read ON public.post_reactions FOR SELECT TO authenticated USING (true);
CREATE POLICY reactions_insert ON public.post_reactions FOR INSERT TO authenticated WITH CHECK (user_id = auth.uid());
CREATE POLICY reactions_delete ON public.post_reactions FOR DELETE TO authenticated USING (user_id = auth.uid());
CREATE POLICY views_read ON public.post_views FOR SELECT TO authenticated USING (true);
CREATE POLICY views_insert ON public.post_views FOR INSERT TO authenticated WITH CHECK (user_id = auth.uid());

GRANT SELECT, INSERT, UPDATE, DELETE ON public.community_posts, public.post_enquiries, public.enquiry_messages, public.post_reactions, public.post_views TO authenticated;
REVOKE ALL ON FUNCTION public.community_guard_post(), public.community_guard_enquiry(), public.community_guard_message_update(), public.community_on_message(), public.community_on_publish() FROM PUBLIC;
DO $$ BEGIN
  ALTER PUBLICATION supabase_realtime ADD TABLE public.community_posts, public.post_enquiries, public.enquiry_messages;
EXCEPTION WHEN duplicate_object THEN NULL; END $$;

-- Apply after 20261202090000_community_broadcasts.sql to the shared project.
CREATE TABLE public.community_post_comments (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  post_id uuid NOT NULL REFERENCES public.community_posts(id) ON DELETE CASCADE,
  user_id uuid NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  author_name text NOT NULL DEFAULT 'Local neighbour',
  body text NOT NULL CHECK (length(trim(body)) BETWEEN 1 AND 1000),
  created_at timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX community_post_comments_post_idx ON public.community_post_comments(post_id, created_at DESC);

CREATE OR REPLACE FUNCTION public.community_comment_guard() RETURNS trigger
LANGUAGE plpgsql SECURITY DEFINER SET search_path = '' AS $$
BEGIN
  IF auth.uid() IS NULL OR NEW.user_id <> auth.uid() OR NOT EXISTS (
    SELECT 1 FROM public.community_posts p
    JOIN public.sellers s ON s.id = p.shop_id
    WHERE p.id = NEW.post_id AND p.status = 'published'
      AND (p.expires_at IS NULL OR p.expires_at > now())
      AND s.status::text = 'approved'
  ) THEN
    RAISE EXCEPTION 'Cannot comment on this broadcast';
  END IF;
  SELECT coalesce(nullif(trim(display_name), ''), 'Local neighbour')
  INTO NEW.author_name FROM public.profiles WHERE id = auth.uid();
  NEW.author_name := coalesce(NEW.author_name, 'Local neighbour');
  RETURN NEW;
END $$;
CREATE TRIGGER community_comment_guard BEFORE INSERT ON public.community_post_comments
FOR EACH ROW EXECUTE FUNCTION public.community_comment_guard();

ALTER TABLE public.community_post_comments ENABLE ROW LEVEL SECURITY;
CREATE POLICY community_comments_read ON public.community_post_comments FOR SELECT TO authenticated, anon
USING (EXISTS (
  SELECT 1 FROM public.community_posts p WHERE p.id = post_id
    AND p.status = 'published' AND (p.expires_at IS NULL OR p.expires_at > now())
));
CREATE POLICY community_comments_insert ON public.community_post_comments FOR INSERT TO authenticated
WITH CHECK (user_id = auth.uid() AND EXISTS (
  SELECT 1 FROM public.community_posts p WHERE p.id = post_id
    AND p.status = 'published' AND (p.expires_at IS NULL OR p.expires_at > now())
));
CREATE POLICY community_comments_delete ON public.community_post_comments FOR DELETE TO authenticated
USING (user_id = auth.uid());
GRANT SELECT, INSERT, DELETE ON public.community_post_comments TO authenticated;
GRANT SELECT ON public.community_post_comments TO anon;
REVOKE ALL ON FUNCTION public.community_comment_guard() FROM PUBLIC;

CREATE VIEW public.community_post_engagement WITH (security_invoker = true) AS
SELECT p.id AS post_id,
  (SELECT count(*) FROM public.post_reactions r WHERE r.post_id = p.id) AS likes_count,
  (SELECT count(*) FROM public.community_post_comments c WHERE c.post_id = p.id) AS comments_count
FROM public.community_posts p
WHERE p.status = 'published' AND (p.expires_at IS NULL OR p.expires_at > now());
GRANT SELECT ON public.community_post_engagement TO authenticated, anon;

-- Broadcasts and their public engagement remain browseable in demo/guest mode.
CREATE OR REPLACE FUNCTION public.community_is_public_post(p_post_id uuid)
RETURNS boolean LANGUAGE sql STABLE SECURITY DEFINER SET search_path = '' AS $$
  SELECT EXISTS (SELECT 1 FROM public.community_posts p
    JOIN public.sellers s ON s.id = p.shop_id
    WHERE p.id = p_post_id AND p.status = 'published'
      AND (p.expires_at IS NULL OR p.expires_at > now())
      AND s.status::text = 'approved');
$$;
CREATE POLICY community_posts_public_read ON public.community_posts FOR SELECT TO anon
USING (public.community_is_public_post(id));
GRANT SELECT ON public.community_posts TO anon;
CREATE POLICY community_public_seller_name ON public.sellers FOR SELECT TO anon
USING (status::text = 'approved');
GRANT SELECT (id, business_name, full_name) ON public.sellers TO anon;
CREATE POLICY community_reactions_public_read ON public.post_reactions FOR SELECT TO anon USING (true);
GRANT SELECT ON public.post_reactions TO anon;

DO $$ BEGIN
  ALTER PUBLICATION supabase_realtime ADD TABLE public.community_post_comments;
EXCEPTION WHEN duplicate_object THEN NULL; END $$;

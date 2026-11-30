-- Shared LocalShore project: caller authorization and rate limits are enforced here.
CREATE TABLE IF NOT EXISTS public.order_calls (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  order_id uuid NOT NULL REFERENCES public.orders(id) ON DELETE CASCADE,
  initiated_by uuid NOT NULL REFERENCES auth.users(id),
  partner_id uuid NOT NULL REFERENCES public.delivery_partners(id),
  customer_id uuid NOT NULL REFERENCES auth.users(id),
  call_direction text NOT NULL CHECK (call_direction IN ('partner_to_customer','customer_to_partner')),
  provider text NOT NULL DEFAULT 'exotel' CHECK (provider = 'exotel'),
  provider_call_sid text UNIQUE,
  call_status text NOT NULL DEFAULT 'initiated' CHECK (call_status IN ('initiated','ringing','in_progress','completed','failed','no_answer','busy','cancelled')),
  started_at timestamptz NOT NULL DEFAULT now(),
  answered_at timestamptz,
  ended_at timestamptz,
  duration_seconds integer CHECK (duration_seconds >= 0),
  created_at timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX IF NOT EXISTS order_calls_order_created_idx ON public.order_calls(order_id, created_at DESC);
CREATE INDEX IF NOT EXISTS order_calls_partner_idx ON public.order_calls(partner_id, created_at DESC);
CREATE INDEX IF NOT EXISTS order_calls_customer_idx ON public.order_calls(customer_id, created_at DESC);
CREATE UNIQUE INDEX IF NOT EXISTS order_calls_one_active_per_order ON public.order_calls(order_id)
  WHERE call_status IN ('initiated','ringing','in_progress');

ALTER TABLE public.order_calls ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON public.order_calls FROM anon, authenticated;
GRANT SELECT ON public.order_calls TO authenticated;
CREATE POLICY "Call participants read authorized sessions" ON public.order_calls FOR SELECT TO authenticated
USING (
  (customer_id = auth.uid() AND EXISTS (SELECT 1 FROM public.orders o WHERE o.id = order_id AND o.user_id = auth.uid()))
  OR EXISTS (SELECT 1 FROM public.delivery_partners p JOIN public.orders o ON o.assigned_partner_id = p.id
    WHERE p.id = partner_id AND p.user_id = auth.uid() AND o.id = order_id)
);

CREATE OR REPLACE FUNCTION public.reserve_order_call(_order_id uuid, _direction text)
RETURNS uuid LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
DECLARE v_order public.orders%ROWTYPE; v_partner public.delivery_partners%ROWTYPE; v_id uuid;
BEGIN
  IF auth.uid() IS NULL OR _direction NOT IN ('partner_to_customer','customer_to_partner') THEN
    RAISE EXCEPTION 'Invalid call request' USING ERRCODE = '22023';
  END IF;
  PERFORM pg_advisory_xact_lock(hashtextextended(auth.uid()::text, 0));
  SELECT * INTO v_order FROM public.orders WHERE id = _order_id FOR UPDATE;
  IF NOT FOUND OR v_order.assigned_partner_id IS NULL OR v_order.user_id IS NULL THEN
    RAISE EXCEPTION 'Delivery partner unavailable' USING ERRCODE = '42501';
  END IF;
  IF v_order.status::text NOT IN ('assigned','picked_up','out_for_delivery','delivery_partner_assigned','arrived_at_vendor',
    'rider_assigned','rider_accepted','rider_at_shop','going_to_vendor','going_to_customer','arrived_at_customer','at_customer')
     OR (v_order.delivered_at IS NOT NULL) THEN
    RAISE EXCEPTION 'Calling is unavailable for this order' USING ERRCODE = '42501';
  END IF;
  SELECT * INTO v_partner FROM public.delivery_partners WHERE id = v_order.assigned_partner_id;
  IF NOT FOUND OR v_partner.mobile_verified IS DISTINCT FROM true OR v_partner.status::text <> 'approved' THEN
    RAISE EXCEPTION 'Delivery partner unavailable' USING ERRCODE = '42501';
  END IF;
  IF NOT EXISTS (SELECT 1 FROM public.delivery_assignments a WHERE a.order_id = _order_id
      AND a.partner_id = v_partner.id AND a.status::text IN ('accepted','navigating_to_vendor','reached_vendor','picked_up','out_for_delivery')) THEN
    RAISE EXCEPTION 'No active delivery assignment' USING ERRCODE = '42501';
  END IF;
  IF (_direction = 'customer_to_partner' AND v_order.user_id <> auth.uid())
    OR (_direction = 'partner_to_customer' AND v_partner.user_id <> auth.uid()) THEN
    RAISE EXCEPTION 'Not authorized for this order' USING ERRCODE = '42501';
  END IF;
  IF EXISTS (SELECT 1 FROM public.order_calls WHERE order_id = _order_id
    AND call_status IN ('initiated','ringing','in_progress') AND created_at > now() - interval '6 minutes') THEN
    RAISE EXCEPTION 'A call is already active' USING ERRCODE = '23505';
  END IF;
  -- Stale sessions cannot permanently block a future call.
  UPDATE public.order_calls SET call_status = 'failed', ended_at = now()
    WHERE order_id = _order_id AND call_status IN ('initiated','ringing','in_progress')
      AND created_at <= now() - interval '6 minutes';
  IF (SELECT count(*) FROM public.order_calls WHERE initiated_by = auth.uid()
      AND created_at > now() - interval '15 minutes') >= 3 THEN
    RAISE EXCEPTION 'Call limit reached. Try again later' USING ERRCODE = '42501';
  END IF;
  INSERT INTO public.order_calls(order_id, initiated_by, partner_id, customer_id, call_direction)
    VALUES (_order_id, auth.uid(), v_partner.id, v_order.user_id, _direction) RETURNING id INTO v_id;
  RETURN v_id;
END $$;
REVOKE ALL ON FUNCTION public.reserve_order_call(uuid,text) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.reserve_order_call(uuid,text) TO authenticated;

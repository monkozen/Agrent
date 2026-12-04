-- AgRent: favorites, privacy-safe public owner profiles, and rental meetup agreement.
-- Review before applying. This migration does not alter notification functions or signed agreement snapshots.

BEGIN;

-- 1. Farmer favorites. A unique pair prevents duplicate saves.
CREATE TABLE IF NOT EXISTS public.favorites (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id uuid NOT NULL REFERENCES public.profiles(id) ON DELETE CASCADE,
  equipment_id uuid NOT NULL REFERENCES public.equipment(id) ON DELETE CASCADE,
  created_at timestamptz NOT NULL DEFAULT now(),
  CONSTRAINT favorites_user_equipment_unique UNIQUE (user_id, equipment_id)
);

ALTER TABLE public.favorites ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON public.favorites FROM anon, authenticated;
GRANT SELECT, INSERT, DELETE ON public.favorites TO authenticated;

DROP POLICY IF EXISTS "Farmers can view own favorites" ON public.favorites;
CREATE POLICY "Farmers can view own favorites" ON public.favorites
FOR SELECT TO authenticated
USING (user_id = (SELECT auth.uid()) AND (SELECT public.is_active_farmer()));

DROP POLICY IF EXISTS "Farmers can save available equipment" ON public.favorites;
CREATE POLICY "Farmers can save available equipment" ON public.favorites
FOR INSERT TO authenticated
WITH CHECK (
  user_id = (SELECT auth.uid())
  AND (SELECT public.is_active_farmer())
  AND EXISTS (
    SELECT 1 FROM public.equipment e
    WHERE e.id = equipment_id AND e.status = 'available'
  )
);

DROP POLICY IF EXISTS "Farmers can remove own favorites" ON public.favorites;
CREATE POLICY "Farmers can remove own favorites" ON public.favorites
FOR DELETE TO authenticated
USING (user_id = (SELECT auth.uid()) AND (SELECT public.is_active_farmer()));

-- 2. A narrowly scoped public profile function. Never returns email or phone.
CREATE OR REPLACE FUNCTION public.get_public_owner_profile(p_owner_id uuid)
RETURNS TABLE(id uuid, full_name text, avatar_url text, location text)
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = ''
AS $$
  SELECT p.id, p.full_name, p.avatar_url, p.location
  FROM public.profiles p
  WHERE p.id = p_owner_id
    AND p.role = 'owner'
    AND p.account_status = 'active'
    AND EXISTS (
      SELECT 1 FROM public.equipment e
      WHERE e.owner_id = p.id AND e.status = 'available'
    );
$$;
REVOKE ALL ON FUNCTION public.get_public_owner_profile(uuid) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.get_public_owner_profile(uuid) TO anon, authenticated;

-- 3. Meetup proposals are stored separately from immutable signed agreement content.
ALTER TABLE public.reservations
  ADD COLUMN IF NOT EXISTS farmer_meetup_proposal text,
  ADD COLUMN IF NOT EXISTS owner_meetup_proposal text,
  ADD COLUMN IF NOT EXISTS agreed_meetup_location text,
  ADD COLUMN IF NOT EXISTS meetup_status text NOT NULL DEFAULT 'not_proposed',
  ADD COLUMN IF NOT EXISTS meetup_agreed_at timestamptz;

DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM pg_constraint
    WHERE conrelid = 'public.reservations'::regclass
      AND conname = 'reservations_meetup_status_check'
  ) THEN
    ALTER TABLE public.reservations
      ADD CONSTRAINT reservations_meetup_status_check
      CHECK (meetup_status IN ('not_proposed', 'pending_owner', 'pending_farmer', 'agreed'));
  END IF;
END;
$$;

CREATE OR REPLACE FUNCTION public.guard_reservation_meetup_fields()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = ''
AS $$
BEGIN
  IF NEW.farmer_meetup_proposal IS DISTINCT FROM OLD.farmer_meetup_proposal
    OR NEW.owner_meetup_proposal IS DISTINCT FROM OLD.owner_meetup_proposal
    OR NEW.agreed_meetup_location IS DISTINCT FROM OLD.agreed_meetup_location
    OR NEW.meetup_status IS DISTINCT FROM OLD.meetup_status
    OR NEW.meetup_agreed_at IS DISTINCT FROM OLD.meetup_agreed_at THEN
    IF pg_catalog.current_setting('agrent.allow_meetup_update', true) IS DISTINCT FROM 'true' THEN
      RAISE EXCEPTION 'Meetup details must be changed through the authorized meetup actions.';
    END IF;
  END IF;
  RETURN NEW;
END;
$$;
DROP TRIGGER IF EXISTS guard_reservation_meetup_fields ON public.reservations;
CREATE TRIGGER guard_reservation_meetup_fields
BEFORE UPDATE ON public.reservations
FOR EACH ROW EXECUTE FUNCTION public.guard_reservation_meetup_fields();

CREATE OR REPLACE FUNCTION public.farmer_propose_meetup(
  p_reservation_id uuid,
  p_location text
)
RETURNS void
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = ''
AS $$
DECLARE v_row public.reservations%ROWTYPE;
BEGIN
  IF NOT (SELECT public.is_active_farmer()) THEN
    RAISE EXCEPTION 'Only an active farmer can propose a meetup location.';
  END IF;
  IF p_location IS NULL OR length(btrim(p_location)) < 5 OR length(btrim(p_location)) > 300 THEN
    RAISE EXCEPTION 'Enter a meetup location between 5 and 300 characters.';
  END IF;
  SELECT * INTO v_row FROM public.reservations WHERE id = p_reservation_id FOR UPDATE;
  IF NOT FOUND OR v_row.renter_id <> (SELECT auth.uid()) THEN
    RAISE EXCEPTION 'Reservation not found or access denied.';
  END IF;
  IF v_row.status NOT IN ('pending', 'approved') THEN
    RAISE EXCEPTION 'Meetup details can only be changed before the rental starts.';
  END IF;
  IF v_row.meetup_status NOT IN ('not_proposed', 'pending_farmer') THEN
    RAISE EXCEPTION 'Wait for the owner response before sending another meetup proposal.';
  END IF;
  PERFORM pg_catalog.set_config('agrent.allow_meetup_update', 'true', true);
  UPDATE public.reservations
  SET farmer_meetup_proposal = btrim(p_location),
      owner_meetup_proposal = NULL,
      agreed_meetup_location = NULL,
      meetup_status = 'pending_owner',
      meetup_agreed_at = NULL,
      updated_at = now()
  WHERE id = p_reservation_id;
END;
$$;

CREATE OR REPLACE FUNCTION public.owner_respond_meetup(
  p_reservation_id uuid,
  p_action text,
  p_location text DEFAULT NULL
)
RETURNS void
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = ''
AS $$
DECLARE v_row public.reservations%ROWTYPE;
BEGIN
  SELECT r.* INTO v_row
  FROM public.reservations r
  JOIN public.equipment e ON e.id = r.equipment_id
  WHERE r.id = p_reservation_id AND e.owner_id = (SELECT auth.uid())
  FOR UPDATE OF r;
  IF NOT FOUND OR NOT (SELECT public.is_active_owner()) THEN
    RAISE EXCEPTION 'Reservation not found or access denied.';
  END IF;
  IF v_row.meetup_status <> 'pending_owner' OR v_row.farmer_meetup_proposal IS NULL THEN
    RAISE EXCEPTION 'There is no farmer meetup proposal awaiting your response.';
  END IF;
  IF v_row.status NOT IN ('pending', 'approved') THEN
    RAISE EXCEPTION 'Meetup details can only be changed before the rental starts.';
  END IF;
  IF p_action = 'confirm' THEN
    PERFORM pg_catalog.set_config('agrent.allow_meetup_update', 'true', true);
    UPDATE public.reservations
    SET agreed_meetup_location = v_row.farmer_meetup_proposal,
        owner_meetup_proposal = NULL,
        meetup_status = 'agreed',
        meetup_agreed_at = now(),
        updated_at = now()
    WHERE id = p_reservation_id;
  ELSIF p_action = 'counter' THEN
    IF p_location IS NULL OR length(btrim(p_location)) < 5 OR length(btrim(p_location)) > 300 THEN
      RAISE EXCEPTION 'Enter an alternative meetup location between 5 and 300 characters.';
    END IF;
    PERFORM pg_catalog.set_config('agrent.allow_meetup_update', 'true', true);
    UPDATE public.reservations
    SET owner_meetup_proposal = btrim(p_location),
        agreed_meetup_location = NULL,
        meetup_status = 'pending_farmer',
        meetup_agreed_at = NULL,
        updated_at = now()
    WHERE id = p_reservation_id;
  ELSE
    RAISE EXCEPTION 'Choose confirm or counter.';
  END IF;
END;
$$;

CREATE OR REPLACE FUNCTION public.farmer_accept_meetup(p_reservation_id uuid)
RETURNS void
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = ''
AS $$
DECLARE v_row public.reservations%ROWTYPE;
BEGIN
  IF NOT (SELECT public.is_active_farmer()) THEN
    RAISE EXCEPTION 'Only an active farmer can accept a meetup location.';
  END IF;
  SELECT * INTO v_row FROM public.reservations WHERE id = p_reservation_id FOR UPDATE;
  IF NOT FOUND OR v_row.renter_id <> (SELECT auth.uid()) THEN
    RAISE EXCEPTION 'Reservation not found or access denied.';
  END IF;
  IF v_row.meetup_status <> 'pending_farmer' OR v_row.owner_meetup_proposal IS NULL THEN
    RAISE EXCEPTION 'There is no owner counterproposal awaiting acceptance.';
  END IF;
  IF v_row.status NOT IN ('pending', 'approved') THEN
    RAISE EXCEPTION 'Meetup details can only be changed before the rental starts.';
  END IF;
  PERFORM pg_catalog.set_config('agrent.allow_meetup_update', 'true', true);
  UPDATE public.reservations
  SET agreed_meetup_location = v_row.owner_meetup_proposal,
      meetup_status = 'agreed',
      meetup_agreed_at = now(),
      updated_at = now()
  WHERE id = p_reservation_id;
END;
$$;

REVOKE ALL ON FUNCTION public.farmer_propose_meetup(uuid, text) FROM PUBLIC, anon;
REVOKE ALL ON FUNCTION public.owner_respond_meetup(uuid, text, text) FROM PUBLIC, anon;
REVOKE ALL ON FUNCTION public.farmer_accept_meetup(uuid) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.farmer_propose_meetup(uuid, text) TO authenticated;
GRANT EXECUTE ON FUNCTION public.owner_respond_meetup(uuid, text, text) TO authenticated;
GRANT EXECUTE ON FUNCTION public.farmer_accept_meetup(uuid) TO authenticated;

COMMIT;

-- AgRent: reveal renter identity to the equipment owner for their own requests,
-- and share direct contact details only after a rental is approved.
-- This does not grant direct SELECT access to profiles or change reservation policies.

BEGIN;

-- Allow the renter to continue opening the owner's limited public profile from My Rentals,
-- even if the listing is no longer publicly available after the request is made.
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
    AND (
      EXISTS (
        SELECT 1 FROM public.equipment e
        WHERE e.owner_id = p.id AND e.status = 'available'
      )
      OR EXISTS (
        SELECT 1
        FROM public.reservations r
        JOIN public.equipment e ON e.id = r.equipment_id
        WHERE e.owner_id = p.id
          AND r.renter_id = (SELECT auth.uid())
          AND r.status IN ('approved', 'ongoing', 'completed')
      )
    );
$$;
REVOKE ALL ON FUNCTION public.get_public_owner_profile(uuid) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.get_public_owner_profile(uuid) TO anon, authenticated;

-- Owner-only list of farmers who submitted requests for this owner's equipment.
-- Name is available for every request; email and phone are returned only after approval.
CREATE OR REPLACE FUNCTION public.get_owner_rental_requesters(p_owner_id uuid)
RETURNS TABLE(
  reservation_id uuid,
  renter_id uuid,
  full_name text,
  email text,
  phone text
)
LANGUAGE plpgsql
STABLE
SECURITY DEFINER
SET search_path = ''
AS $$
BEGIN
  IF (SELECT auth.uid()) IS NULL
    OR (SELECT auth.uid()) <> p_owner_id
    OR NOT (SELECT public.is_active_owner()) THEN
    RAISE EXCEPTION 'Only the active equipment owner can view their rental requesters.';
  END IF;

  RETURN QUERY
  SELECT
    r.id,
    r.renter_id,
    COALESCE(p.full_name, 'Farmer'),
    CASE WHEN r.status IN ('approved', 'ongoing', 'completed') THEN p.email ELSE NULL END,
    CASE WHEN r.status IN ('approved', 'ongoing', 'completed') THEN p.phone ELSE NULL END
  FROM public.reservations r
  JOIN public.equipment e ON e.id = r.equipment_id
  LEFT JOIN public.profiles p ON p.id = r.renter_id
  WHERE e.owner_id = p_owner_id
  ORDER BY r.created_at DESC;
END;
$$;
REVOKE ALL ON FUNCTION public.get_owner_rental_requesters(uuid) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.get_owner_rental_requesters(uuid) TO authenticated;

-- Farmer-only access to an owner's direct contact details after an approved rental.
CREATE OR REPLACE FUNCTION public.get_approved_owner_contact(p_owner_id uuid)
RETURNS TABLE(full_name text, email text, phone text)
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = ''
AS $$
  SELECT p.full_name, p.email, p.phone
  FROM public.profiles p
  WHERE (SELECT public.is_active_farmer())
    AND p.id = p_owner_id
    AND p.role = 'owner'
    AND p.account_status = 'active'
    AND EXISTS (
      SELECT 1
      FROM public.reservations r
      JOIN public.equipment e ON e.id = r.equipment_id
      WHERE r.renter_id = (SELECT auth.uid())
        AND e.owner_id = p_owner_id
        AND r.status IN ('approved', 'ongoing', 'completed')
    );
$$;
REVOKE ALL ON FUNCTION public.get_approved_owner_contact(uuid) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.get_approved_owner_contact(uuid) TO authenticated;

COMMIT;

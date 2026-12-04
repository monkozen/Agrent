BEGIN;

CREATE POLICY "Admins can view all reservations"
ON public.reservations
FOR SELECT
TO authenticated
USING ((SELECT public.is_active_admin()));

COMMIT;
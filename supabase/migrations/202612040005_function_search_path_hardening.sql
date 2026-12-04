BEGIN;

ALTER FUNCTION public.is_active_admin()
SET search_path = '';

ALTER FUNCTION public.get_public_equipment_owner_names(uuid[])
SET search_path = '';

ALTER FUNCTION public.check_reservation_availability()
SET search_path = '';

COMMIT;
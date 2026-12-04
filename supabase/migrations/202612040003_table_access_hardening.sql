BEGIN;

REVOKE INSERT, UPDATE, DELETE
ON TABLE
    public.equipment,
    public.equipment_categories,
    public.equipment_images,
    public.reservations
FROM PUBLIC, anon;

REVOKE INSERT, UPDATE, DELETE
ON TABLE public.equipment_categories
FROM authenticated;

REVOKE DELETE
ON TABLE public.reservations
FROM authenticated;

COMMIT;
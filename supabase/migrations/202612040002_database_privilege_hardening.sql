BEGIN;

REVOKE TRUNCATE, TRIGGER, REFERENCES
ON TABLE
    public.profiles,
    public.equipment,
    public.equipment_categories,
    public.equipment_images,
    public.reservations,
    public.rental_agreements,
    public.rental_inspections
FROM PUBLIC, anon, authenticated;

COMMIT;
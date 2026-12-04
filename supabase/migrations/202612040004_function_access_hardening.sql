BEGIN;

REVOKE EXECUTE ON FUNCTION
    public.check_reservation_availability(),
    public.create_rental_agreement_snapshot(),
    public.guard_profile_security_fields(),
    public.guard_rental_agreement(),
    public.guard_rental_damage_report(),
    public.guard_rental_inspection(),
    public.guard_reservation_core_fields(),
    public.handle_new_user(),
    public.prevent_unauthorized_equipment_status_change(),
    public.set_trusted_reservation_snapshot(),
    public.set_updated_at(),
    public.sync_profile_email()
FROM PUBLIC, anon, authenticated;

COMMIT;
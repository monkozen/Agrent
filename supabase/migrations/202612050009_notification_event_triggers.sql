
BEGIN;

CREATE FUNCTION public.create_notification(
    p_recipient_id uuid,
    p_event_type text,
    p_entity_id uuid,
    p_entity_name text,
    p_destination text,
    p_dedupe_key text
)
RETURNS void
LANGUAGE sql
SECURITY INVOKER
SET search_path = ''
AS $$
    INSERT INTO public.notifications (
        recipient_id,
        event_type,
        entity_id,
        entity_name,
        destination,
        dedupe_key
    )
    SELECT
        p.id,
        p_event_type,
        p_entity_id,
        COALESCE(
            NULLIF(TRIM(p_entity_name), ''),
            'Equipment'
        ),
        p_destination,
        p_dedupe_key
    FROM public.profiles p
    WHERE p.id = p_recipient_id
    ON CONFLICT ON CONSTRAINT
        notifications_recipient_event_unique
    DO NOTHING;
$$;

REVOKE EXECUTE ON FUNCTION
public.create_notification(uuid, text, uuid, text, text, text)
FROM PUBLIC, anon, authenticated;


CREATE FUNCTION public.generate_reservation_notification()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = ''
AS $$
DECLARE
    v_owner_id uuid;
    v_equipment_name text;
    v_recipient_id uuid;
    v_event text;
    v_destination text;
BEGIN
    SELECT e.owner_id, e.name
    INTO v_owner_id, v_equipment_name
    FROM public.equipment e
    WHERE e.id = NEW.equipment_id;

    IF NOT FOUND THEN
        RETURN NEW;
    END IF;

    IF TG_OP = 'INSERT' THEN
        IF NEW.status = 'pending' THEN
            v_event := 'request_submitted';
            v_recipient_id := v_owner_id;
            v_destination := 'owner_requests';
        END IF;

    ELSIF OLD.status IS DISTINCT FROM NEW.status THEN
        CASE
            WHEN OLD.status = 'pending'
                AND NEW.status = 'approved'
            THEN
                v_event := 'approved';

            WHEN OLD.status = 'pending'
                AND NEW.status = 'rejected'
            THEN
                v_event := 'rejected';

            WHEN OLD.status = 'pending'
                AND NEW.status = 'cancelled'
            THEN
                v_event := 'cancelled';

            WHEN OLD.status = 'approved'
                AND NEW.status = 'ongoing'
            THEN
                v_event := 'rental_started';

            WHEN OLD.status = 'ongoing'
                AND NEW.status = 'completed'
            THEN
                v_event := 'completed';

            ELSE
                RETURN NEW;
        END CASE;

        IF v_event = 'cancelled' THEN
            v_recipient_id := v_owner_id;
            v_destination := 'owner_requests';
        ELSE
            v_recipient_id := NEW.renter_id;
            v_destination := 'renter_rentals';
        END IF;
    END IF;

    IF v_event IS NOT NULL THEN
        PERFORM public.create_notification(
            v_recipient_id,
            v_event,
            NEW.id,
            v_equipment_name,
            v_destination,
            'reservation:' || NEW.id::text
                || ':' || v_event
        );
    END IF;

    RETURN NEW;
END;
$$;

CREATE TRIGGER reservation_notification_trigger
AFTER INSERT OR UPDATE OF status
ON public.reservations
FOR EACH ROW
EXECUTE FUNCTION
public.generate_reservation_notification();


CREATE FUNCTION public.generate_inspection_notification()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = ''
AS $$
DECLARE
    v_renter_id uuid;
    v_owner_id uuid;
    v_equipment_name text;
    v_event text;
    v_key text;
BEGIN
    SELECT
        r.renter_id,
        e.owner_id,
        e.name
    INTO
        v_renter_id,
        v_owner_id,
        v_equipment_name
    FROM public.reservations r
    JOIN public.equipment e
        ON e.id = r.equipment_id
    WHERE r.id = NEW.reservation_id;

    IF NOT FOUND THEN
        RETURN NEW;
    END IF;

    IF NEW.inspection_type NOT IN ('handover', 'return') THEN
        RETURN NEW;
    END IF;

    IF TG_OP = 'INSERT' THEN
        v_event := NEW.inspection_type || '_recorded';

        v_key := 'inspection:' || NEW.id::text
            || ':' || v_event;

        IF NEW.submitted_by = v_renter_id THEN
            PERFORM public.create_notification(
                v_owner_id,
                v_event,
                NEW.reservation_id,
                v_equipment_name,
                'owner_requests',
                v_key
            );

        ELSIF NEW.submitted_by = v_owner_id THEN
            PERFORM public.create_notification(
                v_renter_id,
                v_event,
                NEW.reservation_id,
                v_equipment_name,
                'renter_rentals',
                v_key
            );
        END IF;

    ELSIF TG_OP = 'UPDATE' THEN
        IF NEW.renter_acknowledged_at IS NOT NULL
            AND NEW.owner_acknowledged_at IS NOT NULL
            AND (
                OLD.renter_acknowledged_at IS NULL
                OR OLD.owner_acknowledged_at IS NULL
            )
        THEN
            v_event :=
                NEW.inspection_type || '_confirmed';

            v_key := 'inspection:' || NEW.id::text
                || ':' || v_event;

            PERFORM public.create_notification(
                v_renter_id,
                v_event,
                NEW.reservation_id,
                v_equipment_name,
                'renter_rentals',
                v_key
            );

            PERFORM public.create_notification(
                v_owner_id,
                v_event,
                NEW.reservation_id,
                v_equipment_name,
                'owner_requests',
                v_key
            );
        END IF;
    END IF;

    RETURN NEW;
END;
$$;

CREATE TRIGGER inspection_notification_trigger
AFTER INSERT OR UPDATE OF
    renter_acknowledged_at,
    owner_acknowledged_at
ON public.rental_inspections
FOR EACH ROW
EXECUTE FUNCTION
public.generate_inspection_notification();


CREATE FUNCTION public.generate_equipment_notification()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = ''
AS $$
DECLARE
    v_event text;
    v_key text;
    v_admin record;
BEGIN
    IF TG_OP = 'INSERT' THEN
        IF NEW.status = 'pending' THEN
            v_event := 'equipment_submitted';
        END IF;

    ELSIF OLD.status IS DISTINCT FROM NEW.status THEN
        CASE
            WHEN NEW.status = 'pending'
                AND OLD.status = 'rejected'
            THEN
                v_event := 'equipment_submitted';

            WHEN OLD.status = 'pending'
                AND NEW.status = 'available'
            THEN
                v_event := 'equipment_approved';

            WHEN OLD.status = 'pending'
                AND NEW.status = 'rejected'
            THEN
                v_event := 'equipment_rejected';

            ELSE
                RETURN NEW;
        END CASE;
    END IF;

    IF v_event IS NULL THEN
        RETURN NEW;
    END IF;

    v_key := 'equipment:' || NEW.id::text
        || ':' || v_event
        || ':' || gen_random_uuid()::text;

    IF v_event = 'equipment_submitted' THEN
        FOR v_admin IN
            SELECT p.id
            FROM public.profiles p
            WHERE p.role = 'admin'
            AND p.account_status = 'active'
        LOOP
            PERFORM public.create_notification(
                v_admin.id,
                v_event,
                NEW.id,
                NEW.name,
                'admin_listings',
                v_key
            );
        END LOOP;

    ELSE
        PERFORM public.create_notification(
            NEW.owner_id,
            v_event,
            NEW.id,
            NEW.name,
            'owner_equipment',
            v_key
        );
    END IF;

    RETURN NEW;
END;
$$;

CREATE TRIGGER equipment_notification_trigger
AFTER INSERT OR UPDATE OF status
ON public.equipment
FOR EACH ROW
EXECUTE FUNCTION
public.generate_equipment_notification();


REVOKE EXECUTE ON FUNCTION
    public.generate_reservation_notification(),
    public.generate_inspection_notification(),
    public.generate_equipment_notification()
FROM PUBLIC, anon, authenticated;

COMMIT;

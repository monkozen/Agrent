
BEGIN;

CREATE TABLE public.notifications (
    id uuid PRIMARY KEY DEFAULT gen_random_uuid(),

    recipient_id uuid NOT NULL
        REFERENCES public.profiles(id)
        ON DELETE CASCADE,

    event_type text NOT NULL CHECK (
        event_type IN (
            'request_submitted',
            'approved',
            'rejected',
            'cancelled',
            'handover_recorded',
            'handover_confirmed',
            'rental_started',
            'return_recorded',
            'return_confirmed',
            'completed',
            'equipment_submitted',
            'equipment_approved',
            'equipment_rejected'
        )
    ),

    entity_id uuid NOT NULL,

    entity_name text NOT NULL,

    destination text NOT NULL CHECK (
        destination IN (
            'renter_rentals',
            'owner_requests',
            'owner_equipment',
            'admin_listings'
        )
    ),

    dedupe_key text NOT NULL,

    read_at timestamptz,

    created_at timestamptz NOT NULL DEFAULT now(),

    CONSTRAINT notifications_recipient_event_unique
        UNIQUE (recipient_id, dedupe_key)
);

CREATE INDEX notifications_recipient_created_idx
ON public.notifications (
    recipient_id,
    created_at DESC,
    id DESC
);

CREATE INDEX notifications_unread_idx
ON public.notifications (
    recipient_id,
    created_at DESC
)
WHERE read_at IS NULL;

ALTER TABLE public.notifications
ENABLE ROW LEVEL SECURITY;

REVOKE ALL ON TABLE public.notifications
FROM PUBLIC, anon, authenticated;

GRANT SELECT ON TABLE public.notifications
TO authenticated;

GRANT UPDATE (read_at)
ON TABLE public.notifications
TO authenticated;

CREATE POLICY "Users can read own notifications"
ON public.notifications
FOR SELECT
TO authenticated
USING (
    recipient_id = (SELECT auth.uid())
    AND (
        (SELECT public.is_active_farmer())
        OR (SELECT public.is_active_owner())
        OR (SELECT public.is_active_admin())
    )
);

CREATE POLICY "Users can mark own notifications as read"
ON public.notifications
FOR UPDATE
TO authenticated
USING (
    recipient_id = (SELECT auth.uid())
    AND read_at IS NULL
    AND (
        (SELECT public.is_active_farmer())
        OR (SELECT public.is_active_owner())
        OR (SELECT public.is_active_admin())
    )
)
WITH CHECK (
    recipient_id = (SELECT auth.uid())
    AND read_at IS NOT NULL
    AND (
        (SELECT public.is_active_farmer())
        OR (SELECT public.is_active_owner())
        OR (SELECT public.is_active_admin())
    )
);

CREATE FUNCTION public.set_notification_read_at()
RETURNS trigger
LANGUAGE plpgsql
SET search_path = ''
AS $$
BEGIN
    IF OLD.read_at IS NOT NULL
        OR NEW.read_at IS NULL
    THEN
        RAISE EXCEPTION 'Invalid notification read transition.';
    END IF;

    NEW.read_at := clock_timestamp();

    RETURN NEW;
END;
$$;

CREATE TRIGGER notification_read_at_guard
BEFORE UPDATE OF read_at
ON public.notifications
FOR EACH ROW
EXECUTE FUNCTION public.set_notification_read_at();

REVOKE EXECUTE ON FUNCTION
public.set_notification_read_at()
FROM PUBLIC, anon, authenticated;

COMMIT;


BEGIN;

ALTER TABLE agrent_security.notification_claims
ADD COLUMN delivery_status text
    NOT NULL DEFAULT 'legacy_unknown'
    CHECK (
        delivery_status IN (
            'pending',
            'accepted',
            'rejected',
            'unknown',
            'legacy_unknown'
        )
    ),
ADD COLUMN provider_message_id text,
ADD COLUMN provider_http_status integer
    CHECK (
        provider_http_status BETWEEN 100 AND 599
    ),
ADD COLUMN finished_at timestamptz;

ALTER TABLE agrent_security.notification_claims
ALTER COLUMN delivery_status SET DEFAULT 'pending';

GRANT UPDATE (
    delivery_status,
    provider_message_id,
    provider_http_status,
    finished_at
)
ON agrent_security.notification_claims
TO service_role;

CREATE FUNCTION public.record_rental_email_result(
    p_reservation_id uuid,
    p_event text,
    p_status text,
    p_message_id text,
    p_http_status integer
)
RETURNS boolean
LANGUAGE plpgsql
SECURITY INVOKER
SET search_path = ''
AS $$
BEGIN
    IF p_status IS NULL
        OR p_status NOT IN (
            'accepted',
            'rejected',
            'unknown'
        )
    THEN
        RAISE EXCEPTION 'Invalid delivery status.';
    END IF;

    IF p_message_id IS NOT NULL
        AND (
            p_status <> 'accepted'
            OR length(p_message_id) > 200
        )
    THEN
        RAISE EXCEPTION 'Invalid provider message ID.';
    END IF;

    UPDATE agrent_security.notification_claims
    SET
        delivery_status = p_status,
        provider_message_id = p_message_id,
        provider_http_status = p_http_status,
        finished_at = clock_timestamp()
    WHERE reservation_id = p_reservation_id
    AND event = p_event
    AND delivery_status = 'pending';

    RETURN FOUND;
END;
$$;

REVOKE EXECUTE ON FUNCTION
public.record_rental_email_result(
    uuid, text, text, text, integer
)
FROM PUBLIC, anon, authenticated;

GRANT EXECUTE ON FUNCTION
public.record_rental_email_result(
    uuid, text, text, text, integer
)
TO service_role;

COMMIT;

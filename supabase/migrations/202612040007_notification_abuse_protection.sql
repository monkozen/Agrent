
BEGIN;

ALTER TABLE agrent_security.api_rate_limits
ADD COLUMN notification_minute_start timestamptz
    NOT NULL DEFAULT '-infinity',
ADD COLUMN notification_count integer
    NOT NULL DEFAULT 0;

CREATE TABLE agrent_security.notification_claims (
    reservation_id uuid NOT NULL
        REFERENCES public.reservations(id)
        ON DELETE CASCADE,
    event text NOT NULL,
    claimed_at timestamptz NOT NULL DEFAULT now(),
    PRIMARY KEY (reservation_id, event)
);

ALTER TABLE agrent_security.notification_claims
ENABLE ROW LEVEL SECURITY;

REVOKE ALL ON agrent_security.notification_claims
FROM PUBLIC, anon, authenticated;

GRANT SELECT, INSERT
ON agrent_security.notification_claims
TO service_role;

CREATE OR REPLACE FUNCTION public.claim_rental_notification(
    p_user_id uuid,
    p_reservation_id uuid,
    p_event text
)
RETURNS TABLE (
    result text,
    retry_after integer
)
LANGUAGE plpgsql
SECURITY INVOKER
SET search_path = ''
AS $$
DECLARE
    v_now timestamptz;
    v_minute timestamptz;
    v_previous_minute timestamptz;
    v_count integer;
BEGIN
    IF p_user_id IS NULL
        OR p_reservation_id IS NULL
        OR p_event IS NULL
        OR p_event NOT IN (
            'request_submitted',
            'approved',
            'rejected',
            'cancelled',
            'handover_recorded',
            'handover_confirmed',
            'return_recorded',
            'return_confirmed',
            'completed'
        )
    THEN
        RAISE EXCEPTION 'Invalid notification claim.';
    END IF;

    INSERT INTO agrent_security.api_rate_limits (user_id)
    VALUES (p_user_id)
    ON CONFLICT (user_id) DO NOTHING;

    SELECT
        notification_minute_start,
        notification_count
    INTO
        v_previous_minute,
        v_count
    FROM agrent_security.api_rate_limits
    WHERE user_id = p_user_id
    FOR UPDATE;

    v_now := clock_timestamp();
    v_minute := date_trunc('minute', v_now, 'UTC');

    IF v_previous_minute <> v_minute THEN
        v_count := 0;
    END IF;

    IF EXISTS (
        SELECT 1
        FROM agrent_security.notification_claims
        WHERE reservation_id = p_reservation_id
        AND event = p_event
    ) THEN
        RETURN QUERY SELECT 'duplicate'::text, 0;
        RETURN;
    END IF;

    IF v_count >= 10 THEN
        RETURN QUERY
        SELECT
            'limited'::text,
            GREATEST(
                1,
                CEIL(EXTRACT(EPOCH FROM (
                    v_minute + INTERVAL '1 minute' - v_now
                )))::integer
            );
        RETURN;
    END IF;

    INSERT INTO agrent_security.notification_claims (
        reservation_id,
        event
    )
    VALUES (
        p_reservation_id,
        p_event
    )
    ON CONFLICT (reservation_id, event) DO NOTHING;

    IF NOT FOUND THEN
        RETURN QUERY SELECT 'duplicate'::text, 0;
        RETURN;
    END IF;

    UPDATE agrent_security.api_rate_limits
    SET
        notification_minute_start = v_minute,
        notification_count = v_count + 1
    WHERE user_id = p_user_id;

    RETURN QUERY SELECT 'allowed'::text, 0;
END;
$$;

REVOKE EXECUTE ON FUNCTION
public.claim_rental_notification(uuid, uuid, text)
FROM PUBLIC, anon, authenticated;

GRANT EXECUTE ON FUNCTION
public.claim_rental_notification(uuid, uuid, text)
TO service_role;

COMMIT;

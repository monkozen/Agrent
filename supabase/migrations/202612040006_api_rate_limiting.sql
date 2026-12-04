
BEGIN;

CREATE SCHEMA IF NOT EXISTS agrent_security;

REVOKE ALL ON SCHEMA agrent_security
FROM PUBLIC, anon, authenticated;

GRANT USAGE ON SCHEMA agrent_security
TO service_role;

CREATE TABLE agrent_security.api_rate_limits (
    user_id uuid PRIMARY KEY
        REFERENCES auth.users(id) ON DELETE CASCADE,
    minute_start timestamptz NOT NULL DEFAULT '-infinity',
    day_start timestamptz NOT NULL DEFAULT '-infinity',
    recommendation_count integer NOT NULL DEFAULT 0,
    comparison_count integer NOT NULL DEFAULT 0,
    equipment_count integer NOT NULL DEFAULT 0,
    daily_ai_count integer NOT NULL DEFAULT 0
);

ALTER TABLE agrent_security.api_rate_limits
ENABLE ROW LEVEL SECURITY;

REVOKE ALL ON TABLE agrent_security.api_rate_limits
FROM PUBLIC, anon, authenticated;

GRANT SELECT, INSERT, UPDATE
ON TABLE agrent_security.api_rate_limits
TO service_role;

CREATE OR REPLACE FUNCTION public.consume_api_rate_limit(
    p_user_id uuid,
    p_scope text
)
RETURNS TABLE (
    allowed boolean,
    retry_after integer
)
LANGUAGE plpgsql
SECURITY INVOKER
SET search_path = ''
AS $$
DECLARE
    v_state agrent_security.api_rate_limits%ROWTYPE;
    v_now timestamptz;
    v_minute timestamptz;
    v_day timestamptz;
    v_count integer;
    v_limit integer;
    v_retry integer := 0;
BEGIN
    IF p_user_id IS NULL
        OR p_scope IS NULL
        OR p_scope NOT IN (
            'ai_recommendations',
            'ai_compare',
            'equipment_available'
        )
    THEN
        RAISE EXCEPTION 'Invalid rate limit request.';
    END IF;

    INSERT INTO agrent_security.api_rate_limits (user_id)
    VALUES (p_user_id)
    ON CONFLICT (user_id) DO NOTHING;

    SELECT r.*
    INTO v_state
    FROM agrent_security.api_rate_limits r
    WHERE r.user_id = p_user_id
    FOR UPDATE;

    v_now := clock_timestamp();
    v_minute := date_trunc('minute', v_now, 'UTC');
    v_day := date_trunc('day', v_now, 'UTC');

    IF v_state.minute_start <> v_minute THEN
        v_state.minute_start := v_minute;
        v_state.recommendation_count := 0;
        v_state.comparison_count := 0;
        v_state.equipment_count := 0;
    END IF;

    IF v_state.day_start <> v_day THEN
        v_state.day_start := v_day;
        v_state.daily_ai_count := 0;
    END IF;

    CASE p_scope
        WHEN 'ai_recommendations' THEN
            v_count := v_state.recommendation_count;
            v_limit := 10;
        WHEN 'ai_compare' THEN
            v_count := v_state.comparison_count;
            v_limit := 10;
        WHEN 'equipment_available' THEN
            v_count := v_state.equipment_count;
            v_limit := 30;
    END CASE;

    IF v_count >= v_limit THEN
        v_retry := GREATEST(
            v_retry,
            CEIL(EXTRACT(EPOCH FROM (
                v_minute + INTERVAL '1 minute' - v_now
            )))::integer
        );
    END IF;

    IF p_scope IN ('ai_recommendations', 'ai_compare')
        AND v_state.daily_ai_count >= 100
    THEN
        v_retry := GREATEST(
            v_retry,
            CEIL(EXTRACT(EPOCH FROM (
                v_day + INTERVAL '24 hours' - v_now
            )))::integer
        );
    END IF;

    IF v_retry > 0 THEN
        RETURN QUERY SELECT false, v_retry;
        RETURN;
    END IF;

    UPDATE agrent_security.api_rate_limits
    SET
        minute_start = v_minute,
        day_start = v_day,
        recommendation_count =
            v_state.recommendation_count
            + CASE
                WHEN p_scope = 'ai_recommendations' THEN 1
                ELSE 0
              END,
        comparison_count =
            v_state.comparison_count
            + CASE
                WHEN p_scope = 'ai_compare' THEN 1
                ELSE 0
              END,
        equipment_count =
            v_state.equipment_count
            + CASE
                WHEN p_scope = 'equipment_available' THEN 1
                ELSE 0
              END,
        daily_ai_count =
            v_state.daily_ai_count
            + CASE
                WHEN p_scope IN ('ai_recommendations', 'ai_compare')
                THEN 1
                ELSE 0
              END
    WHERE user_id = p_user_id;

    RETURN QUERY SELECT true, 0;
END;
$$;

REVOKE EXECUTE ON FUNCTION
public.consume_api_rate_limit(uuid, text)
FROM PUBLIC, anon, authenticated;

GRANT EXECUTE ON FUNCTION
public.consume_api_rate_limit(uuid, text)
TO service_role;

COMMIT;

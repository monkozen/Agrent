-- Prevent one farmer from submitting multiple active requests for the same listing.
-- Apply once in Supabase SQL Editor after the previously applied rental migrations.

begin;

create or replace function public.create_rental_request(
  p_equipment_id uuid,
  p_start_date date,
  p_end_date date,
  p_start_time time,
  p_end_time time,
  p_renter_note text,
  p_agreement_version text,
  p_accept_agreement boolean
)
returns uuid
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_id uuid;
  v_user_id uuid := (select auth.uid());
begin
  if not coalesce(p_accept_agreement, false) then
    raise exception 'You must explicitly accept the rental agreement.';
  end if;

  if not (select public.is_active_farmer()) then
    raise exception 'Only an active farmer can submit a rental request.';
  end if;

  if p_equipment_id is null then
    raise exception 'Please select valid equipment.';
  end if;

  if p_agreement_version is distinct from 'v1.0' then
    raise exception 'Unsupported rental agreement version. Please refresh the page.';
  end if;

  if p_start_date is null or p_end_date is null or p_end_date < p_start_date then
    raise exception 'Please provide valid rental dates.';
  end if;

  if p_start_time is null or p_end_time is null then
    raise exception 'Pickup and return times are required.';
  end if;

  if p_start_date = p_end_date and p_end_time <= p_start_time then
    raise exception 'Return time must be later than pickup time.';
  end if;

  -- Serialize duplicate checks for this farmer/listing pair to prevent two
  -- simultaneous submissions from passing the check at the same time.
  perform pg_catalog.pg_advisory_xact_lock(
    pg_catalog.hashtextextended(v_user_id::text || ':' || p_equipment_id::text, 0)
  );

  if exists (
    select 1
    from public.reservations r
    where r.renter_id = v_user_id
      and r.equipment_id = p_equipment_id
      and r.status in ('pending', 'approved', 'ongoing')
  ) then
    raise exception 'You already have an active request for this equipment. Check My Rentals instead.';
  end if;

  insert into public.reservations (
    renter_id, equipment_id, start_date, end_date,
    start_time, end_time, renter_note, agreement_version,
    agreement_accepted_at, status
  )
  values (
    v_user_id,
    p_equipment_id,
    p_start_date,
    p_end_date,
    p_start_time,
    p_end_time,
    nullif(left(coalesce(p_renter_note, ''), 1000), ''),
    p_agreement_version,
    now(),
    'pending'
  )
  returning id into v_id;

  return v_id;
end;
$$;

revoke all on function public.create_rental_request(uuid,date,date,time,time,text,text,boolean)
from public, anon;
grant execute on function public.create_rental_request(uuid,date,date,time,time,text,text,boolean)
to authenticated;

commit;

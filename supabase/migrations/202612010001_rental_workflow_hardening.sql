-- AgriRent rental workflow hardening.
-- Apply AFTER 202611300001_rental_contract_security.sql.

begin;

-- ---------------------------------------------------------------------------
-- 1. Single server-side entry point for a farmer's explicit agreement.
-- ---------------------------------------------------------------------------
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
begin
  if not coalesce(p_accept_agreement, false) then
    raise exception 'You must explicitly accept the rental agreement.';
  end if;

  if not (select public.is_active_farmer()) then
    raise exception 'Only an active farmer can submit a rental request.';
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

  insert into public.reservations (
    renter_id, equipment_id, start_date, end_date,
    start_time, end_time, renter_note, agreement_version,
    agreement_accepted_at, status
  )
  values (
    (select auth.uid()),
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

-- Browser clients must use the explicit-acceptance RPC.
revoke insert on public.reservations from authenticated, anon;

-- ---------------------------------------------------------------------------
-- 2. Enforce the entire owner-driven lifecycle.
-- Admins cannot bypass the signed agreement or inspection acknowledgements.
-- ---------------------------------------------------------------------------
create or replace function public.guard_reservation_core_fields()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_uid uuid := (select auth.uid());
  v_is_owner boolean := false;
  v_is_renter boolean := false;
  v_is_admin boolean := (select public.is_active_admin());
begin
  if new.id is distinct from old.id
    or new.renter_id is distinct from old.renter_id
    or new.equipment_id is distinct from old.equipment_id
    or new.start_date is distinct from old.start_date
    or new.end_date is distinct from old.end_date
    or new.start_time is distinct from old.start_time
    or new.end_time is distinct from old.end_time
    or new.rental_days is distinct from old.rental_days
    or new.daily_rate is distinct from old.daily_rate
    or new.estimated_total is distinct from old.estimated_total
    or new.agreement_version is distinct from old.agreement_version
    or new.agreement_accepted_at is distinct from old.agreement_accepted_at
    or new.created_at is distinct from old.created_at then
    raise exception 'Booking details, pricing and acceptance cannot be edited after submission.';
  end if;

  if v_is_admin then
    if new.status is distinct from old.status then
      raise exception 'Admins cannot directly change reservation lifecycle status.';
    end if;
    return new;
  end if;

  v_is_renter := old.renter_id = v_uid;
  select exists (
    select 1 from public.equipment e
    where e.id = old.equipment_id and e.owner_id = v_uid
  ) into v_is_owner;

  if not (v_is_renter or v_is_owner) then
    raise exception 'You are not authorized to update this reservation.';
  end if;

  if v_is_renter then
    if v_is_owner
      or old.status <> 'pending'
      or new.status <> 'cancelled'
      or new.owner_response_note is distinct from old.owner_response_note
      or new.renter_note is distinct from old.renter_note then
      raise exception 'Farmers may only cancel their own pending reservations.';
    end if;
    return new;
  end if;

  if v_is_owner then
    if new.renter_note is distinct from old.renter_note then
      raise exception 'Owners cannot edit the farmer note.';
    end if;

    if new.status is distinct from old.status and not (
      (old.status = 'pending' and new.status in ('approved','rejected'))
      or (old.status = 'approved' and new.status = 'ongoing')
      or (old.status = 'ongoing' and new.status = 'completed')
    ) then
      raise exception 'Invalid reservation status transition.';
    end if;

    if old.status = 'pending' and new.status = 'approved' then
      if current_setting('agrent.owner_sign_approve', true) is distinct from 'true'
        or not exists (
          select 1 from public.rental_agreements a
          where a.reservation_id = old.id
            and a.owner_signed_at is not null
            and a.finalized_at is not null
        ) then
        raise exception 'Use Sign & Approve to countersign and approve atomically.';
      end if;
    end if;

    if old.status = 'approved' and new.status = 'ongoing' and not exists (
      select 1 from public.rental_inspections i
      where i.reservation_id = old.id
        and i.inspection_type = 'handover'
        and i.renter_acknowledged_at is not null
        and i.owner_acknowledged_at is not null
    ) then
      raise exception 'Both parties must acknowledge the handover inspection first.';
    end if;

    if old.status = 'ongoing' and new.status = 'completed' and not exists (
      select 1 from public.rental_inspections i
      where i.reservation_id = old.id
        and i.inspection_type = 'return'
        and i.renter_acknowledged_at is not null
        and i.owner_acknowledged_at is not null
    ) then
      raise exception 'Both parties must acknowledge the return inspection first.';
    end if;
  end if;

  return new;
end;
$$;

-- ---------------------------------------------------------------------------
-- 3. Admin moderation policy. Party responses remain protected by the trigger.
-- ---------------------------------------------------------------------------
drop policy if exists "Admins can moderate damage reports" on public.rental_damage_reports;
create policy "Admins can moderate damage reports"
on public.rental_damage_reports
for update to authenticated
using ((select public.is_active_admin()))
with check ((select public.is_active_admin()));

-- Existing signed records and evidence cannot be deleted by app users.
revoke delete on public.rental_agreements, public.rental_inspections, public.rental_damage_reports
from authenticated, anon;

commit;

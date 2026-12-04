-- Agrent rental contract and security migration
-- Apply only after reviewing the README and testing on a Supabase preview project.
-- Assumes existing public.profiles, public.equipment, public.reservations and
-- public.is_active_admin()/is_active_farmer()/is_active_owner() helpers.

begin;

-- A user's own profile update must never change their role or account status.
-- Active admins may still manage OTHER users' role/status.
create or replace function public.guard_profile_security_fields()
returns trigger language plpgsql security definer set search_path = '' as $$
begin
  if (new.role is distinct from old.role or new.account_status is distinct from old.account_status)
     and not ((select public.is_active_admin()) and old.id <> (select auth.uid())) then
    raise exception 'You are not authorized to change account role or status.';
  end if;
  return new;
end;
$$;

drop trigger if exists guard_profile_security_fields on public.profiles;
create trigger guard_profile_security_fields
before update on public.profiles
for each row execute function public.guard_profile_security_fields();

-- The reservation trigger derives all pricing fields from the equipment row.
-- Browser-supplied totals/rates are ignored.
create or replace function public.set_trusted_reservation_snapshot()
returns trigger language plpgsql security definer set search_path = '' as $$
declare
  v_rate numeric;
  v_owner uuid;
  v_status text;
begin
  if new.renter_id is distinct from (select auth.uid()) then
    raise exception 'A reservation must belong to the signed-in user.';
  end if;
  if not ((select public.is_active_farmer()) or (select public.is_active_owner())) then
    raise exception 'Only active farmers or owners may request rentals.';
  end if;
  select e.rental_price, e.owner_id, e.status into v_rate, v_owner, v_status
  from public.equipment e where e.id = new.equipment_id;
  if not found or v_status <> 'available' or v_owner = (select auth.uid()) then
    raise exception 'This equipment is not available to rent.';
  end if;
  if new.start_date is null or new.end_date is null or new.end_date < new.start_date then
    raise exception 'Invalid rental dates.';
  end if;
  if new.start_date = new.end_date and new.start_time is not null and new.end_time is not null
     and new.end_time <= new.start_time then
    raise exception 'Return time must be later than pickup time.';
  end if;
  if coalesce(btrim(new.agreement_version), '') = '' then
    raise exception 'An agreement version is required.';
  end if;
  new.rental_days := (new.end_date - new.start_date) + 1;
  new.daily_rate := v_rate;
  new.estimated_total := v_rate * new.rental_days;
  new.status := 'pending';
  new.agreement_accepted_at := now();
  return new;
end;
$$;

drop trigger if exists set_trusted_reservation_snapshot on public.reservations;
create trigger set_trusted_reservation_snapshot
before insert on public.reservations
for each row execute function public.set_trusted_reservation_snapshot();

-- Prevent changes to booking identity, dates, rate, total and initial acceptance.
create or replace function public.guard_reservation_core_fields()
returns trigger language plpgsql security definer set search_path = '' as $$
declare
  v_uid uuid := (select auth.uid());
  v_is_owner boolean := false;
  v_is_renter boolean := false;
  v_is_admin boolean := (select public.is_active_admin());
begin
  if v_is_admin then return new; end if;
  v_is_renter := old.renter_id = v_uid;
  select exists(select 1 from public.equipment e where e.id = old.equipment_id and e.owner_id = v_uid)
    into v_is_owner;
  if not (v_is_renter or v_is_owner) then
    raise exception 'You are not authorized to update this reservation.';
  end if;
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
  if v_is_renter then
    if v_is_owner or old.status <> 'pending' or new.status <> 'cancelled'
       or new.owner_response_note is distinct from old.owner_response_note
       or new.renter_note is distinct from old.renter_note then
      raise exception 'Farmers may only cancel their own pending reservations.';
    end if;
  elsif v_is_owner then
    if new.renter_note is distinct from old.renter_note then
      raise exception 'Owners cannot edit the farmer note.';
    end if;
    if new.status is distinct from old.status and not (
      (old.status = 'pending' and new.status in ('approved','rejected'))
      or (old.status = 'approved' and new.status = 'ongoing')
      or (old.status = 'ongoing' and new.status = 'completed')
    ) then raise exception 'Invalid reservation status transition.'; end if;
    if old.status = 'pending' and new.status = 'approved' and not exists (
      select 1 from public.rental_agreements a
      where a.reservation_id = old.id and a.owner_signed_at is not null and a.finalized_at is not null
    ) then raise exception 'The owner must countersign the rental agreement before approval.'; end if;
  end if;
  return new;
end;
$$;

drop trigger if exists guard_reservation_core_fields on public.reservations;
create trigger guard_reservation_core_fields
before update on public.reservations
for each row execute function public.guard_reservation_core_fields();

-- Immutable, versioned agreement snapshot. Farmer's checked acceptance is recorded
-- as an electronic signature using the verified profile name and timestamp.
create table if not exists public.rental_agreements (
  id uuid primary key default gen_random_uuid(),
  reservation_id uuid not null unique references public.reservations(id) on delete restrict,
  agreement_version text not null,
  agreement_content text not null,
  renter_signature_name text not null,
  renter_signed_at timestamptz not null default now(),
  owner_signature_name text,
  owner_signed_at timestamptz,
  finalized_at timestamptz,
  created_at timestamptz not null default now(),
  check ((owner_signature_name is null and owner_signed_at is null and finalized_at is null)
      or (owner_signature_name is not null and owner_signed_at is not null and finalized_at is not null))
);
alter table public.rental_agreements enable row level security;
revoke all on public.rental_agreements from anon;
grant select, update on public.rental_agreements to authenticated;

drop policy if exists "Rental parties can view agreement" on public.rental_agreements;
create policy "Rental parties can view agreement" on public.rental_agreements
for select to authenticated using (
  exists(select 1 from public.reservations r join public.equipment e on e.id = r.equipment_id
    where r.id = rental_agreements.reservation_id
      and (r.renter_id = (select auth.uid()) or e.owner_id = (select auth.uid()) or (select public.is_active_admin())))
);
drop policy if exists "Owner can countersign pending agreement" on public.rental_agreements;
create policy "Owner can countersign pending agreement" on public.rental_agreements
for update to authenticated using (
  owner_signed_at is null and exists(select 1 from public.reservations r join public.equipment e on e.id = r.equipment_id
    where r.id = rental_agreements.reservation_id and r.status = 'pending' and e.owner_id = (select auth.uid()))
) with check (owner_signature_name is not null and owner_signed_at is not null and finalized_at is not null);

create or replace function public.guard_rental_agreement()
returns trigger language plpgsql security definer set search_path = '' as $$
declare v_renter uuid; v_owner uuid;
begin
  if tg_op = 'DELETE' then raise exception 'Signed rental agreements cannot be deleted.'; end if;
  if tg_op = 'UPDATE' then
    if new.reservation_id is distinct from old.reservation_id
      or new.agreement_version is distinct from old.agreement_version
      or new.agreement_content is distinct from old.agreement_content
      or new.renter_signature_name is distinct from old.renter_signature_name
      or new.renter_signed_at is distinct from old.renter_signed_at
      or new.created_at is distinct from old.created_at then
      raise exception 'The farmer-signed agreement snapshot is immutable.';
    end if;
    if old.owner_signed_at is not null then raise exception 'A countersigned agreement is immutable.'; end if;
    select e.owner_id into v_owner from public.reservations r join public.equipment e on e.id = r.equipment_id where r.id = old.reservation_id;
    if v_owner is distinct from (select auth.uid()) or coalesce(btrim(new.owner_signature_name),'') = '' then
      raise exception 'Only the equipment owner may countersign with a valid name.';
    end if;
    new.owner_signed_at := now(); new.finalized_at := now();
    return new;
  end if;
  return new;
end;
$$;
drop trigger if exists guard_rental_agreement on public.rental_agreements;
create trigger guard_rental_agreement before update or delete on public.rental_agreements
for each row execute function public.guard_rental_agreement();

-- Create the signed farmer agreement automatically in the same transaction as the reservation.
create or replace function public.create_rental_agreement_snapshot()
returns trigger language plpgsql security definer set search_path = '' as $$
declare
  v_renter_name text;
  v_owner_name text;
  v_equipment_name text;
  v_location text;
  v_owner_id uuid;
  v_content text;
begin
  select p.full_name into v_renter_name from public.profiles p where p.id = new.renter_id;
  select e.owner_id, e.name, e.location, p.full_name
    into v_owner_id, v_equipment_name, v_location, v_owner_name
  from public.equipment e join public.profiles p on p.id = e.owner_id where e.id = new.equipment_id;
  if coalesce(btrim(v_renter_name),'') = '' or coalesce(btrim(v_owner_name),'') = '' then
    raise exception 'Both parties must have profile names before signing.';
  end if;
  v_content := format(
    'AGRENT EQUIPMENT RENTAL AGREEMENT | %s\nReservation: %s\nFarmer: %s\nEquipment owner: %s\nEquipment: %s\nLocation: %s\nPickup: %s %s\nReturn: %s %s\nRental days: %s\nDaily rate: PHP %s\nEstimated total: PHP %s\n\nTERMS\n1. The equipment remains the property of the owner. The renter must not sell, lend, transfer, sublease, pledge, or otherwise dispose of it.\n2. The renter may use the equipment only for the purpose agreed by the parties and must follow operating instructions and applicable safety requirements.\n3. The renter must use reasonable care, must not modify or tamper with the equipment, and must promptly report faults, accidents, loss, or damage.\n4. The parties should document equipment condition, accessories, and visible damage at handover and return, preferably with dated photographs acknowledged by both parties.\n5. Ordinary wear and tear and pre-existing defects are not automatically chargeable to the renter. Responsibility for damage depends on evidence and the cause, including negligence, misuse, unauthorized operation, or breach of this agreement.\n6. The renter must return the equipment at the agreed date and time. Any extension requires the owner''s prior approval. Any late fee or deposit must be separately disclosed and agreed before signing.\n7. Neither party may alter this signed agreement. Any change requires a new written version accepted by both parties.\n8. The parties should first attempt to resolve disagreements in good faith. Nothing in this agreement removes rights or remedies provided by applicable Philippine law.\n\nFarmer electronic signature: %s\nFarmer accepted at: %s\nOwner countersignature is required before approval.',
    new.agreement_version, new.id, v_renter_name, v_owner_name, v_equipment_name, v_location,
    new.start_date, coalesce(new.start_time::text,'not specified'), new.end_date,
    coalesce(new.end_time::text,'not specified'), new.rental_days, new.daily_rate,
    new.estimated_total, v_renter_name, new.agreement_accepted_at
  );
  insert into public.rental_agreements(reservation_id, agreement_version, agreement_content, renter_signature_name, renter_signed_at)
  values(new.id, new.agreement_version, v_content, v_renter_name, new.agreement_accepted_at);
  return new;
end;
$$;
drop trigger if exists create_rental_agreement_snapshot on public.reservations;
create trigger create_rental_agreement_snapshot after insert on public.reservations
for each row execute function public.create_rental_agreement_snapshot();

-- Atomic owner countersignature + approval. The UI must call this RPC, not update status directly.
create or replace function public.owner_sign_and_approve_reservation(p_reservation_id uuid)
returns void language plpgsql security definer set search_path = '' as $$
declare v_owner_name text;
begin
  if not (select public.is_active_owner()) then raise exception 'Only an active equipment owner can approve rentals.'; end if;
  select p.full_name into v_owner_name from public.profiles p where p.id = (select auth.uid());
  if coalesce(btrim(v_owner_name),'') = '' then raise exception 'Complete your profile name before signing.'; end if;
  if not exists (
    select 1 from public.reservations r join public.equipment e on e.id = r.equipment_id
    where r.id = p_reservation_id and r.status = 'pending' and e.owner_id = (select auth.uid())
  ) then raise exception 'This pending reservation does not belong to you.'; end if;
  update public.rental_agreements set owner_signature_name = v_owner_name
    where reservation_id = p_reservation_id and owner_signed_at is null;
  if not found then raise exception 'The agreement is missing or has already been countersigned.'; end if;
  update public.reservations set status = 'approved', updated_at = now()
    where id = p_reservation_id and status = 'pending';
  if not found then raise exception 'The reservation status changed. Refresh and try again.'; end if;
end;
$$;
revoke all on function public.owner_sign_and_approve_reservation(uuid) from public;
grant execute on function public.owner_sign_and_approve_reservation(uuid) to authenticated;

-- Inspection and damage-report records are private to the two rental parties and admins.
create table if not exists public.rental_inspections (
  id uuid primary key default gen_random_uuid(),
  reservation_id uuid not null references public.reservations(id) on delete restrict,
  inspection_type text not null check (inspection_type in ('handover','return')),
  condition_notes text not null default '',
  checklist jsonb not null default '{}'::jsonb,
  photo_paths text[] not null default '{}',
  submitted_by uuid not null references public.profiles(id),
  renter_acknowledged_at timestamptz,
  owner_acknowledged_at timestamptz,
  created_at timestamptz not null default now(),
  unique(reservation_id, inspection_type)
);
alter table public.rental_inspections enable row level security;
grant select, insert, update on public.rental_inspections to authenticated;
drop policy if exists "Rental parties can view inspections" on public.rental_inspections;
create policy "Rental parties can view inspections" on public.rental_inspections for select to authenticated using (
 exists(select 1 from public.reservations r join public.equipment e on e.id=r.equipment_id where r.id=reservation_id
 and (r.renter_id=(select auth.uid()) or e.owner_id=(select auth.uid()) or (select public.is_active_admin())))
);
drop policy if exists "Rental parties can create inspections" on public.rental_inspections;
create policy "Rental parties can create inspections" on public.rental_inspections for insert to authenticated with check (
 submitted_by=(select auth.uid()) and renter_acknowledged_at is null and owner_acknowledged_at is null
 and exists(select 1 from public.reservations r join public.equipment e on e.id=r.equipment_id where r.id=reservation_id
 and (r.renter_id=(select auth.uid()) or e.owner_id=(select auth.uid())) and r.status in ('approved','ongoing'))
);
drop policy if exists "Rental parties can acknowledge inspections" on public.rental_inspections;
create policy "Rental parties can acknowledge inspections" on public.rental_inspections for update to authenticated using (
 exists(select 1 from public.reservations r join public.equipment e on e.id=r.equipment_id where r.id=reservation_id
 and (r.renter_id=(select auth.uid()) or e.owner_id=(select auth.uid())))
) with check (
 exists(select 1 from public.reservations r join public.equipment e on e.id=r.equipment_id where r.id=reservation_id
 and (r.renter_id=(select auth.uid()) or e.owner_id=(select auth.uid())))
);

create table if not exists public.rental_damage_reports (
  id uuid primary key default gen_random_uuid(),
  reservation_id uuid not null references public.reservations(id) on delete restrict,
  reported_by uuid not null references public.profiles(id),
  description text not null,
  evidence_paths text[] not null default '{}',
  owner_response text,
  renter_response text,
  status text not null default 'open' check(status in ('open','under_review','resolved','disputed')),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
alter table public.rental_damage_reports enable row level security;
grant select, insert, update on public.rental_damage_reports to authenticated;
drop policy if exists "Rental parties can view damage reports" on public.rental_damage_reports;
create policy "Rental parties can view damage reports" on public.rental_damage_reports for select to authenticated using (
 exists(select 1 from public.reservations r join public.equipment e on e.id=r.equipment_id where r.id=reservation_id
 and (r.renter_id=(select auth.uid()) or e.owner_id=(select auth.uid()) or (select public.is_active_admin())))
);
drop policy if exists "Rental parties can file damage reports" on public.rental_damage_reports;
create policy "Rental parties can file damage reports" on public.rental_damage_reports for insert to authenticated with check (
 reported_by=(select auth.uid()) and exists(select 1 from public.reservations r join public.equipment e on e.id=r.equipment_id where r.id=reservation_id
 and (r.renter_id=(select auth.uid()) or e.owner_id=(select auth.uid())) and r.status in ('ongoing','completed'))
);
drop policy if exists "Rental parties can respond to damage reports" on public.rental_damage_reports;
create policy "Rental parties can respond to damage reports" on public.rental_damage_reports for update to authenticated using (
 exists(select 1 from public.reservations r join public.equipment e on e.id=r.equipment_id where r.id=reservation_id
 and (r.renter_id=(select auth.uid()) or e.owner_id=(select auth.uid())))
) with check (
 exists(select 1 from public.reservations r join public.equipment e on e.id=r.equipment_id where r.id=reservation_id
 and (r.renter_id=(select auth.uid()) or e.owner_id=(select auth.uid())))
);

-- Private evidence bucket. Files must be stored under {reservation_uuid}/... .
insert into storage.buckets(id,name,public) values('rental-evidence','rental-evidence',false)
on conflict(id) do nothing;
drop policy if exists "Rental parties read evidence" on storage.objects;
create policy "Rental parties read evidence" on storage.objects for select to authenticated using (
 bucket_id='rental-evidence' and exists(select 1 from public.reservations r join public.equipment e on e.id=r.equipment_id
 where r.id::text=(storage.foldername(name))[1] and (r.renter_id=(select auth.uid()) or e.owner_id=(select auth.uid()) or (select public.is_active_admin())))
);
drop policy if exists "Rental parties upload evidence" on storage.objects;
create policy "Rental parties upload evidence" on storage.objects for insert to authenticated with check (
 bucket_id='rental-evidence' and exists(select 1 from public.reservations r join public.equipment e on e.id=r.equipment_id
 where r.id::text=(storage.foldername(name))[1] and (r.renter_id=(select auth.uid()) or e.owner_id=(select auth.uid())))
);


-- Prevent either party from rewriting submitted inspection evidence. Each party
-- can only add their own acknowledgement timestamp once.
create or replace function public.guard_rental_inspection()
returns trigger language plpgsql security definer set search_path = '' as $$
declare v_renter uuid; v_owner uuid;
begin
  if tg_op = 'INSERT' then
    if new.submitted_by is distinct from (select auth.uid()) then raise exception 'Inspection submitter must be the signed-in user.'; end if;
    new.renter_acknowledged_at := null; new.owner_acknowledged_at := null;
    return new;
  end if;
  if new.reservation_id is distinct from old.reservation_id
    or new.inspection_type is distinct from old.inspection_type
    or new.condition_notes is distinct from old.condition_notes
    or new.checklist is distinct from old.checklist
    or new.photo_paths is distinct from old.photo_paths
    or new.submitted_by is distinct from old.submitted_by
    or new.created_at is distinct from old.created_at then
    raise exception 'Inspection evidence is immutable after submission.';
  end if;
  select r.renter_id,e.owner_id into v_renter,v_owner from public.reservations r
    join public.equipment e on e.id=r.equipment_id where r.id=old.reservation_id;
  if (select auth.uid()) = v_renter then
    if old.renter_acknowledged_at is not null or new.renter_acknowledged_at is null
      or new.owner_acknowledged_at is distinct from old.owner_acknowledged_at then
      raise exception 'You may only acknowledge this inspection once.';
    end if;
    new.renter_acknowledged_at := now();
  elsif (select auth.uid()) = v_owner then
    if old.owner_acknowledged_at is not null or new.owner_acknowledged_at is null
      or new.renter_acknowledged_at is distinct from old.renter_acknowledged_at then
      raise exception 'You may only acknowledge this inspection once.';
    end if;
    new.owner_acknowledged_at := now();
  else raise exception 'Only the rental parties may acknowledge this inspection.';
  end if;
  return new;
end;
$$;
drop trigger if exists guard_rental_inspection on public.rental_inspections;
create trigger guard_rental_inspection before insert or update on public.rental_inspections
for each row execute function public.guard_rental_inspection();

-- Damage evidence is immutable. Each party can add only their own response;
-- only an active admin may change the review status.
create or replace function public.guard_rental_damage_report()
returns trigger language plpgsql security definer set search_path = '' as $$
declare v_renter uuid; v_owner uuid;
begin
  if tg_op = 'INSERT' then
    if new.reported_by is distinct from (select auth.uid()) then raise exception 'Reporter must be the signed-in user.'; end if;
    new.status := 'open';
    return new;
  end if;
  if new.reservation_id is distinct from old.reservation_id
    or new.reported_by is distinct from old.reported_by
    or new.description is distinct from old.description
    or new.evidence_paths is distinct from old.evidence_paths
    or new.created_at is distinct from old.created_at then
    raise exception 'Damage report evidence is immutable.';
  end if;
  select r.renter_id,e.owner_id into v_renter,v_owner from public.reservations r
    join public.equipment e on e.id=r.equipment_id where r.id=old.reservation_id;
  if (select public.is_active_admin()) then
    if new.owner_response is distinct from old.owner_response or new.renter_response is distinct from old.renter_response then
      raise exception 'Admins cannot rewrite party responses.';
    end if;
  elsif (select auth.uid()) = v_owner then
    if new.renter_response is distinct from old.renter_response or new.status is distinct from old.status then
      raise exception 'Owners may only add their own response.';
    end if;
  elsif (select auth.uid()) = v_renter then
    if new.owner_response is distinct from old.owner_response or new.status is distinct from old.status then
      raise exception 'Farmers may only add their own response.';
    end if;
  else raise exception 'Only the rental parties may respond.';
  end if;
  new.updated_at := now();
  return new;
end;
$$;
drop trigger if exists guard_rental_damage_report on public.rental_damage_reports;
create trigger guard_rental_damage_report before insert or update on public.rental_damage_reports
for each row execute function public.guard_rental_damage_report();

commit;

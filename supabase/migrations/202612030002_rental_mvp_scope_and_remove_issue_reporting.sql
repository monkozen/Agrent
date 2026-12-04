-- AgRent MVP scope: simplify the agreement for newly created rentals.
-- Existing signed agreement snapshots are intentionally not modified.

begin;

create or replace function public.build_rental_agreement_content(
  p_version text,
  p_reservation_id uuid,
  p_farmer_name text,
  p_owner_name text,
  p_equipment_name text,
  p_location text,
  p_start_date date,
  p_start_time time,
  p_end_date date,
  p_end_time time,
  p_rental_days integer,
  p_daily_rate numeric,
  p_total numeric,
  p_farmer_signed_at timestamptz
)
returns text
language sql
set search_path = ''
as $$
  select
    'AgRent EQUIPMENT RENTAL AGREEMENT | ' || p_version || E'\n' ||
    'Reservation: ' || p_reservation_id::text || E'\n' ||
    'Farmer: ' || p_farmer_name || E'\n' ||
    'Equipment owner: ' || p_owner_name || E'\n' ||
    'Equipment: ' || p_equipment_name || E'\n' ||
    'Location: ' || coalesce(p_location, 'Not specified') || E'\n' ||
    'Pickup: ' || p_start_date::text || ' ' || p_start_time::text || E'\n' ||
    'Return: ' || p_end_date::text || ' ' || p_end_time::text || E'\n' ||
    'Rental days: ' || p_rental_days::text || E'\n' ||
    'Daily rate: PHP ' || to_char(p_daily_rate, 'FM999999999999990.00') || E'\n' ||
    'Estimated total: PHP ' || to_char(p_total, 'FM999999999999990.00') || E'\n\n' ||
    'TERMS' || E'\n' ||
    '1. The equipment remains the equipment owner''s property. The farmer must not sell, lend, transfer, or sublease it.' || E'\n' ||
    '2. The farmer must use the equipment only for the agreed purpose, follow the owner''s operating and safety instructions, and not modify or tamper with it.' || E'\n' ||
    '3. The farmer must take reasonable care of the equipment and promptly contact the owner if a fault, breakdown, accident, loss, or damage occurs. The owner and farmer should discuss practical next steps directly.' || E'\n' ||
    '4. Before handover and upon return, both parties should inspect the equipment together, note visible condition concerns and included accessories on the applicable printed receipt, sign it in person, and each keep a copy. Do not sign the return section before the equipment is returned.' || E'\n' ||
    '5. Pre-existing defects and ordinary wear are not automatically chargeable. Responsibility for loss or damage depends on the facts, applicable law, and any agreement between the parties. AgRent does not determine fault or compensation.' || E'\n' ||
    '6. The farmer must return the equipment at the agreed date and time. Any extension requires the owner''s prior agreement.' || E'\n' ||
    '7. Rental payment is made directly by the farmer to the owner in cash, unless both parties separately agree otherwise. AgRent does not collect, hold, or verify cash payment. Each party should keep their own payment acknowledgement.' || E'\n' ||
    '8. Any deposit, delivery charge, fuel arrangement, maintenance responsibility, or late fee must be clearly disclosed and agreed by both parties before the rental begins. No fee is created by this agreement unless it is stated and accepted.' || E'\n' ||
    '9. If a disagreement occurs, the parties should communicate directly and may seek independent mediation or legal assistance. AgRent does not investigate private rental disputes, decide which party is at fault, order compensation, or guarantee either party''s performance.' || E'\n' ||
    '10. AgRent provides an online marketplace and tools for listings, rental requests, agreement records, and rental-status confirmations. AgRent is not a party to this rental agreement and does not own, inspect, maintain, insure, deliver, operate, or supervise the equipment. AgRent does not witness physical handovers or returns and does not independently verify statements about equipment condition or cash payments. Nothing in this clause excludes any responsibility that cannot lawfully be excluded.' || E'\n' ||
    '11. Changes to this rental agreement require the agreement of both parties and should be recorded in an updated written agreement.' || E'\n\n' ||
    'Farmer electronic signature: ' || p_farmer_name || E'\n' ||
    'Farmer accepted at: ' || p_farmer_signed_at::text || E'\n' ||
    'Owner countersignature is required before approval.'
$$;

commit;

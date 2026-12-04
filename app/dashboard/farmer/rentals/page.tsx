import { connection } from "next/server";

import { Suspense } from "react";
import { CalendarCheck } from "lucide-react";
import DashboardLayout from "@/components/DashboardLayout";
import PageHeader, { MiniStat } from "@/components/PageHeader";
import { T } from "@/lib/i18n";
import { PageSkeleton } from "@/components/Skeleton";
import { requireRole } from "@/lib/auth/require-role";
import { createClient } from "@/lib/supabase/server";
import RentalsList from "./RentalsList";

async function FarmerRentalsContent() {
  await connection();
  const profile = await requireRole("farmer");
  const supabase = await createClient();

  const { data, error } = await supabase
    .from("reservations")
    .select(`
      id, status, start_date, end_date, rental_days, owner_response_note,
      daily_rate, estimated_total, start_time, end_time,
      agreement_version, agreement_accepted_at,
      equipment!reservations_equipment_id_fkey(id, name, location, owner_id)
    `)
    .eq("renter_id", profile.id)
    .order("created_at", { ascending: false });

  if (error) throw error;

  // Supabase may infer a many-to-one embedded relation as an object rather
  // than an array. Normalize both shapes before reading equipment fields.
  const equipmentFor = (reservation: NonNullable<typeof data>[number]) => {
    const relation = reservation.equipment;
    return Array.isArray(relation) ? relation[0] ?? null : relation;
  };

  const ownerIds = [...new Set((data ?? [])
    .map((r) => equipmentFor(r)?.owner_id)
    .filter((id): id is string => Boolean(id)))];
  const ownerProfiles = await Promise.all(ownerIds.map(async (ownerId) => {
    // The RPC only returns contact fields when the signed-in farmer is allowed
    // to see this owner's details for an approved rental.
    const { data: rows } = await supabase.rpc("get_public_owner_profile", { p_owner_id: ownerId });
    const owner = (Array.isArray(rows) ? rows[0] : rows) as {
      full_name?: string | null;
      email?: string | null;
      phone?: string | null;
    } | null;
    return [ownerId, {
      name: owner?.full_name ?? "Equipment Owner",
      email: owner?.email ?? null,
      phone: owner?.phone ?? null,
    }] as const;
  }));
  const ownerById = new Map(ownerProfiles);

  const rentals = (data ?? []).map((r) => {
    const equipment = equipmentFor(r);
    const ownerId = equipment?.owner_id ?? "";
    const owner = ownerById.get(ownerId);
    return {
    startTime: r.start_time,
    endTime: r.end_time,
    agreementVersion: r.agreement_version,
    agreementAcceptedAt: r.agreement_accepted_at,
    id: r.id,
    status: r.status.toLowerCase(),
    startDate: r.start_date,
    endDate: r.end_date,
    days: r.rental_days,
    rate: Number(r.daily_rate),
    total: Number(r.estimated_total),
    equipmentId: equipment?.id ?? "",
    ownerId,
    ownerName: owner?.name ?? "Equipment Owner",
    ownerEmail: owner?.email ?? null,
    ownerPhone: owner?.phone ?? null,
    name: equipment?.name ?? "Equipment",
    place: equipment?.location ?? "Location unavailable",
    rejectionReason: r.owner_response_note ?? "",
  };
  });

  const count = (status: string) =>
    rentals.filter((r) => r.status === status).length;

  return (
    <DashboardLayout role="farmer" userName={profile.full_name ?? "Farmer"}>
      <PageHeader icon={CalendarCheck} title={<T k="My Rentals" />} subtitle={<T k="Track the equipment you requested and rented." />} />

      <div className="mb-6 grid gap-4 sm:grid-cols-3">
        <MiniStat label={<T k="Waiting for owner" />} value={count("pending")} tone="amber" />
        <MiniStat label={<T k="Approved" />} value={count("approved")} />
        <MiniStat label={<T k="Completed" />} value={count("completed")} tone="gray" />
      </div>

      <RentalsList rentals={rentals} />
    </DashboardLayout>
  );
}

export default function FarmerRentalsPage() {
  return (
    <Suspense fallback={<PageSkeleton role="farmer" stats={3} />}>
      <FarmerRentalsContent />
    </Suspense>
  );
}



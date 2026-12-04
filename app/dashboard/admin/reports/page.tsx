
import { Suspense } from "react";
import { connection } from "next/server";
import {
  BarChart3,
  CalendarCheck,
  CheckCircle2,
  Clock,
  Wallet,
} from "lucide-react";

import DashboardLayout from "@/components/DashboardLayout";
import PageHeader from "@/components/PageHeader";
import { StatCard } from "@/components/DashboardCard";
import { PageSkeleton } from "@/components/Skeleton";
import { requireRole } from "@/lib/auth/require-role";
import { createClient } from "@/lib/supabase/server";
import RentalReportList, {
  type RentalReportRow,
} from "./RentalReportList";

async function AdminReportsContent() {
  await connection();

  const profile = await requireRole("admin");
  const supabase = await createClient();

  const { data: reservations, error } = await supabase
    .from("reservations")
    .select(`
      id,
      status,
      start_date,
      end_date,
      start_time,
      end_time,
      rental_days,
      estimated_total,
      renter_id,
      equipment_id,
      created_at
    `)
    .order("created_at", { ascending: false });

  if (error) throw error;

  const list = reservations ?? [];

  const equipmentIds = [
    ...new Set(list.map((r) => r.equipment_id)),
  ];

  const equipmentResult = equipmentIds.length
    ? await supabase
        .from("equipment")
        .select("id, name, owner_id")
        .in("id", equipmentIds)
    : {
        data: [] as {
          id: string;
          name: string;
          owner_id: string;
        }[],
        error: null,
      };

  if (equipmentResult.error) {
    throw equipmentResult.error;
  }

  const equipmentRows = equipmentResult.data ?? [];

  const equipmentMap = new Map(
    equipmentRows.map((e) => [e.id, e])
  );

  const personIds = [
    ...new Set([
      ...list.map((r) => r.renter_id),
      ...equipmentRows.map((e) => e.owner_id),
    ]),
  ];

  const peopleResult = personIds.length
    ? await supabase
        .from("profiles")
        .select("id, full_name")
        .in("id", personIds)
    : {
        data: [] as {
          id: string;
          full_name: string | null;
        }[],
        error: null,
      };

  if (peopleResult.error) {
    throw peopleResult.error;
  }

  const nameMap = new Map(
    (peopleResult.data ?? []).map((p) => [
      p.id,
      p.full_name?.trim() || "Unknown",
    ])
  );

  const rows: RentalReportRow[] = list.map((r) => {
    const equipment = equipmentMap.get(r.equipment_id);

    return {
      id: r.id,
      equipment: equipment?.name ?? "Equipment unavailable",
      renter: nameMap.get(r.renter_id) ?? "Unknown",
      owner: equipment
        ? nameMap.get(equipment.owner_id) ?? "Unknown"
        : "Unknown",
      startDate: r.start_date,
      endDate: r.end_date,
      startTime: r.start_time,
      endTime: r.end_time,
      days: r.rental_days,
      total: Number(r.estimated_total ?? 0),
      status: r.status.toLowerCase(),
    };
  });

  const pending = rows.filter(
    (r) => r.status === "pending"
  ).length;

  const ongoing = rows.filter(
    (r) => r.status === "ongoing"
  ).length;

  const completedValue = rows
    .filter((r) => r.status === "completed")
    .reduce((sum, r) => sum + r.total, 0);

  return (
    <DashboardLayout
      role="admin"
      userName={profile.full_name?.trim() || "Administrator"}
    >
      <PageHeader
        icon={BarChart3}
        title="Rental Reports"
        subtitle="Review rental records, schedules, statuses, and completed rental values."
      />

      <div className="mb-6 grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <StatCard
          label="Total Rentals"
          value={rows.length}
          icon={<CalendarCheck size={20} />}
        />

        <StatCard
          label="Waiting for Owner"
          value={pending}
          icon={<Clock size={20} />}
          tone="amber"
        />

        <StatCard
          label="Active Rentals"
          value={ongoing}
          icon={<CheckCircle2 size={20} />}
          tone="blue"
        />

        <StatCard
          label="Completed Rental Value"
          value={`₱${completedValue.toLocaleString("en-PH", {
            maximumFractionDigits: 2,
          })}`}
          icon={<Wallet size={20} />}
          tone="purple"
        />
      </div>

      <div className="mb-6 rounded-xl border border-green-200 bg-green-50 p-4">
        <p className="text-sm text-green-800">
          Completed rental value represents the recorded
          estimated total of completed reservations.
          Agrent does not process or verify cash payments.
        </p>
      </div>

      <RentalReportList rows={rows} />
    </DashboardLayout>
  );
}

export default function AdminReportsPage() {
  return (
    <Suspense
      fallback={
        <PageSkeleton role="admin" stats={4} rows={5} />
      }
    >
      <AdminReportsContent />
    </Suspense>
  );
}

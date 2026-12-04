
import { Suspense } from "react";
import { connection } from "next/server";
import {
  Activity,
  CalendarClock,
  CheckCircle2,
  ClipboardList,
  AlertTriangle,
} from "lucide-react";

import DashboardLayout from "@/components/DashboardLayout";
import PageHeader from "@/components/PageHeader";
import { StatCard } from "@/components/DashboardCard";
import { PageSkeleton } from "@/components/Skeleton";
import { requireRole } from "@/lib/auth/require-role";
import { createClient } from "@/lib/supabase/server";
import { classifyRental } from "@/lib/admin/rental-monitoring";
import RentalMonitoringList, {
  type MonitorRow,
} from "./RentalMonitoringList";

async function AdminRentalMonitoringContent() {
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
      estimated_total,
      renter_id,
      equipment_id,
      created_at
    `)
    .in("status", ["pending", "approved", "ongoing"])
    .order("start_date", { ascending: true })
    .order("start_time", { ascending: true });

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

  const now = Date.now();

  const rows: MonitorRow[] = list.map((r) => {
    const equipment = equipmentMap.get(r.equipment_id);
    const status = r.status.toLowerCase();

    const monitoring = classifyRental(
      {
        status,
        startDate: r.start_date,
        endDate: r.end_date,
        startTime: r.start_time,
        endTime: r.end_time,
        createdAt: r.created_at,
      },
      now
    );

    return {
      id: r.id,
      equipment: equipment?.name ?? "Equipment",
      farmer: nameMap.get(r.renter_id) ?? "Unknown",
      owner: equipment
        ? nameMap.get(equipment.owner_id) ?? "Unknown"
        : "Unknown",
      startDate: r.start_date,
      endDate: r.end_date,
      startTime: r.start_time,
      endTime: r.end_time,
      total: Number(r.estimated_total ?? 0),
      status,
      ...monitoring,
    };
  });

  const urgency = (row: MonitorRow) => {
    switch (row.note.kind) {
      case "overdue":
        return 3000 + row.note.n;
      case "pickupOverdue":
        return 2000 + row.note.n;
      case "startPassed":
        return 1500;
      case "waiting":
        return 1000 + row.note.n;
      default:
        return 0;
    }
  };

  rows.sort((a, b) => urgency(b) - urgency(a));

  const attention = rows.filter((r) => r.attention).length;
  const active = rows.filter((r) => r.active).length;
  const upcoming = rows.filter((r) => r.upcoming).length;

  return (
    <DashboardLayout
      role="admin"
      userName={profile.full_name?.trim() || "Administrator"}
    >
      <PageHeader
        icon={Activity}
        title="Rental Monitoring"
        subtitle="Monitor rental activity, upcoming pickups, and overdue returns."
      />

      <div className="mb-6 grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <StatCard
          label="Needs Attention"
          value={attention}
          icon={<AlertTriangle size={20} />}
          tone="amber"
        />

        <StatCard
          label="Active Now"
          value={active}
          icon={<CheckCircle2 size={20} />}
          tone="green"
        />

        <StatCard
          label="Starting Soon"
          value={upcoming}
          icon={<CalendarClock size={20} />}
          tone="blue"
        />

        <StatCard
          label="Live Rentals"
          value={rows.length}
          icon={<ClipboardList size={20} />}
          tone="purple"
        />
      </div>

      <RentalMonitoringList rows={rows} />
    </DashboardLayout>
  );
}

export default function AdminRentalMonitoringPage() {
  return (
    <Suspense
      fallback={
        <PageSkeleton role="admin" stats={4} rows={5} />
      }
    >
      <AdminRentalMonitoringContent />
    </Suspense>
  );
}

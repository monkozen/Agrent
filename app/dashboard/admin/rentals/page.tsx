import { Suspense } from "react";
import { connection } from "next/server";
import { Activity, CalendarClock, CheckCircle2, ClipboardList, AlertTriangle } from "lucide-react";
import DashboardLayout from "@/components/DashboardLayout";
import PageHeader from "@/components/PageHeader";
import { StatCard } from "@/components/DashboardCard";
import { PageSkeleton } from "@/components/Skeleton";
import { T } from "@/lib/i18n";
import { requireRole } from "@/lib/auth/require-role";
import { createClient } from "@/lib/supabase/server";
import RentalMonitoringList, { type MonitorRow, type MonitorNote } from "./RentalMonitoringList";

const DAY = 86_400_000;
const STALE_AFTER_DAYS = 2; // pending request with no owner answer
const SOON_WITHIN_DAYS = 7; // "starting soon" window

// Whole days between two YYYY-MM-DD strings (a - b).
const diffDays = (a: string, b: string) =>
  Math.round((new Date(a + "T00:00:00").getTime() - new Date(b + "T00:00:00").getTime()) / DAY);

async function AdminRentalMonitoringContent() {
  await connection();
  const profile = await requireRole("admin");
  const supabase = await createClient();

  // Today's date in the Philippines, so "overdue" flips at local midnight.
  const today = new Date().toLocaleDateString("en-CA", { timeZone: "Asia/Manila" });

  // Only rentals that are still live. Finished ones belong in Rental Reports.
  const { data: reservations, error } = await supabase
    .from("reservations")
    .select("id, status, start_date, end_date, estimated_total, renter_id, equipment_id, created_at")
    .in("status", ["pending", "approved", "ongoing"])
    .order("start_date", { ascending: true });

  if (error) throw error;
  const list = reservations ?? [];

  const equipmentIds = [...new Set(list.map((r) => r.equipment_id))];
  const { data: equipmentRows } = equipmentIds.length
    ? await supabase.from("equipment").select("id, name, owner_id").in("id", equipmentIds)
    : { data: [] as { id: string; name: string; owner_id: string }[] };
  const equipmentMap = new Map((equipmentRows ?? []).map((e) => [e.id, e]));

  const personIds = [
    ...new Set([...list.map((r) => r.renter_id), ...(equipmentRows ?? []).map((e) => e.owner_id)]),
  ];
  const { data: people } = personIds.length
    ? await supabase.from("profiles").select("id, full_name").in("id", personIds)
    : { data: [] as { id: string; full_name: string | null }[] };
  const nameMap = new Map((people ?? []).map((p) => [p.id, p.full_name?.trim() || "Unknown"]));

  const rows: MonitorRow[] = list.map((r) => {
    const status = (r.status ?? "pending").toLowerCase();
    const equipment = equipmentMap.get(r.equipment_id);
    const start: string | null = r.start_date;
    const end: string | null = r.end_date;

    const untilStart = start ? diffDays(start, today) : 0;
    const untilEnd = end ? diffDays(end, today) : 0;
    const waited = Math.floor((Date.now() - new Date(r.created_at).getTime()) / DAY);

    const inProgress = status === "approved" || status === "ongoing";
    const overdue = inProgress && !!end && untilEnd < 0;
    const startPassed = status === "pending" && !!start && untilStart < 0;
    const stale = status === "pending" && (waited >= STALE_AFTER_DAYS || startPassed);
    const active =
      !overdue && (status === "ongoing" || (status === "approved" && !!start && untilStart <= 0));
    const upcoming = status === "approved" && untilStart > 0 && untilStart <= SOON_WITHIN_DAYS;

    let note: MonitorNote;
    if (overdue) note = { kind: "overdue", n: -untilEnd };
    else if (stale) note = startPassed ? { kind: "startPassed", n: 0 } : { kind: "waiting", n: waited };
    else if (active) note = untilEnd === 0 ? { kind: "endsToday", n: 0 } : { kind: "endsIn", n: untilEnd };
    else if (status === "approved") note = untilStart === 0 ? { kind: "startsToday", n: 0 } : { kind: "startsIn", n: untilStart };
    else note = { kind: "awaiting", n: 0 };

    return {
      id: r.id,
      equipment: equipment?.name ?? "Equipment",
      farmer: nameMap.get(r.renter_id) ?? "Unknown",
      owner: equipment ? nameMap.get(equipment.owner_id) ?? "Unknown" : "Unknown",
      startDate: start,
      endDate: end,
      total: Number(r.estimated_total ?? 0),
      status,
      attention: overdue || stale,
      active,
      upcoming,
      note,
    };
  });

  // Most urgent first: longest overdue, then longest-waiting requests, then soonest start.
  const urgency = (r: MonitorRow) =>
    r.note.kind === "overdue" ? 2_000 + r.note.n : r.note.kind === "waiting" ? 1_000 + r.note.n : r.attention ? 1_000 : 0;
  rows.sort((a, b) => urgency(b) - urgency(a));

  const attention = rows.filter((r) => r.attention).length;
  const activeNow = rows.filter((r) => r.active).length;
  const startingSoon = rows.filter((r) => r.upcoming).length;

  return (
    <DashboardLayout role="admin" userName={profile.full_name?.trim() || "Administrator"}>
      <PageHeader
        icon={Activity}
        title={<T k="Rental Monitoring" />}
        subtitle={<T k="Keep an eye on rentals that are still in progress." />}
      />

      <div className="mb-6 grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <StatCard label={<T k="Needs attention" />} value={attention} icon={<AlertTriangle size={20} />} tone="amber" />
        <StatCard label={<T k="Active now" />} value={activeNow} icon={<CheckCircle2 size={20} />} tone="green" />
        <StatCard label={<T k="Starting soon" />} value={startingSoon} icon={<CalendarClock size={20} />} tone="blue" />
        <StatCard label={<T k="Live rentals" />} value={rows.length} icon={<ClipboardList size={20} />} tone="purple" />
      </div>

      <RentalMonitoringList rows={rows} />
    </DashboardLayout>
  );
}

export default function AdminRentalMonitoringPage() {
  return (
    <Suspense fallback={<PageSkeleton role="admin" stats={4} rows={5} />}>
      <AdminRentalMonitoringContent />
    </Suspense>
  );
}

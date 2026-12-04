import { Suspense } from "react";
import { connection } from "next/server";
import { BarChart3, CalendarCheck, CheckCircle2, Clock, Wallet } from "lucide-react";
import DashboardLayout from "@/components/DashboardLayout";
import PageHeader from "@/components/PageHeader";
import { StatCard } from "@/components/DashboardCard";
import { PageSkeleton } from "@/components/Skeleton";
import { T } from "@/lib/i18n";
import { requireRole } from "@/lib/auth/require-role";
import { createClient } from "@/lib/supabase/server";
import RentalReportList, { type RentalReportRow } from "./RentalReportList";

async function AdminReportsContent() {
  await connection();
  const profile = await requireRole("admin");
  const supabase = await createClient();

  const { data: reservations, error } = await supabase
    .from("reservations")
    .select("id, status, start_date, end_date, rental_days, estimated_total, renter_id, equipment_id, created_at")
    .order("created_at", { ascending: false });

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

  const rows: RentalReportRow[] = list.map((r) => {
    const equipment = equipmentMap.get(r.equipment_id);
    return {
      id: r.id,
      equipment: equipment?.name ?? "Equipment",
      farmer: nameMap.get(r.renter_id) ?? "Unknown",
      owner: equipment ? nameMap.get(equipment.owner_id) ?? "Unknown" : "Unknown",
      startDate: r.start_date,
      endDate: r.end_date,
      days: r.rental_days,
      total: Number(r.estimated_total ?? 0),
      status: (r.status ?? "pending").toLowerCase(),
    };
  });

  const count = (...s: string[]) => rows.filter((r) => s.includes(r.status)).length;
  const completedValue = rows.filter((r) => r.status === "completed").reduce((sum, r) => sum + r.total, 0);

  return (
    <DashboardLayout role="admin" userName={profile.full_name?.trim() || "Administrator"}>
      <PageHeader icon={BarChart3} title={<T k="Rental Reports" />} subtitle={<T k="All rentals on the platform." />} />

      <div className="mb-6 grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <StatCard label={<T k="Total rentals" />} value={rows.length} icon={<CalendarCheck size={20} />} />
        <StatCard label={<T k="Waiting for owner" />} value={count("pending")} icon={<Clock size={20} />} tone="amber" />
        <StatCard label={<T k="Active rentals" />} value={count("approved", "ongoing")} icon={<CheckCircle2 size={20} />} tone="blue" />
        <StatCard label={<T k="Completed value" />} value={`₱${completedValue.toLocaleString("en-PH", { maximumFractionDigits: 2 })}`} icon={<Wallet size={20} />} tone="purple" />
      </div>

      <RentalReportList rows={rows} />
    </DashboardLayout>
  );
}

export default function AdminReportsPage() {
  return (
    <Suspense fallback={<PageSkeleton role="admin" stats={4} rows={5} />}>
      <AdminReportsContent />
    </Suspense>
  );
}

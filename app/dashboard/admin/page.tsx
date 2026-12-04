
import { Suspense } from "react";
import { connection } from "next/server";
import Link from "next/link";
import {
  Activity,
  BarChart3,
  CalendarCheck,
  Tractor,
  Users,
  Wallet,
} from "lucide-react";

import DashboardLayout from "@/components/DashboardLayout";
import {
  ActionCard,
  Banner,
  BarChart,
  Panel,
  ProgressRow,
  StatCard,
  StatusBadge,
} from "@/components/DashboardCard";
import { PageSkeleton } from "@/components/Skeleton";
import { requireRole } from "@/lib/auth/require-role";
import { createClient } from "@/lib/supabase/server";

const cardLink =
  "block rounded-2xl transition hover:-translate-y-0.5 hover:shadow-md focus-visible:outline-2 focus-visible:outline-green-700";

const philippineTime = "Asia/Manila";

function formatMoney(amount: number) {
  return `₱${amount.toLocaleString("en-PH", {
    maximumFractionDigits: 2,
  })}`;
}

function formatDate(date: string | null) {
  if (!date) return "Date unavailable";

  return new Date(date).toLocaleDateString("en-PH", {
    month: "short",
    day: "numeric",
    year: "numeric",
    timeZone: philippineTime,
  });
}

function getMonthKey(date: Date) {
  const parts = new Intl.DateTimeFormat("en-PH", {
    timeZone: philippineTime,
    year: "numeric",
    month: "2-digit",
  }).formatToParts(date);

  const year = parts.find(
    (part) => part.type === "year"
  )?.value;

  const month = parts.find(
    (part) => part.type === "month"
  )?.value;

  return `${year}-${month}`;
}

async function AdminDashboardContent() {
  await connection();

  const profile = await requireRole("admin");
  const supabase = await createClient();

  const [
    usersResult,
    equipmentResult,
    categoriesResult,
    reservationsResult,
  ] = await Promise.all([
    supabase
      .from("profiles")
      .select("id, full_name, role, account_status, created_at")
      .order("created_at", { ascending: false }),

    supabase
      .from("equipment")
      .select(`
        id,
        name,
        category_id,
        rental_price,
        pricing_unit,
        status,
        created_at
      `)
      .order("created_at", { ascending: false }),

    supabase
      .from("equipment_categories")
      .select("id, name"),

    supabase
      .from("reservations")
      .select("id, status, estimated_total, created_at"),
  ]);

  if (usersResult.error) throw usersResult.error;
  if (equipmentResult.error) throw equipmentResult.error;
  if (categoriesResult.error) throw categoriesResult.error;
  if (reservationsResult.error) throw reservationsResult.error;

  const users = usersResult.data ?? [];
  const equipment = equipmentResult.data ?? [];
  const categories = categoriesResult.data ?? [];
  const reservations = reservationsResult.data ?? [];

  const countStatus = (status: string) =>
    reservations.filter(
      (r) => r.status.toLowerCase() === status
    ).length;

  const pending = countStatus("pending");
  const approved = countStatus("approved");
  const ongoing = countStatus("ongoing");
  const completed = countStatus("completed");
  const rejected = countStatus("rejected");
  const cancelled = countStatus("cancelled");

  const liveRentals = pending + approved + ongoing;

  const completedValue = reservations
    .filter((r) => r.status.toLowerCase() === "completed")
    .reduce(
      (sum, r) => sum + Number(r.estimated_total ?? 0),
      0
    );

  const rentalStatuses = [
    { label: "Pending", count: pending },
    { label: "Approved", count: approved },
    { label: "Ongoing", count: ongoing },
    { label: "Completed", count: completed },
    { label: "Rejected", count: rejected },
    { label: "Cancelled", count: cancelled },
  ];

  const categoryMap = new Map(
    categories.map((category) => [
      category.id,
      category.name,
    ])
  );

  const categoryCounts = new Map<string, number>();

  for (const item of equipment) {
    const category =
      categoryMap.get(item.category_id) ?? "Uncategorized";

    categoryCounts.set(
      category,
      (categoryCounts.get(category) ?? 0) + 1
    );
  }

  const categoryData = [...categoryCounts.entries()]
    .map(([label, count]) => ({
      label,
      percent:
        equipment.length > 0
          ? Math.round((count / equipment.length) * 100)
          : 0,
    }))
    .sort((a, b) => b.percent - a.percent);

  const now = new Date();
  const [currentYear, currentMonth] =
    getMonthKey(now).split("-").map(Number);

  const monthlyCounts = new Map<string, number>();

  for (const rental of reservations) {
    if (!rental.created_at) continue;

    const date = new Date(rental.created_at);

    if (!Number.isFinite(date.getTime())) continue;

    const key = getMonthKey(date);

    monthlyCounts.set(
      key,
      (monthlyCounts.get(key) ?? 0) + 1
    );
  }

  const monthlyData = Array.from(
    { length: 6 },
    (_, index) => {
      const date = new Date(
        Date.UTC(
          currentYear,
          currentMonth - 1 - 5 + index,
          1
        )
      );

      const key = getMonthKey(date);

      return {
        label: date.toLocaleDateString("en-PH", {
          month: "short",
          timeZone: philippineTime,
        }),
        value: monthlyCounts.get(key) ?? 0,
      };
    }
  );

  return (
    <DashboardLayout
      role="admin"
      userName={profile.full_name?.trim() || "Administrator"}
    >
      <div className="space-y-6">
        <Banner
          title="System Overview"
          subtitle="Monitor users, equipment listings, and rental activity across Agrent."
        />

        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
          <Link
            href="/dashboard/admin/users"
            className={cardLink}
          >
            <StatCard
              label="Total Users"
              value={users.length}
              icon={<Users size={20} />}
            />
          </Link>

          <Link
            href="/dashboard/admin/listings"
            className={cardLink}
          >
            <StatCard
              label="Equipment Listings"
              value={equipment.length}
              icon={<Tractor size={20} />}
              tone="blue"
            />
          </Link>

          <Link
            href="/dashboard/admin/reports"
            className={cardLink}
          >
            <StatCard
              label="Total Rentals"
              value={reservations.length}
              icon={<CalendarCheck size={20} />}
              tone="amber"
            />
          </Link>

          <Link
            href="/dashboard/admin/reports"
            className={cardLink}
          >
            <StatCard
              label="Completed Rental Value"
              value={formatMoney(completedValue)}
              icon={<Wallet size={20} />}
              tone="purple"
            />
          </Link>
        </div>

        <div className="grid gap-4 sm:grid-cols-2">
          <ActionCard
            href="/dashboard/admin/rentals"
            icon={<Activity size={28} />}
            title="Rental Monitoring"
            hint={`Monitor ${liveRentals} live rentals, upcoming pickups, and overdue returns.`}
          />

          <ActionCard
            href="/dashboard/admin/reports"
            icon={<BarChart3 size={28} />}
            title="Rental Reports"
            hint={`Review all ${reservations.length} rental records and their statuses.`}
          />
        </div>

        <div className="grid gap-6 lg:grid-cols-3">
          <div className="lg:col-span-2">
            <Panel
              title="Rental Requests per Month"
              href="/dashboard/admin/reports"
            >
              <BarChart data={monthlyData} />

              <p className="px-5 pb-4 text-xs text-gray-500">
                Requests created during the last six calendar
                months, using Philippine Standard Time.
              </p>
            </Panel>
          </div>

          <Panel
            title="Listings by Category"
            href="/dashboard/admin/listings"
          >
            <div className="py-2">
              {categoryData.length === 0 ? (
                <p className="px-5 py-4 text-sm text-gray-500">
                  No equipment listings yet.
                </p>
              ) : (
                categoryData.map((category) => (
                  <ProgressRow
                    key={category.label}
                    {...category}
                  />
                ))
              )}
            </div>
          </Panel>
        </div>

        <Panel
          title="Rental Status Overview"
          href="/dashboard/admin/reports"
        >
          <div className="grid gap-4 p-5 sm:grid-cols-2 lg:grid-cols-3">
            {rentalStatuses.map((status) => (
              <div
                key={status.label}
                className="flex items-center justify-between gap-3 rounded-xl border border-gray-200 bg-gray-50 p-4"
              >
                <StatusBadge status={status.label} />

                <span className="text-xl font-bold text-gray-900">
                  {status.count}
                </span>
              </div>
            ))}
          </div>

          <p className="px-5 py-4 text-xs text-gray-500">
            Pending, approved, and ongoing reservations are
            considered live rentals. Only ongoing reservations
            are considered active.
          </p>
        </Panel>

        <div className="grid gap-6 lg:grid-cols-2">
          <Panel
            title="Recent Users"
            href="/dashboard/admin/users"
          >
            {users.length === 0 ? (
              <p className="px-5 py-4 text-sm text-gray-500">
                No users found.
              </p>
            ) : (
              users.slice(0, 5).map((user) => (
                <div
                  key={user.id}
                  className="flex items-center gap-3 px-5 py-3.5"
                >
                  <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-green-100 text-sm font-semibold text-green-800">
                    {user.full_name?.charAt(0).toUpperCase() || "U"}
                  </span>

                  <div className="min-w-0 flex-1">
                    <p className="truncate text-sm font-medium text-gray-900">
                      {user.full_name || "Unknown user"}
                    </p>

                    <p className="text-xs capitalize text-gray-500">
                      {user.role}
                    </p>
                  </div>

                  <p className="hidden text-xs text-gray-500 sm:block">
                    {formatDate(user.created_at)}
                  </p>

                  <StatusBadge
                    status={user.account_status ?? "Unknown"}
                  />
                </div>
              ))
            )}
          </Panel>

          <Panel
            title="Recent Listings"
            href="/dashboard/admin/listings"
          >
            {equipment.length === 0 ? (
              <p className="px-5 py-4 text-sm text-gray-500">
                No equipment listings yet.
              </p>
            ) : (
              equipment.slice(0, 5).map((item) => (
                <Link
                  key={item.id}
                  href={`/dashboard/admin/listings/${item.id}`}
                  className="flex items-center gap-3 px-5 py-3.5 transition hover:bg-green-50"
                >
                  <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-lg bg-gray-100 text-gray-500">
                    <Tractor size={20} />
                  </div>

                  <div className="min-w-0 flex-1">
                    <p className="truncate text-sm font-medium text-gray-900">
                      {item.name}
                    </p>

                    <p className="text-xs text-gray-500">
                      {categoryMap.get(item.category_id) ??
                        "Uncategorized"}
                    </p>
                  </div>

                  <div className="space-y-1 text-right">
                    <p className="text-sm font-semibold text-gray-800">
                      {formatMoney(Number(item.rental_price))}
                      <span className="text-xs text-gray-500">
                        /{item.pricing_unit}
                      </span>
                    </p>

                    <StatusBadge status={item.status} />
                  </div>
                </Link>
              ))
            )}
          </Panel>
        </div>

        <div className="rounded-xl border border-green-200 bg-green-50 p-4">
          <p className="text-sm text-green-800">
            Completed rental value represents the recorded
            estimated total of completed reservations.
            Agrent does not process or verify cash payments.
          </p>
        </div>
      </div>
    </DashboardLayout>
  );
}

export default function AdminDashboard() {
  return (
    <Suspense
      fallback={
        <PageSkeleton role="admin" stats={4} />
      }
    >
      <AdminDashboardContent />
    </Suspense>
  );
}

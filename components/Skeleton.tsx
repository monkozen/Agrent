import DashboardLayout, { type Role } from "@/components/DashboardLayout";
import Navbar from "@/components/Navbar";
import { T } from "@/lib/i18n";

/* Loading placeholders. Use them as <Suspense fallback={...}> or while data is loading. */

export function Skeleton({ className = "" }: { className?: string }) {
  return <div aria-hidden="true" className={`animate-pulse rounded-lg bg-green-100/80 ${className}`} />;
}

export function HeaderSkeleton() {
  return (
    <div aria-busy="true" className="mb-6 flex items-center gap-4 rounded-2xl border border-gray-200 bg-white p-5">
      <span role="status" className="sr-only"><T k="Loading..." /></span>
      <Skeleton className="h-14 w-14 rounded-2xl" />
      <div className="flex-1 space-y-2"><Skeleton className="h-6 w-48" /><Skeleton className="h-4 w-72 max-w-full" /></div>
    </div>
  );
}

export function StatsSkeleton({ count = 3 }: { count?: number }) {
  return (
    <div className="mb-6 grid gap-4 sm:grid-cols-3 lg:grid-cols-4">
      {Array.from({ length: count }).map((_, i) => <Skeleton key={i} className="h-24 rounded-2xl" />)}
    </div>
  );
}

export function ListSkeleton({ rows = 3 }: { rows?: number }) {
  return (
    <div className="space-y-4">
      {Array.from({ length: rows }).map((_, i) => (
        <div key={i} className="flex items-center gap-5 rounded-xl border border-gray-200 bg-white p-5">
          <Skeleton className="h-16 w-20 shrink-0" />
          <div className="flex-1 space-y-2"><Skeleton className="h-5 w-1/2" /><Skeleton className="h-4 w-1/3" /><Skeleton className="h-4 w-2/3" /></div>
        </div>
      ))}
    </div>
  );
}

export function CardGridSkeleton({ count = 6 }: { count?: number }) {
  return (
    <div className="grid gap-5 sm:grid-cols-2 xl:grid-cols-3">
      {Array.from({ length: count }).map((_, i) => (
        <div key={i} className="overflow-hidden rounded-xl border border-gray-200 bg-white">
          <Skeleton className="h-40 rounded-none" />
          <div className="space-y-2 p-5"><Skeleton className="h-5 w-2/3" /><Skeleton className="h-4 w-1/3" /><Skeleton className="h-7 w-1/2" /></div>
        </div>
      ))}
    </div>
  );
}

/* Whole dashboard page: sidebar stays in place, so the layout does not jump. */
export function PageSkeleton({ role, stats = 3, rows = 3, cards = 0 }: { role: Role; stats?: number; rows?: number; cards?: number }) {
  return (
    <DashboardLayout role={role}>
      <HeaderSkeleton />
      {stats > 0 && <StatsSkeleton count={stats} />}
      {cards > 0 ? <CardGridSkeleton count={cards} /> : <ListSkeleton rows={rows} />}
    </DashboardLayout>
  );
}

/* Public pages (top bar instead of sidebar). */
export function PublicPageSkeleton({ variant = "grid" }: { variant?: "grid" | "detail" }) {
  return (
    <div className="min-h-screen">
      <Navbar />
      <div aria-busy="true" className="mx-auto max-w-6xl space-y-6 px-4 py-8">
        <span role="status" className="sr-only"><T k="Loading..." /></span>
        <Skeleton className="h-8 w-56" />
        {variant === "grid" ? (
          <CardGridSkeleton count={6} />
        ) : (
          <>
            <Skeleton className="h-72 rounded-2xl" />
            <Skeleton className="h-24 rounded-2xl" />
            <Skeleton className="h-56 rounded-2xl" />
          </>
        )}
      </div>
    </div>
  );
}

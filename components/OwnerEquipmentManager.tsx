"use client";

import { useMemo, useState } from "react";
import Link from "next/link";
import Image from "next/image";
import { Plus, Search, Tractor } from "lucide-react";
import PageHeader, { MiniStat } from "@/components/PageHeader";
import { useLang, T } from "@/lib/i18n";

export type OwnerEquipmentItem = {
  id: string;
  name: string;
  brand: string;
  model: string;
  category: string;
  price: number;
  unit: string;
  status: string;
  created: string;
  rejectionReason: string | null;
  imageUrl: string | null;
};

const statusStyles: Record<string, string> = {
  available: "bg-green-100 text-green-800",
  pending: "bg-amber-100 text-amber-800",
  rented: "bg-blue-100 text-blue-800",
  reserved: "bg-purple-100 text-purple-800",
  maintenance: "bg-orange-100 text-orange-800",
  unavailable: "bg-gray-100 text-gray-700",
  archived: "bg-gray-100 text-gray-700",
  rejected: "bg-red-100 text-red-800",
};

const formatStatus = (status: string) =>
  status.replace(/_/g, " ").replace(/\b\w/g, (l) => l.toUpperCase());

const field = "rounded-lg border border-gray-300 bg-white px-3 py-2.5 text-sm text-gray-900 outline-none focus:border-green-600";

export default function OwnerEquipmentManager({ items, loadError }: { items: OwnerEquipmentItem[]; loadError: boolean }) {
  const { t } = useLang();
  const [q, setQ] = useState("");
  const [status, setStatus] = useState("all");
  const [category, setCategory] = useState("all");
  const [sort, setSort] = useState("newest");

  const statuses = useMemo(() => Array.from(new Set(items.map((i) => i.status))), [items]);
  const categories = useMemo(() => Array.from(new Set(items.map((i) => i.category))), [items]);

  const shown = useMemo(() => {
    const text = q.trim().toLowerCase();
    return items
      .filter(
        (i) =>
          (!text || [i.name, i.brand, i.model].some((v) => v.toLowerCase().includes(text))) &&
          (status === "all" || i.status === status) &&
          (category === "all" || i.category === category)
      )
      .sort((a, b) =>
        sort === "low" ? a.price - b.price : sort === "high" ? b.price - a.price : b.created.localeCompare(a.created)
      );
  }, [items, q, status, category, sort]);

  const count = (s: string) => items.filter((i) => i.status === s).length;
  const clear = () => { setQ(""); setStatus("all"); setCategory("all"); setSort("newest"); };

  return (
    <>
      <PageHeader icon={Tractor} title={t("My Equipment")} subtitle={t("Manage the equipment you listed for rent.")}>
        <Link href="/dashboard/owner/equipment/new" className="flex items-center gap-2 rounded-lg bg-green-700 px-4 py-2.5 text-sm font-semibold text-white hover:bg-green-800">
          <Plus size={18} /> {t("Add Equipment")}
        </Link>
      </PageHeader>

      <div className="mb-6 grid gap-4 sm:grid-cols-3">
        <MiniStat label={t("Available")} value={count("available")} />
        <MiniStat label={t("Rented out")} value={count("rented")} tone="blue" />
        <MiniStat label={t("Under maintenance")} value={count("maintenance")} tone="amber" />
      </div>

      {loadError ? (
        <div className="rounded-xl border border-red-200 bg-red-50 p-5 text-sm text-red-700">
          {t("Unable to load your equipment. Please refresh the page.")}
        </div>
      ) : items.length === 0 ? (
        <div className="rounded-xl border border-dashed border-gray-300 bg-white p-10 text-center">
          <Tractor className="mx-auto mb-3 text-gray-400" size={36} />
          <h2 className="font-semibold text-gray-900">{t("No equipment listings yet")}</h2>
          <p className="mt-1 text-sm text-gray-500">{t("Add your first equipment listing to get started.")}</p>
          <Link href="/dashboard/owner/equipment/new" className="mt-4 inline-flex items-center gap-2 rounded-lg bg-green-700 px-4 py-2 text-sm font-semibold text-white hover:bg-green-800">
            <Plus size={17} /> {t("Add Equipment")}
          </Link>
        </div>
      ) : (
        <>
          <div className="mb-5 grid gap-3 rounded-2xl border border-gray-200 bg-white p-4 md:grid-cols-[2fr_1fr_1fr_1fr_auto]">
            <div className="relative">
              <Search size={16} className="absolute left-3 top-3.5 text-gray-400" />
              <input value={q} onChange={(e) => setQ(e.target.value)} placeholder={t("Search by name, brand or model")} aria-label={t("Search by name, brand or model")} className={`${field} w-full pl-9`} />
            </div>
            <select value={status} onChange={(e) => setStatus(e.target.value)} aria-label={t("Status")} className={field}>
              <option value="all">{t("All status")}</option>
              {statuses.map((s) => <option key={s} value={s}>{t(formatStatus(s))}</option>)}
            </select>
            <select value={category} onChange={(e) => setCategory(e.target.value)} aria-label={t("Category")} className={field}>
              <option value="all">{t("All categories")}</option>
              {categories.map((c) => <option key={c}>{c}</option>)}
            </select>
            <select value={sort} onChange={(e) => setSort(e.target.value)} aria-label={t("Sort")} className={field}>
              <option value="newest">{t("Newest")}</option>
              <option value="low">{t("Price: low to high")}</option>
              <option value="high">{t("Price: high to low")}</option>
            </select>
            <button onClick={clear} className="rounded-lg border border-gray-300 px-4 py-2.5 text-sm font-semibold text-gray-700 hover:bg-gray-50">{t("Clear")}</button>
          </div>
          <p className="mb-4 text-sm text-gray-500">{shown.length} {t("results")}</p>

          {shown.length === 0 ? (
            <p className="rounded-xl border border-dashed border-gray-300 bg-white p-10 text-center text-sm text-gray-500">{t(t("No equipment matches your search."))}</p>
          ) : (
            <div className="grid gap-5 sm:grid-cols-2 xl:grid-cols-3">
              {shown.map((item) => (
                <Link
                  key={item.id}
                  href={`/dashboard/owner/equipment/${item.id}`}
                  className="block overflow-hidden rounded-xl border border-gray-200 bg-white shadow-sm transition hover:-translate-y-1 hover:shadow-md"
                >
                  <div className="relative h-44 bg-gray-100">
                    {item.imageUrl ? (
                      <Image src={item.imageUrl} alt={item.name} fill unoptimized className="object-cover" sizes="(max-width: 640px) 100vw, (max-width: 1280px) 50vw, 33vw" />
                    ) : (
                      <div className="flex h-full items-center justify-center text-gray-400"><Tractor size={42} /></div>
                    )}
                    <span className={`absolute right-3 top-3 z-10 rounded-full px-2.5 py-1 text-xs font-semibold ${statusStyles[item.status] ?? "bg-gray-100 text-gray-700"}`}>
                      {t(formatStatus(item.status))}
                    </span>
                  </div>
                  <div className="p-5">
                    <h2 className="font-semibold text-gray-900">{item.name}</h2>
                    <p className="text-sm text-gray-500">{item.category}{item.brand ? ` · ${item.brand} ${item.model}` : ""}</p>
                    <p className="mt-3 text-xl font-bold text-green-800">
                      ₱{item.price.toLocaleString("en-PH")}
                      <span className="text-sm font-medium text-gray-500"> / {item.unit}</span>
                    </p>
                    {item.rejectionReason && (
                      <p className="mt-3 rounded-lg bg-red-50 p-3 text-xs text-red-700"><T k="Rejection reason:" /> {item.rejectionReason}</p>
                    )}
                  </div>
                </Link>
              ))}
            </div>
          )}
        </>
      )}
    </>
  );
}

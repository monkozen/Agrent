"use client";

import { useMemo, useState } from "react";
import { Search } from "lucide-react";
import { useLang } from "@/lib/i18n";
import { StatusPill } from "@/components/StatusTimeline";

export type RentalReportRow = {
  id: string;
  equipment: string;
  farmer: string;
  owner: string;
  startDate: string | null;
  endDate: string | null;
  days: number;
  total: number;
  status: string;
};

const tabs = ["all", "pending", "approved", "ongoing", "completed", "rejected", "cancelled"] as const;
const field = "rounded-lg border border-gray-300 bg-white px-3 py-2.5 text-sm text-gray-900 outline-none focus:border-green-600";

const formatDate = (d: string | null) =>
  d ? new Date(d).toLocaleDateString("en-PH", { month: "short", day: "numeric", year: "numeric" }) : "-";

export default function RentalReportList({ rows }: { rows: RentalReportRow[] }) {
  const { t } = useLang();
  const [tab, setTab] = useState<(typeof tabs)[number]>("all");
  const [q, setQ] = useState("");
  const [limit, setLimit] = useState(25);

  const count = (s: (typeof tabs)[number]) => (s === "all" ? rows.length : rows.filter((r) => r.status.toLowerCase() === s).length);

  const shown = useMemo(() => {
    const text = q.trim().toLowerCase();
    return rows.filter(
      (r) =>
        (tab === "all" || r.status.toLowerCase() === tab) &&
        (!text || [r.equipment, r.farmer, r.owner].some((v) => v.toLowerCase().includes(text)))
    );
  }, [rows, tab, q]);

  return (
    <section className="rounded-2xl border border-gray-200 bg-white">
      <div className="space-y-4 border-b border-gray-100 p-5">
        <div className="relative">
          <Search size={16} className="absolute left-3 top-3.5 text-gray-400" />
          <input
            value={q}
            onChange={(e) => { setQ(e.target.value); setLimit(25); }}
            placeholder={t("Search equipment, farmer or owner")}
            aria-label={t("Search equipment, farmer or owner")}
            className={`${field} w-full pl-9`}
          />
        </div>
        <div className="flex flex-wrap gap-2">
          {tabs.map((s) => (
            <button
              key={s}
              type="button"
              onClick={() => { setTab(s); setLimit(25); }}
              className={`rounded-full px-4 py-1.5 text-sm font-medium ${tab === s ? "bg-green-700 text-white" : "border border-gray-300 bg-white text-gray-700 hover:bg-gray-50"}`}
            >
              {t(s === "all" ? "All" : s.charAt(0).toUpperCase() + s.slice(1))} ({count(s)})
            </button>
          ))}
        </div>
      </div>

      {shown.length === 0 ? (
        <p className="p-10 text-center text-sm text-gray-500">{t("No rentals found.")}</p>
      ) : (
        <div className="overflow-x-auto">
          <table className="w-full min-w-[760px] text-left text-sm">
            <thead className="bg-green-50/60 text-gray-600">
              <tr>
                {["Equipment", "Farmer", "Owner", "Dates", "Total", "Status"].map((h) => (
                  <th key={h} className="px-5 py-3 font-semibold">{t(h)}</th>
                ))}
              </tr>
            </thead>
            <tbody className="divide-y divide-gray-100 text-gray-900">
              {shown.slice(0, limit).map((r) => (
                <tr key={r.id}>
                  <td className="px-5 py-4 font-semibold">{r.equipment}</td>
                  <td className="px-5 py-4">{r.farmer}</td>
                  <td className="px-5 py-4">{r.owner}</td>
                  <td className="px-5 py-4">
                    {formatDate(r.startDate)} - {formatDate(r.endDate)}
                    <span className="block text-xs text-gray-500">{r.days} {t("days")}</span>
                  </td>
                  <td className="px-5 py-4 font-semibold text-green-800">₱{r.total.toLocaleString("en-PH", { maximumFractionDigits: 2 })}</td>
                  <td className="px-5 py-4"><StatusPill status={r.status} /></td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}

      {shown.length > limit && (
        <div className="border-t border-gray-100 p-4 text-center">
          <button type="button" onClick={() => setLimit((l) => l + 25)} className="rounded-lg border border-gray-300 px-5 py-2 text-sm font-semibold text-gray-700 hover:bg-gray-50">
            {t("Show more")}
          </button>
        </div>
      )}
    </section>
  );
}

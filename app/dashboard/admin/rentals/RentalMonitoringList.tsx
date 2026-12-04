"use client";

import { useMemo, useState } from "react";
import { Search } from "lucide-react";
import { useLang } from "@/lib/i18n";
import { StatusPill } from "@/components/StatusTimeline";

export type MonitorNote = {
  kind: "overdue" | "waiting" | "startPassed" | "endsToday" | "endsIn" | "startsToday" | "startsIn" | "awaiting";
  n: number;
};

export type MonitorRow = {
  id: string;
  equipment: string;
  farmer: string;
  owner: string;
  startDate: string | null;
  endDate: string | null;
  total: number;
  status: string;
  attention: boolean;
  active: boolean;
  upcoming: boolean;
  note: MonitorNote;
};

const tabs = [
  { key: "attention", label: "Needs attention", test: (r: MonitorRow) => r.attention },
  { key: "active", label: "Active now", test: (r: MonitorRow) => r.active },
  { key: "upcoming", label: "Starting soon", test: (r: MonitorRow) => r.upcoming },
  { key: "all", label: "All live", test: () => true },
] as const;

const empty: Record<(typeof tabs)[number]["key"], string> = {
  attention: "Nothing needs attention right now.",
  active: "No rentals are in progress right now.",
  upcoming: "No rentals are starting soon.",
  all: "No live rentals.",
};

const field = "rounded-lg border border-gray-300 bg-white px-3 py-2.5 text-sm text-gray-900 outline-none focus:border-green-600";

const formatDate = (d: string | null) =>
  d ? new Date(d).toLocaleDateString("en-PH", { month: "short", day: "numeric", year: "numeric" }) : "-";

export default function RentalMonitoringList({ rows }: { rows: MonitorRow[] }) {
  const { t } = useLang();
  const [tab, setTab] = useState<(typeof tabs)[number]["key"]>(
    rows.some((r) => r.attention) ? "attention" : "active"
  );
  const [q, setQ] = useState("");
  const [limit, setLimit] = useState(25);

  const current = tabs.find((x) => x.key === tab)!;

  const shown = useMemo(() => {
    const text = q.trim().toLowerCase();
    return rows.filter(
      (r) => current.test(r) && (!text || [r.equipment, r.farmer, r.owner].some((v) => v.toLowerCase().includes(text)))
    );
  }, [rows, current, q]);

  const unit = (n: number) => t(n === 1 ? "day" : "days");

  const noteText = ({ kind, n }: MonitorNote) => {
    switch (kind) {
      case "overdue": return `${t("Overdue")}: ${n} ${unit(n)}`;
      case "waiting": return `${t("Waiting")}: ${n} ${unit(n)}`;
      case "startPassed": return t("Start date passed");
      case "endsToday": return t("Ends today");
      case "endsIn": return `${t("Ends in")} ${n} ${unit(n)}`;
      case "startsToday": return t("Starts today");
      case "startsIn": return `${t("Starts in")} ${n} ${unit(n)}`;
      default: return t("Awaiting owner");
    }
  };

  const noteStyle = (kind: MonitorNote["kind"]) =>
    kind === "overdue"
      ? "bg-red-100 text-red-800"
      : kind === "waiting" || kind === "startPassed"
        ? "bg-amber-100 text-amber-800"
        : kind === "endsToday" || kind === "endsIn" || kind === "startsToday" || kind === "startsIn"
          ? "bg-sky-100 text-sky-800"
          : "bg-gray-100 text-gray-700";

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
          {tabs.map((x) => (
            <button
              key={x.key}
              type="button"
              onClick={() => { setTab(x.key); setLimit(25); }}
              className={`rounded-full px-4 py-1.5 text-sm font-medium ${tab === x.key ? "bg-green-700 text-white" : "border border-gray-300 bg-white text-gray-700 hover:bg-gray-50"}`}
            >
              {t(x.label)} ({rows.filter(x.test).length})
            </button>
          ))}
        </div>
      </div>

      {shown.length === 0 ? (
        <p className="p-10 text-center text-sm text-gray-500">{t(empty[tab])}</p>
      ) : (
        <div className="overflow-x-auto">
          <table className="w-full min-w-[860px] text-left text-sm">
            <thead className="bg-green-50/60 text-gray-600">
              <tr>
                {["Equipment", "Farmer", "Owner", "Dates", "Status", "Note"].map((h) => (
                  <th key={h} className="px-5 py-3 font-semibold">{t(h)}</th>
                ))}
              </tr>
            </thead>
            <tbody className="divide-y divide-gray-100 text-gray-900">
              {shown.slice(0, limit).map((r) => (
                <tr key={r.id}>
                  <td className="px-5 py-4 font-semibold">
                    {r.equipment}
                    <span className="block text-xs font-normal text-green-800">
                      ₱{r.total.toLocaleString("en-PH", { maximumFractionDigits: 2 })}
                    </span>
                  </td>
                  <td className="px-5 py-4">{r.farmer}</td>
                  <td className="px-5 py-4">{r.owner}</td>
                  <td className="px-5 py-4">{formatDate(r.startDate)} - {formatDate(r.endDate)}</td>
                  <td className="px-5 py-4"><StatusPill status={r.status} /></td>
                  <td className="px-5 py-4">
                    <span className={`inline-block rounded-full px-3 py-1 text-xs font-semibold ${noteStyle(r.note.kind)}`}>
                      {noteText(r.note)}
                    </span>
                  </td>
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

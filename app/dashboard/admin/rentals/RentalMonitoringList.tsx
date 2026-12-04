
"use client";

import { useMemo, useState } from "react";
import { Search } from "lucide-react";
import { StatusBadge } from "@/components/DashboardCard";
import type { MonitoringNote } from "@/lib/admin/rental-monitoring";

export type MonitorNote = MonitoringNote;

export type MonitorRow = {
  id: string;
  equipment: string;
  farmer: string;
  owner: string;
  startDate: string | null;
  endDate: string | null;
  startTime: string | null;
  endTime: string | null;
  total: number;
  status: string;
  attention: boolean;
  active: boolean;
  upcoming: boolean;
  note: MonitorNote;
};

const tabs = [
  {
    key: "attention",
    label: "Needs Attention",
    test: (r: MonitorRow) => r.attention,
  },
  {
    key: "active",
    label: "Active Now",
    test: (r: MonitorRow) => r.active,
  },
  {
    key: "upcoming",
    label: "Starting Soon",
    test: (r: MonitorRow) => r.upcoming,
  },
  {
    key: "all",
    label: "All Live",
    test: () => true,
  },
] as const;

const empty: Record<(typeof tabs)[number]["key"], string> = {
  attention: "Nothing needs attention right now.",
  active: "No rentals are in progress right now.",
  upcoming: "No rentals are starting soon.",
  all: "No live rentals.",
};

function formatSchedule(
  date: string | null,
  time: string | null
) {
  if (!date) return "Not specified";

  const formattedDate = new Date(
    `${date}T00:00:00+08:00`
  ).toLocaleDateString("en-PH", {
    month: "short",
    day: "numeric",
    year: "numeric",
    timeZone: "Asia/Manila",
  });

  if (!time) return formattedDate;

  const formattedTime = new Date(
    `${date}T${time}+08:00`
  ).toLocaleTimeString("en-PH", {
    hour: "numeric",
    minute: "2-digit",
    hour12: true,
    timeZone: "Asia/Manila",
  });

  return `${formattedDate}, ${formattedTime}`;
}

function noteText({ kind, n }: MonitorNote) {
  const unit = n === 1 ? "day" : "days";

  switch (kind) {
    case "overdue":
      return n === 0
        ? "Return overdue today"
        : `Return overdue: ${n} ${unit}`;

    case "pickupOverdue":
      return n === 0
        ? "Pickup overdue today"
        : `Pickup overdue: ${n} ${unit}`;

    case "waiting":
      return `Waiting for owner: ${n} ${unit}`;

    case "startPassed":
      return "Scheduled pickup passed";

    case "endsToday":
      return "Ends today";

    case "endsIn":
      return `Ends in ${n} ${unit}`;

    case "startsToday":
      return "Starts today";

    case "startsIn":
      return `Starts in ${n} ${unit}`;

    default:
      return "Awaiting owner";
  }
}

function noteStyle(kind: MonitorNote["kind"]) {
  if (kind === "overdue" || kind === "pickupOverdue") {
    return "bg-red-100 text-red-800";
  }

  if (kind === "waiting" || kind === "startPassed") {
    return "bg-amber-100 text-amber-800";
  }

  if (
    kind === "endsToday" ||
    kind === "endsIn" ||
    kind === "startsToday" ||
    kind === "startsIn"
  ) {
    return "bg-sky-100 text-sky-800";
  }

  return "bg-gray-100 text-gray-700";
}

export default function RentalMonitoringList({
  rows,
}: {
  rows: MonitorRow[];
}) {
  const [tab, setTab] =
    useState<(typeof tabs)[number]["key"]>(
      rows.some((r) => r.attention)
        ? "attention"
        : "all"
    );

  const [q, setQ] = useState("");
  const [limit, setLimit] = useState(25);

  const current = tabs.find((x) => x.key === tab)!;

  const shown = useMemo(() => {
    const text = q.trim().toLowerCase();

    return rows.filter(
      (r) =>
        current.test(r) &&
        (!text ||
          [r.equipment, r.farmer, r.owner].some((value) =>
            value.toLowerCase().includes(text)
          ))
    );
  }, [rows, current, q]);

  return (
    <section className="rounded-2xl border border-gray-200 bg-white">
      <div className="space-y-4 border-b border-gray-100 p-5">
        <div className="relative">
          <Search
            size={16}
            className="absolute left-3 top-3.5 text-gray-400"
          />

          <input
            value={q}
            onChange={(e) => {
              setQ(e.target.value);
              setLimit(25);
            }}
            placeholder="Search equipment, renter or owner"
            aria-label="Search equipment, renter or owner"
            className="w-full rounded-lg border border-gray-300 bg-white py-2.5 pl-9 pr-3 text-sm text-gray-900 outline-none focus:border-green-600"
          />
        </div>

        <div className="flex flex-wrap gap-2">
          {tabs.map((item) => (
            <button
              key={item.key}
              type="button"
              onClick={() => {
                setTab(item.key);
                setLimit(25);
              }}
              className={`rounded-full px-4 py-1.5 text-sm font-medium ${
                tab === item.key
                  ? "bg-green-700 text-white"
                  : "border border-gray-300 bg-white text-gray-700 hover:bg-gray-50"
              }`}
            >
              {item.label} ({rows.filter(item.test).length})
            </button>
          ))}
        </div>

        <p className="text-xs text-gray-500">
          All schedules use Philippine Standard Time (UTC+8).
          Refresh the page for the latest rental activity.
        </p>
      </div>

      {shown.length === 0 ? (
        <p className="p-10 text-center text-sm text-gray-500">
          {empty[tab]}
        </p>
      ) : (
        <div className="overflow-x-auto">
          <table className="w-full min-w-[1000px] text-left text-sm">
            <thead className="bg-green-50/60 text-gray-600">
              <tr>
                {[
                  "Equipment",
                  "Renter",
                  "Owner",
                  "Schedule",
                  "Status",
                  "Monitoring",
                ].map((heading) => (
                  <th
                    key={heading}
                    className="px-5 py-3 font-semibold"
                  >
                    {heading}
                  </th>
                ))}
              </tr>
            </thead>

            <tbody className="divide-y divide-gray-100 text-gray-900">
              {shown.slice(0, limit).map((r) => (
                <tr key={r.id}>
                  <td className="px-5 py-4 font-semibold">
                    {r.equipment}

                    <span className="block text-xs font-normal text-green-800">
                      ₱{r.total.toLocaleString("en-PH", {
                        maximumFractionDigits: 2,
                      })}
                    </span>
                  </td>

                  <td className="px-5 py-4">
                    {r.farmer}
                  </td>

                  <td className="px-5 py-4">
                    {r.owner}
                  </td>

                  <td className="space-y-2 px-5 py-4">
                    <div>
                      <span className="block text-xs text-gray-500">
                        Pickup
                      </span>

                      {formatSchedule(r.startDate, r.startTime)}
                    </div>

                    <div>
                      <span className="block text-xs text-gray-500">
                        Return
                      </span>

                      {formatSchedule(r.endDate, r.endTime)}
                    </div>
                  </td>

                  <td className="px-5 py-4">
                    <StatusBadge status={r.status} />
                  </td>

                  <td className="px-5 py-4">
                    <span
                      className={`inline-block rounded-full px-3 py-1 text-xs font-semibold ${noteStyle(
                        r.note.kind
                      )}`}
                    >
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
          <button
            type="button"
            onClick={() => setLimit((value) => value + 25)}
            className="rounded-lg border border-gray-300 px-5 py-2 text-sm font-semibold text-gray-700 hover:bg-gray-50"
          >
            Show More
          </button>
        </div>
      )}
    </section>
  );
}

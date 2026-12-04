
"use client";

import { useMemo, useState } from "react";
import { Search } from "lucide-react";
import { StatusBadge } from "@/components/DashboardCard";

export type RentalReportRow = {
  id: string;
  equipment: string;
  renter: string;
  owner: string;
  startDate: string | null;
  endDate: string | null;
  startTime: string | null;
  endTime: string | null;
  days: number;
  total: number;
  status: string;
};

const tabs = [
  "all",
  "pending",
  "approved",
  "ongoing",
  "completed",
  "rejected",
  "cancelled",
] as const;

type Tab = (typeof tabs)[number];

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

function formatMoney(amount: number) {
  return `₱${amount.toLocaleString("en-PH", {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  })}`;
}

export default function RentalReportList({
  rows,
}: {
  rows: RentalReportRow[];
}) {
  const [tab, setTab] = useState<Tab>("all");
  const [q, setQ] = useState("");
  const [limit, setLimit] = useState(25);

  const count = (status: Tab) =>
    status === "all"
      ? rows.length
      : rows.filter((r) => r.status === status).length;

  const shown = useMemo(() => {
    const text = q.trim().toLowerCase();

    return rows.filter(
      (r) =>
        (tab === "all" || r.status === tab) &&
        (!text ||
          [
            r.equipment,
            r.renter,
            r.owner,
            r.id,
          ].some((value) =>
            value.toLowerCase().includes(text)
          ))
    );
  }, [rows, tab, q]);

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
            onChange={(event) => {
              setQ(event.target.value);
              setLimit(25);
            }}
            placeholder="Search equipment, renter, owner or rental ID"
            aria-label="Search rental records"
            className="w-full rounded-lg border border-gray-300 bg-white py-2.5 pl-9 pr-3 text-sm text-gray-900 outline-none focus:border-green-600"
          />
        </div>

        <div className="flex flex-wrap gap-2">
          {tabs.map((status) => (
            <button
              key={status}
              type="button"
              onClick={() => {
                setTab(status);
                setLimit(25);
              }}
              className={`rounded-full px-4 py-1.5 text-sm font-medium capitalize ${
                tab === status
                  ? "bg-green-700 text-white"
                  : "border border-gray-300 bg-white text-gray-700 hover:bg-gray-50"
              }`}
            >
              {status} ({count(status)})
            </button>
          ))}
        </div>

        <div className="flex flex-wrap items-center justify-between gap-2">
          <p className="text-sm text-gray-500">
            Showing {Math.min(limit, shown.length)} of{" "}
            {shown.length} matching records
          </p>

          <p className="text-xs text-gray-500">
            Philippine Standard Time (UTC+8)
          </p>
        </div>
      </div>

      {shown.length === 0 ? (
        <p className="p-10 text-center text-sm text-gray-500">
          No matching rental records found.
        </p>
      ) : (
        <div className="overflow-x-auto">
          <table className="w-full min-w-[1050px] text-left text-sm">
            <thead className="bg-green-50/60 text-gray-600">
              <tr>
                {[
                  "Equipment",
                  "Renter",
                  "Owner",
                  "Rental Schedule",
                  "Duration",
                  "Estimated Total",
                  "Status",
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
                <tr
                  key={r.id}
                  className="transition hover:bg-gray-50"
                >
                  <td className="px-5 py-4 font-semibold">
                    {r.equipment}

                    <span
                      title={r.id}
                      className="mt-1 block text-xs font-normal text-gray-500"
                    >
                      ID: {r.id.slice(0, 8)}
                    </span>
                  </td>

                  <td className="px-5 py-4">
                    {r.renter}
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

                  <td className="whitespace-nowrap px-5 py-4">
                    {r.days} {r.days === 1 ? "day" : "days"}
                  </td>

                  <td className="whitespace-nowrap px-5 py-4 font-semibold text-green-800">
                    {formatMoney(r.total)}
                  </td>

                  <td className="px-5 py-4">
                    <StatusBadge status={r.status} />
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

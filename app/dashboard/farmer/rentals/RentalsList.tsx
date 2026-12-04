
"use client";

import { useState } from "react";
import Link from "next/link";
import { MapPin } from "lucide-react";
import { createClient } from "@/lib/supabase/client";
import RentalEvidencePanel from "@/components/RentalEvidencePanel";
import ActionDialog from "@/components/ActionDialog";
import { notifyRental } from "@/lib/rentals/notify";
import { useLang, T } from "@/lib/i18n";
import StatusTimeline, { StatusPill } from "@/components/StatusTimeline";

type Rental = {
    id: string;
    status: string;
    startDate: string;
    endDate: string;
    days: number;
    rate: number;
    total: number;
    equipmentId: string;
    name: string;
    place: string;
    rejectionReason: string;
};

const tabs = ["all", "pending", "approved", "ongoing", "completed", "rejected", "cancelled"];
const peso = (n: number) => "₱" + n.toLocaleString("en-PH");

const formatDate = (date: string) =>
    new Date(date + "T00:00:00").toLocaleDateString("en-PH", {
        month: "short",
        day: "numeric",
        year: "numeric",
    });

export default function RentalsList({ rentals: initial }: { rentals: Rental[] }) {
    const { t: tr } = useLang();
    const [rentals, setRentals] = useState(initial);
    const [tab, setTab] = useState("all");
    const [loading, setLoading] = useState<string | null>(null);
    const [error, setError] = useState("");
    const [cancelId, setCancelId] = useState<string | null>(null);

    const count = (status: string) =>
        status === "all"
            ? rentals.length
            : rentals.filter((r) => r.status === status).length;

    const cancel = async (id: string) => {
        setLoading(id);
        setError("");

        const supabase = createClient();
        const { data, error } = await supabase
            .from("reservations")
            .update({
                status: "cancelled",
                updated_at: new Date().toISOString(),
            })
            .eq("id", id)
            .eq("status", "pending")
            .select("id")
            .maybeSingle();

        if (error) {
            setError(error.message);
        } else if (!data) {
            setError(tr("Cancellation failed. The reservation may no longer be pending."));
        } else {
            void notifyRental(id, "cancelled");
            setRentals((prev) =>
                prev.map((r) => r.id === id ? { ...r, status: "cancelled" } : r)
            );
        }

        setLoading(null);
    };

    const shown = tab === "all"
        ? rentals
        : rentals.filter((r) => r.status === tab);

    return (
        <>
            <div className="mb-5 flex flex-wrap gap-2">
                {tabs.map((t) => (
                    <button
                        key={t}
                        onClick={() => setTab(t)}
                        className={`rounded-full px-4 py-1.5 text-sm font-medium capitalize ${tab === t
                            ? "bg-green-700 text-white"
                            : "border border-gray-300 bg-white text-gray-700"
                            }`}
                    >
                        {tr(t === "all" ? t("All") : t.charAt(0).toUpperCase() + t.slice(1))} ({count(t)})
                    </button>
                ))}
            </div>

            {error && <p className="mb-4 text-sm text-red-600"><T k={String(error)} /></p>}

            <div className="space-y-4">
                {shown.length === 0 && (
                    <p className="rounded-xl border border-dashed border-gray-300 p-10 text-center text-sm text-gray-500">
                        {tr("Nothing here yet.")}
                    </p>
                )}

                {shown.map((r) => (
                    <article key={r.id} className="flex flex-wrap items-center gap-5 rounded-xl border border-gray-200 bg-white p-5 shadow-sm">
                        <div className="min-w-0 flex-1">
                            <div className="flex flex-wrap items-center gap-2">
                                <h2 className="font-semibold text-gray-900">{r.name}</h2>
                                <StatusPill status={r.status} />
                            </div>

                            <p className="mt-1 flex items-center gap-1 text-sm text-gray-500">
                                <MapPin size={13} /> {r.place}
                            </p>

                            <p className="mt-1 text-sm text-gray-700">
                                {formatDate(r.startDate)} – {formatDate(r.endDate)} ({r.days} {tr("days")})
                            </p>
                            {r.status === "rejected" && r.rejectionReason && <p className="mt-2 rounded-lg bg-red-50 p-2 text-sm text-red-700"><T k="Reason:" /> {r.rejectionReason}</p>}
                        </div>

                        <div className="text-right">
                            <p className="text-xs text-gray-500">{tr(t("Estimated total"))}</p>
                            <p className="text-xl font-bold text-green-800">{peso(r.total)}</p>
                        </div>

                        <div className="w-full"><RentalEvidencePanel reservationId={r.id} role="farmer" status={r.status} /></div>

                        <div className="flex w-full gap-2 sm:w-auto">
                            {r.equipmentId && (
                                <Link
                                    href={`/equipment/${r.equipmentId}`}
                                    className="rounded-lg border border-gray-300 px-4 py-2 text-sm font-medium text-gray-700"
                                >
                                    {tr(t("View"))}
                                </Link>
                            )}

                            {r.status === "pending" && (
                                <button
                                    disabled={loading === r.id}
                                    onClick={() => setCancelId(r.id)}
                                    className="rounded-lg border border-red-300 px-4 py-2 text-sm font-medium text-red-600 disabled:opacity-50"
                                >
                                    {loading === r.id ? tr(t("Cancelling...")) : tr(t("Cancel"))}
                                </button>
                            )}
                        </div>

                        <StatusTimeline status={r.status} />
                    </article>
                ))}
            </div>
            <ActionDialog
                open={Boolean(cancelId)}
                title="Cancel this rental request?"
                description="This will cancel the pending request. You can submit a new request later if the equipment is still available."
                confirmLabel="Yes, cancel request"
                danger
                busy={Boolean(cancelId && loading === cancelId)}
                onCancel={() => setCancelId(null)}
                onConfirm={() => { if (cancelId) void cancel(cancelId).then(() => setCancelId(null)); }}
            />
        </>
    );
}

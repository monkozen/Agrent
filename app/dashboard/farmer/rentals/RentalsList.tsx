"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { CalendarDays, MapPin, Mail, Phone } from "lucide-react";
import { useSearchParams } from "next/navigation";
import { createClient } from "@/lib/supabase/client";
import RentalEvidencePanel from "@/components/RentalEvidencePanel";
import ActionDialog from "@/components/ActionDialog";
import { notifyRental } from "@/lib/rentals/notify";
import { useLang, T } from "@/lib/i18n";
import { StatusPill } from "@/components/StatusTimeline";

type Rental = {
    id: string;
    status: string;
    startDate: string;
    endDate: string;
    days: number;
    rate: number;
    total: number;
    equipmentId: string;
    ownerId: string;
    ownerName: string;
    ownerEmail: string | null;
    ownerPhone: string | null;
    name: string;
    place: string;
    rejectionReason: string;
};

const tabs = ["all", "active", "pending", "approved", "ongoing", "completed", "rejected", "cancelled"];
const peso = (n: number) => "₱" + n.toLocaleString("en-PH");
const formatDate = (date: string) => new Date(date + "T00:00:00").toLocaleDateString("en-PH", { month: "short", day: "numeric", year: "numeric" });

export default function RentalsList({ rentals: initial }: { rentals: Rental[] }) {
    const { t: tr } = useLang();
    const [rentals, setRentals] = useState(initial);
    const statusParam = useSearchParams().get("status");
    const [tab, setTab] = useState(tabs.includes(statusParam ?? "") ? statusParam! : "all");
    const [loading, setLoading] = useState<string | null>(null);
    const [error, setError] = useState("");
    const [cancelId, setCancelId] = useState<string | null>(null);
    const [ownerContacts, setOwnerContacts] = useState<Record<string, { email?: string | null; phone?: string | null }>>({});
    const [contactLoading, setContactLoading] = useState(true);

    useEffect(() => {
        let active = true;
        const loadContacts = async () => {
            const eligible = initial.filter((r) => ["approved", "ongoing", "completed"].includes(r.status));
            if (!eligible.length) {
                if (active) setContactLoading(false);
                return;
            }
            const supabase = createClient();
            const entries = await Promise.all(eligible.map(async (r) => {
                const { data, error } = await supabase.rpc("get_renter_rental_owner_contact", {
                    p_reservation_id: r.id,
                });
                if (error) {
                    console.error("Failed to load rental owner contact:", error.message);
                    return [r.id, null] as const;
                }
                const contact = Array.isArray(data) ? data[0] : data;
                return [r.id, contact as { email?: string | null; phone?: string | null } | null] as const;
            }));
            if (active) {
                const contacts = entries.reduce<Record<string, { email?: string | null; phone?: string | null }>>(
                    (result, [reservationId, contact]) => {
                        if (contact) result[reservationId] = contact;
                        return result;
                    },
                    {}
                );
                setOwnerContacts(contacts);
                setContactLoading(false);
            }
        };
        void loadContacts();
        return () => { active = false; };
    }, [initial]);

    const count = (status: string) => status === "all" ? rentals.length
        : status === "active" ? rentals.filter((r) => ["approved", "ongoing"].includes(r.status)).length
        : rentals.filter((r) => r.status === status).length;

    const cancel = async (id: string) => {
        setLoading(id);
        setError("");
        const supabase = createClient();
        const { data, error } = await supabase.from("reservations")
            .update({ status: "cancelled", updated_at: new Date().toISOString() })
            .eq("id", id).eq("status", "pending").select("id").maybeSingle();

        if (error) setError(error.message);
        else if (!data) setError(tr("Cancellation failed. The reservation may no longer be pending."));
        else {
            void notifyRental(id, "cancelled");
            setRentals((prev) => prev.map((r) => r.id === id ? { ...r, status: "cancelled" } : r));
        }
        setLoading(null);
    };

    const shown = tab === "all" ? rentals : tab === "active"
        ? rentals.filter((r) => ["approved", "ongoing"].includes(r.status))
        : rentals.filter((r) => r.status === tab);

    return (
        <>
            <div className="mb-5 flex flex-wrap gap-2">
                {tabs.map((item) => (
                    <button key={item} onClick={() => setTab(item)}
                        className={`rounded-full px-4 py-2 text-sm font-medium capitalize transition ${tab === item ? "bg-green-700 text-white" : "border border-gray-300 bg-white text-gray-700 hover:border-green-600 hover:text-green-800"}`}>
                        {tr(item === "all" ? "All" : item.charAt(0).toUpperCase() + item.slice(1))} ({count(item)})
                    </button>
                ))}
            </div>

            {error && <p role="alert" className="mb-4 text-sm text-red-700"><T k={String(error)} /></p>}

            <div className="grid gap-4">
                {shown.length === 0 && <p className="py-12 text-center text-sm text-gray-500"><T k="Nothing here yet." /></p>}
                {shown.map((r) => (
                    <article key={r.id} className="rounded-2xl border border-gray-200 bg-white p-5 shadow-sm transition-shadow hover:shadow-md sm:p-6">
                        <div className="flex flex-col gap-4 sm:flex-row sm:items-start sm:justify-between">
                            <div className="min-w-0 flex-1">
                                <div className="flex flex-wrap items-center gap-2">
                                    <h2 className="text-lg font-semibold text-gray-950">{r.name}</h2>
                                    <StatusPill status={r.status} />
                                </div>
                                {r.ownerId && <div className="mt-2 rounded-xl border border-green-100 bg-green-50/70 p-3">
                                    <p className="text-xs font-semibold uppercase tracking-wide text-gray-500">{tr("Equipment owner")}</p>
                                    <Link href={`/owners/${r.ownerId}`} className="mt-0.5 inline-flex text-base font-bold text-green-800 underline-offset-2 hover:underline">{r.ownerName}</Link>
                                    { ["approved", "ongoing", "completed"].includes(r.status) ? <div className="mt-2 flex flex-col gap-2 border-t border-green-200 pt-2 text-sm">
                                        <p className="text-xs font-semibold uppercase tracking-wide text-gray-600">{tr("Contact details")}</p>
                                        {contactLoading && !ownerContacts[r.id] ? <p className="text-gray-600">{tr("Loading contact details...")}</p> : ownerContacts[r.id] ? <>
                                            {ownerContacts[r.id].email && <a href={`mailto:${ownerContacts[r.id].email}`} className="inline-flex items-center gap-2 font-medium text-green-800 underline-offset-2 hover:underline"><Mail size={16} />{ownerContacts[r.id].email}</a>}
                                            {ownerContacts[r.id].phone && <a href={`tel:${ownerContacts[r.id].phone}`} className="inline-flex items-center gap-2 font-medium text-green-800 underline-offset-2 hover:underline"><Phone size={16} />{ownerContacts[r.id].phone}</a>}
                                            {!ownerContacts[r.id].email && !ownerContacts[r.id].phone && <p className="text-gray-600">{tr("The owner has not provided contact details.")}</p>}
                                        </> : <p className="text-gray-600">{tr("Contact details are currently unavailable.")}</p>}
                                    </div> : <p className="mt-1 text-xs text-gray-500">{tr("Contact details become available after the rental is approved.")}</p>}
                                </div>}
                                <p className="mt-3 flex items-center gap-1.5 text-sm text-gray-600"><MapPin size={15} />{r.place}</p>
                                <p className="mt-1 flex items-center gap-1.5 text-sm text-gray-600"><CalendarDays size={15} />{formatDate(r.startDate)} – {formatDate(r.endDate)} · {r.days} {tr("days")}</p>
                                {r.status === "rejected" && r.rejectionReason && <p className="mt-3 border-l-2 border-red-400 pl-3 text-sm text-red-800"><strong><T k="Reason:" /></strong> {r.rejectionReason}</p>}
                            </div>

                            <div className="flex items-center justify-between gap-4 sm:min-w-40 sm:flex-col sm:items-end">
                                <div className="sm:text-right">
                                    <p className="text-xs text-gray-500">{tr("Estimated total")}</p>
                                    <p className="text-xl font-bold tabular-nums text-gray-950">{peso(r.total)}</p>
                                </div>
                                <div className="flex gap-2">
                                    {r.equipmentId && <Link href={`/equipment/${r.equipmentId}`} className="rounded-lg border border-gray-300 px-3 py-2 text-sm font-medium text-gray-700 hover:bg-gray-50">{tr("View listing")}</Link>}
                                    {r.status === "pending" && <button disabled={loading === r.id} onClick={() => setCancelId(r.id)} className="rounded-lg border border-red-300 px-3 py-2 text-sm font-medium text-red-700 hover:bg-red-50 disabled:opacity-50">{loading === r.id ? tr("Cancelling...") : tr("Cancel")}</button>}
                                </div>
                            </div>
                        </div>

                        <details className="group mt-5 overflow-hidden rounded-xl border border-gray-200 bg-gray-50">
                            <summary className="flex min-h-14 cursor-pointer list-none items-center justify-between gap-3 px-4 py-3 text-base font-bold text-green-900 transition hover:bg-green-50">
                                <span><T k="Rental progress & receipt" /></span>
                                <span className="inline-flex items-center gap-2 rounded-lg border border-green-200 bg-white px-4 py-2 text-sm font-bold text-green-800 shadow-sm group-open:hidden"><T k="Show details" /> <span aria-hidden="true">＋</span></span>
                                <span className="hidden items-center gap-2 rounded-lg border border-gray-300 bg-white px-4 py-2 text-sm font-bold text-gray-700 shadow-sm group-open:inline-flex"><T k="Hide details" /> <span aria-hidden="true">−</span></span>
                            </summary>
                            <div className="border-t border-gray-200 bg-white p-3 sm:p-4"><RentalEvidencePanel reservationId={r.id} role="farmer" status={r.status} /></div>
                        </details>
                    </article>
                ))}
            </div>

            <ActionDialog open={Boolean(cancelId)} title="Cancel this rental request?"
                description="This will cancel the pending request. You can submit a new request later if the equipment is still available."
                confirmLabel="Yes, cancel request" danger busy={Boolean(cancelId && loading === cancelId)}
                onCancel={() => setCancelId(null)}
                onConfirm={() => { if (cancelId) void cancel(cancelId).then(() => setCancelId(null)); }} />
        </>
    );
}

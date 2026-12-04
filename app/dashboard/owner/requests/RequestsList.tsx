"use client";

import { useState } from "react";
import { useSearchParams } from "next/navigation";
import { createClient } from "@/lib/supabase/client";
import RentalEvidencePanel from "@/components/RentalEvidencePanel";
import ActionDialog from "@/components/ActionDialog";
import { notifyRental } from "@/lib/rentals/notify";
import { T, useLang } from "@/lib/i18n";
import { StatusPill } from "@/components/StatusTimeline";

type Request = {
    id: string;
    status: string;
    equipment: string;
    farmer: string;
    renterId: string;
    farmerEmail: string | null;
    farmerPhone: string | null;
    startDate: string;
    endDate: string;
    startTime: string | null;
    endTime: string | null;
    days: number;
    rate: number;
    total: number;
    note: string;
    agreementVersion: string | null;
    agreementAcceptedAt: string | null;
    handoverConfirmed: boolean;
    returnConfirmed: boolean;
};

type RequesterIdentity = { reservation_id: string; full_name: string | null; email: string | null; phone: string | null };
const tabs = ["all", "pending", "approved", "ongoing", "completed", "rejected"] as const;
const formatDate = (date: string) => new Date(date + "T00:00:00").toLocaleDateString("en-PH", { month: "short", day: "numeric", year: "numeric" });
const peso = (amount: number) => "₱" + amount.toLocaleString("en-PH", { minimumFractionDigits: 2, maximumFractionDigits: 2 });

export default function RequestsList({ requests: initial }: { requests: Request[] }) {
    const { t } = useLang();
    const [requests, setRequests] = useState(initial);
    const statusParam = useSearchParams().get("status") as (typeof tabs)[number] | null;
    const [tab, setTab] = useState<(typeof tabs)[number]>(statusParam && tabs.includes(statusParam) ? statusParam : "all");
    const [loading, setLoading] = useState<string | null>(null);
    const [error, setError] = useState("");
    const [dialog, setDialog] = useState<{ id: string; currentStatus: string; newStatus: "rejected" | "ongoing" | "completed"; reason: string } | null>(null);

    const count = (status: string) => status === "all" ? requests.length : requests.filter((r) => r.status.toLowerCase() === status).length;

    const updateStatus = async (id: string, currentStatus: string, newStatus: "approved" | "rejected" | "ongoing" | "completed", rejectionReason?: string) => {
        if (newStatus === "rejected" && !(rejectionReason ?? "").trim()) { setError("Please provide a short rejection reason."); return; }
        setLoading(id);
        setError("");
        const supabase = createClient();

        if (newStatus === "approved") {
            const { error } = await supabase.rpc("owner_sign_and_approve_reservation", { p_reservation_id: id });
            if (error) setError(error.message);
            else {
                void notifyRental(id, "approved");
                setRequests((prev) => prev.map((r) => r.id === id ? { ...r, status: "approved" } : r));
                const { data: { user } } = await supabase.auth.getUser();
                if (user) {
                    const { data: people } = await supabase.rpc("get_owner_rental_requesters", { p_owner_id: user.id });
                    const person = ((people ?? []) as RequesterIdentity[]).find((entry: RequesterIdentity) => entry.reservation_id === id);
                    if (person) setRequests((prev) => prev.map((r) => r.id === id ? { ...r, farmer: person.full_name ?? r.farmer, farmerEmail: person.email ?? null, farmerPhone: person.phone ?? null } : r));
                }
            }
        } else {
            const { data, error } = await supabase.from("reservations")
                .update({ status: newStatus, updated_at: new Date().toISOString(), ...(newStatus === "rejected" ? { owner_response_note: rejectionReason!.trim() } : {}) })
                .eq("id", id).eq("status", currentStatus).select("id").maybeSingle();
            if (error) setError(error.message);
            else if (!data) setError("The reservation status has changed. Please refresh the page.");
            else {
                if (newStatus === "rejected") void notifyRental(id, "rejected");
                if (newStatus === "completed") void notifyRental(id, "completed");
                setRequests((prev) => prev.map((r) => r.id === id ? { ...r, status: newStatus } : r));
            }
        }
        setLoading(null);
    };

    const shown = tab === "all" ? requests : requests.filter((r) => r.status.toLowerCase() === tab);

    return (
        <>
            <div className="mb-5 flex flex-wrap gap-2">
                {tabs.map((item) => <button key={item} onClick={() => setTab(item)}
                    className={`rounded-full px-4 py-2 text-sm font-medium capitalize transition ${tab === item ? "bg-green-700 text-white" : "border border-gray-300 bg-white text-gray-700 hover:border-green-600 hover:text-green-800"}`}>
                    <T k={String(item)} /> ({count(item)})
                </button>)}
            </div>

            {error && <p role="alert" className="mb-4 text-sm text-red-700"><T k={String(error)} /></p>}

            <div className="grid gap-4">
                {shown.length === 0 && <p className="py-12 text-center text-sm text-gray-500"><T k="No requests here." /></p>}
                {shown.map((r) => (
                    <article key={r.id} className="rounded-2xl border border-gray-200 bg-white p-5 shadow-sm transition-shadow hover:shadow-md sm:p-6">
                        <div className="flex flex-col gap-4 sm:flex-row sm:items-start sm:justify-between">
                            <div className="flex min-w-0 flex-1 items-start gap-3">
                                <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-green-100 text-base font-bold text-green-900">{r.farmer.charAt(0).toUpperCase()}</span>
                                <div className="min-w-0">
                                    <div className="flex flex-wrap items-center gap-2">
                                        <h2 className="text-lg font-semibold text-gray-950">{r.farmer}</h2>
                                        <StatusPill status={r.status} />
                                    </div>
                                    <p className="mt-0.5 text-sm text-gray-600">{r.equipment}</p>
                                    {(r.farmerEmail || r.farmerPhone) && <div className="mt-2 flex flex-wrap gap-x-4 gap-y-1 text-sm">
                                        {r.farmerEmail && <a href={`mailto:${r.farmerEmail}`} className="text-green-800 underline-offset-2 hover:underline">{r.farmerEmail}</a>}
                                        {r.farmerPhone && <a href={`tel:${r.farmerPhone}`} className="text-green-800 underline-offset-2 hover:underline">{r.farmerPhone}</a>}
                                    </div>}
                                </div>
                            </div>
                            <div className="sm:min-w-40 sm:text-right">
                                <p className="text-xs text-gray-500"><T k="Estimated total" /></p>
                                <p className="text-xl font-bold tabular-nums text-gray-950">{peso(r.total)}</p>
                            </div>
                        </div>

                        <div className="mt-4 grid gap-x-8 gap-y-2 border-y border-gray-100 py-3 text-sm sm:grid-cols-2 lg:grid-cols-4">
                            <p><span className="text-gray-500"><T k="Pickup" />:</span> {formatDate(r.startDate)} · {r.startTime?.slice(0, 5) ?? t("Not specified")}</p>
                            <p><span className="text-gray-500"><T k="Return" />:</span> {formatDate(r.endDate)} · {r.endTime?.slice(0, 5) ?? t("Not specified")}</p>
                            <p><span className="text-gray-500"><T k="Duration" />:</span> {r.days} <T k="day(s)" /></p>
                            <p><span className="text-gray-500"><T k="Daily rate" />:</span> {peso(r.rate)}</p>
                        </div>

                        {r.note && <p className="mt-3 border-l-2 border-gray-300 pl-3 text-sm text-gray-700"><strong><T k="Farmer's note:" /></strong> {r.note}</p>}

                        <div className="mt-4 flex flex-wrap items-center gap-2">
                            {r.status === "pending" && <>
                                <button disabled={loading === r.id} onClick={() => updateStatus(r.id, "pending", "approved")} className="rounded-lg bg-green-700 px-4 py-2.5 text-sm font-semibold text-white hover:bg-green-800 disabled:opacity-50">{loading === r.id ? t("Please wait...") : t("Sign & Approve")}</button>
                                <button disabled={loading === r.id} onClick={() => setDialog({ id: r.id, currentStatus: "pending", newStatus: "rejected", reason: "" })} className="rounded-lg border border-red-300 px-4 py-2.5 text-sm font-semibold text-red-700 hover:bg-red-50 disabled:opacity-50"><T k="Reject" /></button>
                            </>}
                            {r.status === "approved" && <button disabled={loading === r.id || !r.handoverConfirmed} onClick={() => setDialog({ id: r.id, currentStatus: "approved", newStatus: "ongoing", reason: "" })} className="rounded-lg bg-blue-700 px-4 py-2.5 text-sm font-semibold text-white disabled:cursor-not-allowed disabled:opacity-50">{loading === r.id ? t("Please wait...") : r.handoverConfirmed ? t("Start Rental") : t("Waiting for both handover confirmations")}</button>}
                            {r.status === "ongoing" && <button disabled={loading === r.id || !r.returnConfirmed} onClick={() => setDialog({ id: r.id, currentStatus: "ongoing", newStatus: "completed", reason: "" })} className="rounded-lg bg-gray-800 px-4 py-2.5 text-sm font-semibold text-white disabled:cursor-not-allowed disabled:opacity-50">{loading === r.id ? t("Please wait...") : r.returnConfirmed ? t("Complete Rental") : t("Waiting for both return confirmations")}</button>}
                        </div>

                        <details className="group mt-5 overflow-hidden rounded-xl border border-gray-200 bg-gray-50">
                            <summary className="flex min-h-14 cursor-pointer list-none items-center justify-between gap-3 px-4 py-3 text-base font-bold text-green-900 transition hover:bg-green-50">
                                <span><T k="Rental progress & agreement" /></span>
                                <span className="inline-flex items-center gap-2 rounded-lg border border-green-200 bg-white px-4 py-2 text-sm font-bold text-green-800 shadow-sm group-open:hidden"><T k="Show details" /> <span aria-hidden="true">＋</span></span>
                                <span className="hidden items-center gap-2 rounded-lg border border-gray-300 bg-white px-4 py-2 text-sm font-bold text-gray-700 shadow-sm group-open:inline-flex"><T k="Hide details" /> <span aria-hidden="true">−</span></span>
                            </summary>
                            <div className="border-t border-gray-200 bg-white p-3 sm:p-4">
                                <p className="mb-3 text-xs text-gray-500"><T k="Agreement version" />: {r.agreementVersion ?? t("Not recorded")} · <T k="Accepted" />: {r.agreementAcceptedAt ? new Date(r.agreementAcceptedAt).toLocaleString("en-PH") : t("Not recorded")}</p>
                                <RentalEvidencePanel reservationId={r.id} role="owner" status={r.status}
                                    onProgressChange={(type, confirmed) => setRequests((prev) => prev.map((item) => item.id === r.id ? (type === "handover" ? { ...item, handoverConfirmed: confirmed } : { ...item, returnConfirmed: confirmed }) : item))} />
                            </div>
                        </details>
                    </article>
                ))}
            </div>

            <ActionDialog open={Boolean(dialog)}
                title={dialog?.newStatus === "rejected" ? "Reject rental request?" : dialog?.newStatus === "ongoing" ? "Start this rental?" : "Complete this rental?"}
                description={dialog?.newStatus === "rejected" ? "Give the farmer a short reason so they understand why the request was not approved." : dialog?.newStatus === "ongoing" ? "Confirm that both parties have acknowledged the physical handover and signed the paper receipt." : "Confirm that both parties have acknowledged the physical return and signed the return section of the paper receipt."}
                confirmLabel={dialog?.newStatus === "rejected" ? "Reject request" : dialog?.newStatus === "ongoing" ? "Start rental" : "Complete rental"}
                danger={dialog?.newStatus === "rejected"} busy={Boolean(dialog && loading === dialog.id)}
                onCancel={() => setDialog(null)}
                onConfirm={() => { if (!dialog) return; const current = dialog; void updateStatus(current.id, current.currentStatus, current.newStatus, current.reason).then(() => setDialog(null)); }}>
                {dialog?.newStatus === "rejected" && <label className="block text-sm font-medium text-gray-700"><T k="Reason" /><textarea value={dialog.reason} onChange={(event) => setDialog((current) => current ? { ...current, reason: event.target.value } : current)} rows={3} className="mt-2 w-full rounded-lg border border-gray-300 p-3 text-sm" placeholder={t("Enter the reason for rejection...")} /></label>}
            </ActionDialog>
        </>
    );
}

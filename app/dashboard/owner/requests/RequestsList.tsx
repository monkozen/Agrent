
"use client";

import { useState } from "react";
import { useSearchParams } from "next/navigation";
import { createClient } from "@/lib/supabase/client";
import RentalEvidencePanel from "@/components/RentalEvidencePanel";
import ActionDialog from "@/components/ActionDialog";
import { notifyRental } from "@/lib/rentals/notify";
import { T, useLang } from "@/lib/i18n";

type Request = {
    id: string;
    status: string;
    equipment: string;
    farmer: string;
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

const tabs = ["all", "pending", "approved", "ongoing", "completed", "rejected"] as const;

const formatDate = (date: string) =>
    new Date(date + "T00:00:00").toLocaleDateString("en-PH", {
        month: "short",
        day: "numeric",
        year: "numeric",
    });

const peso = (amount: number) =>
    "₱" + amount.toLocaleString("en-PH", {
        minimumFractionDigits: 2,
        maximumFractionDigits: 2,
    });

const badge: Record<string, string> = {
    pending: "bg-amber-100 text-amber-800",
    approved: "bg-green-100 text-green-800",
    ongoing: "bg-blue-100 text-blue-800",
    completed: "bg-gray-100 text-gray-700",
    rejected: "bg-red-100 text-red-700",
    cancelled: "bg-red-100 text-red-700",
};

export default function RequestsList({ requests: initial }: { requests: Request[] }) {
  const { t } = useLang();
    const [requests, setRequests] = useState(initial);
    const statusParam = useSearchParams().get("status") as (typeof tabs)[number] | null;
    const [tab, setTab] = useState<(typeof tabs)[number]>(statusParam && tabs.includes(statusParam) ? statusParam : "all");
    const [loading, setLoading] = useState<string | null>(null);
    const [error, setError] = useState("");
    const [dialog, setDialog] = useState<{ id: string; currentStatus: string; newStatus: "rejected" | "ongoing" | "completed"; reason: string } | null>(null);

    const count = (s: string) =>
        s === "all" ? requests.length : requests.filter((r) => r.status.toLowerCase() === s).length;

    const updateStatus = async (
        id: string,
        currentStatus: string,
        newStatus: "approved" | "rejected" | "ongoing" | "completed",
        rejectionReason?: string
    ) => {
        if (newStatus === "rejected" && !(rejectionReason ?? "").trim()) { setError("Please provide a short rejection reason."); return; }
        setLoading(id);
        setError("");

        const supabase = createClient();

        if (newStatus === "approved") {
            // This database RPC atomically countersigns the agreement and approves the booking.
            const { error } = await supabase.rpc("owner_sign_and_approve_reservation", {
                p_reservation_id: id,
            });

            if (error) {
                setError(error.message);
            } else {
                void notifyRental(id, "approved");
                setRequests((prev) =>
                    prev.map((r) => r.id === id ? { ...r, status: "approved" } : r)
                );
            }
        } else {
            const { data, error } = await supabase
                .from("reservations")
                .update({ status: newStatus, updated_at: new Date().toISOString(), ...(newStatus === "rejected" ? { owner_response_note: rejectionReason!.trim() } : {}) })
                .eq("id", id)
                .eq("status", currentStatus)
                .select("id")
                .maybeSingle();

            if (error) {
                setError(error.message);
            } else if (!data) {
                setError("The reservation status has changed. Please refresh the page.");
            } else {
                if (newStatus === "rejected") void notifyRental(id, "rejected");
                if (newStatus === "completed") void notifyRental(id, "completed");
                setRequests((prev) =>
                    prev.map((r) => r.id === id ? { ...r, status: newStatus } : r)
                );
            }
        }

        setLoading(null);
    };

    const shown = tab === "all"
        ? requests
        : requests.filter((r) => r.status.toLowerCase() === tab);

    return (
        <>
            <div className="mb-5 flex flex-wrap gap-2">
                {tabs.map((t) => (
                    <button
                        key={t}
                        onClick={() => setTab(t)}
                        className={`rounded-full px-4 py-1.5 text-sm font-medium capitalize ${tab === t ? "bg-green-700 text-white" : "border border-gray-300 bg-white text-gray-700"}`}
                    >
                        <T k={String(t)} /> ({count(t)})
                    </button>
                ))}
            </div>

            {error && <p className="mb-4 text-sm text-red-600"><T k={String(error)} /></p>}

            <div className="space-y-4">
                {shown.length === 0 && (
                    <p className="rounded-xl border border-dashed p-10 text-center text-sm text-gray-500">
                        <T k="No requests here." />
                    </p>
                )}

                {shown.map((r) => (
                    <article key={r.id} className="rounded-xl border border-gray-200 bg-white p-5 shadow-sm">
                        <div className="flex flex-wrap items-center gap-4">
                            <span className="flex h-12 w-12 items-center justify-center rounded-full bg-green-100 text-lg font-semibold text-green-800">
                                {r.farmer.charAt(0)}
                            </span>
                            <div className="min-w-0 flex-1">
                                <p className="font-semibold text-gray-900">{r.farmer}</p>
                                <p className="text-sm text-gray-500">{r.equipment}</p>
                            </div>
                            <span className={`rounded-full px-2.5 py-0.5 text-xs font-semibold capitalize ${badge[r.status.toLowerCase()] ?? "bg-gray-100 text-gray-700"}`}>
                                <T k={String(r.status)} />
                            </span>
                        </div>

                        <div className="mt-4 grid gap-3 rounded-lg bg-gray-50 p-4 text-sm sm:grid-cols-2">
                            <p><span className="text-gray-500"><T k="Pickup:" /></span> {formatDate(r.startDate)} <T k="at" /> {r.startTime?.slice(0, 5) ?? t("Not specified")}</p>
                            <p><span className="text-gray-500"><T k="Return:" /></span> {formatDate(r.endDate)} <T k="at" /> {r.endTime?.slice(0, 5) ?? t("Not specified")}</p>
                            <p><span className="text-gray-500"><T k="Duration:" /></span> {r.days} <T k="day(s)" /></p>
                            <p><span className="text-gray-500"><T k="Daily rate:" /></span> {peso(r.rate)}</p>
                            <p className="font-bold text-green-800 sm:col-span-2">
                                <T k="Estimated total:" /> {peso(r.total)}
                            </p>
                        </div>

                        {r.note && (
                            <p className="mt-3 rounded-lg bg-gray-50 p-3 text-sm text-gray-600">
                                <T k="Farmer's note:" /> {r.note}
                            </p>
                        )}

                        <div className="mt-3 text-xs text-gray-500">
                            <p><T k="Agreement:" /> {r.agreementVersion ?? t("Not recorded")}</p>
                            <p>
                                <T k="Accepted:" /> {r.agreementAcceptedAt
                                    ? new Date(r.agreementAcceptedAt).toLocaleString("en-PH")
                                    : t("Not recorded")}
                            </p>
                        </div>

                        <RentalEvidencePanel
                            reservationId={r.id}
                            role="owner"
                            status={r.status}
                            onProgressChange={(type, confirmed) => setRequests((prev) => prev.map((item) => item.id === r.id ? (type === "handover" ? { ...item, handoverConfirmed: confirmed } : { ...item, returnConfirmed: confirmed }) : item))}
                        />

                        <div className="mt-4 flex flex-wrap gap-2">
                            {r.status === "pending" && (
                                <>
                                    <button
                                        disabled={loading === r.id}
                                        onClick={() => updateStatus(r.id, "pending", "approved")}
                                        className="rounded-lg bg-green-700 px-5 py-2 text-sm font-semibold text-white disabled:opacity-50"
                                    >
                                        {loading === r.id ? t("Please wait...") : t("Sign & Approve")}
                                    </button>
                                    <button
                                        disabled={loading === r.id}
                                        onClick={() => setDialog({ id: r.id, currentStatus: "pending", newStatus: "rejected", reason: "" })}
                                        className="rounded-lg border border-red-300 px-5 py-2 text-sm font-semibold text-red-600 disabled:opacity-50"
                                    >
                                        <T k="Reject" />
                                    </button>
                                </>
                            )}

                            {r.status === "approved" && (
                                <button
                                    disabled={loading === r.id || !r.handoverConfirmed}
                                    onClick={() => setDialog({ id: r.id, currentStatus: "approved", newStatus: "ongoing", reason: "" })}
                                    className="rounded-lg bg-blue-700 px-5 py-2 text-sm font-semibold text-white disabled:opacity-50"
                                >
                                    {loading === r.id ? t("Please wait...") : r.handoverConfirmed ? t("Start Rental") : t("Waiting for Both Handover Confirmations")}
                                </button>
                            )}

                            {r.status === "ongoing" && (
                                <button
                                    disabled={loading === r.id || !r.returnConfirmed}
                                    onClick={() => setDialog({ id: r.id, currentStatus: "ongoing", newStatus: "completed", reason: "" })}
                                    className="rounded-lg bg-gray-700 px-5 py-2 text-sm font-semibold text-white disabled:opacity-50"
                                >
                                    {loading === r.id ? t("Please wait...") : r.returnConfirmed ? t("Complete Rental") : t("Waiting for Both Return Confirmations")}
                                </button>
                            )}
                        </div>
                    </article>
                ))}
            </div>
            <ActionDialog
                open={Boolean(dialog)}
                title={dialog?.newStatus === "rejected" ? "Reject rental request?" : dialog?.newStatus === "ongoing" ? "Start this rental?" : "Complete this rental?"}
                description={dialog?.newStatus === "rejected"
                    ? "Give the farmer a short reason so they understand why the request was not approved."
                    : dialog?.newStatus === "ongoing"
                        ? "Confirm that both parties have acknowledged the physical handover and signed the paper receipt."
                        : "Confirm that both parties have acknowledged the physical return and signed the return section of the paper receipt."}
                confirmLabel={dialog?.newStatus === "rejected" ? "Reject request" : dialog?.newStatus === "ongoing" ? "Start rental" : "Complete rental"}
                danger={dialog?.newStatus === "rejected"}
                busy={Boolean(dialog && loading === dialog.id)}
                onCancel={() => setDialog(null)}
                onConfirm={() => {
                    if (!dialog) return;
                    const current = dialog;
                    void updateStatus(current.id, current.currentStatus, current.newStatus, current.reason).then(() => setDialog(null));
                }}
            >
                {dialog?.newStatus === "rejected" && <label className="block text-sm font-medium text-gray-700"><T k="Reason" /><textarea value={dialog.reason} onChange={(event) => setDialog((current) => current ? { ...current, reason: event.target.value } : current)} rows={3} className="mt-2 w-full rounded-lg border border-gray-300 p-3 text-sm" placeholder={t("Enter the reason for rejection...")} /></label>}
            </ActionDialog>
        </>
    );
}

"use client";

import { useEffect, useState } from "react";
import { createPortal } from "react-dom";
import { useRouter } from "next/navigation";
import { createClient } from "@/lib/supabase/client";
import { notifyRental } from "@/lib/rentals/notify";
import ActionDialog from "@/components/ActionDialog";
import { T, useLang } from "@/lib/i18n";

type Inspection = {
  id: string;
  inspection_type: "handover" | "return";
  renter_acknowledged_at: string | null;
  owner_acknowledged_at: string | null;
  created_at: string;
};
type Agreement = {
  agreement_content: string;
  renter_signature_name: string;
  renter_signed_at: string;
  owner_signature_name: string | null;
  owner_signed_at: string | null;
  finalized_at: string | null;
};
type PendingAction = { kind: "record"; inspectionType: "handover" | "return" } | { kind: "ack"; inspection: Inspection };

export default function RentalEvidencePanel({
  reservationId, role, status, onProgressChange,
}: {
  reservationId: string;
  role: "farmer" | "owner";
  status: string;
  onProgressChange?: (type: "handover" | "return", confirmed: boolean) => void;
}) {
  const { t } = useLang();
  const supabase = createClient();
  const router = useRouter();
  const [agreement, setAgreement] = useState<Agreement | null>(null);
  const [inspections, setInspections] = useState<Inspection[]>([]);
  const [message, setMessage] = useState("");
  const [busy, setBusy] = useState(false);
  const [pendingAction, setPendingAction] = useState<PendingAction | null>(null);
  const [printReady, setPrintReady] = useState(false);

  const refresh = async () => {
    const [a, i] = await Promise.all([
      supabase.from("rental_agreements").select("agreement_content,renter_signature_name,renter_signed_at,owner_signature_name,owner_signed_at,finalized_at").eq("reservation_id", reservationId).maybeSingle(),
      supabase.from("rental_inspections").select("id,inspection_type,renter_acknowledged_at,owner_acknowledged_at,created_at").eq("reservation_id", reservationId),
    ]);
    if (a.data) setAgreement(a.data as Agreement);
    if (i.data) {
      const next = i.data as Inspection[];
      setInspections(next);
      for (const type of ["handover", "return"] as const) {
        const record = next.find((item) => item.inspection_type === type);
        onProgressChange?.(type, Boolean(record?.renter_acknowledged_at && record?.owner_acknowledged_at));
      }
    }
  };

  useEffect(() => { void refresh(); }, [reservationId, status]);

  // Once the owner approves, pick up the finalized agreement automatically so
  // the receipt button becomes available without a manual page refresh.
  useEffect(() => {
    if (agreement?.finalized_at) return;
    const checkAgreement = async () => {
      const client = createClient();
      const { data } = await client.from("rental_agreements")
        .select("agreement_content,renter_signature_name,renter_signed_at,owner_signature_name,owner_signed_at,finalized_at")
        .eq("reservation_id", reservationId).maybeSingle();
      if (data) setAgreement(data as Agreement);
    };
    const interval = window.setInterval(() => { void checkAgreement(); }, 4000);
    return () => window.clearInterval(interval);
  }, [reservationId, agreement?.finalized_at]);

  // Keep both parties' rental cards in sync when the other party approves or advances a rental.
  useEffect(() => {
    if (!["pending", "approved", "ongoing"].includes(status)) return;
    const checkStatus = async () => {
      const { data } = await supabase.from("reservations").select("status").eq("id", reservationId).maybeSingle();
      if (data?.status && data.status !== status) router.refresh();
    };
    const interval = window.setInterval(() => { void checkStatus(); }, 10000);
    return () => window.clearInterval(interval);
  }, [reservationId, status, router]);

  useEffect(() => {
    if (!printReady) return;
    const afterPrint = () => setPrintReady(false);
    window.addEventListener("afterprint", afterPrint);
    window.print();
    return () => window.removeEventListener("afterprint", afterPrint);
  }, [printReady]);

  const printReceipt = async () => {
    setMessage("");
    const { data, error } = await supabase.from("rental_agreements")
      .select("agreement_content,renter_signature_name,renter_signed_at,owner_signature_name,owner_signed_at,finalized_at")
      .eq("reservation_id", reservationId).maybeSingle();
    if (error || !data) { setMessage("Could not load the latest rental agreement. Please try again."); return; }
    if (!data.finalized_at) { setMessage("The receipt becomes available after the owner approves and signs the agreement."); return; }
    setAgreement(data as Agreement);
    setPrintReady(true);
  };

  const createRecord = async (type: "handover" | "return") => {
    setBusy(true); setMessage("");
    const { data: auth } = await supabase.auth.getUser();
    if (!auth.user) { setMessage("Please sign in again."); setBusy(false); return; }
    const { data: inserted, error } = await supabase.from("rental_inspections").insert({
      reservation_id: reservationId,
      inspection_type: type,
      condition_notes: `The ${role} recorded the physical ${type} after the parties met and signed the printed AgRent receipt. This online record is an acknowledgement only; AgRent did not witness the exchange.`,
      checklist: {},
      photo_paths: [],
      submitted_by: auth.user.id,
    }).select("id").single();
    if (error || !inserted) {
      setMessage(error?.message ?? "Could not record this exchange.");
      setBusy(false); return;
    }

    // The person who records the real-world exchange automatically confirms their own side.
    const ownField = role === "farmer" ? "renter_acknowledged_at" : "owner_acknowledged_at";
    const { error: ackError } = await supabase.from("rental_inspections")
      .update({ [ownField]: new Date().toISOString() }).eq("id", inserted.id);
    if (ackError) {
      setMessage("The exchange was recorded, but your confirmation could not be saved. Please use Confirm below.");
    } else {
      setMessage(`${type === "handover" ? "Handover" : "Return"} recorded. Your side is confirmed; the other party still needs to confirm.`);
      void notifyRental(reservationId, type === "handover" ? "handover_recorded" : "return_recorded");
    }
    setPendingAction(null);
    await refresh();
    setBusy(false);
  };

  const acknowledge = async (inspection: Inspection) => {
    setBusy(true); setMessage("");
    const field = role === "farmer" ? "renter_acknowledged_at" : "owner_acknowledged_at";
    const { error } = await supabase.from("rental_inspections").update({ [field]: new Date().toISOString() }).eq("id", inspection.id);
    if (error) setMessage(error.message);
    else {
      setMessage("Your confirmation was recorded.");
      const { data: latest } = await supabase.from("rental_inspections").select("renter_acknowledged_at,owner_acknowledged_at").eq("id", inspection.id).single();
      if (latest?.renter_acknowledged_at && latest?.owner_acknowledged_at) {
        void notifyRental(reservationId, inspection.inspection_type === "handover" ? "handover_confirmed" : "return_confirmed");
      }
      await refresh();
    }
    setPendingAction(null);
    setBusy(false);
  };


  const currentType: "handover" | "return" | null = status === "approved" ? "handover" : status === "ongoing" ? "return" : null;
  const currentRecord = currentType ? inspections.find((i) => i.inspection_type === currentType) : null;
  const farmerConfirmed = Boolean(currentRecord?.renter_acknowledged_at);
  const ownerConfirmed = Boolean(currentRecord?.owner_acknowledged_at);
  const bothConfirmed = farmerConfirmed && ownerConfirmed;

  const statusTitle: Record<string, string> = {
    pending: "RENTAL REQUEST SUBMITTED",
    approved: "RENTAL REQUEST APPROVED",
    ongoing: "RENTAL IN PROGRESS",
    completed: "RENTAL COMPLETED",
    rejected: "RENTAL REQUEST REJECTED",
    cancelled: "RENTAL REQUEST CANCELLED",
  };
  const statusTone = status === "approved" || status === "completed" ? "border-green-300 bg-green-50 text-green-900"
    : status === "ongoing" ? "border-blue-300 bg-blue-50 text-blue-900"
    : status === "rejected" || status === "cancelled" ? "border-red-200 bg-red-50 text-red-900"
    : "border-amber-200 bg-amber-50 text-amber-900";

  return <section className="mt-4 space-y-4 rounded-xl border border-gray-200 bg-white p-4">
    <div className={`rounded-xl border-2 p-4 ${statusTone}`}>
      <p className="text-xs font-bold uppercase tracking-wider opacity-80"><T k="Current rental status" /></p>
      <p className="mt-1 text-lg font-extrabold tracking-wide"><T k={statusTitle[status] ?? status.toUpperCase()} /></p>
    </div>

    <div className="rounded-xl border border-gray-200 p-4">
      <h3 className="font-semibold text-gray-900"><T k="Rental progress" /></h3>
      <ol className="mt-3 grid gap-2 sm:grid-cols-3">
        {[
          [t("Request submitted"), true],
          [t("Owner approved"), status !== "pending" && status !== "rejected" && status !== "cancelled"],
          [t("Handover confirmed"), inspections.some((i) => i.inspection_type === "handover" && i.renter_acknowledged_at && i.owner_acknowledged_at)],
          [t("Rental ongoing"), status === "ongoing" || status === "completed"],
          [t("Return confirmed"), inspections.some((i) => i.inspection_type === "return" && i.renter_acknowledged_at && i.owner_acknowledged_at)],
          [t("Completed"), status === "completed"],
        ].map(([label, done], index) => <li key={String(label)} className={`rounded-lg p-3 text-sm ${done ? "bg-green-50 text-green-900" : "bg-gray-50 text-gray-500"}`}><span className="font-semibold">{done ? "✓" : `${index + 1}.`} <T k={String(label)} /></span></li>)}
      </ol>
    </div>

    <div className="rounded-xl border-2 border-green-200 bg-green-50 p-4 text-sm text-green-950">
      <p className="text-xs font-bold uppercase tracking-wide text-green-800"><T k="What happens next" /></p>
      {status === "approved" && <p className="mt-1 leading-6"><T k="Meet in person, inspect the equipment, pay cash directly to the owner, and sign the handover section of the printed receipt. The person who records the handover automatically confirms their side; the other party confirms receipt." /></p>}
      {status === "ongoing" && <p className="mt-1 leading-6"><T k="Meet on the agreed return date, inspect the equipment together, sign the return section, and record the return here. The person recording it automatically confirms their side." /></p>}
      {status === "completed" && <p className="mt-1 leading-6"><T k="This rental is completed. Keep your signed paper receipt. Any unresolved damage report remains separate." /></p>}
      {status === "pending" && <p className="mt-1 leading-6"><T k="Your request is waiting for the equipment owner. The printable receipt becomes available after approval." /></p>}
      {status === "rejected" && <p className="mt-1 leading-6"><T k="This rental request was not approved." /></p>}
      {status === "cancelled" && <p className="mt-1 leading-6"><T k="This rental request was cancelled." /></p>}
    </div>

    <details open={status !== "rejected" && status !== "cancelled"}>
      <summary className="cursor-pointer font-semibold text-gray-900"><T k="Rental agreement and paper receipt" /></summary>
      {agreement ? <div className="mt-3 space-y-2 text-sm">
        <pre className="max-h-56 overflow-auto whitespace-pre-wrap rounded-lg bg-gray-50 p-3 font-sans">{agreement.agreement_content}</pre>
        <p><T k="Farmer:" /> {agreement.renter_signature_name} · {new Date(agreement.renter_signed_at).toLocaleString("en-PH")}</p>
        <p><T k="Owner:" /> {agreement.owner_signature_name ?? t("Awaiting countersignature")}{agreement.owner_signed_at ? ` · ${new Date(agreement.owner_signed_at).toLocaleString("en-PH")}` : ""}</p>
        <button type="button" disabled={!agreement.finalized_at || busy} onClick={() => void printReceipt()} className="rounded-lg bg-green-700 px-4 py-2 font-semibold text-white transition disabled:cursor-not-allowed disabled:bg-gray-300 disabled:text-gray-600 disabled:opacity-100"><T k={t("Check & Print Rental Receipt")} /></button>
        {!agreement.finalized_at && <p className="mt-2 rounded-lg bg-amber-50 p-3 text-sm font-semibold text-amber-900"><T k="Printing is unavailable. The owner must approve and sign the rental agreement first." /></p>}
      </div> : <p className="mt-2 text-sm text-gray-500"><T k="Agreement record not available." /></p>}
    </details>

    {currentType && <div>
      <h3 className="font-semibold text-gray-900">{currentType === "handover" ? t("Signed handover receipt") : t("Signed return receipt")}</h3>
      {!currentRecord && <div className="mt-2 rounded-xl border border-gray-200 p-4 text-sm">
        <p>{currentType === "handover" ? t("After meeting in person, inspecting the equipment, and signing Section A of the printed receipt, either party can record that the signed handover receipt is complete. This confirms the recording party's side.") : t("After meeting in person, inspecting the returned equipment, and signing Section B of the printed receipt, either party can record that the signed return receipt is complete. This confirms the recording party's side.")}</p>
        <button type="button" disabled={busy} onClick={() => setPendingAction({ kind: "record", inspectionType: currentType })} className="mt-3 rounded-lg bg-green-700 px-4 py-2 font-semibold text-white disabled:opacity-50">{currentType === "handover" ? t("Confirm Signed Handover Receipt") : t("Confirm Signed Return Receipt")}</button>
      </div>}
      {currentRecord && <div className="mt-2 rounded-xl border-2 border-green-200 bg-green-50 p-4">
        <p className={`text-base font-extrabold uppercase tracking-wide ${bothConfirmed ? "text-green-800" : "text-amber-800"}`}>{bothConfirmed ? `✓ ${currentType} fully confirmed` : `${currentType} recorded — awaiting confirmation`}</p>
        <p className="mt-1 text-xs text-gray-600"><T k="Recorded" /> {new Date(currentRecord.created_at).toLocaleString("en-PH")}</p>
        <div className="mt-3 grid gap-2 sm:grid-cols-2">
          <div className={`rounded-lg p-3 text-sm font-semibold ${farmerConfirmed ? "bg-green-100 text-green-900" : "bg-white text-gray-600"}`}>{farmerConfirmed ? "✓ Farmer confirmed" : "○ Waiting for farmer"}</div>
          <div className={`rounded-lg p-3 text-sm font-semibold ${ownerConfirmed ? "bg-green-100 text-green-900" : "bg-white text-gray-600"}`}>{ownerConfirmed ? "✓ Owner confirmed" : "○ Waiting for owner"}</div>
        </div>
        {!bothConfirmed && !(role === "farmer" ? farmerConfirmed : ownerConfirmed) && <button type="button" disabled={busy} onClick={() => setPendingAction({ kind: "ack", inspection: currentRecord })} className="mt-3 rounded-lg bg-green-700 px-4 py-2 font-semibold text-white disabled:opacity-50"><T k="Confirm" /> {currentType}</button>}
        {bothConfirmed && <p className="mt-3 text-sm font-semibold text-green-900"><T k="Both parties have confirmed." /> {role === "owner" ? t("You can now move the rental to the next stage.") : t("The owner can now move the rental to the next stage.")}</p>}
      </div>}
    </div>}

    {(status === "ongoing" || status === "completed") && <div className="rounded-xl border border-amber-200 bg-amber-50 p-4">
      <h3 className="font-semibold text-amber-950"><T k="If something goes wrong" /></h3>
      <p className="mt-1 text-sm leading-6 text-amber-950"><T k="Contact the other rental party directly and refer to your finalized rental agreement and signed handover or return receipt. Keep your own records of messages, payment acknowledgements, and any relevant evidence. AgRent does not investigate incidents or decide who is responsible." /></p>
      <p className="mt-2 text-sm leading-6 text-amber-950"><T k="If you cannot resolve the disagreement, consider seeking independent mediation or legal assistance." /></p>
    </div>}
    {message && <p role="status" className="rounded-lg bg-blue-50 p-3 text-sm font-medium text-blue-900"><T k={String(message)} /></p>}

    {printReady && agreement && typeof document !== "undefined" && createPortal(
      <div className="agrent-print-root">
        <style>{`
          @media screen { .agrent-print-root { display: none !important; } }
          @media print {
            @page { size: A4; margin: 12mm; }
            html, body { margin: 0 !important; padding: 0 !important; height: auto !important; overflow: visible !important; }
            body > *:not(.agrent-print-root) { display: none !important; }
            .agrent-print-root { display: block !important; width: 100% !important; color: #111 !important; background: #fff !important; }
            .agrent-print-area { display: block !important; width: 100% !important; color: #111 !important; background: #fff !important; font-family: Arial, sans-serif !important; }
            .agrent-print-area section { break-inside: avoid; page-break-inside: avoid; }
            .agrent-print-area pre { white-space: pre-wrap !important; overflow-wrap: anywhere !important; }
          }
        `}</style>
        <div className="agrent-print-area">
          <h1 className="text-center text-2xl font-bold">AgRent</h1>
          <h2 className="mb-5 text-center font-semibold"><T k={"Equipment Rental Agreement & Physical Receipt"} /></h2>
          <pre className="whitespace-pre-wrap border border-gray-400 p-4 font-sans text-sm">{agreement.agreement_content}</pre>
          <p className="mt-4 text-sm"><b><T k="Payment:" /></b> <T k="Cash paid directly by the farmer to the equipment owner. AgRent does not collect or verify payment. Both parties should keep their own payment acknowledgement." /></p>
          <section className="mt-5 border border-gray-500 p-4 text-sm"><b><T k="A. SIGNED HANDOVER RECEIPT" /></b><p className="mt-2"><T k="We met in person, inspected the equipment together, and recorded visible condition concerns and included accessories before handover." /></p><p className="mt-4"><T k="Date: ____________________ Time: ____________________" /></p><p className="mt-4"><T k="Condition / existing concerns / accessories: ____________________________________________" /></p><p className="mt-8 border-t border-black pt-2"><T k="Equipment Owner Signature / Printed Name" /></p><p className="mt-8 border-t border-black pt-2"><T k="Farmer Signature / Printed Name" /></p></section>
          <section className="mt-5 border border-gray-500 p-4 text-sm"><b><T k="B. SIGNED RETURN RECEIPT" /></b><p className="mt-2"><T k="We met in person, inspected the returned equipment together, and recorded visible condition concerns and included accessories." /></p><p className="mt-4"><T k="Date: ____________________ Time: ____________________" /></p><p className="mt-4"><T k="Condition / concerns / missing accessories: ____________________________________________" /></p><p className="mt-8 border-t border-black pt-2"><T k="Equipment Owner Signature / Printed Name" /></p><p className="mt-8 border-t border-black pt-2"><T k="Farmer Signature / Printed Name" /></p></section>
          <p className="mt-4 text-xs"><T k="Both parties should sign the relevant section at the actual exchange and keep a copy. Do not sign the return section in advance. This receipt records party observations and acknowledgements; it does not waive rights concerning hidden defects or unresolved disputes. AgRent does not witness or independently verify the physical exchange." /></p>
        </div>
      </div>, document.body
    )}

    <ActionDialog
      open={Boolean(pendingAction)}
      title={pendingAction?.kind === "record" ? `Confirm signed ${pendingAction.inspectionType} receipt?` : `Confirm ${pendingAction?.kind === "ack" ? pendingAction.inspection.inspection_type : "exchange"}?`}
      description={pendingAction?.kind === "record"
        ? `Only continue after both parties have met in person and signed the ${pendingAction.inspectionType === "handover" ? "handover" : "return"} section of the printed receipt. This records that the signed receipt is complete and confirms your side.`
        : "Confirm only if you personally took part in this physical exchange and signed the paper receipt."}
      confirmLabel={pendingAction?.kind === "record" ? "Confirm signed receipt" : "Yes, confirm"}
      busy={busy}
      onCancel={() => setPendingAction(null)}
      onConfirm={() => { if (pendingAction?.kind === "record") void createRecord(pendingAction.inspectionType); else if (pendingAction?.kind === "ack") void acknowledge(pendingAction.inspection); }}
    />
  </section>;
}

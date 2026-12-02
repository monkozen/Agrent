"use client";

import { useEffect, useState } from "react";
import { createClient } from "@/lib/supabase/client";

type Inspection = {
  id: string; inspection_type: "handover" | "return"; condition_notes: string;
  checklist: Record<string, boolean>; photo_paths: string[];
  renter_acknowledged_at: string | null; owner_acknowledged_at: string | null;
};
type Agreement = { agreement_content: string; renter_signature_name: string; renter_signed_at: string; owner_signature_name: string | null; owner_signed_at: string | null; finalized_at: string | null };

export default function RentalEvidencePanel({ reservationId, role, status }: { reservationId: string; role: "farmer" | "owner"; status: string }) {
  const supabase = createClient();
  const [agreement, setAgreement] = useState<Agreement | null>(null);
  const [inspections, setInspections] = useState<Inspection[]>([]);
  const [notes, setNotes] = useState("");
  const inspectionType: "handover" | "return" = status === "approved" ? "handover" : "return";
  const [checks, setChecks] = useState<Record<string, boolean>>({
    engine: false, tires: false, brakes: false, lights: false, accessories: false, fuel: false, visibleDamage: false,
  });
  const [photos, setPhotos] = useState<FileList | null>(null);
  const [damage, setDamage] = useState("");
  const [photoUrls, setPhotoUrls] = useState<Record<string,string>>({});
  const [reports, setReports] = useState<{id:string;description:string;status:string;owner_response:string|null;renter_response:string|null}[]>([]);
  const [message, setMessage] = useState("");
  const [busy, setBusy] = useState(false);

  const refresh = async () => {
    const [a, i, d] = await Promise.all([
      supabase.from("rental_agreements").select("agreement_content,renter_signature_name,renter_signed_at,owner_signature_name,owner_signed_at,finalized_at").eq("reservation_id", reservationId).maybeSingle(),
      supabase.from("rental_inspections").select("id,inspection_type,condition_notes,checklist,photo_paths,renter_acknowledged_at,owner_acknowledged_at").eq("reservation_id", reservationId),
      supabase.from("rental_damage_reports").select("id,description,status,owner_response,renter_response").eq("reservation_id", reservationId).order("created_at", {ascending:false}),
    ]);
    if (a.data) setAgreement(a.data as Agreement);
    if (i.data) {
      const rows = i.data as Inspection[];
      setInspections(rows);
      const paths = rows.flatMap(row => row.photo_paths);
      const signed = await Promise.all(paths.map(async path => {
        const { data } = await supabase.storage.from("rental-evidence").createSignedUrl(path, 3600);
        return data?.signedUrl ? [path, data.signedUrl] as const : null;
      }));
      setPhotoUrls(Object.fromEntries(signed.filter((x): x is readonly [string,string] => x !== null)));
    }
    if (d.data) setReports(d.data as typeof reports);
  };
  useEffect(() => { void refresh(); }, [reservationId]);

  const createInspection = async () => {
    setBusy(true); setMessage("");
    const paths: string[] = [];
    if (photos?.length) {
      for (const file of Array.from(photos)) {
        if (!file.type.startsWith("image/") || file.size > 5 * 1024 * 1024) { setMessage("Photos must be images no larger than 5 MB each."); setBusy(false); return; }
        const path = `${reservationId}/${Date.now()}-${crypto.randomUUID()}-${file.name.replace(/[^a-zA-Z0-9._-]/g, "_")}`;
        const { error } = await supabase.storage.from("rental-evidence").upload(path, file, {contentType:file.type, upsert:false});
        if (error) { setMessage(`Photo upload failed: ${error.message}`); setBusy(false); return; }
        paths.push(path);
      }
    }
    const { data: auth } = await supabase.auth.getUser();
    if (!auth.user) { setMessage("Please sign in again."); setBusy(false); return; }
    const { error } = await supabase.from("rental_inspections").insert({reservation_id:reservationId,inspection_type:inspectionType,condition_notes:notes.trim(),checklist:checks,photo_paths:paths,submitted_by:auth.user.id});
    setMessage(error ? error.message : "Inspection submitted. The other party can now review and acknowledge it.");
    if (!error) { setNotes(""); setPhotos(null); await refresh(); }
    setBusy(false);
  };

  const acknowledge = async (inspection: Inspection) => {
    setBusy(true); setMessage("");
    const field = role === "farmer" ? "renter_acknowledged_at" : "owner_acknowledged_at";
    const { error } = await supabase.from("rental_inspections").update({[field]:new Date().toISOString()}).eq("id",inspection.id);
    setMessage(error ? error.message : "Your acknowledgement was recorded.");
    if (!error) await refresh();
    setBusy(false);
  };

  const fileDamage = async () => {
    if (!damage.trim()) return;
    setBusy(true);
    const { data: auth } = await supabase.auth.getUser();
    if (!auth.user) { setMessage("Please sign in again."); setBusy(false); return; }
    const { error } = await supabase.from("rental_damage_reports").insert({reservation_id:reservationId,description:damage.trim(),reported_by:auth.user.id});
    setMessage(error ? error.message : "Issue report submitted.");
    if (!error) { setDamage(""); await refresh(); }
    setBusy(false);
  };

  return <section className="mt-4 space-y-4 rounded-xl border border-gray-200 bg-white p-4">
    <details>
      <summary className="cursor-pointer font-semibold text-gray-900">Signed rental agreement</summary>
      {agreement ? <div className="mt-3 space-y-2 text-sm"><pre className="max-h-72 overflow-auto whitespace-pre-wrap rounded-lg bg-gray-50 p-3 font-sans">{agreement.agreement_content}</pre><p>Farmer: {agreement.renter_signature_name} · {new Date(agreement.renter_signed_at).toLocaleString("en-PH")}</p><p>Owner: {agreement.owner_signature_name ?? "Awaiting countersignature"}{agreement.owner_signed_at ? ` · ${new Date(agreement.owner_signed_at).toLocaleString("en-PH")}` : ""}</p></div> : <p className="mt-2 text-sm text-gray-500">Agreement record not available.</p>}
    </details>
    <div><h3 className="font-semibold text-gray-900">Condition inspections</h3>
      {inspections.map(i => <div key={i.id} className="mt-2 rounded-lg bg-gray-50 p-3 text-sm"><p className="font-medium capitalize">{i.inspection_type} inspection</p><p className="whitespace-pre-wrap">{i.condition_notes || "No notes"}</p><p className="mt-1 text-gray-600">Checklist: {Object.entries(i.checklist).map(([k,v])=>`${k}: ${v ? "OK" : "Not confirmed"}`).join(" · ")}</p><p className="mt-1">Farmer: {i.renter_acknowledged_at ? "Acknowledged" : "Pending"} · Owner: {i.owner_acknowledged_at ? "Acknowledged" : "Pending"}</p>{i.photo_paths.map(path=>photoUrls[path] && <a key={path} href={photoUrls[path]} target="_blank" rel="noreferrer" className="mr-3 text-green-700 underline">View evidence photo</a>)}{(role === "farmer" ? !i.renter_acknowledged_at : !i.owner_acknowledged_at) && <button disabled={busy} onClick={()=>void acknowledge(i)} className="mt-2 rounded-lg bg-green-700 px-3 py-1.5 text-white disabled:opacity-50">Acknowledge inspection</button>}</div>)}
      {((status === "approved" && !inspections.some(i=>i.inspection_type==="handover")) || (status === "ongoing" && !inspections.some(i=>i.inspection_type==="return"))) && <div className="mt-3 space-y-2 rounded-lg border p-3"><p className="text-sm font-medium">Submit {status === "approved" ? "handover" : "return"} inspection</p><textarea value={notes} onChange={e=>setNotes(e.target.value)} placeholder="Describe condition, dents/scratches, faults, fuel level and accessories..." className="w-full rounded border p-2 text-sm" rows={3}/><div className="grid grid-cols-2 gap-2 text-sm">{Object.keys(checks).map(k=><label key={k} className="flex gap-2"><input type="checkbox" checked={checks[k]} onChange={e=>setChecks(p=>({...p,[k]:e.target.checked}))}/>{k.replace(/([A-Z])/g," $1")}</label>)}</div><input type="file" accept="image/*" multiple onChange={e=>setPhotos(e.target.files)} className="block text-sm"/><p className="text-xs text-gray-500">Evidence photos: images up to 5 MB each.</p><button disabled={busy || !notes.trim()} onClick={()=>void createInspection()} className="rounded-lg bg-green-700 px-4 py-2 text-sm font-semibold text-white disabled:opacity-50">{busy ? "Saving..." : "Submit inspection"}</button></div>}
    </div>
    {(status === "ongoing" || status === "completed") && <div><h3 className="font-semibold">Report damage or an issue</h3><textarea value={damage} onChange={e=>setDamage(e.target.value)} rows={2} placeholder="Describe the incident, fault, loss or damage..." className="mt-2 w-full rounded border p-2 text-sm"/><button disabled={busy || !damage.trim()} onClick={()=>void fileDamage()} className="mt-2 rounded-lg border px-3 py-2 text-sm disabled:opacity-50">Submit report</button>{reports.map(r=><div key={r.id} className="mt-2 rounded bg-gray-50 p-3 text-sm"><p className="font-medium">{r.status.replace("_"," ")}</p><p>{r.description}</p>{r.owner_response && <p>Owner response: {r.owner_response}</p>}{r.renter_response && <p>Farmer response: {r.renter_response}</p>}</div>)}</div>}
    {message && <p role="status" className="text-sm text-blue-700">{message}</p>}
  </section>;
}

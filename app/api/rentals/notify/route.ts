import { NextResponse } from "next/server";
import { createClient as createSupabaseClient } from "@supabase/supabase-js";
import { createClient } from "@/lib/supabase/server";

const EVENT_TEXT: Record<string, { subject: string; heading: string; message: string }> = {
  request_submitted: { subject: "New AgRent rental request", heading: "New rental request", message: "A farmer has submitted a request for this equipment. Sign in to review it." },
  approved: { subject: "AgRent rental request approved", heading: "Rental request approved", message: "The owner approved the rental. Contact each other to arrange the meeting and cash payment directly." },
  rejected: { subject: "AgRent rental request update", heading: "Rental request not approved", message: "The owner did not approve this rental request. Sign in to view the latest status." },
  handover_recorded: { subject: "AgRent handover recorded", heading: "Handover confirmation recorded", message: "One party recorded the physical handover. The other party should sign in and confirm after checking the signed paper receipt." },
  handover_confirmed: { subject: "AgRent handover confirmed", heading: "Handover confirmed", message: "Both parties have confirmed the handover in AgRent. Keep your signed paper receipt." },
  return_recorded: { subject: "AgRent return recorded", heading: "Return confirmation recorded", message: "One party recorded the physical return. The other party should sign in and confirm after checking the signed paper receipt." },
  return_confirmed: { subject: "AgRent return confirmed", heading: "Return confirmed", message: "Both parties have confirmed the return in AgRent. Keep your signed paper receipt." },
  damage_reported: { subject: "AgRent damage or issue report", heading: "A rental issue was reported", message: "A party submitted a damage or issue report. Sign in to review it and provide a response if needed." },
  damage_response: { subject: "AgRent damage report response", heading: "A response was added to a rental issue", message: "The other party has added a response to a damage or issue report. Sign in to review the discussion." },
  completed: { subject: "AgRent rental completed", heading: "Rental completed", message: "The return has been confirmed and the rental is marked completed. Any unresolved damage report remains separate." },
  cancelled: { subject: "AgRent rental cancelled", heading: "Rental cancelled", message: "This rental request has been cancelled." },
};

export async function POST(request: Request) {
  try {
    const sessionClient = await createClient();
    const { data: auth } = await sessionClient.auth.getUser();
    if (!auth.user) return NextResponse.json({ error: "Sign in required." }, { status: 401 });

    const body = await request.json();
    const reservationId = String(body.reservationId ?? "");
    const event = String(body.event ?? "");
    const template = EVENT_TEXT[event];
    if (!reservationId || !template) return NextResponse.json({ error: "Invalid notification request." }, { status: 400 });

    const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
    const serviceKey = process.env.SUPABASE_SERVICE_ROLE_KEY;
    const resendKey = process.env.RESEND_API_KEY;
    const from = process.env.EMAIL_FROM;
    if (!url || !serviceKey || !resendKey || !from) {
      return NextResponse.json({ error: "Email is not configured. Add SUPABASE_SERVICE_ROLE_KEY, RESEND_API_KEY, and EMAIL_FROM." }, { status: 503 });
    }

    const admin = createSupabaseClient(url, serviceKey, { auth: { autoRefreshToken: false, persistSession: false } });
    const { data: reservation, error: reservationError } = await admin.from("reservations")
      .select("id,status,renter_id,equipment_id,start_date,end_date,start_time,end_time,rental_days,daily_rate,estimated_total,renter_note,owner_response_note")
      .eq("id", reservationId).single();
    if (reservationError || !reservation) return NextResponse.json({ error: "Rental not found." }, { status: 404 });

    const allowedStatus: Record<string, string[]> = {
      request_submitted: ["pending"], approved: ["approved"], rejected: ["rejected"], cancelled: ["cancelled"],
      handover_recorded: ["approved"], handover_confirmed: ["approved", "ongoing"],
      return_recorded: ["ongoing"], return_confirmed: ["ongoing", "completed"],
      damage_reported: ["ongoing", "completed"], damage_response: ["ongoing", "completed"], completed: ["completed"],
    };
    if (!allowedStatus[event]?.includes(reservation.status)) {
      return NextResponse.json({ error: "Notification does not match the current rental status." }, { status: 409 });
    }

    const { data: equipment } = await admin.from("equipment").select("name,location,owner_id").eq("id", reservation.equipment_id).single();
    if (!equipment || ![reservation.renter_id, equipment.owner_id].includes(auth.user.id)) {
      return NextResponse.json({ error: "You are not a party to this rental." }, { status: 403 });
    }
    const ownerOnlyEvents = ["approved", "rejected", "completed"];
    const farmerOnlyEvents = ["request_submitted", "cancelled"];
    if ((ownerOnlyEvents.includes(event) && auth.user.id !== equipment.owner_id) ||
        (farmerOnlyEvents.includes(event) && auth.user.id !== reservation.renter_id)) {
      return NextResponse.json({ error: "You cannot send this rental notification." }, { status: 403 });
    }

    if (["handover_recorded", "handover_confirmed", "return_recorded", "return_confirmed"].includes(event)) {
      const type = event.startsWith("handover") ? "handover" : "return";
      const { data: inspection } = await admin.from("rental_inspections").select("renter_acknowledged_at,owner_acknowledged_at").eq("reservation_id", reservationId).eq("inspection_type", type).maybeSingle();
      if (!inspection || (event.endsWith("confirmed") && (!inspection.renter_acknowledged_at || !inspection.owner_acknowledged_at))) {
        return NextResponse.json({ error: "The required rental confirmations are not recorded." }, { status: 409 });
      }
    }
    if (event === "damage_reported" || event === "damage_response") {
      const { count } = await admin.from("rental_damage_reports").select("id", { count: "exact", head: true }).eq("reservation_id", reservationId);
      if (!count) return NextResponse.json({ error: "No damage report was found." }, { status: 409 });
    }

    const [farmerAuth, ownerAuth, farmerProfile, ownerProfile] = await Promise.all([
      admin.auth.admin.getUserById(reservation.renter_id),
      admin.auth.admin.getUserById(equipment.owner_id),
      admin.from("profiles").select("full_name").eq("id", reservation.renter_id).single(),
      admin.from("profiles").select("full_name").eq("id", equipment.owner_id).single(),
    ]);
    const recipients = [farmerAuth.data.user?.email, ownerAuth.data.user?.email].filter((value): value is string => Boolean(value));
    if (!recipients.length) return NextResponse.json({ error: "No recipient email address is available." }, { status: 422 });

    const money = (value: number) => `₱${Number(value).toLocaleString("en-PH", { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`;
    const details = [
      ["Equipment", equipment.name], ["Owner", ownerProfile.data?.full_name ?? "Equipment owner"],
      ["Farmer", farmerProfile.data?.full_name ?? "Farmer"], ["Location", equipment.location ?? "Not specified"],
      ["Pickup", `${reservation.start_date} ${String(reservation.start_time ?? "").slice(0, 5)}`],
      ["Return", `${reservation.end_date} ${String(reservation.end_time ?? "").slice(0, 5)}`],
      ["Duration", `${reservation.rental_days} day(s)`], ["Daily rate", money(reservation.daily_rate)],
      ["Estimated total", money(reservation.estimated_total)], ["Payment", "Cash, paid directly to the equipment owner"],
      ["Status", reservation.status], ["Reservation ID", reservation.id],
      ...(reservation.owner_response_note ? [["Owner note", reservation.owner_response_note]] : []),
    ];
    const rows = details.map(([label, value]) => `<tr><td style="padding:7px 10px;color:#555;border-bottom:1px solid #eee">${label}</td><td style="padding:7px 10px;border-bottom:1px solid #eee"><b>${String(value).replace(/[&<>"']/g, c => ({ "&":"&amp;", "<":"&lt;", ">":"&gt;", '"':"&quot;", "'":"&#39;" }[c] ?? c))}</b></td></tr>`).join("");
    const html = `<div style="font-family:Arial,sans-serif;color:#17211b;max-width:640px;margin:auto"><h2 style="color:#166534">${template.heading}</h2><p>${template.message}</p><table style="border-collapse:collapse;width:100%">${rows}</table><p style="margin-top:20px">Cash payment is handled directly between the farmer and equipment owner. AgRent does not collect, hold, or verify payment.</p><p>Sign in to AgRent to view the rental details and next steps.</p><p style="color:#666;font-size:12px">This is an automated rental notification. Do not reply to this email.</p></div>`;
    // Resend's onboarding@resend.dev sender is test-only. Send test messages
    // to the account owner's verified address instead of attempting real users.
    const testRecipient = process.env.RESEND_TEST_EMAIL?.trim();
    const isResendTestSender = from.toLowerCase().includes("onboarding@resend.dev");
    if (isResendTestSender && !testRecipient) {
      return NextResponse.json({ sent: false, reason: "test_sender_requires_test_email" });
    }
    const deliveryRecipients = isResendTestSender ? [testRecipient!] : recipients;
    const sent = await fetch("https://api.resend.com/emails", {
      method: "POST",
      headers: { Authorization: `Bearer ${resendKey}`, "Content-Type": "application/json" },
      body: JSON.stringify({ from, to: deliveryRecipients, subject: template.subject, html }),
    });
    if (!sent.ok) {
      const providerMessage = await sent.text().catch(() => "");
      console.warn("Resend rejected an AgRent notification:", sent.status, providerMessage.slice(0, 500));
      // Email is an optional notification. Do not turn a successful rental action into an API error.
      return NextResponse.json({ sent: false, reason: "provider_rejected" });
    }
    return NextResponse.json({ sent: true });
  } catch (error) {
    console.error("Rental notification error:", error);
    return NextResponse.json({ error: "Could not send notification." }, { status: 500 });
  }
}

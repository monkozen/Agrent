import { NextResponse } from "next/server";

import { requireApiRole } from "@/lib/auth/require-api-role";
import { createAdminClient } from "@/lib/supabase/admin";
import { readJsonBody } from "@/lib/security/request-body";
import { recordEmailDelivery } from "@/lib/notifications/email-delivery";

const EVENT_TEXT: Record<
  string,
  {
    subject: string;
    heading: string;
    message: string;
  }
> = {
  request_submitted: {
    subject: "New Agrent rental request",
    heading: "New rental request",
    message:
      "A farmer has submitted a request for this equipment. Sign in to review it.",
  },

  approved: {
    subject: "Agrent rental request approved",
    heading: "Rental request approved",
    message:
      "The owner approved the rental. Contact each other to arrange the meeting and cash payment directly.",
  },

  rejected: {
    subject: "Agrent rental request update",
    heading: "Rental request not approved",
    message:
      "The owner did not approve this rental request. Sign in to view the latest status.",
  },

  handover_recorded: {
    subject: "Agrent handover recorded",
    heading: "Handover confirmation recorded",
    message:
      "One party recorded the physical handover. The other party should sign in and confirm after checking the signed paper receipt.",
  },

  handover_confirmed: {
    subject: "Agrent handover confirmed",
    heading: "Handover confirmed",
    message:
      "Both parties have confirmed the handover in Agrent. Keep your signed paper receipt.",
  },

  return_recorded: {
    subject: "Agrent return recorded",
    heading: "Return confirmation recorded",
    message:
      "One party recorded the physical return. The other party should sign in and confirm after checking the signed paper receipt.",
  },

  return_confirmed: {
    subject: "Agrent return confirmed",
    heading: "Return confirmed",
    message:
      "Both parties have confirmed the return in Agrent. Keep your signed paper receipt.",
  },

  completed: {
    subject: "Agrent rental completed",
    heading: "Rental completed",
    message:
      "The return has been confirmed and the rental is marked completed.",
  },

  cancelled: {
    subject: "Agrent rental cancelled",
    heading: "Rental cancelled",
    message:
      "This rental request has been cancelled.",
  },
};

const uuidPattern =
  /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

const allowedStatus: Record<string, string[]> = {
  request_submitted: ["pending"],
  approved: ["approved"],
  rejected: ["rejected"],
  cancelled: ["cancelled"],
  handover_recorded: ["approved"],
  handover_confirmed: ["approved", "ongoing"],
  return_recorded: ["ongoing"],
  return_confirmed: ["ongoing", "completed"],
  completed: ["completed"],
};

const ownerOnlyEvents = [
  "approved",
  "rejected",
  "completed",
];

const farmerOnlyEvents = [
  "request_submitted",
  "cancelled",
];

const inspectionEvents = [
  "handover_recorded",
  "handover_confirmed",
  "return_recorded",
  "return_confirmed",
];

function escapeHtml(value: unknown): string {
  return String(value).replace(
    /[&<>"']/g,
    (character) =>
      ({
        "&": "&amp;",
        "<": "&lt;",
        ">": "&gt;",
        '"': "&quot;",
        "'": "&#39;",
      })[character] ?? character
  );
}

function formatMoney(value: number): string {
  return `₱${Number(value).toLocaleString("en-PH", {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  })}`;
}

export async function POST(request: Request) {
  try {
    // 1. Authentication and account authorization
    const authorization = await requireApiRole([
      "farmer",
      "owner",
    ]);

    if (!authorization.ok) {
      return authorization.response;
    }

    // 2. Request body protection (maximum 2 KB)
    const body = await readJsonBody(request, 2048);

    if (!body.ok) {
      return body.response;
    }

    // 3. Runtime input validation
    if (
      typeof body.data !== "object" ||
      body.data === null ||
      Array.isArray(body.data)
    ) {
      return NextResponse.json(
        { error: "Invalid notification request." },
        { status: 400 }
      );
    }

    const input = body.data as Record<string, unknown>;

    if (
      Object.keys(input).some(
        (key) =>
          key !== "reservationId" &&
          key !== "event"
      ) ||
      typeof input.reservationId !== "string" ||
      typeof input.event !== "string" ||
      !uuidPattern.test(input.reservationId) ||
      !Object.prototype.hasOwnProperty.call(
        EVENT_TEXT,
        input.event
      )
    ) {
      return NextResponse.json(
        { error: "Invalid notification request." },
        { status: 400 }
      );
    }

    const reservationId =
      input.reservationId.toLowerCase();

    const event = input.event;
    const template = EVENT_TEXT[event];

    // 4. Verify email configuration
    const resendKey = process.env.RESEND_API_KEY;
    const from = process.env.EMAIL_FROM;

    if (!resendKey || !from) {
      return NextResponse.json(
        {
          error:
            "Email service is temporarily unavailable.",
        },
        { status: 503 }
      );
    }

    // Reuse the secure server-only Supabase client.
    const admin = createAdminClient();

    // 5. Retrieve the reservation
    const {
      data: reservation,
      error: reservationError,
    } = await admin
      .from("reservations")
      .select(`
        id,
        status,
        renter_id,
        equipment_id,
        start_date,
        end_date,
        start_time,
        end_time,
        rental_days,
        daily_rate,
        estimated_total,
        renter_note,
        owner_response_note
      `)
      .eq("id", reservationId)
      .single();

    if (reservationError || !reservation) {
      return NextResponse.json(
        { error: "Rental not found." },
        { status: 404 }
      );
    }

    // 6. Retrieve the equipment and its owner
    const { data: equipment } = await admin
      .from("equipment")
      .select("name, location, owner_id")
      .eq("id", reservation.equipment_id)
      .single();

    // Verify that the authenticated user is
    // actually a participant in this rental.
    if (
      !equipment ||
      ![
        reservation.renter_id,
        equipment.owner_id,
      ].includes(authorization.userId)
    ) {
      return NextResponse.json(
        {
          error: "You are not a party to this rental.",
        },
        { status: 403 }
      );
    }

    // 7. Verify event-specific authorization
    if (
      (
        ownerOnlyEvents.includes(event) &&
        authorization.userId !== equipment.owner_id
      ) ||
      (
        farmerOnlyEvents.includes(event) &&
        authorization.userId !== reservation.renter_id
      )
    ) {
      return NextResponse.json(
        {
          error:
            "You cannot send this rental notification.",
        },
        { status: 403 }
      );
    }

    // Verify rental status only AFTER confirming
    // rental participation and event authorization.
    if (
      !allowedStatus[event]?.includes(
        reservation.status
      )
    ) {
      return NextResponse.json(
        {
          error:
            "Notification does not match the current rental status.",
        },
        { status: 409 }
      );
    }

    // 8. Verify handover and return inspections
    if (inspectionEvents.includes(event)) {
      const type = event.startsWith("handover")
        ? "handover"
        : "return";

      const {
        data: inspection,
        error: inspectionError,
      } = await admin
        .from("rental_inspections")
        .select(`
          submitted_by,
          renter_acknowledged_at,
          owner_acknowledged_at
        `)
        .eq("reservation_id", reservationId)
        .eq("inspection_type", type)
        .maybeSingle();

      if (inspectionError) {
        console.error(
          "Rental notification inspection lookup failed."
        );

        return NextResponse.json(
          {
            error:
              "Unable to verify rental inspection.",
          },
          { status: 503 }
        );
      }

      if (!inspection) {
        return NextResponse.json(
          {
            error:
              "The required inspection is not recorded.",
          },
          { status: 409 }
        );
      }

      // Only the actual inspection submitter can
      // request a recorded notification.
      if (
        event.endsWith("recorded") &&
        inspection.submitted_by !==
          authorization.userId
      ) {
        return NextResponse.json(
          {
            error:
              "You cannot send this notification.",
          },
          { status: 403 }
        );
      }

      // Confirmed notifications require
      // acknowledgment from both parties.
      if (
        event.endsWith("confirmed") &&
        (
          !inspection.renter_acknowledged_at ||
          !inspection.owner_acknowledged_at
        )
      ) {
        return NextResponse.json(
          {
            error:
              "Both parties must confirm the inspection.",
          },
          { status: 409 }
        );
      }
    }

    // 9. Retrieve verified recipient information
    const [
      farmerAuth,
      ownerAuth,
      farmerProfile,
      ownerProfile,
    ] = await Promise.all([
      admin.auth.admin.getUserById(
        reservation.renter_id
      ),

      admin.auth.admin.getUserById(
        equipment.owner_id
      ),

      admin
        .from("profiles")
        .select("full_name")
        .eq("id", reservation.renter_id)
        .single(),

      admin
        .from("profiles")
        .select("full_name")
        .eq("id", equipment.owner_id)
        .single(),
    ]);

    const recipients = [
      farmerAuth.data.user?.email,
      ownerAuth.data.user?.email,
    ].filter(
      (value): value is string => Boolean(value)
    );

    if (!recipients.length) {
      return NextResponse.json(
        {
          error:
            "No recipient email address is available.",
        },
        { status: 422 }
      );
    }

    // 10. Build the rental email
    const details = [
      ["Equipment", equipment.name],

      [
        "Owner",
        ownerProfile.data?.full_name ??
          "Equipment owner",
      ],

      [
        "Farmer",
        farmerProfile.data?.full_name ?? "Farmer",
      ],

      [
        "Location",
        equipment.location ?? "Not specified",
      ],

      [
        "Pickup",
        `${reservation.start_date} ${String(
          reservation.start_time ?? ""
        ).slice(0, 5)}`,
      ],

      [
        "Return",
        `${reservation.end_date} ${String(
          reservation.end_time ?? ""
        ).slice(0, 5)}`,
      ],

      [
        "Duration",
        `${reservation.rental_days} day(s)`,
      ],

      [
        "Daily rate",
        formatMoney(reservation.daily_rate),
      ],

      [
        "Estimated total",
        formatMoney(reservation.estimated_total),
      ],

      [
        "Payment",
        "Cash, paid directly to the equipment owner",
      ],

      ["Status", reservation.status],

      ["Reservation ID", reservation.id],

      ...(reservation.owner_response_note
        ? [
            [
              "Owner note",
              reservation.owner_response_note,
            ],
          ]
        : []),
    ];

    // Escape dynamic values before inserting
    // them into the HTML email.
    const rows = details
      .map(
        ([label, value]) => `
          <tr>
            <td style="padding:7px 10px;color:#555;border-bottom:1px solid #eee">
              ${escapeHtml(label)}
            </td>

            <td style="padding:7px 10px;border-bottom:1px solid #eee">
              <b>${escapeHtml(value)}</b>
            </td>
          </tr>
        `
      )
      .join("");

    const html = `
      <div style="font-family:Arial,sans-serif;color:#17211b;max-width:640px;margin:auto">

        <h2 style="color:#166534">
          ${escapeHtml(template.heading)}
        </h2>

        <p>
          ${escapeHtml(template.message)}
        </p>

        <table style="border-collapse:collapse;width:100%">
          ${rows}
        </table>

        <p style="margin-top:20px">
          Cash payment is handled directly between the
          farmer and equipment owner. Agrent does not
          collect, hold, or verify payment.
        </p>

        <p>
          Sign in to Agrent to view the rental details
          and next steps.
        </p>

        <p style="color:#666;font-size:12px">
          This is an automated rental notification.
          Do not reply to this email.
        </p>

      </div>
    `;

    // 11. Preserve Resend test sender support
    const testRecipient =
      process.env.RESEND_TEST_EMAIL?.trim();

    const isResendTestSender = from
      .toLowerCase()
      .includes("onboarding@resend.dev");

    if (isResendTestSender && !testRecipient) {
      return NextResponse.json({
        sent: false,
        reason: "test_sender_requires_test_email",
      });
    }

    const deliveryRecipients = isResendTestSender
      ? [testRecipient!]
      : recipients;

    // 12. Persistent duplicate prevention
    // and notification delivery quota
    const {
      data: claimData,
      error: claimError,
    } = await admin.rpc(
      "claim_rental_notification",
      {
        p_user_id: authorization.userId,
        p_reservation_id: reservationId,
        p_event: event,
      }
    );

    const claim = claimData?.[0];

    // Fail closed if notification allowance
    // cannot be verified.
    if (claimError || !claim) {
      console.error(
        "Rental notification claim failed.",
        {
          code: claimError?.code,
        }
      );

      return NextResponse.json(
        {
          error:
            "Unable to verify notification allowance.",
        },
        { status: 503 }
      );
    }

    // Prevent repeated email attempts for
    // the same reservation and event.
    if (claim.result === "duplicate") {
      return NextResponse.json({
        sent: false,
        reason: "already_attempted",
      });
    }

    // Enforce the persistent notification quota.
    if (claim.result === "limited") {
      const retryAfter = Math.max(
        1,
        Number(claim.retry_after) || 60
      );

      return NextResponse.json(
        {
          error: "Too many notification requests.",
          retryAfter,
        },
        {
          status: 429,
          headers: {
            "Retry-After": String(retryAfter),
            "Cache-Control": "no-store",
          },
        }
      );
    }

    // Reject unexpected database responses.
    if (claim.result !== "allowed") {
      console.error(
        "Unexpected notification claim result."
      );

      return NextResponse.json(
        {
          error:
            "Unable to verify notification allowance.",
        },
        { status: 503 }
      );
    }

    // 13. Deliver the authorized email via Resend and track the result.
    let sent: Response;

    try {
      sent = await fetch(
        "https://api.resend.com/emails",
        {
          method: "POST",
          headers: {
            Authorization: `Bearer ${resendKey}`,
            "Content-Type": "application/json",
          },
          body: JSON.stringify({
            from,
            to: deliveryRecipients,
            subject: template.subject,
            html,
          }),
          signal: AbortSignal.timeout(15000),
        }
      );
    } catch {
      await recordEmailDelivery({
        reservationId,
        event,
        status: "unknown",
      });

      return NextResponse.json({
        sent: false,
        reason: "provider_unavailable",
      });
    }

    if (!sent.ok) {
      const status =
        sent.status >= 400 &&
        sent.status < 500 &&
        sent.status !== 408 &&
        sent.status !== 409
          ? "rejected"
          : "unknown";

      await recordEmailDelivery({
        reservationId,
        event,
        status,
        httpStatus: sent.status,
      });

      return NextResponse.json({
        sent: false,
        reason:
          status === "rejected"
            ? "provider_rejected"
            : "provider_unavailable",
      });
    }

    const providerResult = await sent
      .json()
      .catch(() => null);

    const messageId =
      typeof providerResult?.id === "string" &&
      providerResult.id.length <= 200
        ? providerResult.id
        : null;

    await recordEmailDelivery({
      reservationId,
      event,
      status: "accepted",
      messageId,
      httpStatus: sent.status,
    });

    return NextResponse.json({
      sent: true,
    });
  } catch (error) {
    console.error(
      "Rental notification error:",
      error
    );

    return NextResponse.json(
      {
        error: "Could not send notification.",
      },
      { status: 500 }
    );
  }
}

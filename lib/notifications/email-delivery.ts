
import "server-only";

import { createAdminClient } from "@/lib/supabase/admin";

export type EmailDeliveryStatus =
  | "accepted"
  | "rejected"
  | "unknown";

type EmailDeliveryResult = {
  reservationId: string;
  event: string;
  status: EmailDeliveryStatus;
  messageId?: string | null;
  httpStatus?: number | null;
};

export async function recordEmailDelivery(
  result: EmailDeliveryResult
): Promise<boolean> {
  try {
    const admin = createAdminClient();

    const { data, error } = await admin.rpc(
      "record_rental_email_result",
      {
        p_reservation_id: result.reservationId,
        p_event: result.event,
        p_status: result.status,
        p_message_id: result.messageId ?? null,
        p_http_status: result.httpStatus ?? null,
      }
    );

    if (error || data !== true) {
      console.error(
        "Unable to record rental email delivery result.",
        { code: error?.code }
      );

      return false;
    }

    return true;
  } catch {
    console.error(
      "Rental email delivery tracking unavailable."
    );

    return false;
  }
}

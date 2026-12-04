
import { createClient } from "@/lib/supabase/client";
import type { Notification } from "./types";

export async function fetchNotifications(
  userId: string,
  limit = 10
): Promise<{
  notifications: Notification[];
  unreadCount: number;
}> {
  const supabase = createClient();

  const [notificationResult, countResult] =
    await Promise.all([
      supabase
        .from("notifications")
        .select(
          "id, recipient_id, event_type, entity_id, entity_name, destination, read_at, created_at"
        )
        .eq("recipient_id", userId)
        .order("created_at", { ascending: false })
        .order("id", { ascending: false })
        .limit(limit),

      supabase
        .from("notifications")
        .select("id", {
          count: "exact",
          head: true,
        })
        .eq("recipient_id", userId)
        .is("read_at", null),
    ]);

  if (notificationResult.error) {
    throw notificationResult.error;
  }

  if (countResult.error) {
    throw countResult.error;
  }

  return {
    notifications:
      (notificationResult.data ?? []) as Notification[],
    unreadCount: countResult.count ?? 0,
  };
}

export async function markNotificationAsRead(
  userId: string,
  notificationId: string
): Promise<void> {
  const supabase = createClient();

  const { error } = await supabase
    .from("notifications")
    .update({
      read_at: new Date().toISOString(),
    })
    .eq("id", notificationId)
    .eq("recipient_id", userId)
    .is("read_at", null);

  if (error) {
    throw error;
  }
}

export async function markAllNotificationsAsRead(
  userId: string
): Promise<void> {
  const supabase = createClient();

  const { error } = await supabase
    .from("notifications")
    .update({
      read_at: new Date().toISOString(),
    })
    .eq("recipient_id", userId)
    .is("read_at", null);

  if (error) {
    throw error;
  }
}


export async function fetchNotificationPage(
  userId: string,
  page: number,
  unreadOnly = false,
  pageSize = 20
): Promise<{
  notifications: Notification[];
  totalCount: number;
  unreadCount: number;
}> {
  const supabase = createClient();

  const from = (page - 1) * pageSize;
  const to = from + pageSize - 1;

  let query = supabase
    .from("notifications")
    .select(
      "id, recipient_id, event_type, entity_id, entity_name, destination, read_at, created_at"
    )
    .eq("recipient_id", userId);

  if (unreadOnly) {
    query = query.is("read_at", null);
  }

  const [pageResult, totalResult, unreadResult] =
    await Promise.all([
      query
        .order("created_at", { ascending: false })
        .order("id", { ascending: false })
        .range(from, to),

      supabase
        .from("notifications")
        .select("id", { count: "exact", head: true })
        .eq("recipient_id", userId),

      supabase
        .from("notifications")
        .select("id", { count: "exact", head: true })
        .eq("recipient_id", userId)
        .is("read_at", null),
    ]);

  if (pageResult.error) throw pageResult.error;
  if (totalResult.error) throw totalResult.error;
  if (unreadResult.error) throw unreadResult.error;

  return {
    notifications: (pageResult.data ?? []) as Notification[],
    totalCount: totalResult.count ?? 0,
    unreadCount: unreadResult.count ?? 0,
  };
}


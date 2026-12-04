
import { createClient } from "@/lib/supabase/client";

export function subscribeToNotifications(
  userId: string,
  onChange: () => void
): () => void {
  const supabase = createClient();

  let disposed = false;
  let timer: ReturnType<typeof setTimeout> | null = null;

  function refresh() {
    if (disposed) return;

    if (timer) {
      clearTimeout(timer);
    }

    timer = setTimeout(() => {
      if (!disposed) {
        onChange();
      }
    }, 200);
  }

  const channel = supabase
    .channel(
      `notifications:${userId}:${crypto.randomUUID()}`
    )
    .on(
      "postgres_changes",
      {
        event: "INSERT",
        schema: "public",
        table: "notifications",
        filter: `recipient_id=eq.${userId}`,
      },
      refresh
    )
    .on(
      "postgres_changes",
      {
        event: "UPDATE",
        schema: "public",
        table: "notifications",
        filter: `recipient_id=eq.${userId}`,
      },
      refresh
    )
    .subscribe((status) => {
      if (status === "SUBSCRIBED") {
        refresh();
      }

      if (
        status === "CHANNEL_ERROR" ||
        status === "TIMED_OUT"
      ) {
        console.warn(
          "Notification realtime connection interrupted."
        );
      }
    });

  return () => {
    disposed = true;

    if (timer) {
      clearTimeout(timer);
    }

    void supabase.removeChannel(channel);
  };
}

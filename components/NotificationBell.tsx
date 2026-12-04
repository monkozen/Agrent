"use client";

import {
  useEffect,
  useId,
  useRef,
  useState,
} from "react";

import { useRouter } from "next/navigation";
import {
  Bell,
  BellOff,
  CheckCheck,
  ChevronRight,
  LoaderCircle,
} from "lucide-react";

import { createClient } from "@/lib/supabase/client";
import { useLang } from "@/lib/i18n";

import {
  fetchNotifications,
  markNotificationAsRead,
  markAllNotificationsAsRead,
} from "@/lib/notifications/service";

import {
  notificationRoutes,
  notificationTitles,
  type Notification,
} from "@/lib/notifications/types";

import { subscribeToNotifications } from "@/lib/notifications/realtime";

type NotificationSnapshot = {
  userId: string;
  notifications: Notification[];
  unreadCount: number;
  error: boolean;
};

export default function NotificationBell() {
  const router = useRouter();
  const { lang } = useLang();

  const containerRef = useRef<HTMLDivElement>(null);
  const buttonRef = useRef<HTMLButtonElement>(null);
  const activeUser = useRef<string | null>(null);

  const panelId = useId();

  const [userId, setUserId] =
    useState<string | null>(null);

  const [snapshot, setSnapshot] =
    useState<NotificationSnapshot | null>(null);

  const [open, setOpen] = useState(false);
  const [revision, setRevision] = useState(0);
  const [busy, setBusy] = useState(false);
  const [actionError, setActionError] = useState(false);

  const labels =
    lang === "fil"
      ? {
          title: "Mga Abiso",
          unread: "hindi pa nababasa",
          markAll: "Basahin lahat",
          empty: "Wala pang mga abiso",
          emptyDescription:
            "Lalabas dito ang mga update sa iyong account.",
          loading: "Kinukuha ang mga abiso...",
          error: "Hindi makuha ang mga abiso.",
          actionError: "Hindi ma-update ang abiso.",
          retry: "Subukan muli",
          viewAll: "Tingnan lahat ng abiso",
        }
      : {
          title: "Notifications",
          unread: "unread",
          markAll: "Mark all as read",
          empty: "No notifications yet",
          emptyDescription:
            "Updates about your account will appear here.",
          loading: "Loading notifications...",
          error: "Unable to load notifications.",
          actionError: "Unable to update notification.",
          retry: "Try again",
          viewAll: "View all notifications",
        };

  const currentSnapshot =
    snapshot?.userId === userId ? snapshot : null;

  const notifications =
    currentSnapshot?.notifications ?? [];

  const unreadCount =
    currentSnapshot?.unreadCount ?? 0;

  const loading = Boolean(userId && !currentSnapshot);

  useEffect(() => {
    const supabase = createClient();

    const {
      data: { subscription },
    } = supabase.auth.onAuthStateChange(
      (_event, session) => {
        const nextUserId = session?.user.id ?? null;

        if (activeUser.current !== nextUserId) {
          activeUser.current = nextUserId;
          setSnapshot(null);
          setOpen(false);
          setBusy(false);
          setActionError(false);
          setUserId(nextUserId);
        }
      }
    );

    return () => {
      activeUser.current = null;
      subscription.unsubscribe();
    };
  }, []);

  useEffect(() => {
    if (!userId) return;

    let cancelled = false;

    async function load() {
      try {
        const result = await fetchNotifications(
          userId!,
          10
        );

        if (
          cancelled ||
          activeUser.current !== userId
        ) {
          return;
        }

        setSnapshot({
          userId: userId!,
          ...result,
          error: false,
        });
      } catch {
        if (
          cancelled ||
          activeUser.current !== userId
        ) {
          return;
        }

        setSnapshot({
          userId: userId!,
          notifications: [],
          unreadCount: 0,
          error: true,
        });
      }
    }

    void load();

    return () => {
      cancelled = true;
    };
  }, [userId, revision]);

  useEffect(() => {
    if (!userId) return;

    return subscribeToNotifications(
      userId,
      () => {
        if (activeUser.current === userId) {
          setRevision((value) => value + 1);
        }
      }
    );
  }, [userId]);

  useEffect(() => {
    function refresh() {
      setRevision((value) => value + 1);
    }

    window.addEventListener("focus", refresh);

    return () => {
      window.removeEventListener("focus", refresh);
    };
  }, []);

  useEffect(() => {
    if (!open) return;

    function handlePointerDown(event: PointerEvent) {
      if (
        event.target instanceof Node &&
        !containerRef.current?.contains(event.target)
      ) {
        setOpen(false);
      }
    }

    function handleKeyDown(event: KeyboardEvent) {
      if (event.key === "Escape") {
        setOpen(false);
        buttonRef.current?.focus();
      }
    }

    document.addEventListener(
      "pointerdown",
      handlePointerDown
    );

    document.addEventListener(
      "keydown",
      handleKeyDown
    );

    return () => {
      document.removeEventListener(
        "pointerdown",
        handlePointerDown
      );

      document.removeEventListener(
        "keydown",
        handleKeyDown
      );
    };
  }, [open]);

  function toggleDropdown() {
    if (!open) {
      setActionError(false);
      setRevision((value) => value + 1);
    }

    setOpen(!open);
  }

  async function handleNotificationClick(
    notification: Notification
  ) {
    if (!userId || busy) return;

    const target =
      notificationRoutes[notification.destination];

    if (!target) return;

    setBusy(true);
    setActionError(false);

    try {
      if (!notification.read_at) {
        await markNotificationAsRead(
          userId,
          notification.id
        );
      }

      if (activeUser.current !== userId) return;

      setRevision((value) => value + 1);
      setOpen(false);
      router.push(target);
    } catch {
      if (activeUser.current === userId) {
        setActionError(true);
      }
    } finally {
      if (activeUser.current === userId) {
        setBusy(false);
      }
    }
  }

  async function handleMarkAll() {
    if (!userId || busy || unreadCount === 0) {
      return;
    }

    setBusy(true);
    setActionError(false);

    try {
      await markAllNotificationsAsRead(userId);

      if (activeUser.current !== userId) return;

      setRevision((value) => value + 1);
    } catch {
      if (activeUser.current === userId) {
        setActionError(true);
      }
    } finally {
      if (activeUser.current === userId) {
        setBusy(false);
      }
    }
  }

  function formatDate(value: string) {
    return new Intl.DateTimeFormat(
      lang === "fil" ? "fil-PH" : "en-PH",
      {
        month: "short",
        day: "numeric",
        hour: "numeric",
        minute: "2-digit",
        timeZone: "Asia/Manila",
      }
    ).format(new Date(value));
  }

  return (
    <div ref={containerRef} className="relative">
      <button
        ref={buttonRef}
        type="button"
        aria-label={`${labels.title}: ${unreadCount} ${labels.unread}`}
        aria-expanded={open}
        aria-controls={open ? panelId : undefined}
        onClick={toggleDropdown}
        className="relative flex h-11 w-11 items-center justify-center rounded-full bg-green-50 text-green-800 transition hover:bg-green-100"
      >
        <Bell size={20} />

        {unreadCount > 0 && (
          <span className="absolute -right-1 -top-1 flex min-h-5 min-w-5 items-center justify-center rounded-full border-2 border-white bg-green-700 px-1 text-[10px] font-bold text-white">
            {unreadCount > 99 ? "99+" : unreadCount}
          </span>
        )}
      </button>

      {open && (
        <section
          id={panelId}
          aria-label={labels.title}
          className="fixed left-3 right-3 top-20 z-50 overflow-hidden rounded-2xl border border-gray-200 bg-white shadow-xl sm:absolute sm:left-auto sm:right-0 sm:top-full sm:mt-3 sm:w-96"
        >
          <div className="flex items-start justify-between gap-3 border-b border-gray-100 px-4 py-4">
            <div>
              <h2 className="text-base font-bold text-gray-900">
                {labels.title}
              </h2>

              <p
                aria-live="polite"
                className="mt-1 text-xs text-gray-500"
              >
                {unreadCount} {labels.unread}
              </p>
            </div>

            <button
              type="button"
              disabled={
                unreadCount === 0 ||
                busy ||
                loading
              }
              onClick={() => void handleMarkAll()}
              className="flex items-center gap-1.5 rounded-lg px-2 py-2 text-xs font-semibold text-green-700 hover:bg-green-50 disabled:cursor-not-allowed disabled:opacity-40"
            >
              <CheckCheck size={15} />
              {labels.markAll}
            </button>
          </div>

          {actionError && (
            <p role="alert" className="bg-red-50 px-4 py-3 text-xs text-red-700">
              {labels.actionError}
            </p>
          )}

          <div className="max-h-[min(24rem,60vh)] overflow-y-auto">
            {loading ? (
              <div className="flex flex-col items-center gap-3 py-12 text-sm text-gray-500">
                <LoaderCircle
                  size={24}
                  className="animate-spin text-green-700"
                />
                {labels.loading}
              </div>
            ) : currentSnapshot?.error ? (
              <div className="px-6 py-10 text-center">
                <p className="text-sm text-red-600">
                  {labels.error}
                </p>

                <button
                  type="button"
                  onClick={() =>
                    setRevision((value) => value + 1)
                  }
                  className="mt-3 text-sm font-semibold text-green-700"
                >
                  {labels.retry}
                </button>
              </div>
            ) : notifications.length === 0 ? (
              <div className="px-6 py-12 text-center">
                <div className="mx-auto mb-4 flex h-14 w-14 items-center justify-center rounded-full bg-green-50 text-green-700">
                  <BellOff size={26} />
                </div>

                <p className="font-semibold text-gray-900">
                  {labels.empty}
                </p>

                <p className="mt-2 text-xs leading-5 text-gray-500">
                  {labels.emptyDescription}
                </p>
              </div>
            ) : (
              <div className="divide-y divide-gray-100">
                {notifications.map((notification) => (
                  <button
                    key={notification.id}
                    type="button"
                    disabled={busy}
                    onClick={() =>
                      void handleNotificationClick(
                        notification
                      )
                    }
                    className={`flex w-full items-start gap-3 px-4 py-4 text-left transition hover:bg-gray-50 ${
                      notification.read_at
                        ? "bg-white"
                        : "bg-green-50"
                    }`}
                  >
                    <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-green-100 text-green-700">
                      <Bell size={18} />
                    </span>

                    <div className="min-w-0 flex-1">
                      <p
                        className={`break-words text-sm text-gray-900 ${
                          notification.read_at
                            ? "font-medium"
                            : "font-bold"
                        }`}
                      >
                        {
                          notificationTitles[
                            notification.event_type
                          ][lang]
                        }
                      </p>

                      <p className="mt-1 break-words text-sm text-gray-600">
                        {notification.entity_name}
                      </p>

                      <p className="mt-2 text-xs text-gray-400">
                        {formatDate(
                          notification.created_at
                        )}
                      </p>
                    </div>

                    <div className="flex items-center gap-2 pt-2">
                      {!notification.read_at && (
                        <span className="h-2 w-2 rounded-full bg-green-600" />
                      )}

                      <ChevronRight
                        size={15}
                        className="text-gray-400"
                      />
                    </div>
                  </button>
                ))}
              </div>
            )}
          </div>

          <button
            type="button"
            onClick={() => {
              setOpen(false);
              router.push("/notifications");
            }}
            className="flex w-full items-center justify-center gap-2 border-t border-gray-100 px-4 py-3 text-sm font-semibold text-green-700 transition hover:bg-green-50"
          >
            {labels.viewAll}
            <ChevronRight size={16} />
          </button>
        </section>
      )}
    </div>
  );
}

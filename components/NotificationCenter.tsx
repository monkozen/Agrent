
"use client";

import { useEffect, useRef, useState } from "react";
import { useRouter } from "next/navigation";
import Link from "next/link";

import {
  Bell,
  BellOff,
  CheckCheck,
  ChevronLeft,
  ChevronRight,
  LoaderCircle,
} from "lucide-react";

import { useLang } from "@/lib/i18n";
import { createClient } from "@/lib/supabase/client";

import {
  fetchNotificationPage,
  markNotificationAsRead,
  markAllNotificationsAsRead,
} from "@/lib/notifications/service";

import {
  notificationTitles,
  notificationRoutes,
  type Notification,
} from "@/lib/notifications/types";

import { subscribeToNotifications } from "@/lib/notifications/realtime";

const PAGE_SIZE = 20;

type Snapshot = {
  key: string;
  notifications: Notification[];
  totalCount: number;
  unreadCount: number;
  error: boolean;
};

export default function NotificationCenter({
  userId,
}: {
  userId: string;
}) {
  const router = useRouter();
  const { lang } = useLang();

  const activeUser = useRef(false);

  const [authorized, setAuthorized] = useState<boolean | null>(null);
  const [filter, setFilter] = useState<"all" | "unread">("all");
  const [page, setPage] = useState(1);
  const [revision, setRevision] = useState(0);
  const [snapshot, setSnapshot] = useState<Snapshot | null>(null);
  const [busy, setBusy] = useState(false);
  const [actionError, setActionError] = useState(false);

  const labels =
    lang === "fil"
      ? {
          title: "Mga Abiso",
          subtitle: "Subaybayan ang mga update sa iyong account.",
          total: "Kabuuang abiso",
          unread: "Hindi pa nababasa",
          all: "Lahat",
          markAll: "Basahin lahat",
          empty: "Walang mga abiso",
          caughtUp: "Nabasa mo na ang lahat ng abiso.",
          loading: "Kinukuha ang mga abiso...",
          error: "Hindi makuha ang mga abiso.",
          actionError: "Hindi ma-update ang mga abiso.",
          retry: "Subukan muli",
          previous: "Nakaraan",
          next: "Susunod",
          page: "Pahina",
          login: "Mag-log in muli",
        }
      : {
          title: "Notifications",
          subtitle: "Stay updated on your account and rentals.",
          total: "Total notifications",
          unread: "Unread notifications",
          all: "All",
          markAll: "Mark all as read",
          empty: "No notifications yet",
          caughtUp: "You're all caught up.",
          loading: "Loading notifications...",
          error: "Unable to load notifications.",
          actionError: "Unable to update notifications.",
          retry: "Try again",
          previous: "Previous",
          next: "Next",
          page: "Page",
          login: "Sign in again",
        };

  const queryKey = `${userId}:${filter}:${page}`;

  const current =
    snapshot?.key === queryKey ? snapshot : null;

  const totalCount = current?.totalCount ?? 0;
  const unreadCount = current?.unreadCount ?? 0;

  const filteredCount =
    filter === "unread" ? unreadCount : totalCount;

  const totalPages = Math.max(
    1,
    Math.ceil(filteredCount / PAGE_SIZE)
  );

  useEffect(() => {
    const supabase = createClient();

    const {
      data: { subscription },
    } = supabase.auth.onAuthStateChange(
      (_event, session) => {
        const allowed = session?.user.id === userId;

        activeUser.current = allowed;
        setAuthorized(allowed);

        if (!allowed) {
          setSnapshot(null);
          setBusy(false);
          setActionError(false);
        }
      }
    );

    return () => {
      activeUser.current = false;
      subscription.unsubscribe();
    };
  }, [userId]);

  useEffect(() => {
    if (!authorized) return;

    let cancelled = false;

    async function load() {
      try {
        const result = await fetchNotificationPage(
          userId,
          page,
          filter === "unread",
          PAGE_SIZE
        );

        if (cancelled || !activeUser.current) return;

        const count =
          filter === "unread"
            ? result.unreadCount
            : result.totalCount;

        const lastPage = Math.max(
          1,
          Math.ceil(count / PAGE_SIZE)
        );

        if (page > lastPage) {
          setPage(lastPage);
          return;
        }

        setSnapshot({
          key: queryKey,
          ...result,
          error: false,
        });
      } catch {
        if (cancelled || !activeUser.current) return;

        setSnapshot({
          key: queryKey,
          notifications: [],
          totalCount: 0,
          unreadCount: 0,
          error: true,
        });
      }
    }

    void load();

    return () => {
      cancelled = true;
    };
  }, [authorized, userId, page, filter, revision, queryKey]);

  useEffect(() => {
    if (!authorized) return;

    function refresh() {
      setRevision((value) => value + 1);
    }

    const unsubscribe = subscribeToNotifications(
      userId,
      refresh
    );

    window.addEventListener("focus", refresh);

    return () => {
      unsubscribe();
      window.removeEventListener("focus", refresh);
    };
  }, [authorized, userId]);

  function changeFilter(value: "all" | "unread") {
    setFilter(value);
    setPage(1);
    setActionError(false);
  }

  async function openNotification(notification: Notification) {
    if (!activeUser.current || busy) return;

    const destination =
      notificationRoutes[notification.destination];

    if (!destination) return;

    setBusy(true);
    setActionError(false);

    try {
      if (!notification.read_at) {
        await markNotificationAsRead(
          userId,
          notification.id
        );
      }

      if (!activeUser.current) return;

      setRevision((value) => value + 1);
      router.push(destination);
    } catch {
      if (activeUser.current) {
        setActionError(true);
      }
    } finally {
      if (activeUser.current) {
        setBusy(false);
      }
    }
  }

  async function markAll() {
    if (!activeUser.current || busy || unreadCount === 0) {
      return;
    }

    setBusy(true);
    setActionError(false);

    try {
      await markAllNotificationsAsRead(userId);

      if (!activeUser.current) return;

      setPage(1);
      setRevision((value) => value + 1);
    } catch {
      if (activeUser.current) {
        setActionError(true);
      }
    } finally {
      if (activeUser.current) {
        setBusy(false);
      }
    }
  }

  function formatDate(value: string) {
    return new Intl.DateTimeFormat(
      lang === "fil" ? "fil-PH" : "en-PH",
      {
        dateStyle: "medium",
        timeStyle: "short",
        timeZone: "Asia/Manila",
      }
    ).format(new Date(value));
  }

  if (authorized === false) {
    return (
      <div className="rounded-2xl border border-gray-200 bg-white p-8 text-center">
        <Link
          href="/login"
          className="font-semibold text-green-700 hover:underline"
        >
          {labels.login}
        </Link>
      </div>
    );
  }

  return (
    <div className="mx-auto max-w-5xl space-y-6">
      <div className="flex items-center gap-4">
        <div className="flex h-14 w-14 shrink-0 items-center justify-center rounded-2xl bg-green-100 text-green-800">
          <Bell size={27} />
        </div>

        <div>
          <h1 className="text-2xl font-extrabold text-gray-900">
            {labels.title}
          </h1>

          <p className="mt-1 text-sm text-gray-500">
            {labels.subtitle}
          </p>
        </div>
      </div>

      <div className="grid grid-cols-2 gap-4">
        <div className="rounded-2xl border border-gray-200 bg-white p-5 shadow-sm">
          <p className="text-sm text-gray-500">
            {labels.total}
          </p>

          <p className="mt-2 text-3xl font-bold text-gray-900">
            {current && !current.error ? totalCount : "—"}
          </p>
        </div>

        <div className="rounded-2xl border border-green-200 bg-green-50 p-5">
          <p className="text-sm text-green-700">
            {labels.unread}
          </p>

          <p className="mt-2 text-3xl font-bold text-green-800">
            {current && !current.error ? unreadCount : "—"}
          </p>
        </div>
      </div>

      <section className="overflow-hidden rounded-2xl border border-gray-200 bg-white shadow-sm">
        <div className="flex flex-wrap items-center justify-between gap-3 border-b border-gray-100 p-4">
          <div className="flex gap-1 rounded-xl bg-gray-100 p-1">
            {(["all", "unread"] as const).map((value) => (
              <button
                key={value}
                type="button"
                aria-pressed={filter === value}
                onClick={() => changeFilter(value)}
                className={`rounded-lg px-4 py-2 text-sm font-semibold transition ${
                  filter === value
                    ? "bg-white text-green-800 shadow-sm"
                    : "text-gray-500 hover:text-gray-800"
                }`}
              >
                {value === "all" ? labels.all : labels.unread}
              </button>
            ))}
          </div>

          <button
            type="button"
            disabled={busy || !current || unreadCount === 0}
            onClick={() => void markAll()}
            className="flex items-center gap-2 rounded-lg px-3 py-2 text-sm font-semibold text-green-700 hover:bg-green-50 disabled:opacity-40"
          >
            <CheckCheck size={17} />
            {labels.markAll}
          </button>
        </div>

        {actionError && (
          <p role="alert" className="bg-red-50 px-5 py-3 text-sm text-red-700">
            {labels.actionError}
          </p>
        )}

        {!current ? (
          <div className="flex flex-col items-center gap-3 py-16 text-sm text-gray-500">
            <LoaderCircle size={26} className="animate-spin text-green-700" />
            {labels.loading}
          </div>
        ) : current.error ? (
          <div className="p-10 text-center">
            <p className="text-sm text-red-600">
              {labels.error}
            </p>

            <button
              type="button"
              onClick={() => setRevision((value) => value + 1)}
              className="mt-4 font-semibold text-green-700"
            >
              {labels.retry}
            </button>
          </div>
        ) : current.notifications.length === 0 ? (
          <div className="px-6 py-16 text-center">
            <BellOff size={32} className="mx-auto mb-4 text-green-700" />

            <p className="font-semibold text-gray-700">
              {filter === "unread"
                ? labels.caughtUp
                : labels.empty}
            </p>
          </div>
        ) : (
          <div className="divide-y divide-gray-100">
            {current.notifications.map((notification) => (
              <button
                key={notification.id}
                type="button"
                disabled={busy}
                onClick={() => void openNotification(notification)}
                className={`flex w-full items-center gap-4 p-5 text-left transition hover:bg-gray-50 ${
                  notification.read_at
                    ? "bg-white"
                    : "bg-green-50"
                }`}
              >
                <span className="flex h-12 w-12 shrink-0 items-center justify-center rounded-full bg-green-100 text-green-700">
                  <Bell size={21} />
                </span>

                <div className="min-w-0 flex-1">
                  <p className={`break-words text-sm text-gray-900 ${
                    notification.read_at
                      ? "font-medium"
                      : "font-bold"
                  }`}>
                    {notificationTitles[notification.event_type][lang]}
                  </p>

                  <p className="mt-1 break-words text-sm text-gray-600">
                    {notification.entity_name}
                  </p>

                  <p className="mt-2 text-xs text-gray-500">
                    {formatDate(notification.created_at)}
                  </p>
                </div>

                {!notification.read_at && (
                  <span className="h-2.5 w-2.5 shrink-0 rounded-full bg-green-600" />
                )}

                <ChevronRight size={18} className="shrink-0 text-gray-400" />
              </button>
            ))}
          </div>
        )}

        {current && !current.error && totalPages > 1 && (
          <div className="flex items-center justify-between gap-2 border-t border-gray-100 p-4">
            <button
              type="button"
              disabled={page <= 1 || busy}
              onClick={() => setPage((value) => value - 1)}
              className="flex items-center gap-1 rounded-lg px-3 py-2 text-sm font-semibold text-green-700 hover:bg-green-50 disabled:opacity-40"
            >
              <ChevronLeft size={16} />
              {labels.previous}
            </button>

            <span className="text-xs text-gray-500">
              {labels.page} {page} / {totalPages}
            </span>

            <button
              type="button"
              disabled={page >= totalPages || busy}
              onClick={() => setPage((value) => value + 1)}
              className="flex items-center gap-1 rounded-lg px-3 py-2 text-sm font-semibold text-green-700 hover:bg-green-50 disabled:opacity-40"
            >
              {labels.next}
              <ChevronRight size={16} />
            </button>
          </div>
        )}
      </section>
    </div>
  );
}

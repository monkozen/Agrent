"use client";

import { createContext, useCallback, useContext, useEffect, useState, type ReactNode } from "react";
import Link from "next/link";
import { CheckCircle2, X, XCircle } from "lucide-react";
import { useLang } from "@/lib/i18n";

type ToastInput = {
  type?: "success" | "error";
  title: string;
  description?: string;
  /* Optional button inside the notification */
  href?: string;
  actionLabel?: string;
};
type ToastItem = ToastInput & { id: number };

const ToastContext = createContext<{ toast: (input: ToastInput) => void }>({ toast: () => {} });

let nextId = 1;

/* Shown as a centered pop-up with a dimmed background.
   It stays until the person closes it (Close button, X, Esc or a click outside). */
export function ToastProvider({ children }: { children: ReactNode }) {
  const { t } = useLang();
  const [items, setItems] = useState<ToastItem[]>([]);

  const dismiss = useCallback((id: number) => setItems((prev) => prev.filter((i) => i.id !== id)), []);

  const toast = useCallback((input: ToastInput) => {
    setItems((prev) => [...prev, { ...input, id: nextId++ }]);
  }, []);

  // Newest message is shown first; older ones appear after it is closed.
  const current = items[items.length - 1];

  useEffect(() => {
    if (!current) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") dismiss(current.id);
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [current, dismiss]);

  const ok = (current?.type ?? "success") === "success";

  return (
    <ToastContext.Provider value={{ toast }}>
      {children}
      {current && (
        <div
          className="fixed inset-0 z-[100] flex items-center justify-center bg-black/50 p-4"
          onClick={() => dismiss(current.id)}
        >
          <div
            role="alertdialog"
            aria-modal="true"
            aria-labelledby="popup-title"
            onClick={(e) => e.stopPropagation()}
            className="relative w-full max-w-sm rounded-2xl bg-white p-6 text-center shadow-2xl"
          >
            <button
              type="button"
              onClick={() => dismiss(current.id)}
              aria-label={t("Close")}
              className="absolute right-3 top-3 h-8 w-8 rounded-full text-gray-400 hover:bg-gray-100 hover:text-gray-700"
            >
              <X size={18} className="mx-auto" />
            </button>

            <span
              className={`mx-auto flex h-16 w-16 items-center justify-center rounded-full ${
                ok ? "bg-green-100 text-green-600" : "bg-red-100 text-red-600"
              }`}
            >
              {ok ? <CheckCircle2 size={36} /> : <XCircle size={36} />}
            </span>

            <h2 id="popup-title" className="mt-4 text-xl font-extrabold text-gray-900">
              {t(current.title)}
            </h2>
            {current.description && (
              <p className="mt-2 text-gray-600">{t(current.description)}</p>
            )}

            <div className="mt-6 flex flex-col gap-2">
              {current.href && current.actionLabel && (
                <Link
                  href={current.href}
                  onClick={() => dismiss(current.id)}
                  className="rounded-lg bg-green-700 px-4 py-2.5 font-bold text-white hover:bg-green-800"
                >
                  {t(current.actionLabel)}
                </Link>
              )}
              <button
                type="button"
                onClick={() => dismiss(current.id)}
                className="rounded-lg border border-gray-300 px-4 py-2.5 font-semibold text-gray-700 hover:bg-gray-50"
              >
                {t("Close")}
              </button>
            </div>
          </div>
        </div>
      )}
    </ToastContext.Provider>
  );
}

export const useToast = () => useContext(ToastContext).toast;

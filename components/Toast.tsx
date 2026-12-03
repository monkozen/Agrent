"use client";

import { createContext, useCallback, useContext, useState, type ReactNode } from "react";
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

export function ToastProvider({ children }: { children: ReactNode }) {
  const { t } = useLang();
  const [items, setItems] = useState<ToastItem[]>([]);

  const dismiss = useCallback((id: number) => setItems((prev) => prev.filter((i) => i.id !== id)), []);

  const toast = useCallback(
    (input: ToastInput) => {
      const id = nextId++;
      setItems((prev) => [...prev, { ...input, id }]);
      window.setTimeout(() => dismiss(id), 7000);
    },
    [dismiss]
  );

  return (
    <ToastContext.Provider value={{ toast }}>
      {children}
      <div aria-live="polite" role="status" className="pointer-events-none fixed right-4 top-4 z-[100] flex w-[calc(100%-2rem)] max-w-sm flex-col gap-3">
        {items.map((i) => {
          const ok = (i.type ?? "success") === "success";
          return (
            <div key={i.id} className={`pointer-events-auto flex gap-3 rounded-xl border border-l-4 bg-white p-4 shadow-xl ${ok ? "border-green-200 border-l-green-600" : "border-red-200 border-l-red-600"}`}>
              {ok ? <CheckCircle2 className="mt-0.5 shrink-0 text-green-600" size={22} /> : <XCircle className="mt-0.5 shrink-0 text-red-600" size={22} />}
              <div className="min-w-0 flex-1">
                <p className="font-bold text-gray-900">{t(i.title)}</p>
                {i.description && <p className="mt-0.5 text-sm text-gray-600">{t(i.description)}</p>}
                {i.href && i.actionLabel && (
                  <Link href={i.href} onClick={() => dismiss(i.id)} className="mt-2 inline-block text-sm font-bold text-green-700 hover:underline">
                    {t(i.actionLabel)}
                  </Link>
                )}
              </div>
              <button type="button" onClick={() => dismiss(i.id)} aria-label={t("Close")} className="h-7 w-7 shrink-0 rounded-full text-gray-400 hover:bg-gray-100 hover:text-gray-700">
                <X size={16} className="mx-auto" />
              </button>
            </div>
          );
        })}
      </div>
    </ToastContext.Provider>
  );
}

export const useToast = () => useContext(ToastContext).toast;

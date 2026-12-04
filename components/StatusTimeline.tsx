"use client";

import { Check } from "lucide-react";
import { useLang } from "@/lib/i18n";

export type RentalStatus = "pending" | "approved" | "ongoing" | "completed" | "rejected" | "cancelled";

const label: Record<RentalStatus, string> = {
  pending: "Pending", approved: "Approved", ongoing: "Ongoing", completed: "Completed", rejected: "Rejected", cancelled: "Cancelled",
};
const pill: Record<RentalStatus, string> = {
  pending: "bg-amber-100 text-amber-800", approved: "bg-green-100 text-green-800", ongoing: "bg-sky-100 text-sky-800",
  completed: "bg-stone-200 text-stone-700", rejected: "bg-red-100 text-red-700", cancelled: "bg-stone-200 text-stone-600",
};
/* [what it means, what happens next] */
const help: Record<RentalStatus, [string, string]> = {
  pending: ["The owner has your request and will answer soon. You can still cancel it.", "Next: the owner approves or rejects it."],
  approved: ["The owner said yes. Get ready for your start date.", "Next: use the equipment on your start date."],
  ongoing: ["You are renting this equipment now.", "Next: return it on the end date."],
  completed: ["This rental is finished. Thank you!", ""],
  rejected: ["The owner could not accept this request. You can look for other equipment.", ""],
  cancelled: ["You cancelled this request.", ""],
};
const steps = ["Request sent", "Owner review", "Approved", "In use", "Completed"];
/* how many steps are already finished */
const progress: Record<RentalStatus, number> = { pending: 1, approved: 2, ongoing: 3, completed: 5, rejected: 1, cancelled: 0 };

/* Database values can arrive in any case; unknown values fall back to pending. */
const normalize = (status: string): RentalStatus => {
  const s = status.toLowerCase();
  return (s in label ? s : "pending") as RentalStatus;
};

export function StatusPill({ status }: { status: string }) {
  const { t } = useLang();
  const s = normalize(status);
  return <span className={`rounded-full px-3 py-1 text-xs font-bold ${pill[s]}`}>{t(label[s])}</span>;
}

export default function StatusTimeline({ status }: { status: string }) {
  const { t } = useLang();
  const s = normalize(status);
  const [meaning, next] = help[s];
  const failed = s === "rejected" || s === "cancelled";
  const done = progress[s];

  return (
    <div className={`mt-1 w-full rounded-xl p-4 ${failed ? "bg-stone-100" : "bg-green-50"}`}>
      {!failed && (
        <ol className="mb-4 flex">
          {steps.map((step, i) => {
            const finished = i < done;
            const current = i === done;
            return (
              <li key={step} className="relative flex-1 text-center">
                {i < steps.length - 1 && <span className={`absolute left-1/2 top-4 h-0.5 w-full ${i < done ? "bg-green-700" : "bg-gray-300"}`} />}
                <span className={`relative z-10 mx-auto flex h-8 w-8 items-center justify-center rounded-full text-sm font-bold ${
                  finished ? "bg-green-700 text-white" : current ? "border-2 border-green-700 bg-white text-green-800 ring-4 ring-green-100" : "bg-gray-200 text-gray-500"
                }`}>
                  {finished ? <Check size={16} /> : i + 1}
                </span>
                <span className={`mt-2 block px-1 text-xs ${current ? "font-bold text-green-900" : "text-gray-600"}`}>{t(step)}</span>
              </li>
            );
          })}
        </ol>
      )}
      <p className="font-semibold text-gray-900">{t(meaning)}</p>
      {next && <p className="mt-1 text-sm text-gray-600">{t(next)}</p>}
    </div>
  );
}

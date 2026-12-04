
"use client";

import { useState } from "react";
import { Settings } from "lucide-react";
import DashboardLayout from "@/components/DashboardLayout";
import PageHeader from "@/components/PageHeader";
import ChangePasswordForm from "@/components/ChangePasswordForm";

type ToggleProps = {
  label: string;
  hint: string;
  on: boolean;
  onChange: () => void;
};

function Toggle({ label, hint, on, onChange }: ToggleProps) {
  return (
    <div className="flex items-center justify-between gap-4 py-4">
      <div>
        <p className="text-sm font-medium text-gray-900">
          {label}
        </p>

        <p className="text-xs text-gray-500">
          {hint}
        </p>
      </div>

      <button
        type="button"
        role="switch"
        aria-checked={on}
        aria-label={label}
        onClick={onChange}
        className={`relative h-6 w-11 shrink-0 rounded-full transition ${
          on ? "bg-green-700" : "bg-gray-300"
        }`}
      >
        <span
          className={`absolute top-0.5 h-5 w-5 rounded-full bg-white transition ${
            on ? "left-5" : "left-0.5"
          }`}
        />
      </button>
    </div>
  );
}

export default function OwnerSettingsPage() {
  const [n, setN] = useState({
    requests: true,
    messages: true,
    earnings: false,
  });

  return (
    <DashboardLayout role="owner">
      <PageHeader
        icon={Settings}
        title="Settings"
        subtitle="Notifications and account security."
      />

      <div className="grid gap-6 lg:grid-cols-2">
        {/* Notifications */}
        <section className="h-fit rounded-xl border border-gray-200 bg-white p-6 shadow-sm">
          <h2 className="font-semibold text-gray-900">
            Notifications
          </h2>

          <div className="mt-2 divide-y divide-gray-100">
            <Toggle
              label="New rental requests"
              hint="Tell me when a farmer asks to rent."
              on={n.requests}
              onChange={() =>
                setN((prev) => ({
                  ...prev,
                  requests: !prev.requests,
                }))
              }
            />

            <Toggle
              label="Messages"
              hint="Tell me when I get a message."
              on={n.messages}
              onChange={() =>
                setN((prev) => ({
                  ...prev,
                  messages: !prev.messages,
                }))
              }
            />

            <Toggle
              label="Earnings summary"
              hint="Send me a monthly summary."
              on={n.earnings}
              onChange={() =>
                setN((prev) => ({
                  ...prev,
                  earnings: !prev.earnings,
                }))
              }
            />
          </div>
        </section>

        {/* Change Password */}
        <ChangePasswordForm />
      </div>
    </DashboardLayout>
  );
}

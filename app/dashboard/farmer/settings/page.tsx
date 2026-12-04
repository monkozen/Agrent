
"use client";

import { useState, type FormEvent } from "react";
import { Settings } from "lucide-react";
import DashboardLayout from "@/components/DashboardLayout";
import PageHeader from "@/components/PageHeader";
import ChangePasswordForm from "@/components/ChangePasswordForm";

const input =
  "w-full rounded-lg border border-gray-300 bg-white px-3 py-2.5 text-sm text-gray-900 outline-none focus:border-green-600 focus:ring-2 focus:ring-green-600/20";

const label = "mb-1 block text-sm font-medium text-gray-700";

export default function FarmerSettingsPage() {
  const [saved, setSaved] = useState(false);

  function saveProfile(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();

    // TODO (backend): update the profiles table
    setSaved(true);
  }

  return (
    <DashboardLayout role="farmer" userName="Juan Dela Cruz">
      <PageHeader
        icon={Settings}
        title="Settings"
        subtitle="Your information and account security."
      />

      <div className="grid gap-6 lg:grid-cols-2">
        {/* My Information */}
        <form
          onSubmit={saveProfile}
          className="space-y-4 rounded-xl border border-gray-200 bg-white p-6 shadow-sm"
        >
          <h2 className="font-semibold text-gray-900">
            My Information
          </h2>

          <div>
            <label htmlFor="full-name" className={label}>
              Full Name
            </label>
            <input
              id="full-name"
              defaultValue="Juan Dela Cruz"
              className={input}
            />
          </div>

          <div>
            <label htmlFor="email" className={label}>
              Email
            </label>
            <input
              id="email"
              type="email"
              defaultValue="juan@example.com"
              disabled
              className={input + " bg-gray-100"}
            />
          </div>

          <div className="grid gap-4 sm:grid-cols-2">
            <div>
              <label htmlFor="phone" className={label}>
                Phone
              </label>
              <input
                id="phone"
                type="tel"
                placeholder="09XX XXX XXXX"
                className={input}
              />
            </div>

            <div>
              <label htmlFor="location" className={label}>
                Location
              </label>
              <input
                id="location"
                defaultValue="Batangas"
                className={input}
              />
            </div>

            <div>
              <label htmlFor="main-crop" className={label}>
                Main crop
              </label>
              <select id="main-crop" className={input}>
                <option>Rice</option>
                <option>Corn</option>
                <option>Vegetables</option>
                <option>Coconut</option>
              </select>
            </div>

            <div>
              <label htmlFor="farm-size" className={label}>
                Farm size (hectares)
              </label>
              <input
                id="farm-size"
                type="number"
                min="0"
                step="0.1"
                defaultValue={2}
                className={input}
              />
            </div>
          </div>

          {saved && (
            <p
              role="status"
              className="text-sm font-medium text-green-700"
            >
              Saved (demo only).
            </p>
          )}

          <button
            type="submit"
            className="rounded-lg bg-green-700 px-6 py-2.5 text-sm font-semibold text-white hover:bg-green-800"
          >
            Save Changes
          </button>
        </form>

        {/* Change Password */}
        <ChangePasswordForm />
      </div>
    </DashboardLayout>
  );
}

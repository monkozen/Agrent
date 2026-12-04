import { Suspense } from "react";
import { connection } from "next/server";
import { redirect } from "next/navigation";
import { Settings } from "lucide-react";

import DashboardLayout from "@/components/DashboardLayout";
import PageHeader from "@/components/PageHeader";
import ProfileForm from "@/components/ProfileForm";
import ChangePasswordForm from "@/components/ChangePasswordForm";
import { PageSkeleton } from "@/components/Skeleton";
import { requireRole } from "@/lib/auth/require-role";

async function FarmerSettingsContent() {
  await connection();

  const profile = await requireRole("farmer");

  // Owners also have renter capabilities, but should
  // manage their accounts through Owner Settings.
  if (profile.role === "owner") {
    redirect("/dashboard/owner/settings");
  }

  return (
    <DashboardLayout
      role="farmer"
      userName={profile.full_name?.trim() || "Farmer"}
    >
      <PageHeader
        icon={Settings}
        title="Settings"
        subtitle="Manage your profile and account security."
      />

      <div className="space-y-6">
        <div>
          <h2 className="mb-4 text-lg font-semibold text-gray-900">
            My Profile
          </h2>

          <ProfileForm
            role="farmer"
            initialProfile={{
              id: profile.id,
              fullName: profile.full_name ?? "",
              email: profile.email ?? "",
              phone: profile.phone ?? "",
              location: profile.location ?? "",
              avatarUrl: profile.avatar_url ?? "",
            }}
          />
        </div>

        <div>
          <ChangePasswordForm />
        </div>
      </div>
    </DashboardLayout>
  );
}

export default function FarmerSettingsPage() {
  return (
    <Suspense
      fallback={
        <PageSkeleton role="farmer" stats={0} rows={3} />
      }
    >
      <FarmerSettingsContent />
    </Suspense>
  );
}

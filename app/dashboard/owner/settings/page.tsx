
import { Suspense } from "react";
import { connection } from "next/server";
import { Settings } from "lucide-react";

import DashboardLayout from "@/components/DashboardLayout";
import PageHeader from "@/components/PageHeader";
import ProfileForm from "@/components/ProfileForm";
import ChangePasswordForm from "@/components/ChangePasswordForm";
import { PageSkeleton } from "@/components/Skeleton";
import { requireRole } from "@/lib/auth/require-role";

async function OwnerSettingsContent() {
  await connection();

  const profile = await requireRole("owner");

  return (
    <DashboardLayout
      role="owner"
      userName={profile.full_name?.trim() || "Owner"}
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
            role="owner"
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

export default function OwnerSettingsPage() {
  return (
    <Suspense
      fallback={
        <PageSkeleton role="owner" stats={0} rows={3} />
      }
    >
      <OwnerSettingsContent />
    </Suspense>
  );
}

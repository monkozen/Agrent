
import { Suspense } from "react";
import { connection } from "next/server";
import { redirect } from "next/navigation";

import DashboardLayout from "@/components/DashboardLayout";
import NotificationCenter from "@/components/NotificationCenter";
import { createClient } from "@/lib/supabase/server";

async function NotificationsContent() {
  await connection();

  const supabase = await createClient();

  const {
    data: { user },
    error: authError,
  } = await supabase.auth.getUser();

  if (authError || !user) {
    redirect("/login");
  }

  const { data: profile, error: profileError } =
    await supabase
      .from("profiles")
      .select("full_name, role, account_status")
      .eq("id", user.id)
      .maybeSingle();

  if (
    profileError ||
    !profile ||
    profile.account_status !== "active"
  ) {
    redirect("/login");
  }

  const role = profile.role;

  if (
    role !== "farmer" &&
    role !== "owner" &&
    role !== "admin"
  ) {
    redirect("/login");
  }

  return (
    <DashboardLayout
      role={role}
      userName={profile.full_name ?? "Account"}
    >
      <NotificationCenter
        key={user.id}
        userId={user.id}
      />
    </DashboardLayout>
  );
}

export default function NotificationsPage() {
  return (
    <Suspense
      fallback={
        <div className="min-h-screen bg-gray-50" />
      }
    >
      <NotificationsContent />
    </Suspense>
  );
}

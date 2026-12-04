import { Suspense, type ReactNode } from "react";
import { connection } from "next/server";
import { requireRole } from "@/lib/auth/require-role";

/* Logged-out visitors are sent to /login. Owners are allowed (they can also rent). */
async function AuthGuard({ children }: { children: ReactNode }) {
  await connection();
  await requireRole("farmer");
  return <>{children}</>;
}

export default function Layout({ children }: { children: ReactNode }) {
  return (
    <Suspense fallback={<div className="min-h-screen" />}>
      <AuthGuard>{children}</AuthGuard>
    </Suspense>
  );
}

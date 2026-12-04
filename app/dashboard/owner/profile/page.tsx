import { redirect } from "next/navigation";

export default function OwnerProfilePage() {
  redirect("/dashboard/owner/settings");
}
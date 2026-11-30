export const instant = false;
import { Suspense } from "react";
import DashboardLayout from "@/components/DashboardLayout";
import OwnerEquipmentManager, { type OwnerEquipmentItem } from "@/components/OwnerEquipmentManager";
import { PageSkeleton } from "@/components/Skeleton";
import { requireRole } from "@/lib/auth/require-role";
import { createClient } from "@/lib/supabase/server";

type EquipmentRow = {
  id: string;
  name: string;
  brand: string | null;
  model: string | null;
  rental_price: number;
  pricing_unit: string;
  status: string;
  rejection_reason: string | null;
  created_at: string;
  equipment_categories: { name: string } | null;
};

type EquipmentImage = {
  equipment_id: string;
  image_url: string;
  is_primary: boolean | null;
};

async function OwnerEquipmentContent() {
  const profile = await requireRole("owner");
  const supabase = await createClient();

  const { data: equipmentData, error } = await supabase
    .from("equipment")
    .select(`
      id,
      name,
      brand,
      model,
      rental_price,
      pricing_unit,
      status,
      rejection_reason,
      created_at,
      equipment_categories (
        name
      )
    `)
    .eq("owner_id", profile.id)
    .order("created_at", { ascending: false });

  if (error) {
    console.error("Owner equipment loading error:", error);
  }

  const rows = (equipmentData ?? []) as unknown as EquipmentRow[];
  const equipmentIds = rows.map((item) => item.id);

  const { data: imageData, error: imageError } =
    equipmentIds.length > 0
      ? await supabase
          .from("equipment_images")
          .select("equipment_id, image_url, is_primary")
          .in("equipment_id", equipmentIds)
      : { data: [], error: null };

  if (imageError) {
    console.error("Equipment image loading error:", imageError);
  }

  const images = (imageData ?? []) as EquipmentImage[];
  const imageMap = new Map<string, string>();

  await Promise.all(
    images.map(async (image) => {
      const { data, error: signedUrlError } = await supabase.storage
        .from("equipment-images")
        .createSignedUrl(image.image_url, 3600);

      if (!signedUrlError && data?.signedUrl) {
        if (!imageMap.has(image.equipment_id) || image.is_primary) {
          imageMap.set(image.equipment_id, data.signedUrl);
        }
      }
    })
  );

  // Plain data only, so it can be sent to the client component
  const items: OwnerEquipmentItem[] = rows.map((row) => ({
    id: row.id,
    name: row.name,
    brand: row.brand ?? "",
    model: row.model ?? "",
    category: row.equipment_categories?.name ?? "Uncategorized",
    price: Number(row.rental_price),
    unit: row.pricing_unit,
    status: row.status,
    created: row.created_at,
    rejectionReason: row.rejection_reason,
    imageUrl: imageMap.get(row.id) ?? null,
  }));

  return (
    <DashboardLayout role="owner" userName={profile.full_name}>
      <OwnerEquipmentManager items={items} loadError={Boolean(error)} />
    </DashboardLayout>
  );
}

export default function OwnerEquipmentPage() {
  return (
    <Suspense fallback={<PageSkeleton role="owner" stats={3} cards={6} />}>
      <OwnerEquipmentContent />
    </Suspense>
  );
}

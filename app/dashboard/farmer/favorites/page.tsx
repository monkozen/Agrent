"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { Heart } from "lucide-react";
import DashboardLayout from "@/components/DashboardLayout";
import PageHeader from "@/components/PageHeader";
import EquipmentCard from "@/components/EquipmentCard";
import { createClient } from "@/lib/supabase/client";
import type { Equipment } from "@/types/equipment";
import { T } from "@/lib/i18n";

type FavoriteRow = { equipment_id: string };

export default function FarmerFavoritesPage() {
  const [items, setItems] = useState<Equipment[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  useEffect(() => {
    let active = true;
    const load = async () => {
      const supabase = createClient();
      setLoading(true);
      setError("");
      const { data: auth } = await supabase.auth.getUser();
      if (!auth.user) {
        if (active) { setError("Please sign in to view your saved equipment."); setLoading(false); }
        return;
      }
      const { data: favorites, error: favoriteError } = await supabase.from("favorites")
        .select("equipment_id").eq("user_id", auth.user.id).order("created_at", { ascending: false });
      if (favoriteError) {
        if (active) { setError(favoriteError.message); setLoading(false); }
        return;
      }
      const ids = (favorites ?? []).map((f: FavoriteRow) => f.equipment_id);
      if (!ids.length) {
        if (active) { setItems([]); setLoading(false); }
        return;
      }

      const [{ data: equipment, error: equipmentError }, { data: categories }] = await Promise.all([
        supabase.from("equipment").select("id,name,owner_id,category_id,brand,model,horsepower,supported_activity,rental_price,pricing_unit,location,equipment_condition,status,description").in("id", ids).eq("status", "available"),
        supabase.from("equipment_categories").select("id,name"),
      ]);
      if (equipmentError) {
        if (active) { setError(equipmentError.message); setLoading(false); }
        return;
      }
      const records = equipment ?? [];
      const ownerIds = [...new Set(records.map((e) => e.owner_id))];
      const equipmentIds = records.map((e) => e.id);
      const ownersResult = ownerIds.length
        ? await supabase.rpc("get_public_equipment_owner_names", { owner_ids: ownerIds })
        : { data: [] as { id: string; full_name: string }[] };
      const imagesResult = equipmentIds.length
        ? await supabase.from("equipment_images").select("equipment_id,image_url,is_primary").in("equipment_id", equipmentIds)
        : { data: [] as { equipment_id: string; image_url: string; is_primary: boolean | null }[] };
      const categoryMap = new Map((categories ?? []).map((c) => [c.id, c.name]));
      const ownerMap = new Map<string, string>((ownersResult.data ?? []).map((o: { id: string; full_name: string }) => [o.id, o.full_name]));
      const imageMap = new Map<string, string>();
      const signed = await Promise.all((imagesResult.data ?? []).map(async (image) => {
        const { data } = await supabase.storage.from("equipment-images").createSignedUrl(image.image_url, 3600);
        return data?.signedUrl ? { id: image.equipment_id, url: data.signedUrl, primary: image.is_primary } : null;
      }));
      for (const image of signed) if (image && (!imageMap.has(image.id) || image.primary)) imageMap.set(image.id, image.url);

      const mapped: Equipment[] = records.map((e) => ({
        id: e.id, name: e.name, ownerId: e.owner_id, ownerName: ownerMap.get(e.owner_id) ?? "Unknown Owner",
        category: categoryMap.get(e.category_id) ?? "Uncategorized", brand: e.brand ?? "", model: e.model ?? "",
        horsepower: e.horsepower, activity: (e.supported_activity ?? []).join(", "), price: Number(e.rental_price),
        unit: e.pricing_unit, location: e.location, condition: e.equipment_condition ?? "Not specified",
        status: "available", description: e.description ?? "", imageUrl: imageMap.get(e.id),
      }));
      const byId = new Map(mapped.map((e) => [e.id, e]));
      const ordered = ids.map((id) => byId.get(id)).filter((e): e is Equipment => Boolean(e));
      if (active) { setItems(ordered); setLoading(false); }
    };
    void load();
    return () => { active = false; };
  }, []);

  return (
    <DashboardLayout role="farmer">
      <PageHeader icon={Heart} title="Favorites" subtitle="Equipment you saved for later." />
      {error && <p role="alert" className="mb-4 rounded-lg bg-red-50 p-3 text-sm text-red-700">{error}</p>}
      {loading ? <p className="py-10 text-center text-sm text-gray-500"><T k="Loading your saved equipment..." /></p> : items.length === 0 ? (
        <div className="rounded-xl border border-dashed border-gray-300 p-12 text-center">
          <p className="text-gray-600"><T k="You have no favorites yet." /></p>
          <Link href="/equipment" className="mt-4 inline-block rounded-lg bg-green-700 px-5 py-2.5 text-sm font-semibold text-white hover:bg-green-800"><T k="Browse Equipment" /></Link>
        </div>
      ) : (
        <div className="grid gap-5 sm:grid-cols-2 xl:grid-cols-3">
          {items.map((item) => <EquipmentCard key={item.id} item={item} onFavoriteChange={(saved) => { if (!saved) setItems((previous) => previous.filter((entry) => entry.id !== item.id)); }} />)}
        </div>
      )}
    </DashboardLayout>
  );
}

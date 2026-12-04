import { Suspense } from "react";
import Link from "next/link";
import { notFound } from "next/navigation";
import { connection } from "next/server";
import { MapPin, ShieldCheck } from "lucide-react";
import Navbar from "@/components/Navbar";
import EquipmentCard from "@/components/EquipmentCard";
import { PublicPageSkeleton } from "@/components/Skeleton";
import { T } from "@/lib/i18n";
import { createClient } from "@/lib/supabase/server";
import type { Equipment } from "@/types/equipment";

type PublicOwner = { id: string; full_name: string | null; avatar_url: string | null; location: string | null };

async function OwnerProfileContent({ params }: { params: Promise<{ id: string }> }) {
  await connection();
  const { id } = await params;
  const supabase = await createClient();

  // Public fields only. get_public_owner_profile is optional (see supabase/get_public_owner_profile.sql).
  const { data: profileData } = await supabase.rpc("get_public_owner_profile", { p_owner_id: id });
  const profile = (Array.isArray(profileData) ? profileData[0] : profileData) as PublicOwner | null | undefined;
  const { data: contactRows } = await supabase.rpc("get_approved_owner_contact", { p_owner_id: id });
  const approvedContact = (Array.isArray(contactRows) ? contactRows[0] : contactRows) as { full_name: string | null; email: string | null; phone: string | null } | null;

  let fullName = profile?.full_name ?? null;
  if (!fullName) {
    const { data: names } = await supabase.rpc("get_public_equipment_owner_names", { owner_ids: [id] });
    fullName = (names as { id: string; full_name: string }[] | null)?.find((o) => o.id === id)?.full_name ?? null;
  }
  if (!fullName) notFound();

  // Only active (available) listings are shown publicly.
  const { data: rows } = await supabase
    .from("equipment")
    .select("id, name, category_id, brand, model, horsepower, supported_activity, rental_price, pricing_unit, location, equipment_condition, description")
    .eq("owner_id", id)
    .eq("status", "available")
    .order("created_at", { ascending: false });

  const list = rows ?? [];
  const ids = list.map((r) => r.id);

  const { data: categories } = await supabase.from("equipment_categories").select("id, name");
  const categoryMap = new Map((categories ?? []).map((c) => [c.id, c.name]));

  const { data: images } = ids.length
    ? await supabase.from("equipment_images").select("equipment_id, image_url, is_primary").in("equipment_id", ids)
    : { data: [] as { equipment_id: string; image_url: string; is_primary: boolean | null }[] };

  const imageMap = new Map<string, string>();
  await Promise.all(
    (images ?? []).map(async (image) => {
      const { data } = await supabase.storage.from("equipment-images").createSignedUrl(image.image_url, 3600);
      if (data?.signedUrl && (!imageMap.has(image.equipment_id) || image.is_primary)) {
        imageMap.set(image.equipment_id, data.signedUrl);
      }
    })
  );

  const listings: Equipment[] = list.map((r) => ({
    id: r.id,
    name: r.name,
    category: categoryMap.get(r.category_id) ?? "Uncategorized",
    brand: r.brand ?? "",
    model: r.model ?? "",
    horsepower: r.horsepower,
    activity: (r.supported_activity ?? []).join(", "),
    price: Number(r.rental_price),
    unit: r.pricing_unit,
    location: r.location,
    condition: r.equipment_condition ?? "Not specified",
    status: "available",
    description: r.description ?? "",
    imageUrl: imageMap.get(r.id),
    ownerName: fullName ?? undefined,
    ownerId: id,
  }));

  return (
    <div className="min-h-screen">
      <Navbar />
      <div className="mx-auto max-w-6xl px-4 py-8">
        <Link href="/equipment" className="text-sm font-medium text-green-700 hover:underline">
          ← <T k="Back to equipment" />
        </Link>

        <section className="mt-4 overflow-hidden rounded-2xl border border-gray-200 bg-white">
          <div className="h-28" style={{ background: "linear-gradient(120deg, #14532d 0%, #15803d 55%, #65a30d 130%)" }} />
          <div className="flex flex-wrap items-end gap-5 px-6 pb-6">
            {profile?.avatar_url ? (
              // eslint-disable-next-line @next/next/no-img-element
              <img src={profile.avatar_url} alt={`${fullName}`} className="-mt-12 h-24 w-24 rounded-full border-4 border-white bg-green-100 object-cover" />
            ) : (
              <span className="-mt-12 flex h-24 w-24 items-center justify-center rounded-full border-4 border-white bg-green-100 text-4xl font-extrabold text-green-800">
                {fullName.charAt(0).toUpperCase()}
              </span>
            )}
            <div className="min-w-0 flex-1 pt-3">
              <h1 className="text-2xl font-extrabold text-gray-900">{fullName}</h1>
              <p className="text-sm font-semibold text-green-800"><T k="Equipment Owner" /></p>
              {profile?.location && (
                <p className="mt-1 flex items-center gap-1.5 text-gray-600"><MapPin size={15} /> {profile.location}</p>
              )}
            </div>
            <div className="rounded-xl bg-green-50 px-5 py-3 text-center">
              <p className="text-2xl font-extrabold text-green-900">{listings.length}</p>
              <p className="text-xs font-semibold text-green-800"><T k="Active listings" /></p>
            </div>
          </div>
          <div className="border-t border-gray-100 bg-gray-50 px-6 py-3 text-sm text-gray-600">
            {approvedContact && (approvedContact.email || approvedContact.phone) ? (
              <div className="space-y-1">
                <p className="flex items-center gap-2 font-semibold text-green-800"><ShieldCheck size={16} /> Contact details available for your approved rental</p>
                <div className="flex flex-wrap gap-x-5 gap-y-1">
                  {approvedContact.email && <a className="font-medium text-green-700 hover:underline" href={`mailto:${approvedContact.email}`}>{approvedContact.email}</a>}
                  {approvedContact.phone && <a className="font-medium text-green-700 hover:underline" href={`tel:${approvedContact.phone}`}>{approvedContact.phone}</a>}
                </div>
              </div>
            ) : (
              <p className="flex items-center gap-2"><ShieldCheck size={16} className="text-green-700" /> <T k="Contact details are shared only after a rental is approved." /></p>
            )}
          </div>
        </section>

        <h2 className="mb-4 mt-8 text-xl font-bold text-gray-900"><T k="Equipment by" /> {fullName}</h2>
        {listings.length === 0 ? (
          <p className="rounded-xl border border-dashed border-gray-300 bg-white p-10 text-center text-sm text-gray-500"><T k="No active listings right now." /></p>
        ) : (
          <div className="grid gap-5 sm:grid-cols-2 lg:grid-cols-3">
            {listings.map((e) => <EquipmentCard key={e.id} item={e} />)}
          </div>
        )}
      </div>
    </div>
  );
}

export default function OwnerProfilePage({ params }: { params: Promise<{ id: string }> }) {
  return (
    <Suspense fallback={<PublicPageSkeleton />}>
      <OwnerProfileContent params={params} />
    </Suspense>
  );
}

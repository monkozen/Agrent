
"use client";

import { useEffect, useState } from "react";
import Navbar from "@/components/Navbar";
import DashboardLayout, { type Role } from "@/components/DashboardLayout";
import EquipmentCard from "@/components/EquipmentCard";
import { CardGridSkeleton } from "@/components/Skeleton";
import { createClient } from "@/lib/supabase/client";
import { Equipment } from "@/types/equipment";
import { T, useLang } from "@/lib/i18n";

export default function EquipmentListPage() {
  const { t } = useLang();
  const [equipment, setEquipment] = useState<Equipment[]>([]);
  const [categories, setCategories] = useState<string[]>([]);
  const [search, setSearch] = useState("");
  const [cats, setCats] = useState<string[]>([]);
  const [availableOnly, setAvailableOnly] = useState(false);
  const [loading, setLoading] = useState(true);
  // undefined = still checking, null = guest, otherwise the signed-in role.
  const [role, setRole] = useState<Role | null | undefined>(undefined);
  const [error, setError] = useState("");

  useEffect(() => {
    let active = true;

    async function loadEquipment() {
      const supabase = createClient();

      try {
        setLoading(true);
        setError("");

        const [{ data: { user } }, categoriesResult] =
          await Promise.all([
            supabase.auth.getUser(),
            supabase
              .from("equipment_categories")
              .select("id, name")
              .order("name"),
          ]);

        // Find out who is browsing, so logged-in users keep their dashboard sidebar.
        let currentRole: Role | null = null;
        if (user) {
          const { data: profile } = await supabase
            .from("profiles")
            .select("role, account_status")
            .eq("id", user.id)
            .maybeSingle();

          if (
            profile &&
            profile.account_status === "active" &&
            ["farmer", "owner", "admin"].includes(profile.role)
          ) {
            currentRole = profile.role as Role;
          }
        }
        if (active) setRole(currentRole);

        let equipmentQuery = supabase
          .from("equipment")
          .select(`
    id,
    name,
    category_id,
    brand,
    model,
    horsepower,
    supported_activity,
    rental_price,
    pricing_unit,
    location,
    equipment_condition,
    status,
    description,
    owner_id
  `)
          .eq("status", "available");

        if (user) {
          equipmentQuery = equipmentQuery.neq(
            "owner_id",
            user.id
          );
        }

        const equipmentResult = await equipmentQuery.order(
          "created_at",
          { ascending: false }
        );

        if (categoriesResult.error) {
          throw new Error(categoriesResult.error.message);
        }

        // Map category IDs to category names.
        const categoryMap = new Map(
          (categoriesResult.data ?? []).map((category) => [
            category.id,
            category.name,
          ])
        );

        const equipmentList = equipmentResult.data ?? [];
        // Fetch equipment owner names.
        const ownerIds = [
          ...new Set(equipmentList.map((item) => item.owner_id)),
        ];

        const ownersResult = ownerIds.length
          ? await supabase.rpc("get_public_equipment_owner_names", {
            owner_ids: ownerIds,
          })
          : { data: [], error: null };

        const ownerMap = new Map<string, string>(
          (ownersResult.data ?? []).map(
            (owner: { id: string; full_name: string }) => [
              owner.id,
              owner.full_name,
            ]
          )
          );

        const equipmentIds = equipmentList.map(
          (item) => item.id
        );

        // Fetch equipment image records.
        const imageResult =
          equipmentIds.length > 0
            ? await supabase
                .from("equipment_images")
                .select(
                  "equipment_id, image_url, is_primary"
                )
                .in("equipment_id", equipmentIds)
            : {
                data: [] as {
                  equipment_id: string;
                  image_url: string;
                  is_primary: boolean | null;
                }[],
                error: null,
              };

        if (imageResult.error) {
          console.error(
            "Equipment images fetch error:",
            imageResult.error.message
          );
        }

        // Generate signed URLs for private images.
        const imageMap = new Map<string, string>();

        const signedImages = await Promise.all(
          (imageResult.data ?? []).map(async (image) => {
            const { data, error } = await supabase.storage
              .from("equipment-images")
              .createSignedUrl(image.image_url, 3600);

            if (error || !data?.signedUrl) {
              return null;
            }

            return {
              equipmentId: image.equipment_id,
              signedUrl: data.signedUrl,
              isPrimary: image.is_primary,
            };
          })
        );

        // Prefer primary images over other uploaded images.
        for (const image of signedImages) {
          if (!image) continue;

          if (
            !imageMap.has(image.equipmentId) ||
            image.isPrimary
          ) {
            imageMap.set(
              image.equipmentId,
              image.signedUrl
            );
          }
        }

        // Convert database records to frontend Equipment type.
        const mappedEquipment: Equipment[] =
          equipmentList.map((item) => ({
            id: item.id,
            name: item.name,
            category:
              categoryMap.get(item.category_id) ??
              "Uncategorized",
            brand: item.brand ?? "",
            model: item.model ?? "",
            horsepower: item.horsepower,
            activity: (
              item.supported_activity ?? []
            ).join(", "),
            price: Number(item.rental_price),
            unit: item.pricing_unit,
            location: item.location,
            condition:
              item.equipment_condition ??
              "Not specified",
            status: "available",
            description: item.description ?? "",
            imageUrl: imageMap.get(item.id),
            ownerName: ownerMap.get(item.owner_id) ?? "Unknown Owner",
    ownerId: item.owner_id,
          }));

        if (!active) return;

        setEquipment(mappedEquipment);

        setCategories(
          [
            ...new Set(
              mappedEquipment.map(
                (item) => item.category
              )
            ),
          ].sort()
        );
      } catch (err) {
        console.error("Equipment loading error:", err);

        if (!active) return;

        setRole((current) => (current === undefined ? null : current));
        setError(
          "Unable to load equipment. Please try again."
        );
      } finally {
        if (active) {
          setLoading(false);
        }
      }
    }

    loadEquipment();

    return () => {
      active = false;
    };
  }, []);

  // Toggle category filter.
  const toggle = (category: string) => {
    setCats((previous) =>
      previous.includes(category)
        ? previous.filter(
            (item) => item !== category
          )
        : [...previous, category]
    );
  };

  // Filter equipment using search and selected categories.
  const results = equipment.filter(
    (item) =>
      item.name
        .toLowerCase()
        .includes(search.toLowerCase()) &&
      (cats.length === 0 ||
        cats.includes(item.category)) &&
      (!availableOnly ||
        item.status === "available")
  );

  // Reset all filters.
  function clearFilters() {
    setSearch("");
    setCats([]);
    setAvailableOnly(false);
  }

  const content = (
      <div
        className={`grid gap-6 lg:grid-cols-[240px_1fr] ${
          role ? "" : "mx-auto max-w-6xl px-4 py-8"
        }`}
      >
        {/* Filters */}
        <aside className="h-fit space-y-5 rounded-xl border border-gray-200 bg-white p-5">
          <h2 className="font-semibold text-gray-900">
            <T k="Filters" />
          </h2>

          {/* Search */}
          <input
            type="text"
            value={search}
            onChange={(event) =>
              setSearch(event.target.value)
            }
            placeholder={t("Search equipment...")}
            aria-label={t("Search equipment")}
            className="w-full rounded-lg border border-gray-300 bg-white px-3 py-2 text-sm text-gray-900 placeholder:text-gray-400 outline-none focus:border-green-600"
          />

          {/* Categories */}
          <div>
            <p className="mb-2 text-sm font-medium text-gray-700">
              <T k="Category" />
            </p>

            {categories.map((category) => (
              <label
                key={category}
                className="mb-1 flex items-center gap-2 text-sm text-gray-600"
              >
                <input
                  type="checkbox"
                  checked={cats.includes(category)}
                  onChange={() => toggle(category)}
                  className="accent-green-700"
                />
                {category}
              </label>
            ))}
          </div>

          {/* Availability */}
          <label className="flex items-center gap-2 text-sm text-gray-600">
            <input
              type="checkbox"
              checked={availableOnly}
              onChange={(event) =>
                setAvailableOnly(
                  event.target.checked
                )
              }
              className="accent-green-700"
            />
            <T k="Available only" />
          </label>

          {/* Clear Filters */}
          <button
            type="button"
            onClick={clearFilters}
            className="w-full rounded-lg border border-gray-300 py-2 text-sm text-gray-700 hover:bg-gray-50"
          >
            <T k="Clear" />
          </button>
        </aside>

        {/* Equipment Listings */}
        <section>
          <h1 className="text-2xl font-semibold text-gray-900">
            <T k="Equipment" />
          </h1>

          {loading ? (
            <div className="mt-4" aria-busy="true">
              <span role="status" className="sr-only"><T k="Loading equipment..." /></span>
              <CardGridSkeleton count={6} />
            </div>
          ) : error ? (
            <p className="mt-4 rounded-xl border border-red-200 bg-red-50 p-5 text-sm text-red-700">
              <T k={String(error)} />
            </p>
          ) : (
            <>
              <p className="mb-4 text-sm text-gray-500">
                <T k="Showing" /> {results.length} <T k="results" />
              </p>

              {results.length === 0 ? (
                <p className="rounded-xl border border-dashed border-gray-300 p-10 text-center text-sm text-gray-500">
                  <T k="No equipment matches your filters." />
                </p>
              ) : (
                <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
                  {results.map((item) => (
                    <EquipmentCard
                      key={item.id}
                      item={item}
                    />
                  ))}
                </div>
              )}
            </>
          )}
        </section>
      </div>
  );

  // Still checking who is signed in: show nothing to avoid a layout flash.
  if (role === undefined) {
    return <div className="min-h-screen bg-gray-50" />;
  }

  // Signed in: stay inside the dashboard, with the sidebar, like the other pages.
  if (role) {
    return <DashboardLayout role={role}>{content}</DashboardLayout>;
  }

  // Guest: public page with the top navbar.
  return (
    <div className="min-h-screen bg-gray-50">
      <Navbar />
      {content}
    </div>
  );
}

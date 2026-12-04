"use client";

import { useEffect, useState, type MouseEvent } from "react";
import { Heart } from "lucide-react";
import { createClient } from "@/lib/supabase/client";

export default function EquipmentFavoriteButton({
  equipmentId,
  variant = "overlay",
  onFavoriteChange,
}: {
  equipmentId: string;
  variant?: "overlay" | "inline";
  onFavoriteChange?: (isFavorite: boolean) => void;
}) {
  const [userId, setUserId] = useState<string | null>(null);
  const [isFavorite, setIsFavorite] = useState(false);
  const [saving, setSaving] = useState(false);
  const [ready, setReady] = useState(false);

  useEffect(() => {
    let active = true;
    const load = async () => {
      const supabase = createClient();
      const { data: { user } } = await supabase.auth.getUser();
      if (!active || !user) { if (active) setReady(true); return; }
      const { data: profile } = await supabase
        .from("profiles").select("role,account_status").eq("id", user.id).maybeSingle();
      if (!active) return;
      if (profile?.role === "farmer" && profile.account_status === "active") {
        setUserId(user.id);
        const { data } = await supabase.from("favorites").select("id")
          .eq("user_id", user.id).eq("equipment_id", equipmentId).maybeSingle();
        if (active) setIsFavorite(Boolean(data));
      }
      if (active) setReady(true);
    };
    void load();
    return () => { active = false; };
  }, [equipmentId]);

  const toggle = async (event: MouseEvent<HTMLButtonElement>) => {
    event.preventDefault();
    event.stopPropagation();
    if (!userId || saving) return;
    setSaving(true);
    const supabase = createClient();
    if (isFavorite) {
      const { error } = await supabase.from("favorites").delete()
        .eq("user_id", userId).eq("equipment_id", equipmentId);
      if (!error) { setIsFavorite(false); onFavoriteChange?.(false); }
    } else {
      const { error } = await supabase.from("favorites").insert({ user_id: userId, equipment_id: equipmentId });
      if (!error || error.code === "23505") { setIsFavorite(true); onFavoriteChange?.(true); }
    }
    setSaving(false);
  };

  if (!ready || !userId) return null;
  const classes = variant === "overlay"
    ? "absolute right-3 top-3 z-20 flex h-10 w-10 items-center justify-center rounded-full bg-white text-red-600 shadow hover:bg-red-50 disabled:opacity-60"
    : "inline-flex items-center gap-2 rounded-lg border border-red-200 px-4 py-2 text-sm font-semibold text-red-700 hover:bg-red-50 disabled:opacity-60";

  return (
    <button type="button" disabled={saving} onClick={toggle} aria-pressed={isFavorite}
      aria-label={isFavorite ? "Remove from favorites" : "Add to favorites"}
      className={classes}>
      <Heart size={variant === "overlay" ? 19 : 18} fill={isFavorite ? "currentColor" : "none"} />
      {variant === "inline" && (isFavorite ? "Saved to Favorites" : "Add to Favorites")}
    </button>
  );
}

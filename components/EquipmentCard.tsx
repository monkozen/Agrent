"use client";

import Link from "next/link";
import { MapPin, Package } from "lucide-react";
import { Equipment } from "@/types/equipment";
import { peso } from "@/lib/mockEquipment";
import { T } from "@/lib/i18n";
import EquipmentFavoriteButton from "@/components/EquipmentFavoriteButton";

export default function EquipmentCard({ item, onFavoriteChange }: { item: Equipment; onFavoriteChange?: (isFavorite: boolean) => void }) {
  return (
    <article className="group relative overflow-hidden rounded-2xl border border-gray-200 bg-white transition hover:-translate-y-1 hover:border-green-500 hover:shadow-lg">
      <Link href={`/equipment/${item.id}`} className="block">
        <div className="relative h-40 bg-gray-100">
          {item.imageUrl ? <img src={item.imageUrl} alt={item.name} className="h-full w-full object-cover" /> : (
            <div className="equipment-image-placeholder flex h-full items-center justify-center text-gray-400"><Package size={40} /></div>
          )}
          <span className="absolute left-3 top-3 z-10 rounded-full bg-white px-3 py-1 text-xs font-bold capitalize text-green-800 shadow"><T k={String(item.status)} /></span>
        </div>
        <div className="p-5">
          <p className="text-lg font-bold text-gray-900">{item.name}</p>
          <p className="text-sm text-gray-500">{item.category}</p>
          <p className="mt-3 text-2xl font-extrabold text-green-800">{peso(item.price)}<span className="text-sm font-semibold text-gray-500"> /{item.unit}</span></p>
          <p className="mt-2 flex items-center gap-1.5 text-sm text-gray-600"><MapPin size={14} /> {item.location}</p>
        </div>
      </Link>
      <EquipmentFavoriteButton equipmentId={item.id} onFavoriteChange={onFavoriteChange} />
      <div className="px-5 pb-5 -mt-1 text-sm text-gray-500">
        <T k="Posted by:" /> {item.ownerId ? <Link href={`/owners/${item.ownerId}`} className="font-semibold text-gray-700 hover:text-green-700 hover:underline">{item.ownerName ?? <T k="Unknown Owner" />}</Link> : <span className="font-semibold text-gray-700">{item.ownerName ?? <T k="Unknown Owner" />}</span>}
      </div>
    </article>
  );
}

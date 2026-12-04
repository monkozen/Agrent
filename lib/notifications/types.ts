
export type NotificationEvent =
  | "request_submitted"
  | "approved"
  | "rejected"
  | "cancelled"
  | "handover_recorded"
  | "handover_confirmed"
  | "rental_started"
  | "return_recorded"
  | "return_confirmed"
  | "completed"
  | "equipment_submitted"
  | "equipment_approved"
  | "equipment_rejected";

export type NotificationDestination =
  | "renter_rentals"
  | "owner_requests"
  | "owner_equipment"
  | "admin_listings";

export type Notification = {
  id: string;
  recipient_id: string;
  event_type: NotificationEvent;
  entity_id: string;
  entity_name: string;
  destination: NotificationDestination;
  read_at: string | null;
  created_at: string;
};

export const notificationTitles: Record<
  NotificationEvent,
  { en: string; fil: string }
> = {
  request_submitted: {
    en: "New rental request",
    fil: "Bagong kahilingan sa renta",
  },
  approved: {
    en: "Rental request approved",
    fil: "Aprubado ang kahilingan sa renta",
  },
  rejected: {
    en: "Rental request rejected",
    fil: "Hindi inaprubahan ang kahilingan sa renta",
  },
  cancelled: {
    en: "Rental request cancelled",
    fil: "Kinansela ang kahilingan sa renta",
  },
  handover_recorded: {
    en: "Handover recorded",
    fil: "Naitala ang paglilipat ng kagamitan",
  },
  handover_confirmed: {
    en: "Handover confirmed",
    fil: "Nakumpirma ang paglilipat ng kagamitan",
  },
  rental_started: {
    en: "Rental started",
    fil: "Nagsimula na ang renta",
  },
  return_recorded: {
    en: "Return recorded",
    fil: "Naitala ang pagbabalik ng kagamitan",
  },
  return_confirmed: {
    en: "Return confirmed",
    fil: "Nakumpirma ang pagbabalik ng kagamitan",
  },
  completed: {
    en: "Rental completed",
    fil: "Tapos na ang renta",
  },
  equipment_submitted: {
    en: "New equipment awaiting approval",
    fil: "Bagong kagamitan na naghihintay ng pag-apruba",
  },
  equipment_approved: {
    en: "Equipment listing approved",
    fil: "Aprubado ang listahan ng kagamitan",
  },
  equipment_rejected: {
    en: "Equipment listing rejected",
    fil: "Hindi inaprubahan ang listahan ng kagamitan",
  },
};

export const notificationRoutes: Record<
  NotificationDestination,
  string
> = {
  renter_rentals: "/dashboard/farmer/rentals",
  owner_requests: "/dashboard/owner/requests",
  owner_equipment: "/dashboard/owner/equipment",
  admin_listings: "/dashboard/admin/listings",
};

export type MonitoringNote = {
  kind:
    | "overdue"
    | "pickupOverdue"
    | "waiting"
    | "startPassed"
    | "endsToday"
    | "endsIn"
    | "startsToday"
    | "startsIn"
    | "awaiting";
  n: number;
};

type RentalSchedule = {
  status: string;
  startDate: string | null;
  endDate: string | null;
  startTime: string | null;
  endTime: string | null;
  createdAt: string | null;
};

const DAY = 86_400_000;
const STALE_AFTER_DAYS = 2;
const SOON_WITHIN_DAYS = 7;

function toTimestamp(
  date: string | null,
  time: string | null,
  fallback: string
) {
  if (!date) return null;

  const timestamp = Date.parse(
    `${date}T${time || fallback}+08:00`
  );

  return Number.isFinite(timestamp) ? timestamp : null;
}

function localDate(timestamp: number) {
  return new Date(timestamp + 8 * 60 * 60 * 1000)
    .toISOString()
    .slice(0, 10);
}

function differenceInDays(a: string, b: string) {
  return Math.round(
    (Date.parse(a) - Date.parse(b)) / DAY
  );
}

export function classifyRental(
  rental: RentalSchedule,
  now = Date.now()
) {
  const status = rental.status.toLowerCase();

  const pickup = toTimestamp(
    rental.startDate,
    rental.startTime,
    "00:00:00"
  );

  const returnTime = toTimestamp(
    rental.endDate,
    rental.endTime,
    "23:59:59.999"
  );

  const pendingDeadline = toTimestamp(
    rental.startDate,
    rental.startTime,
    "23:59:59.999"
  );

  const created = rental.createdAt
    ? Date.parse(rental.createdAt)
    : NaN;

  const waited = Number.isFinite(created)
    ? Math.max(0, Math.floor((now - created) / DAY))
    : 0;

  const today = localDate(now);

  const untilStart = rental.startDate
    ? differenceInDays(rental.startDate, today)
    : 0;

  const untilEnd = rental.endDate
    ? differenceInDays(rental.endDate, today)
    : 0;

  const active = status === "ongoing";

  const overdue =
    active &&
    returnTime !== null &&
    now > returnTime;

  const missedPickup =
    status === "approved" &&
    pendingDeadline !== null &&
    now > pendingDeadline;

  const startPassed =
    status === "pending" &&
    pendingDeadline !== null &&
    now > pendingDeadline;

  const stale =
    status === "pending" &&
    (waited >= STALE_AFTER_DAYS || startPassed);

  const upcoming =
    status === "approved" &&
    !missedPickup &&
    pickup !== null &&
    pendingDeadline !== null &&
    pendingDeadline >= now &&
    pickup <= now + SOON_WITHIN_DAYS * DAY;

  let note: MonitoringNote = {
    kind: "awaiting",
    n: 0,
  };

  if (overdue) {
    note = {
      kind: "overdue",
      n: Math.max(0, -untilEnd),
    };
  } else if (missedPickup) {
    note = {
      kind: "pickupOverdue",
      n: Math.max(0, -untilStart),
    };
  } else if (startPassed) {
    note = { kind: "startPassed", n: 0 };
  } else if (stale) {
    note = { kind: "waiting", n: waited };
  } else if (active && returnTime !== null) {
    note =
      untilEnd === 0
        ? { kind: "endsToday", n: 0 }
        : { kind: "endsIn", n: untilEnd };
  } else if (status === "approved" && pickup !== null) {
    note =
      untilStart === 0
        ? { kind: "startsToday", n: 0 }
        : { kind: "startsIn", n: untilStart };
  }

  return {
    active,
    upcoming,
    attention: overdue || missedPickup || stale,
    note,
  };
}
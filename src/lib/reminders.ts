/**
 * Times a homework reminder can go out, in the app's timezone. Each id is "HHMM" and has its own
 * daily job in vercel.json (/api/cron/reminders/<id>, scheduled in UTC). Mum ticks any of them.
 */
export const REMINDER_SLOTS = [
  { id: "1445", label: "2:45 pm" },
  { id: "1500", label: "3:00 pm" },
  { id: "1600", label: "4:00 pm" },
  { id: "1700", label: "5:00 pm" },
  { id: "1800", label: "6:00 pm" },
  { id: "1900", label: "7:00 pm" },
  { id: "2000", label: "8:00 pm" },
] as const;

export type ReminderSlot = (typeof REMINDER_SLOTS)[number]["id"];

export const REMINDER_SLOT_IDS = REMINDER_SLOTS.map((slot) => slot.id) as [ReminderSlot, ...ReminderSlot[]];

export function isReminderSlot(value: string): value is ReminderSlot {
  return (REMINDER_SLOT_IDS as string[]).includes(value);
}

/** Stored as "1445,1500"; unknown or repeated entries are dropped, and the list is kept in time order. */
export function parseReminderTimes(stored: string): ReminderSlot[] {
  const chosen = new Set(stored.split(",").map((item) => item.trim()));
  return REMINDER_SLOT_IDS.filter((id) => chosen.has(id));
}

export function slotLabel(id: string) {
  return REMINDER_SLOTS.find((slot) => slot.id === id)?.label ?? id;
}

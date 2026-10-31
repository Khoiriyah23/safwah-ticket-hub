// Small date/time helpers for the create-event schedule picker.
// Values use the same "YYYY-MM-DDTHH:mm" shape the form already stores.

const pad = (n: number): string => String(n).padStart(2, "0");

export const DEFAULT_START = "10:00";

/** "07:30" style options every 30 minutes, 00:00 to 23:30. */
export const TIME_OPTIONS: string[] = Array.from(
  { length: 48 },
  (_, i) => `${pad(Math.floor(i / 2))}:${i % 2 ? "30" : "00"}`,
);

export const toDateKey = (d: Date): string =>
  `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;

export const fromDateKey = (key: string): Date => {
  const [y, m, d] = key.split("-").map(Number);
  return new Date(y, m - 1, d);
};

export const splitValue = (value: string): { date: string; time: string } => {
  const [date, time] = value ? value.split("T") : ["", ""];
  return { date: date ?? "", time: time ?? "" };
};

export const joinValue = (date: string, time: string): string =>
  date ? `${date}T${time || "00:00"}` : "";

/** Adds minutes to a date key + "HH:mm" time; may roll over to the next day. */
export const addMinutes = (
  dateKey: string,
  time: string,
  minutes: number,
): { date: string; time: string } => {
  const base = fromDateKey(dateKey);
  const [h, m] = time.split(":").map(Number);
  base.setHours(h, m + minutes, 0, 0);
  return { date: toDateKey(base), time: `${pad(base.getHours())}:${pad(base.getMinutes())}` };
};

/** "19:30" -> "7:30 PM" */
export const label12 = (time: string): string => {
  const [h, m] = time.split(":").map(Number);
  return `${h % 12 || 12}:${pad(m)} ${h >= 12 ? "PM" : "AM"}`;
};

/** A sensible start time for a newly picked day: next full hour if today, else 10:00 AM. */
export const defaultStartFor = (dateKey: string, now: Date = new Date()): string => {
  if (dateKey !== toDateKey(now)) return DEFAULT_START;
  const next = now.getHours() + 1;
  return next > 23 ? "23:30" : `${pad(next)}:00`;
};

/** The next Saturday after today (a full week ahead if today is Saturday). */
export const upcomingSaturday = (now: Date = new Date()): Date => {
  const d = new Date(now.getFullYear(), now.getMonth(), now.getDate());
  d.setDate(d.getDate() + (((6 - d.getDay() + 7) % 7) || 7));
  return d;
};

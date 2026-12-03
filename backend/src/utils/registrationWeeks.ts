const DAY_MS = 24 * 60 * 60 * 1000;
const WEEK_MS = 7 * DAY_MS;
const SOUTH_AFRICA_OFFSET_MS = 2 * 60 * 60 * 1000;

export function registrationsByWeek(bookings: Array<{ createdAt: Date; quantity: number }>) {
  const counts = new Map<number, number>();
  for (const booking of bookings) {
    const localDate = new Date(booking.createdAt.getTime() + SOUTH_AFRICA_OFFSET_MS);
    const day = Date.UTC(localDate.getUTCFullYear(), localDate.getUTCMonth(), localDate.getUTCDate());
    const monday = day - ((localDate.getUTCDay() + 6) % 7) * DAY_MS;
    counts.set(monday, (counts.get(monday) ?? 0) + booking.quantity);
  }
  if (counts.size === 0) return [];

  const weeks = [...counts.keys()].sort((a, b) => a - b);
  const result: Array<{ week: number; startDate: string; count: number }> = [];
  for (let start = weeks[0]; start <= weeks[weeks.length - 1]; start += WEEK_MS) {
    result.push({ week: result.length + 1, startDate: new Date(start).toISOString().slice(0, 10), count: counts.get(start) ?? 0 });
  }
  return result;
}

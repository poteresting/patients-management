export function formatDate(iso: string): string {
  // dob is a date-only value; use the date portion at local midnight to avoid timezone shifts
  const d = new Date(`${iso.slice(0, 10)}T00:00:00`);
  return Number.isNaN(d.getTime()) ? iso : d.toLocaleDateString();
}

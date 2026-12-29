const relative = new Intl.RelativeTimeFormat('en', { numeric: 'auto' });

export function ago(iso: string): string {
  const hours = Math.max(0, Date.now() - Date.parse(iso)) / 3_600_000;
  if (hours < 1) return 'just now';
  if (hours < 24) return relative.format(-Math.floor(hours), 'hour');
  const days = Math.floor(hours / 24);
  return days < 60 ? relative.format(-days, 'day') : relative.format(-Math.floor(days / 30), 'month');
}

export const longDate = (date: string) =>
  new Date(`${date}T12:00`).toLocaleDateString('en-GB', { weekday: 'long', day: 'numeric', month: 'long' });

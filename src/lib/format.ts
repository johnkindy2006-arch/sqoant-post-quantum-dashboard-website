const n = new Intl.NumberFormat('en-US');
export const formatNumber = (value: number) => n.format(value);

const stamp = new Intl.DateTimeFormat('en-GB', {
  day: 'numeric', month: 'short', year: 'numeric', hour: '2-digit', minute: '2-digit', timeZone: 'UTC',
});
const day = new Intl.DateTimeFormat('en-GB', { day: 'numeric', month: 'short', year: 'numeric', timeZone: 'UTC' });
const clock = new Intl.DateTimeFormat('en-GB', { hour: '2-digit', minute: '2-digit', timeZone: 'UTC' });

export const formatStamp = (ms: number) => `${stamp.format(ms)} UTC`;
export const formatDay = (iso: string) => day.format(Date.parse(iso));
export const formatClock = (ms: number) => clock.format(ms);

/** "31 Dec, 10:41 to 22:39 UTC", or with both days when the period crosses midnight. */
export function formatPeriod(from: number, to: number): string {
  const date = (ms: number) => day.format(ms).replace(/ \d{4}$/, '');
  const end = date(from) === date(to) ? formatClock(to) : `${date(to)}, ${formatClock(to)}`;
  return `${date(from)}, ${formatClock(from)} to ${end} UTC`;
}

/** Share as a percentage that never rounds up to 100% or down to 0% when that is not exact. */
export function formatShare(part: number, whole: number): string {
  if (!whole) return 'n/a';
  if (part === 0) return '0%';
  if (part === whole) return '100%';
  return `${Math.min(99.9, Math.max(0.1, (part / whole) * 100)).toFixed(1)}%`;
}

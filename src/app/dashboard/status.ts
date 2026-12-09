import { INACTIVITY_DAYS, STATS_WINDOW_DAYS, type MemberStatus } from '@/lib/practice-stats';

export const STATUS_BADGE: Record<MemberStatus, { label: string; className: string }> = {
  practicing: { label: 'Practicing now', className: 'bg-emerald-400/10 text-emerald-300' },
  active: { label: 'On track', className: 'bg-violet-400/10 text-violet-200' },
  inactive: { label: `No practice ${INACTIVITY_DAYS}+ days`, className: 'bg-amber-400/10 text-amber-200' },
  none: { label: 'No recent practice', className: 'bg-rose-400/10 text-rose-300' },
};

export function lastPracticedLabel(days: number | null): string {
  if (days === null) return `None in ${STATS_WINDOW_DAYS} days`;
  if (days === 0) return 'Today';
  if (days === 1) return 'Yesterday';
  return `${days} days ago`;
}

export function trendLabel(week: number, prior: number): string {
  if (week === 0 && prior === 0) return '—';
  const diff = Math.round(week - prior);
  return diff >= 0 ? `+${diff} min` : `−${Math.abs(diff)} min`;
}

export function formatMinutes(minutes: number): string {
  const m = Math.round(minutes);
  return m >= 60 ? `${Math.floor(m / 60)}h ${m % 60}m` : `${m} min`;
}

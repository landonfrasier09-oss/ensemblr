// Pure practice-statistics helpers for the director dashboard.
// Practice time is self-reported by students opening the app. It measures app
// time only, not time spent playing an instrument without the app.

export const DAY_MS = 86_400_000;
/** Students with no practice for this many days are flagged as inactive. */
export const INACTIVITY_DAYS = 4;
/** How far back the dashboard loads sessions. */
export const STATS_WINDOW_DAYS = 30;
const MAX_SESSION_SECONDS = 86_400;
const OPEN_SESSION_LIMIT_MS = 12 * 60 * 60 * 1000;

export type Session = {
  student_id: string;
  ensemble_id: string;
  started_at: string;
  ended_at: string | null;
  duration_seconds: number;
};

export type Membership = {
  key: string;
  studentId: string;
  ensembleId: string;
  ensembleName: string;
  sectionId: string | null;
  name: string;
  username: string | null;
};

export type MemberStatus = 'practicing' | 'active' | 'inactive' | 'none';

export type MemberStats = {
  weekMinutes: number;
  priorWeekMinutes: number;
  streakDays: number;
  daysSincePractice: number | null;
  status: MemberStatus;
};

export type SectionRow = {
  id: string | null;
  name: string;
  students: number;
  weekMinutes: number;
  avgMinutes: number;
  share: number;
};

export function membershipKey(ensembleId: string, studentId: string): string {
  return `${ensembleId}|${studentId}`;
}

function utcDay(ms: number): string {
  return new Date(ms).toISOString().slice(0, 10);
}

function sessionMinutes(s: Session, nowMs: number): number {
  if (s.ended_at) return Math.max(0, Math.min(s.duration_seconds, MAX_SESSION_SECONDS)) / 60;
  const elapsedSeconds = Math.floor((nowMs - Date.parse(s.started_at)) / 1000);
  return Math.min(Math.max(0, elapsedSeconds), MAX_SESSION_SECONDS) / 60;
}

/** Rolling 7-day window ("this week") compared with the 7 days before it. */
export function computeMemberStats(
  memberships: Membership[],
  sessions: Session[],
  now: Date,
): Map<string, MemberStats> {
  const nowMs = now.getTime();
  const weekStart = nowMs - 7 * DAY_MS;
  const priorStart = nowMs - 14 * DAY_MS;

  const grouped = new Map<string, Session[]>();
  for (const s of sessions) {
    const key = membershipKey(s.ensemble_id, s.student_id);
    const list = grouped.get(key);
    if (list) list.push(s);
    else grouped.set(key, [s]);
  }

  const stats = new Map<string, MemberStats>();
  for (const m of memberships) {
    const list = grouped.get(m.key) ?? [];
    let weekMinutes = 0;
    let priorWeekMinutes = 0;
    let lastStart: number | null = null;
    let practicing = false;
    const days = new Set<string>();

    for (const s of list) {
      const start = Date.parse(s.started_at);
      if (!s.ended_at && nowMs - start < OPEN_SESSION_LIMIT_MS) practicing = true;
      const minutes = sessionMinutes(s, nowMs);
      if (start >= weekStart) weekMinutes += minutes;
      else if (start >= priorStart) priorWeekMinutes += minutes;
      if (lastStart === null || start > lastStart) lastStart = start;
      days.add(utcDay(start));
    }

    // Streak counts consecutive UTC days, ending today or yesterday.
    let cursor = days.has(utcDay(nowMs)) ? utcDay(nowMs) : utcDay(nowMs - DAY_MS);
    let streakDays = 0;
    while (days.has(cursor)) {
      streakDays++;
      cursor = utcDay(Date.parse(`${cursor}T00:00:00Z`) - DAY_MS);
    }

    const daysSincePractice = lastStart === null ? null : Math.floor((nowMs - lastStart) / DAY_MS);
    let status: MemberStatus;
    if (practicing) status = 'practicing';
    else if (daysSincePractice === null) status = 'none';
    else if (daysSincePractice >= INACTIVITY_DAYS) status = 'inactive';
    else status = 'active';

    stats.set(m.key, { weekMinutes, priorWeekMinutes, streakDays, daysSincePractice, status });
  }
  return stats;
}

export function sectionBreakdown(
  memberships: Membership[],
  stats: Map<string, MemberStats>,
  sections: { id: string; name: string }[],
): SectionRow[] {
  const rows = new Map<string, SectionRow>();
  for (const section of sections) {
    rows.set(section.id, { id: section.id, name: section.name, students: 0, weekMinutes: 0, avgMinutes: 0, share: 0 });
  }
  for (const m of memberships) {
    const k = m.sectionId ?? 'unassigned';
    let row = rows.get(k);
    if (!row) {
      row = { id: null, name: 'Unassigned', students: 0, weekMinutes: 0, avgMinutes: 0, share: 0 };
      rows.set(k, row);
    }
    row.students += 1;
    row.weekMinutes += stats.get(m.key)?.weekMinutes ?? 0;
  }
  const list = [...rows.values()];
  const total = list.reduce((sum, r) => sum + r.weekMinutes, 0);
  for (const r of list) {
    r.avgMinutes = r.students ? r.weekMinutes / r.students : 0;
    r.share = total ? r.weekMinutes / total : 0;
  }
  return list.sort((a, b) => a.name.localeCompare(b.name));
}

function listNames(members: Membership[]): string {
  const names = members.slice(0, 6).map((m) => m.name);
  const rest = members.length - names.length;
  return rest > 0 ? `${names.join(', ')} and ${rest} more` : names.join(', ');
}

/** Priority items for the director. Each item states the data behind it. */
export function buildGuidance(
  memberships: Membership[],
  stats: Map<string, MemberStats>,
  sections: SectionRow[],
): string[] {
  const items: string[] = [];

  const inactive = memberships.filter((m) => stats.get(m.key)?.status === 'inactive');
  if (inactive.length) {
    items.push(
      `${inactive.length} ${inactive.length === 1 ? 'student has' : 'students have'} not practiced in ${INACTIVITY_DAYS} or more days: ${listNames(inactive)}. A short check-in may help.`,
    );
  }

  const none = memberships.filter((m) => stats.get(m.key)?.status === 'none');
  if (none.length) {
    items.push(
      `${none.length} ${none.length === 1 ? 'student has' : 'students have'} no logged practice in the last 30 days: ${listNames(none)}.`,
    );
  }

  const dropped = memberships.filter((m) => {
    const s = stats.get(m.key);
    return !!s && s.priorWeekMinutes >= 60 && s.weekMinutes < s.priorWeekMinutes / 2;
  });
  if (dropped.length) {
    items.push(
      `Practice fell by more than half from the previous week (from 60+ minutes): ${listNames(dropped)}.`,
    );
  }

  const assigned = sections.filter((s) => s.id !== null && s.students > 0);
  if (assigned.length >= 2) {
    const lowest = assigned.reduce((a, b) => (b.avgMinutes < a.avgMinutes ? b : a));
    const highest = assigned.reduce((a, b) => (b.avgMinutes > a.avgMinutes ? b : a));
    if (highest.avgMinutes > 0 && lowest.avgMinutes < highest.avgMinutes / 2) {
      items.push(
        `${lowest.name} averaged ${Math.round(lowest.avgMinutes)} min per student this week, under half of ${highest.name} (${Math.round(highest.avgMinutes)} min). Consider a sectional focus.`,
      );
    }
  }

  if (!items.length) items.push('Nothing needs attention this week based on logged practice.');
  return items;
}

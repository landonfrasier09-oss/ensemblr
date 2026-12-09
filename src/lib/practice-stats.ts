// Pure practice-statistics helpers for the director dashboard.
// Practice time is self-reported by students using the app. It measures app time only,
// not time spent playing an instrument without the app.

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
  activity_name?: string | null;
  /** The student's own calendar date (YYYY-MM-DD) when the session started. */
  local_date?: string | null;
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
  /** The student's daily goal in minutes, if they have set one. */
  goalMinutes: number | null;
  /** Number of the last 7 days on which the student reached their goal. */
  daysGoalMet: number;
};

export type SectionRow = {
  id: string | null;
  name: string;
  students: number;
  weekMinutes: number;
  avgMinutes: number;
  share: number;
};

export type CategoryRow = { name: string; minutes: number; share: number };

export function membershipKey(ensembleId: string, studentId: string): string {
  return `${ensembleId}|${studentId}`;
}

function utcDay(ms: number): string {
  return new Date(ms).toISOString().slice(0, 10);
}

function addDays(day: string, delta: number): string {
  return utcDay(Date.parse(`${day}T00:00:00Z`) + delta * DAY_MS);
}

function dayDiff(from: string, to: string): number {
  return Math.round((Date.parse(`${to}T00:00:00Z`) - Date.parse(`${from}T00:00:00Z`)) / DAY_MS);
}

/** The calendar day a session counts toward: the student's own date when known, otherwise UTC. */
function dayOf(s: Session): string {
  return s.local_date ?? utcDay(Date.parse(s.started_at));
}

function sessionMinutes(s: Session, nowMs: number): number {
  if (s.ended_at) return Math.max(0, Math.min(s.duration_seconds, MAX_SESSION_SECONDS)) / 60;
  const elapsedSeconds = Math.floor((nowMs - Date.parse(s.started_at)) / 1000);
  return Math.min(Math.max(0, elapsedSeconds), MAX_SESSION_SECONDS) / 60;
}

/**
 * Rolling 7-day window ("this week") compared with the 7 days before it.
 * `goals` maps a student id to that student's daily goal in minutes.
 */
export function computeMemberStats(
  memberships: Membership[],
  sessions: Session[],
  now: Date,
  goals: Map<string, number> = new Map(),
): Map<string, MemberStats> {
  const nowMs = now.getTime();
  const weekStart = nowMs - 7 * DAY_MS;
  const priorStart = nowMs - 14 * DAY_MS;
  const today = utcDay(nowMs);
  const lastSevenDays = Array.from({ length: 7 }, (_, i) => addDays(today, -i));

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
    const minutesByDay = new Map<string, number>();

    for (const s of list) {
      const start = Date.parse(s.started_at);
      if (!s.ended_at && nowMs - start < OPEN_SESSION_LIMIT_MS) practicing = true;
      const minutes = sessionMinutes(s, nowMs);
      if (start >= weekStart) weekMinutes += minutes;
      else if (start >= priorStart) priorWeekMinutes += minutes;
      if (lastStart === null || start > lastStart) lastStart = start;
      const day = dayOf(s);
      minutesByDay.set(day, (minutesByDay.get(day) ?? 0) + minutes);
    }

    // Streak: consecutive practice days ending at the latest practice day,
    // as long as that day is today or yesterday.
    let streakDays = 0;
    const days = [...minutesByDay.keys()].sort();
    const latest = days[days.length - 1];
    if (latest && dayDiff(latest, today) <= 1) {
      let cursor = latest;
      while (minutesByDay.has(cursor)) {
        streakDays++;
        cursor = addDays(cursor, -1);
      }
    }

    const goalMinutes = goals.get(m.studentId) ?? null;
    const daysGoalMet =
      goalMinutes === null ? 0 : lastSevenDays.filter((d) => (minutesByDay.get(d) ?? 0) >= goalMinutes).length;

    const daysSincePractice = lastStart === null ? null : Math.floor((nowMs - lastStart) / DAY_MS);
    let status: MemberStatus;
    if (practicing) status = 'practicing';
    else if (daysSincePractice === null) status = 'none';
    else if (daysSincePractice >= INACTIVITY_DAYS) status = 'inactive';
    else status = 'active';

    stats.set(m.key, { weekMinutes, priorWeekMinutes, streakDays, daysSincePractice, status, goalMinutes, daysGoalMet });
  }
  return stats;
}

/** Minutes practiced per day for the last `days` days, oldest first. */
export function dailyTotals(sessions: Session[], now: Date, days = 7): { day: string; minutes: number }[] {
  const nowMs = now.getTime();
  const today = utcDay(nowMs);
  const totals = new Map<string, number>();
  for (const s of sessions) {
    const day = dayOf(s);
    totals.set(day, (totals.get(day) ?? 0) + sessionMinutes(s, nowMs));
  }
  return Array.from({ length: days }, (_, i) => {
    const day = addDays(today, i - (days - 1));
    return { day, minutes: totals.get(day) ?? 0 };
  });
}

/** Practice minutes by category (the activity label) over the last `days` days. */
export function categoryBreakdown(sessions: Session[], now: Date, days = 7): CategoryRow[] {
  const nowMs = now.getTime();
  const since = nowMs - days * DAY_MS;
  const totals = new Map<string, number>();
  for (const s of sessions) {
    if (Date.parse(s.started_at) < since) continue;
    const name = s.activity_name?.trim() || 'Other';
    totals.set(name, (totals.get(name) ?? 0) + sessionMinutes(s, nowMs));
  }
  const total = [...totals.values()].reduce((sum, v) => sum + v, 0);
  return [...totals.entries()]
    .map(([name, minutes]) => ({ name, minutes, share: total ? minutes / total : 0 }))
    .sort((a, b) => b.minutes - a.minutes);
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
      `${none.length} ${none.length === 1 ? 'student has' : 'students have'} no logged practice in the last ${STATS_WINDOW_DAYS} days: ${listNames(none)}.`,
    );
  }

  const dropped = memberships.filter((m) => {
    const s = stats.get(m.key);
    return !!s && s.priorWeekMinutes >= 60 && s.weekMinutes < s.priorWeekMinutes / 2;
  });
  if (dropped.length) {
    items.push(`Practice fell by more than half from the previous week (from 60+ minutes): ${listNames(dropped)}.`);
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

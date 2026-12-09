// Shared types and helpers for the student practice hub.

export const PRACTICE_CATEGORIES = [
  'Long tones',
  'Scales',
  'Technical studies',
  'Rhythm',
  'Articulation',
  'Dynamics',
  'Tone & intonation',
  'Repertoire',
  'Ensemble music',
  'Other',
] as const;

export type PlanBlock = { name: string; minutes: number };
export type Passage = { name: string; done: boolean };
export type Piece = { title?: string; composer?: string; date?: string; goals?: string };
export type HubSettings = { dailyGoal: number; plan: PlanBlock[]; piece: Piece; passages: Passage[] };
export type HubSession = { id: string; category: string; seconds: number; startedAt: string; note: string; localDate: string | null };
export type ActiveSession = { id: string; ensembleId: string; startedAt: string; category: string; note: string };
export type HubNote = { id: string; title: string; category: string; body: string; createdAt: string };
export type HubEnsemble = { id: string; name: string };

export const DEFAULT_PLAN: PlanBlock[] = [
  { name: 'Long tones', minutes: 10 },
  { name: 'Scales', minutes: 10 },
  { name: 'Technical studies', minutes: 10 },
  { name: 'Articulation', minutes: 8 },
  { name: 'Rhythm', minutes: 8 },
  { name: 'Repertoire', minutes: 19 },
  { name: 'Ensemble music', minutes: 10 },
];

export const DEFAULT_SETTINGS: HubSettings = { dailyGoal: 75, plan: DEFAULT_PLAN, piece: {}, passages: [] };

// ---- Sanitizers for JSON read from the database -------------------------------------------

export function sanitizePlan(value: unknown): PlanBlock[] {
  if (!Array.isArray(value)) return [];
  return value
    .filter((x): x is { name: unknown; minutes: unknown } => typeof x === 'object' && x !== null)
    .map((x) => ({ name: String(x.name ?? '').slice(0, 60), minutes: Math.max(1, Math.min(180, Number(x.minutes) || 1)) }))
    .filter((x) => x.name);
}

export function sanitizePassages(value: unknown): Passage[] {
  if (!Array.isArray(value)) return [];
  return value
    .filter((x): x is { name: unknown; done: unknown } => typeof x === 'object' && x !== null)
    .map((x) => ({ name: String(x.name ?? '').slice(0, 100), done: x.done === true }))
    .filter((x) => x.name);
}

export function sanitizePiece(value: unknown): Piece {
  if (typeof value !== 'object' || value === null) return {};
  const v = value as Record<string, unknown>;
  const text = (k: string, max: number) => (typeof v[k] === 'string' ? (v[k] as string).slice(0, max) : undefined);
  return { title: text('title', 120), composer: text('composer', 120), date: text('date', 10), goals: text('goals', 500) };
}

// ---- Time formatting ----------------------------------------------------------------------

export function formatClock(totalSeconds: number): string {
  const s = Math.max(0, Math.floor(totalSeconds));
  return [Math.floor(s / 3600), Math.floor((s % 3600) / 60), s % 60].map((x) => String(x).padStart(2, '0')).join(':');
}

export function formatDuration(totalSeconds: number): string {
  const m = Math.floor(Math.max(0, totalSeconds) / 60);
  return m >= 60 ? `${Math.floor(m / 60)}h ${m % 60}m` : `${m}m`;
}

/** YYYY-MM-DD in the viewer's local time zone. */
export function localDateKey(d: Date): string {
  const pad = (n: number) => String(n).padStart(2, '0');
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
}

export function sessionDay(s: HubSession): string {
  return s.localDate ?? localDateKey(new Date(s.startedAt));
}

export function previousDay(day: string): string {
  const [y, m, d] = day.split('-').map(Number);
  return localDateKey(new Date(y, m - 1, d - 1));
}

/** Consecutive practice days ending today (or yesterday if nothing has been logged yet today). */
export function practiceStreak(sessions: HubSession[], now: Date): number {
  const days = new Set(sessions.map(sessionDay));
  let cursor = localDateKey(now);
  if (!days.has(cursor)) cursor = previousDay(cursor);
  let count = 0;
  while (days.has(cursor)) {
    count++;
    cursor = previousDay(cursor);
  }
  return count;
}

/** The last `count` local dates ending today, oldest first. */
export function lastDays(now: Date, count: number): string[] {
  const out: string[] = [];
  let cursor = localDateKey(now);
  for (let i = 0; i < count; i++) {
    out.unshift(cursor);
    cursor = previousDay(cursor);
  }
  return out;
}

// ---- Tempo and scales ---------------------------------------------------------------------

export function tempoName(bpm: number): string {
  if (bpm < 60) return 'Largo';
  if (bpm < 76) return 'Adagio';
  if (bpm < 108) return 'Andante';
  if (bpm < 120) return 'Moderato';
  if (bpm < 168) return 'Allegro';
  return 'Presto';
}

export const MAJOR_SCALES: Record<string, string[]> = {
  C: ['C', 'D', 'E', 'F', 'G', 'A', 'B', 'C'],
  G: ['G', 'A', 'B', 'C', 'D', 'E', 'F♯', 'G'],
  D: ['D', 'E', 'F♯', 'G', 'A', 'B', 'C♯', 'D'],
  A: ['A', 'B', 'C♯', 'D', 'E', 'F♯', 'G♯', 'A'],
  E: ['E', 'F♯', 'G♯', 'A', 'B', 'C♯', 'D♯', 'E'],
  B: ['B', 'C♯', 'D♯', 'E', 'F♯', 'G♯', 'A♯', 'B'],
  'F♯': ['F♯', 'G♯', 'A♯', 'B', 'C♯', 'D♯', 'E♯', 'F♯'],
  'D♭': ['D♭', 'E♭', 'F', 'G♭', 'A♭', 'B♭', 'C', 'D♭'],
  'A♭': ['A♭', 'B♭', 'C', 'D♭', 'E♭', 'F', 'G', 'A♭'],
  'E♭': ['E♭', 'F', 'G', 'A♭', 'B♭', 'C', 'D', 'E♭'],
  'B♭': ['B♭', 'C', 'D', 'E♭', 'F', 'G', 'A', 'B♭'],
  F: ['F', 'G', 'A', 'B♭', 'C', 'D', 'E', 'F'],
};

export const SCALE_KEYS = Object.keys(MAJOR_SCALES);
export const EASY_KEYS = ['C', 'F', 'B♭', 'E♭', 'G', 'D'];
export const HARD_KEYS = ['F♯', 'D♭', 'A♭', 'B', 'E'];

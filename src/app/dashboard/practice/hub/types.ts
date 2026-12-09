import type { ActiveSession, HubEnsemble, HubNote, HubSession, HubSettings } from '@/lib/hub';

export type PageId = 'overview' | 'timer' | 'planner' | 'analytics' | 'metronome' | 'scales' | 'notes' | 'repertoire';

/** Everything the hub pages need from the shell. */
export type HubApi = {
  now: number;
  sessions: HubSession[];
  active: ActiveSession | null;
  paused: boolean;
  elapsedSeconds: number;
  settings: HubSettings;
  notes: HubNote[];
  ensembles: HubEnsemble[];
  ensembleId: string;
  setEnsembleId: (id: string) => void;
  category: string;
  setCategory: (value: string) => void;
  note: string;
  setNote: (value: string) => void;
  busy: boolean;
  startSession: () => Promise<boolean>;
  togglePause: () => void;
  finishSession: () => Promise<void>;
  saveSettings: (next: HubSettings) => Promise<boolean>;
  addNote: (title: string, category: string, body: string) => Promise<boolean>;
  toast: (message: string) => void;
  go: (page: PageId) => void;
};

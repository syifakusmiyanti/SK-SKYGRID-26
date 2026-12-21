import type { Answers, Verdict } from '@/lib/checklists';

export interface PreRecord {
  at: number;
  answers: Answers;
  readings: { batteryPct?: number; remotePct?: number; satellites?: number; sdFreeGb?: number };
  weather?: { wind: number; gust: number; temp: number; precip: number } | null;
  notes: string;
  score: number;
  verdict: Verdict;
}

export interface PostRecord {
  at: number;
  answers: Answers;
  readings: {
    durationMin?: number; distanceKm?: number; maxAlt?: number;
    photos?: number; batteryLeft?: number; batteriesUsed?: number;
  };
  coveragePct?: number;
  signatures?: { pic?: { d: string; w: number; h: number }; obs?: { d: string; w: number; h: number } };
  signedAt?: number;
  notes: string;
  rating: number;
  score: number;
  verdict: Verdict;
}

export interface FlightRecord {
  id?: string;
  createdAt: number;
  missionId: string | null;
  missionName: string;
  plannedPhotos?: number;
  plannedTimeSec?: number;
  droneId: string;
  droneName: string;
  pilot: string;
  pilot2?: string;
  status: 'pre_ok' | 'pre_nogo' | 'completed';
  pre?: PreRecord;
  post?: PostRecord;
}

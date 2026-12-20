import type { LatLng } from '@/lib/flightplan';

export type MapLayer = 'sat' | 'dark' | 'street';

export type MapCmd =
  | { cmd: 'mode'; draw: boolean }
  | { cmd: 'polygon'; points: LatLng[] }
  | { cmd: 'path'; points: LatLng[]; showPoints: boolean }
  | { cmd: 'layer'; value: MapLayer }
  | { cmd: 'fly'; lat: number; lng: number; zoom?: number; user?: boolean }
  | { cmd: 'fit' }
  | { cmd: 'undo' }
  | { cmd: 'clear' }
  | { cmd: 'simulate'; points: LatLng[]; durationMs?: number }
  | { cmd: 'stopsim' };

export type MapEvent =
  | { type: 'ready' }
  | { type: 'polygon'; points: LatLng[] }
  | { type: 'simdone' };

export interface MapHandle {
  send: (c: MapCmd) => void;
}

export interface DroneMapProps {
  onEvent?: (e: MapEvent) => void;
}

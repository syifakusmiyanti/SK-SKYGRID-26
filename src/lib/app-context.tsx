import * as Location from 'expo-location';
import { onValue, ref } from 'firebase/database';
import {
  createContext, useCallback, useContext, useEffect, useMemo, useState, type ReactNode,
} from 'react';

import { DRONES, getDrone, type DroneProfile } from '@/constants/sky';
import { useAuth } from '@/lib/auth-context';
import { db, PATH, patchNode } from '@/lib/firebase';
import type { LatLng, PlanParams } from '@/lib/flightplan';

export interface MissionRecord {
  id?: string;
  name: string;
  droneId: string;
  droneName: string;
  polygon: { lat: number; lng: number }[];
  params: PlanParams;
  note?: string;
  stats: {
    areaHa: number; gsdCm: number; photos: number; timeSec: number;
    distanceM: number; batteries: number; waypoints: number;
  };
  createdAt: number;
  updatedAt: number;
}

export interface Weather {
  temp: number; wind: number; gust: number; precip: number;
  cloud: number; visibility: number; code: number; updated: number;
}

export type Coords = { lat: number; lng: number };
export const DEFAULT_COORDS: Coords = { lat: -7.7956, lng: 110.3695 }; // Yogyakarta

interface Ctx {
  drone: DroneProfile;
  setDroneId: (id: string) => void;
  pilot: string;
  setPilot: (name: string) => void;
  pilot2: string;
  setPilot2: (name: string) => void;
  settingsLoaded: boolean;
  coords: Coords | null;
  locStatus: 'idle' | 'ok' | 'denied' | 'error';
  refreshLocation: () => Promise<Coords | null>;
  weather: Weather | null;
  weatherLoading: boolean;
  refreshWeather: () => void;
  /** misi yang sedang dipilih (dipakai Pre/Post-Flight) */
  missionId: string | null;
  setMissionId: (id: string | null) => void;
  /** misi yang diminta dibuka di tab Plan (dari Logs) */
  pendingMission: MissionRecord | null;
  openMission: (m: MissionRecord) => void;
  consumeMission: () => void;
}

const AppCtx = createContext<Ctx | null>(null);

export function useApp() {
  const v = useContext(AppCtx);
  if (!v) throw new Error('useApp harus di dalam <AppProvider>');
  return v;
}

export const toLatLngs = (poly: { lat: number; lng: number }[] = []): LatLng[] =>
  poly.map((p) => [p.lat, p.lng]);

export function AppProvider({ children }: { children: ReactNode }) {
  const { user } = useAuth();
  const uid = user?.uid ?? null;
  const [droneId, setDroneIdState] = useState(DRONES[0].id);
  const [pilot, setPilotState] = useState('');
  const [pilot2, setPilot2State] = useState('');
  const [settingsLoaded, setLoaded] = useState(false);
  const [coords, setCoords] = useState<Coords | null>(null);
  const [locStatus, setLocStatus] = useState<Ctx['locStatus']>('idle');
  const [weather, setWeather] = useState<Weather | null>(null);
  const [weatherLoading, setWeatherLoading] = useState(false);
  const [missionId, setMissionId] = useState<string | null>(null);
  const [pendingMission, setPending] = useState<MissionRecord | null>(null);

  // settings (pilot + drone terpilih) tersimpan per akun di Firebase
  useEffect(() => {
    if (!uid) {
      // logout → bersihkan state akun sebelumnya
      setDroneIdState(DRONES[0].id);
      setPilotState('');
      setPilot2State('');
      setLoaded(false);
      setMissionId(null);
      setPending(null);
      return;
    }
    const unsub = onValue(
      ref(db, PATH.settings),
      (snap) => {
        const v = snap.val();
        if (v?.droneId) setDroneIdState(v.droneId);
        if (typeof v?.pilot === 'string') setPilotState(v.pilot);
        if (typeof v?.pilot2 === 'string') setPilot2State(v.pilot2);
        setLoaded(true);
      },
      () => setLoaded(true),
    );
    return () => unsub();
  }, [uid]);

  const setDroneId = useCallback((id: string) => {
    setDroneIdState(id);
    patchNode(PATH.settings, { droneId: id }).catch(() => {});
  }, []);
  const setPilot = useCallback((name: string) => {
    setPilotState(name);
    patchNode(PATH.settings, { pilot: name }).catch(() => {});
  }, []);

  const setPilot2 = useCallback((name: string) => {
    setPilot2State(name);
    patchNode(PATH.settings, { pilot2: name }).catch(() => {});
  }, []);

  const refreshLocation = useCallback(async () => {
    try {
      const { status } = await Location.requestForegroundPermissionsAsync();
      if (status !== 'granted') {
        setLocStatus('denied');
        return null;
      }
      const p = await Location.getCurrentPositionAsync({ accuracy: Location.Accuracy.Balanced });
      const c = { lat: p.coords.latitude, lng: p.coords.longitude };
      setCoords(c);
      setLocStatus('ok');
      return c;
    } catch {
      setLocStatus('error');
      return null;
    }
  }, []);

  const fetchWeather = useCallback(async (c: Coords) => {
    setWeatherLoading(true);
    try {
      const url =
        `https://api.open-meteo.com/v1/forecast?latitude=${c.lat}&longitude=${c.lng}` +
        `&current=temperature_2m,wind_speed_10m,wind_gusts_10m,precipitation,cloud_cover,visibility,weather_code` +
        `&wind_speed_unit=ms&timezone=auto`;
      const res = await fetch(url);
      const j = await res.json();
      const cur = j.current;
      setWeather({
        temp: cur.temperature_2m,
        wind: cur.wind_speed_10m,
        gust: cur.wind_gusts_10m,
        precip: cur.precipitation,
        cloud: cur.cloud_cover,
        visibility: cur.visibility ?? 10000,
        code: cur.weather_code,
        updated: Date.now(),
      });
    } catch {
      /* offline → biarkan data lama */
    } finally {
      setWeatherLoading(false);
    }
  }, []);

  // izin lokasi & cuaca baru diminta setelah login
  useEffect(() => {
    if (uid) refreshLocation();
  }, [uid, refreshLocation]);

  useEffect(() => {
    if (uid) fetchWeather(coords ?? DEFAULT_COORDS);
  }, [uid, coords, fetchWeather]);

  const refreshWeather = useCallback(() => {
    fetchWeather(coords ?? DEFAULT_COORDS);
  }, [coords, fetchWeather]);

  const value = useMemo<Ctx>(
    () => ({
      drone: getDrone(droneId), setDroneId, pilot, setPilot, pilot2, setPilot2, settingsLoaded,
      coords, locStatus, refreshLocation, weather, weatherLoading, refreshWeather,
      missionId, setMissionId,
      pendingMission, openMission: setPending, consumeMission: () => setPending(null),
    }),
    [droneId, setDroneId, pilot, setPilot, pilot2, setPilot2, settingsLoaded, coords, locStatus,
      refreshLocation, weather, weatherLoading, refreshWeather, missionId, pendingMission],
  );

  return <AppCtx.Provider value={value}>{children}</AppCtx.Provider>;
}

export function weatherInfo(code: number): { text: string; icon: string } {
  if (code === 0) return { text: 'Cerah', icon: 'weather-sunny' };
  if (code <= 3) return { text: 'Berawan sebagian', icon: 'weather-partly-cloudy' };
  if (code <= 48) return { text: 'Berkabut', icon: 'weather-fog' };
  if (code <= 57) return { text: 'Gerimis', icon: 'weather-rainy' };
  if (code <= 67) return { text: 'Hujan', icon: 'weather-pouring' };
  if (code <= 77) return { text: 'Salju', icon: 'weather-snowy' };
  if (code <= 82) return { text: 'Hujan lebat', icon: 'weather-pouring' };
  return { text: 'Badai petir', icon: 'weather-lightning-rainy' };
}

export type WxLevel = 'go' | 'caution' | 'nogo';
export function assessWeather(w: Weather | null, d: DroneProfile) {
  const reasons: string[] = [];
  if (!w) return { level: 'caution' as WxLevel, reasons: ['Data cuaca belum tersedia'] };
  let level: WxLevel = 'go';
  const bump = (l: WxLevel) => {
    if (l === 'nogo' || (l === 'caution' && level === 'go')) level = l;
  };
  if (w.gust > d.maxWind) { bump('nogo'); reasons.push(`Hembusan ${w.gust.toFixed(1)} m/s melebihi batas ${d.maxWind} m/s`); }
  else if (w.gust > d.maxWind * 0.8) { bump('caution'); reasons.push(`Hembusan ${w.gust.toFixed(1)} m/s mendekati batas`); }
  if (w.precip > 0.1 || (w.code >= 51 && w.code <= 82)) { bump('nogo'); reasons.push('Ada hujan / gerimis'); }
  if (w.code >= 95) { bump('nogo'); reasons.push('Potensi petir'); }
  if (w.visibility < 3000) { bump('caution'); reasons.push('Visibilitas rendah'); }
  return { level, reasons };
}

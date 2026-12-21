import { File, Paths } from 'expo-file-system';
import * as Sharing from 'expo-sharing';
import { Platform } from 'react-native';

import { getDrone } from '@/constants/sky';
import type { MissionRecord } from '@/lib/app-context';
import { buildPlan, toKML, type LatLng, type PlanParams } from '@/lib/flightplan';

const MIME = 'application/vnd.google-earth.kml+xml';

/** Tulis KML jadi FILE .kml sungguhan lalu buka share sheet (Google Earth, Drive, WhatsApp, dll). */
export async function shareKML(name: string, kml: string): Promise<'shared' | 'saved' | 'unavailable'> {
  const safe = name.replace(/[^a-zA-Z0-9-_ ]/g, '').trim().replace(/\s+/g, '_') || 'jalur_terbang';

  if (Platform.OS === 'web') {
    const url = URL.createObjectURL(new Blob([kml], { type: MIME }));
    const a = document.createElement('a');
    a.href = url;
    a.download = `${safe}.kml`;
    a.click();
    URL.revokeObjectURL(url);
    return 'saved';
  }

  const file = new File(Paths.cache, `${safe}.kml`);
  file.create({ overwrite: true });
  file.write(kml);

  if (!(await Sharing.isAvailableAsync())) return 'unavailable';
  await Sharing.shareAsync(file.uri, { mimeType: MIME, UTI: 'com.google.earth.kml', dialogTitle: `Export ${safe}.kml` });
  return 'shared';
}

export function kmlFromPlan(name: string, polygon: LatLng[], params: PlanParams, droneId: string) {
  const plan = buildPlan(polygon, params, getDrone(droneId));
  return plan ? toKML(name, polygon, plan.waypoints, params.altitude) : null;
}

export function kmlFromMission(m: MissionRecord) {
  return kmlFromPlan(m.name, m.polygon.map((p) => [p.lat, p.lng] as LatLng), m.params, m.droneId);
}

import type { DroneProfile } from '@/constants/sky';

export type LatLng = [number, number]; // [lat, lng]

export interface PlanParams {
  altitude: number; // m AGL
  frontOverlap: number; // %
  sideOverlap: number; // %
  angle: number; // arah jalur terbang, derajat dari utara searah jarum jam
  speed: number; // m/s
}

export const DEFAULT_PARAMS: PlanParams = {
  altitude: 80,
  frontOverlap: 75,
  sideOverlap: 65,
  angle: 0,
  speed: 6,
};

export interface PlanStats {
  areaM2: number;
  areaHa: number;
  gsdCm: number;
  footW: number;
  footH: number;
  lineSpacing: number;
  photoSpacing: number;
  lines: number;
  waypointCount: number;
  distanceM: number;
  photos: number;
  timeSec: number;
  batteries: number;
  maxSpeedForPhotos: number;
}

export interface PlanResult {
  waypoints: LatLng[];
  stats: PlanStats;
}

const M_LAT = 110540;
const M_LNG = 111320;
const rad = (d: number) => (d * Math.PI) / 180;

const toXY = (p: LatLng, o: LatLng) => ({
  x: (p[1] - o[1]) * Math.cos(rad(o[0])) * M_LNG,
  y: (p[0] - o[0]) * M_LAT,
});
const toLL = (x: number, y: number, o: LatLng): LatLng => [
  o[0] + y / M_LAT,
  o[1] + x / (Math.cos(rad(o[0])) * M_LNG),
];

export function cameraCalc(d: DroneProfile, altitude: number) {
  const gsdCm = (d.sensorW * altitude * 100) / (d.focal * d.imgW);
  const footW = (d.sensorW * altitude) / d.focal; // m, tegak lurus arah terbang
  const footH = (d.sensorH * altitude) / d.focal; // m, searah arah terbang
  return { gsdCm, footW, footH };
}

export function buildPlan(polygon: LatLng[], p: PlanParams, d: DroneProfile): PlanResult | null {
  if (polygon.length < 3) return null;

  const o: LatLng = [
    polygon.reduce((s, q) => s + q[0], 0) / polygon.length,
    polygon.reduce((s, q) => s + q[1], 0) / polygon.length,
  ];
  const xy = polygon.map((q) => toXY(q, o));

  let a2 = 0;
  for (let i = 0; i < xy.length; i++) {
    const j = (i + 1) % xy.length;
    a2 += xy[i].x * xy[j].y - xy[j].x * xy[i].y;
  }
  const areaM2 = Math.abs(a2) / 2;

  const h = rad(p.angle);
  const sh = Math.sin(h);
  const ch = Math.cos(h);
  // u = sepanjang jalur terbang, v = tegak lurus jalur
  const uv = xy.map((q) => ({ u: q.x * sh + q.y * ch, v: q.x * ch - q.y * sh }));

  const cam = cameraCalc(d, p.altitude);
  const lineSpacing = Math.max(1, cam.footW * (1 - p.sideOverlap / 100));
  const photoSpacing = Math.max(0.5, cam.footH * (1 - p.frontOverlap / 100));

  const vmin = Math.min(...uv.map((q) => q.v));
  const vmax = Math.max(...uv.map((q) => q.v));
  const n = Math.max(1, Math.ceil((vmax - vmin) / lineSpacing));
  const step = (vmax - vmin) / n;
  const ext = photoSpacing / 2;

  const pts: { u: number; v: number }[] = [];
  let photos = 0;

  for (let i = 0; i < n; i++) {
    const v = vmin + (i + 0.5) * step;
    const us: number[] = [];
    for (let k = 0; k < uv.length; k++) {
      const a = uv[k];
      const b = uv[(k + 1) % uv.length];
      if ((a.v <= v && b.v > v) || (b.v <= v && a.v > v)) {
        us.push(a.u + ((v - a.v) * (b.u - a.u)) / (b.v - a.v));
      }
    }
    us.sort((x, y) => x - y);
    let segs: { a: number; b: number }[] = [];
    for (let k = 0; k + 1 < us.length; k += 2) {
      if (us[k + 1] - us[k] < 1) continue;
      segs.push({ a: us[k] - ext, b: us[k + 1] + ext });
    }
    if (i % 2 === 1) segs = segs.reverse().map((s) => ({ a: s.b, b: s.a }));
    segs.forEach((s) => {
      pts.push({ u: s.a, v }, { u: s.b, v });
      photos += Math.ceil(Math.abs(s.b - s.a) / photoSpacing) + 1;
    });
  }

  if (pts.length < 2) return null;

  let distanceM = 0;
  for (let i = 1; i < pts.length; i++) {
    distanceM += Math.hypot(pts[i].u - pts[i - 1].u, pts[i].v - pts[i - 1].v);
  }

  const waypoints = pts.map((q) => toLL(q.u * sh + q.v * ch, q.u * ch - q.v * sh, o));
  const timeSec = distanceM / Math.max(0.5, p.speed) + pts.length * 2 + 45;
  const usable = d.flightMin * 0.75 * 60;

  return {
    waypoints,
    stats: {
      areaM2,
      areaHa: areaM2 / 10000,
      gsdCm: cam.gsdCm,
      footW: cam.footW,
      footH: cam.footH,
      lineSpacing,
      photoSpacing,
      lines: n,
      waypointCount: pts.length,
      distanceM,
      photos,
      timeSec,
      batteries: Math.max(1, Math.ceil(timeSec / usable)),
      maxSpeedForPhotos: photoSpacing / 2, // asumsi interval foto minimum 2 detik
    },
  };
}

export function fmtTime(sec: number) {
  const m = Math.floor(sec / 60);
  const s = Math.round(sec % 60);
  return m >= 60 ? `${Math.floor(m / 60)}j ${m % 60}m` : `${m}m ${String(s).padStart(2, '0')}s`;
}

export function fmtArea(m2: number) {
  return m2 >= 10000 ? `${(m2 / 10000).toFixed(2)} ha` : `${Math.round(m2)} m²`;
}

export function fmtDist(m: number) {
  return m >= 1000 ? `${(m / 1000).toFixed(2)} km` : `${Math.round(m)} m`;
}

const xml = (t: string) => t.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');

export function toKML(name: string, polygon: LatLng[], waypoints: LatLng[], altitude: number) {
  const ring = [...polygon, polygon[0]].map((p) => `${p[1]},${p[0]},0`).join(' ');
  const path = waypoints.map((p) => `${p[1]},${p[0]},${altitude}`).join(' ');
  const wps = waypoints
    .map(
      (p, i) =>
        `<Placemark><name>WP${i + 1}</name><styleUrl>#wp</styleUrl><Point><altitudeMode>relativeToGround</altitudeMode><coordinates>${p[1]},${p[0]},${altitude}</coordinates></Point></Placemark>`,
    )
    .join('\n');
  const n = xml(name);
  return `<?xml version="1.0" encoding="UTF-8"?>
<kml xmlns="http://www.opengis.net/kml/2.2">
<Document>
<name>${n}</name>
<Style id="area"><LineStyle><color>ff5bf5b8</color><width>3</width></LineStyle><PolyStyle><color>405bf5b8</color></PolyStyle></Style>
<Style id="route"><LineStyle><color>fff8bd38</color><width>3</width></LineStyle></Style>
<Style id="wp"><IconStyle><scale>0.6</scale></IconStyle></Style>
<Placemark><name>Area ${n}</name><styleUrl>#area</styleUrl><Polygon><tessellate>1</tessellate><outerBoundaryIs><LinearRing><coordinates>${ring}</coordinates></LinearRing></outerBoundaryIs></Polygon></Placemark>
<Placemark><name>Jalur Terbang ${altitude} m</name><styleUrl>#route</styleUrl><LineString><altitudeMode>relativeToGround</altitudeMode><coordinates>${path}</coordinates></LineString></Placemark>
${wps}
</Document>
</kml>`;
}

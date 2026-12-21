// ─────────────────────────────────────────────────────────────
//  SkyGrid — tema, font, dan profil drone
// ─────────────────────────────────────────────────────────────
export const C = {
  bg: '#060B08',
  bg2: '#0B1410',
  card: 'rgba(255,255,255,0.055)',
  cardSolid: '#101A14',
  border: 'rgba(255,255,255,0.09)',
  text: '#F2F7F3',
  sub: '#9AAEA1',
  mute: '#5E7066',
  lime: '#B8F55B',
  limeDim: 'rgba(184,245,91,0.14)',
  teal: '#2DD4A7',
  amber: '#FFB020',
  red: '#FF5C5C',
  blue: '#5AB0FF',
  path: '#38BDF8',
} as const;

export const F = {
  reg: 'SpaceGrotesk_400Regular',
  med: 'SpaceGrotesk_500Medium',
  semi: 'SpaceGrotesk_600SemiBold',
  bold: 'SpaceGrotesk_700Bold',
  display: 'Unbounded_700Bold',
  displayM: 'Unbounded_500Medium',
} as const;

/** tinggi area tab bar melayang (dipakai sebagai padding bawah tiap layar) */
export const TAB_H = 96;

/** batas ketinggian regulasi (m AGL). Sesuaikan dengan aturan setempat. */
export const MAX_ALT_REGULATION = 120;

export interface DroneProfile {
  id: string;
  name: string;
  brand: string;
  sensorLabel: string;
  sensorW: number; // mm
  sensorH: number; // mm
  focal: number; // mm (focal length asli, bukan 35mm equiv)
  imgW: number; // px
  imgH: number; // px
  flightMin: number; // menit terbang (spesifikasi)
  maxWind: number; // m/s
  maxSpeed: number; // m/s
  weightG: number;
}

// Nilai pendekatan dari datasheet — cek ulang kalau butuh presisi survei.
export const DRONES: DroneProfile[] = [
  {
    id: 'mini4pro', name: 'DJI Mini 4 Pro', brand: 'DJI', sensorLabel: '1/1.3" CMOS',
    sensorW: 9.8, sensorH: 7.3, focal: 6.7, imgW: 4032, imgH: 3024,
    flightMin: 34, maxWind: 10.7, maxSpeed: 16, weightG: 249,
  },
  {
    id: 'air3', name: 'DJI Air 3', brand: 'DJI', sensorLabel: '1/1.3" CMOS',
    sensorW: 9.8, sensorH: 7.3, focal: 6.7, imgW: 4032, imgH: 3024,
    flightMin: 46, maxWind: 12, maxSpeed: 21, weightG: 720,
  },
  {
    id: 'mavic3', name: 'DJI Mavic 3 Classic', brand: 'DJI', sensorLabel: '4/3" CMOS',
    sensorW: 17.3, sensorH: 13, focal: 12.3, imgW: 5280, imgH: 3956,
    flightMin: 46, maxWind: 12, maxSpeed: 21, weightG: 895,
  },
  {
    id: 'p4pro', name: 'DJI Phantom 4 Pro', brand: 'DJI', sensorLabel: '1" CMOS',
    sensorW: 13.2, sensorH: 8.8, focal: 8.8, imgW: 5472, imgH: 3648,
    flightMin: 30, maxWind: 10, maxSpeed: 20, weightG: 1375,
  },
];

export const getDrone = (id?: string) => DRONES.find((d) => d.id === id) ?? DRONES[0];

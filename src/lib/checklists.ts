import type { ComponentProps } from 'react';
import type { MaterialCommunityIcons } from '@expo/vector-icons';

export type IconName = ComponentProps<typeof MaterialCommunityIcons>['name'];
export type Status = 'ok' | 'issue' | 'na';
export type Answers = Record<string, Status | undefined>;

export interface CheckItem {
  key: string;
  label: string;
  critical?: boolean; // kalau "Masalah" → otomatis NO-GO / FAIL
  auto?: boolean; // diisi otomatis dari angka/cuaca
}
export interface CheckGroup {
  id: string;
  title: string;
  icon: IconName;
  items: CheckItem[];
}

export const PRE_GROUPS: CheckGroup[] = [
  {
    id: 'reg', title: 'Regulasi & Izin', icon: 'shield-check-outline',
    items: [
      { key: 'r_airspace', label: 'Area bebas zona terlarang (bandara, objek vital, NFZ)', critical: true },
      { key: 'r_permit', label: 'Izin terbang / koordinasi pemilik lahan & otoritas sudah ada' },
      { key: 'r_crew', label: 'Tim & orang di sekitar sudah di-briefing' },
    ],
  },
  {
    id: 'wx', title: 'Cuaca & Lokasi', icon: 'weather-partly-cloudy',
    items: [
      { key: 'w_wind', label: 'Angin & hembusan di bawah batas aman drone', critical: true, auto: true },
      { key: 'w_rain', label: 'Tidak ada hujan / petir', critical: true, auto: true },
      { key: 'w_vis', label: 'Visibilitas cukup, drone tetap terlihat (VLOS)', auto: true },
      { key: 'w_site', label: 'Titik take-off/landing datar, bebas obstacle & kerumunan' },
    ],
  },
  {
    id: 'drone', title: 'Kondisi Drone', icon: 'quadcopter',
    items: [
      { key: 'd_prop', label: 'Baling-baling utuh dan terpasang kencang', critical: true },
      { key: 'd_body', label: 'Body, arm & motor tidak retak / longgar' },
      { key: 'd_gimbal', label: 'Gimbal bebas bergerak, lensa bersih, penutup gimbal dilepas' },
      { key: 'd_sensor', label: 'Sensor obstacle & vision bersih' },
      { key: 'd_fw', label: 'Firmware & aplikasi sudah up-to-date' },
    ],
  },
  {
    id: 'power', title: 'Baterai & Daya', icon: 'battery-charging-high',
    items: [
      { key: 'p_battery', label: 'Baterai drone ≥ 90%', critical: true, auto: true },
      { key: 'p_remote', label: 'Baterai remote ≥ 50%', auto: true },
      { key: 'p_phone', label: 'Baterai HP/tablet cukup & mode hemat daya mati' },
      { key: 'p_spare', label: 'Baterai cadangan siap sesuai estimasi misi' },
    ],
  },
  {
    id: 'nav', title: 'Sinyal & Navigasi', icon: 'satellite-variant',
    items: [
      { key: 'n_gps', label: 'GPS lock ≥ 10 satelit', critical: true, auto: true },
      { key: 'n_home', label: 'Home point terekam & benar', critical: true },
      { key: 'n_compass', label: 'Kompas / IMU terkalibrasi (tanpa peringatan)' },
      { key: 'n_signal', label: 'Sinyal remote & video kuat' },
      { key: 'n_rth', label: 'Ketinggian RTH di atas obstacle tertinggi', critical: true },
    ],
  },
  {
    id: 'mission', title: 'Misi & Kamera', icon: 'map-marker-path',
    items: [
      { key: 'm_loaded', label: 'Rencana terbang sudah dicek (area, ketinggian, overlap)' },
      { key: 'm_sd', label: 'Kartu SD cukup & sudah diformat', auto: true },
      { key: 'm_cam', label: 'Setting kamera (format, ISO, shutter, fokus) sudah benar' },
      { key: 'm_alt', label: 'Ketinggian misi sesuai batas regulasi', auto: true },
    ],
  },
];

export const POST_GROUPS: CheckGroup[] = [
  {
    id: 'dronepost', title: 'Kondisi Drone Setelah Terbang', icon: 'quadcopter',
    items: [
      { key: 'a_prop', label: 'Baling-baling tidak retak / gompal' },
      { key: 'a_motor', label: 'Motor & ESC tidak terlalu panas, bunyi normal' },
      { key: 'a_body', label: 'Body & arm tanpa kerusakan baru' },
      { key: 'a_gimbal', label: 'Gimbal & kamera berfungsi normal' },
      { key: 'a_batt', label: 'Baterai tidak menggembung / terlalu panas', critical: true },
    ],
  },
  {
    id: 'data', title: 'Data & Hasil', icon: 'database-check-outline',
    items: [
      { key: 'dt_complete', label: 'Foto/video terambil lengkap' },
      { key: 'dt_coverage', label: 'Coverage area tanpa celah (≥ 95% foto dari rencana)', auto: true },
      { key: 'dt_backup', label: 'Data sudah di-backup (SD → laptop / cloud)' },
      { key: 'dt_gps', label: 'Tag GPS/EXIF pada foto terekam' },
      { key: 'dt_log', label: 'Log penerbangan tersimpan' },
    ],
  },
  {
    id: 'ops', title: 'Operasional', icon: 'clipboard-text-outline',
    items: [
      { key: 'o_incident', label: 'Tidak ada insiden / near-miss', critical: true },
      { key: 'o_battstore', label: 'Baterai didinginkan & disimpan di storage level' },
      { key: 'o_clean', label: 'Drone dibersihkan & dikemas rapi' },
      { key: 'o_site', label: 'Lokasi dirapikan, tidak ada yang tertinggal' },
    ],
  },
];

export type Verdict = 'PASS' | 'CAUTION' | 'FAIL' | 'INCOMPLETE';

export interface Evaluation {
  total: number;
  ok: number;
  issue: number;
  pending: number;
  score: number;
  verdict: Verdict;
  criticalIssues: string[];
  issues: string[];
}

export function evaluate(groups: CheckGroup[], answers: Answers): Evaluation {
  let total = 0, ok = 0, issue = 0, pending = 0;
  const criticalIssues: string[] = [];
  const issues: string[] = [];
  groups.forEach((g) =>
    g.items.forEach((it) => {
      const a = answers[it.key];
      if (a === 'na') return;
      total++;
      if (a === 'ok') ok++;
      else if (a === 'issue') {
        issue++;
        issues.push(it.label);
        if (it.critical) criticalIssues.push(it.label);
      } else pending++;
    }),
  );
  const verdict: Verdict = criticalIssues.length
    ? 'FAIL'
    : pending > 0
      ? 'INCOMPLETE'
      : issue > 0
        ? 'CAUTION'
        : 'PASS';
  return {
    total, ok, issue, pending,
    score: total ? Math.round((ok / total) * 100) : 0,
    verdict, criticalIssues, issues,
  };
}

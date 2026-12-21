import { getDrone } from '@/constants/sky';
import type { MissionRecord } from '@/lib/app-context';
import { POST_GROUPS, PRE_GROUPS, evaluate, type Answers, type CheckGroup, type Verdict } from '@/lib/checklists';
import type { FlightRecord } from '@/lib/flight-types';
import { buildPlan, fmtTime, type LatLng } from '@/lib/flightplan';

const esc = (t: unknown) =>
  String(t ?? '').replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');

const G = '#1F4D33'; // hijau tua untuk cetak

const PRE_LABEL: Record<Verdict, string> = { PASS: 'GO', CAUTION: 'GO — WASPADA', FAIL: 'NO-GO', INCOMPLETE: 'BELUM LENGKAP' };
const POST_LABEL: Record<Verdict, string> = { PASS: 'DRONE SIAP', CAUTION: 'PERLU PERHATIAN', FAIL: 'PERLU PERAWATAN', INCOMPLETE: 'BELUM LENGKAP' };
const V_COLOR: Record<Verdict, string> = { PASS: '#1B7A3E', CAUTION: '#B07400', FAIL: '#B3261E', INCOMPLETE: '#555' };

const fmtDateTime = (t?: number) =>
  t ? new Date(t).toLocaleString('id-ID', { day: '2-digit', month: 'long', year: 'numeric', hour: '2-digit', minute: '2-digit' }) : '—';
const fmtDate = (t: number) => new Date(t).toLocaleDateString('id-ID', { day: '2-digit', month: 'long', year: 'numeric' });

/** Logo SkyGrid versi cetak (hijau tua di atas kertas putih) */
const LOGO = (size: number) => `
<svg width="${size}" height="${size}" viewBox="0 0 100 100" xmlns="http://www.w3.org/2000/svg">
  <path d="M8 28V8H28 M72 8H92V28 M92 72V92H72 M28 92H8V72" stroke="${G}" stroke-width="6" stroke-linecap="round" stroke-linejoin="round" fill="none"/>
  <path d="M70 33H34A9 9 0 0 0 34 51H66A9 9 0 0 1 66 69H30" stroke="#111" stroke-width="7" stroke-linecap="round" stroke-linejoin="round" fill="none"/>
  <circle cx="70" cy="33" r="6.5" fill="${G}"/>
  <circle cx="30" cy="69" r="6" fill="#fff" stroke="${G}" stroke-width="3.5"/>
</svg>`;

/** Cap/stempel bulat */
const STAMP = (dateText: string) => `
<svg width="124" height="124" viewBox="0 0 124 124" xmlns="http://www.w3.org/2000/svg" style="opacity:.82">
  <defs><path id="arc" d="M62 62 m-44 0 a44 44 0 1 1 88 0 a44 44 0 1 1 -88 0"/></defs>
  <circle cx="62" cy="62" r="58" fill="none" stroke="${G}" stroke-width="2.5"/>
  <circle cx="62" cy="62" r="52" fill="none" stroke="${G}" stroke-width="1"/>
  <circle cx="62" cy="62" r="30" fill="none" stroke="${G}" stroke-width="1"/>
  <text font-family="Helvetica, Arial, sans-serif" font-size="9.5" font-weight="700" fill="${G}" letter-spacing="2.2">
    <textPath href="#arc" startOffset="0">SKYGRID · AERIAL SURVEY SUITE · TERVERIFIKASI ·</textPath>
  </text>
  <g transform="translate(42 33) scale(.4)">${LOGO(100).replace(/<\/?svg[^>]*>/g, '')}</g>
  <text x="62" y="86" text-anchor="middle" font-family="Helvetica, Arial, sans-serif" font-size="6.5" font-weight="700" fill="${G}">${esc(dateText)}</text>
</svg>`;

function statusCell(a?: string) {
  if (a === 'ok') return `<td class="st ok">OK</td>`;
  if (a === 'issue') return `<td class="st bad">MASALAH</td>`;
  if (a === 'na') return `<td class="st na">N/A</td>`;
  return `<td class="st na">—</td>`;
}

function checklistTable(groups: CheckGroup[], answers: Answers) {
  let n = 0;
  return `<table class="grid">
  <thead><tr><th style="width:34px">No</th><th>Butir pemeriksaan</th><th style="width:72px">Status</th></tr></thead>
  <tbody>${groups
    .map(
      (g) =>
        `<tr class="grp"><td colspan="3">${esc(g.title)}</td></tr>` +
        g.items
          .map((it) => `<tr><td class="c">${++n}</td><td>${esc(it.label)}${it.critical ? ' <span class="crit">*</span>' : ''}</td>${statusCell(answers?.[it.key])}</tr>`)
          .join(''),
    )
    .join('')}</tbody></table>
  <div class="small">* butir kritis — status “Masalah” otomatis menghasilkan NO-GO / perlu perawatan.</div>`;
}

function kv(rows: [string, string][]) {
  return `<table class="kv">${rows.map(([k, v]) => `<tr><td class="k">${esc(k)}</td><td>:</td><td>${v}</td></tr>`).join('')}</table>`;
}

function miniMap(polygon: LatLng[], route: LatLng[]) {
  if (polygon.length < 3) return '';
  const all = [...polygon, ...route];
  const lat0 = all.reduce((s, p) => s + p[0], 0) / all.length;
  const kx = Math.cos((lat0 * Math.PI) / 180);
  const xs = all.map((p) => p[1] * kx);
  const ys = all.map((p) => -p[0]);
  const minX = Math.min(...xs), maxX = Math.max(...xs), minY = Math.min(...ys), maxY = Math.max(...ys);
  const W = 320, H = 200, pad = 18;
  const sc = Math.min((W - 2 * pad) / (maxX - minX || 1e-9), (H - 2 * pad) / (maxY - minY || 1e-9));
  const ox = (W - (maxX - minX) * sc) / 2, oy = (H - (maxY - minY) * sc) / 2;
  const P = (p: LatLng) => `${(ox + (p[1] * kx - minX) * sc).toFixed(1)},${(oy + (-p[0] - minY) * sc).toFixed(1)}`;
  const poly = polygon.map(P).join(' ');
  const line = route.map(P).join(' ');
  const s = route.length ? P(route[0]).split(',') : null;
  const e = route.length ? P(route[route.length - 1]).split(',') : null;
  return `<svg width="${W}" height="${H}" viewBox="0 0 ${W} ${H}" xmlns="http://www.w3.org/2000/svg" style="border:1px solid #bbb;background:#f4f8f5">
    <polygon points="${poly}" fill="${G}" fill-opacity=".14" stroke="${G}" stroke-width="2"/>
    ${route.length ? `<polyline points="${line}" fill="none" stroke="#1976D2" stroke-width="1.6" stroke-dasharray="5 3"/>` : ''}
    ${s ? `<circle cx="${s[0]}" cy="${s[1]}" r="5" fill="${G}"/><text x="${+s[0] + 8}" y="${+s[1] + 4}" font-size="10" font-family="Arial">S</text>` : ''}
    ${e ? `<circle cx="${e[0]}" cy="${e[1]}" r="5" fill="#B3261E"/><text x="${+e[0] + 8}" y="${+e[1] + 4}" font-size="10" font-family="Arial">E</text>` : ''}
    <text x="8" y="${H - 8}" font-size="9" font-family="Arial" fill="#555">Sketsa area &amp; jalur terbang (tanpa skala)</text>
  </svg>`;
}

function sigBlock(role: string, name: string, sig?: { d: string; w: number; h: number }) {
  const svg = sig?.d
    ? `<svg width="190" height="86" viewBox="0 0 ${sig.w} ${sig.h}" preserveAspectRatio="xMidYMid meet" xmlns="http://www.w3.org/2000/svg"><path d="${sig.d}" stroke="#0B1A12" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round" fill="none"/></svg>`
    : `<div style="height:86px"></div>`;
  return `<td class="sig"><div>${esc(role)}</div>${svg}<div class="line"></div><div class="nm">${esc(name || '(.....................)')}</div></td>`;
}

export function buildReportHTML(f: FlightRecord, mission: MissionRecord | null, accountName = ''): string {
  const drone = getDrone(f.droneId);
  const polygon: LatLng[] = mission?.polygon?.map((p) => [p.lat, p.lng] as LatLng) ?? [];
  const plan = mission && polygon.length >= 3 ? buildPlan(polygon, mission.params, drone) : null;
  const center = polygon.length
    ? [polygon.reduce((s, p) => s + p[0], 0) / polygon.length, polygon.reduce((s, p) => s + p[1], 0) / polygon.length]
    : null;

  const docNo = `SG/${new Date(f.createdAt).toISOString().slice(0, 10).replace(/-/g, '')}/${(f.id ?? 'XXXXX').slice(-5).toUpperCase()}`;
  const preEv = f.pre ? evaluate(PRE_GROUPS, f.pre.answers ?? {}) : null;
  const postEv = f.post ? evaluate(POST_GROUPS, f.post.answers ?? {}) : null;
  const pv = f.pre?.verdict ?? 'INCOMPLETE';
  const qv = f.post?.verdict ?? 'INCOMPLETE';

  const planned = f.plannedPhotos ?? 0;
  const photos = f.post?.readings?.photos;
  const plannedMin = (f.plannedTimeSec ?? 0) / 60;

  const info = kv([
    ['Nomor dokumen', `<b>${esc(docNo)}</b>`],
    ['Tanggal penerbangan', esc(fmtDate(f.createdAt))],
    ['Nama misi', esc(f.missionName)],
    ['Pesawat (UAV)', esc(f.droneName)],
    ['Pilot 1 (PIC)', esc(f.pilot || '—')],
    ['Pilot 2 (Observer)', esc(f.pilot2 || '—')],
    ...(center ? ([['Titik pusat area', `${center[0].toFixed(5)}, ${center[1].toFixed(5)}`]] as [string, string][]) : []),
  ]);

  const missionInfo = mission
    ? kv([
        ['Luas area', `${mission.stats?.areaHa?.toFixed(2)} ha`],
        ['Ketinggian terbang', `${mission.params.altitude} m AGL`],
        ['Overlap depan / samping', `${mission.params.frontOverlap}% / ${mission.params.sideOverlap}%`],
        ['Kecepatan / arah jalur', `${mission.params.speed} m/s / ${mission.params.angle}°`],
        ['GSD', `${mission.stats?.gsdCm} cm/piksel`],
        ['Rencana foto', `${mission.stats?.photos} foto`],
        ['Estimasi waktu / baterai', `${fmtTime(mission.stats?.timeSec ?? 0)} / ${mission.stats?.batteries} baterai`],
      ])
    : '<div class="small">Penerbangan ini tidak terhubung ke misi tersimpan.</div>';

  const preHtml = f.pre
    ? `
    <h3>II. Pemeriksaan Sebelum Terbang (Pre-Flight)</h3>
    ${kv([
      ['Waktu pengisian', esc(fmtDateTime(f.pre.at))],
      ['Cuaca', f.pre.weather ? `${Math.round(f.pre.weather.temp)}°C · angin ${f.pre.weather.wind.toFixed(1)} m/s · hembusan ${f.pre.weather.gust.toFixed(1)} m/s · hujan ${f.pre.weather.precip.toFixed(1)} mm` : '—'],
      ['Baterai drone / remote', `${f.pre.readings?.batteryPct ?? '—'}% / ${f.pre.readings?.remotePct ?? '—'}%`],
      ['Satelit GPS / sisa kartu SD', `${f.pre.readings?.satellites ?? '—'} satelit / ${f.pre.readings?.sdFreeGb ?? '—'} GB`],
    ])}
    ${checklistTable(PRE_GROUPS, f.pre.answers ?? {})}
    <div class="result" style="border-color:${V_COLOR[pv]};color:${V_COLOR[pv]}">
      KEPUTUSAN PRE-FLIGHT: <b>${PRE_LABEL[pv]}</b> &nbsp;·&nbsp; Skor ${f.pre.score}% (${preEv?.ok ?? 0} OK, ${preEv?.issue ?? 0} masalah)
    </div>
    ${f.pre.notes ? `<div class="note"><b>Catatan:</b> ${esc(f.pre.notes)}</div>` : ''}`
    : `<h3>II. Pemeriksaan Sebelum Terbang (Pre-Flight)</h3><div class="small">Belum diisi.</div>`;

  const postHtml = f.post
    ? `
    <h3>III. Pemeriksaan Setelah Terbang (Post-Flight)</h3>
    ${kv([
      ['Waktu pengisian', esc(fmtDateTime(f.post.at))],
      ['Durasi / jarak tempuh', `${f.post.readings?.durationMin ?? '—'} menit / ${f.post.readings?.distanceKm ?? '—'} km`],
      ['Ketinggian maksimum', `${f.post.readings?.maxAlt ?? '—'} m`],
      ['Foto (aktual / rencana)', `${photos ?? '—'} / ${planned || '—'}${f.post.coveragePct !== undefined ? ` (coverage ${f.post.coveragePct}%)` : ''}`],
      ['Waktu (aktual / rencana)', `${f.post.readings?.durationMin ?? '—'} menit / ${plannedMin ? Math.round(plannedMin) + ' menit' : '—'}`],
      ['Sisa baterai / baterai dipakai', `${f.post.readings?.batteryLeft ?? '—'}% / ${f.post.readings?.batteriesUsed ?? '—'} pcs`],
      ['Penilaian misi', f.post.rating ? '★'.repeat(f.post.rating) + '☆'.repeat(5 - f.post.rating) : '—'],
    ])}
    ${checklistTable(POST_GROUPS, f.post.answers ?? {})}
    <div class="result" style="border-color:${V_COLOR[qv]};color:${V_COLOR[qv]}">
      HASIL POST-FLIGHT: <b>${POST_LABEL[qv]}</b> &nbsp;·&nbsp; Skor ${f.post.score}% (${postEv?.ok ?? 0} OK, ${postEv?.issue ?? 0} temuan)
    </div>
    ${f.post.notes ? `<div class="note"><b>Catatan / insiden:</b> ${esc(f.post.notes)}</div>` : ''}`
    : `<h3>III. Pemeriksaan Setelah Terbang (Post-Flight)</h3><div class="small">Belum diisi — penerbangan belum diselesaikan.</div>`;

  const signedDate = f.post?.signedAt ? fmtDate(f.post.signedAt) : f.post ? fmtDate(f.post.at) : '';

  return `<!DOCTYPE html><html lang="id"><head><meta charset="utf-8"/>
<style>
  @page { size: A4; margin: 14mm 15mm 16mm 15mm; }
  * { box-sizing: border-box; }
  body { font-family: Helvetica, Arial, sans-serif; font-size: 10.5px; color: #111; line-height: 1.4; margin: 0; }
  .kop { width: 100%; border-collapse: collapse; }
  .kop td { vertical-align: middle; }
  .kop .t { text-align: center; }
  .kop .org { font-size: 21px; font-weight: 800; letter-spacing: 3px; color: ${G}; }
  .kop .sub { font-size: 11px; letter-spacing: 2.5px; color: #333; margin-top: 2px; }
  .kop .addr { font-size: 9px; color: #555; margin-top: 3px; }
  .rule { border-top: 3px solid ${G}; border-bottom: 1px solid ${G}; height: 4px; margin: 8px 0 14px; }
  h1 { font-size: 14.5px; text-align: center; margin: 0; letter-spacing: .5px; }
  .no { text-align: center; font-size: 10.5px; margin: 3px 0 14px; color: #333; }
  h3 { font-size: 11.5px; margin: 16px 0 6px; padding: 4px 8px; background: ${G}; color: #fff; letter-spacing: .4px; }
  table.kv { border-collapse: collapse; width: 100%; margin-bottom: 6px; }
  table.kv td { padding: 2px 4px; vertical-align: top; }
  table.kv td.k { width: 150px; color: #333; }
  table.kv td:nth-child(2) { width: 10px; }
  table.grid { border-collapse: collapse; width: 100%; margin-top: 6px; }
  table.grid th, table.grid td { border: 1px solid #888; padding: 3px 6px; }
  table.grid th { background: #E7EFEA; text-align: left; }
  table.grid tr.grp td { background: #F1F5F2; font-weight: 700; color: ${G}; }
  td.c { text-align: center; }
  td.st { text-align: center; font-weight: 700; }
  td.ok { color: #1B7A3E; } td.bad { color: #B3261E; } td.na { color: #777; }
  .crit { color: #B3261E; font-weight: 700; }
  .small { font-size: 9px; color: #555; margin-top: 4px; }
  .result { margin-top: 8px; padding: 7px 10px; border: 2px solid; font-size: 11px; }
  .note { margin-top: 6px; padding: 6px 8px; border: 1px dashed #888; background: #FAFAFA; }
  .twocol { width: 100%; border-collapse: collapse; }
  .twocol td { vertical-align: top; }
  table.sigs { width: 100%; border-collapse: collapse; margin-top: 10px; page-break-inside: avoid; }
  table.sigs td.sig { width: 36%; text-align: center; vertical-align: bottom; padding: 0 8px; }
  table.sigs td.stamp { width: 28%; text-align: center; vertical-align: middle; }
  .sig .line { border-top: 1px solid #111; margin: 2px 14px 3px; }
  .sig .nm { font-weight: 700; }
  .foot { margin-top: 18px; font-size: 8.5px; color: #666; text-align: center; border-top: 1px solid #ccc; padding-top: 5px; }
  .avoid { page-break-inside: avoid; }
</style></head><body>

<table class="kop"><tr>
  <td style="width:74px">${LOGO(66)}</td>
  <td class="t"><div class="org">SKYGRID</div><div class="sub">AERIAL SURVEY SUITE</div>
    <div class="addr">Sistem Perencanaan, Pemeriksaan &amp; Pelaporan Operasi Pesawat Udara Nir Awak (UAV)</div></td>
  <td style="width:74px"></td>
</tr></table>
<div class="rule"></div>

<h1>LAPORAN PENERBANGAN UAV</h1>
<div class="no">Pre-Flight &amp; Post-Flight Checklist &nbsp;·&nbsp; No. ${esc(docNo)}</div>

<h3>I. Informasi Penerbangan</h3>
<table class="twocol"><tr>
  <td style="width:58%">${info}${missionInfo}</td>
  <td style="text-align:right">${plan ? miniMap(polygon, plan.waypoints) : ''}</td>
</tr></table>

${preHtml}
${postHtml}

<h3>IV. Pengesahan</h3>
<div class="avoid">
  <div style="margin:4px 0 2px">Dengan ini kami menyatakan bahwa data di atas diisi sesuai kondisi sebenarnya di lapangan.</div>
  <div class="small">${esc(signedDate ? `Ditandatangani pada ${signedDate}` : '')}</div>
  <table class="sigs"><tr>
    ${sigBlock('Pilot 1 (PIC)', f.pilot || accountName, f.post?.signatures?.pic)}
    <td class="stamp">${f.post ? STAMP(signedDate) : ''}</td>
    ${sigBlock('Pilot 2 (Observer)', f.pilot2 || '', f.post?.signatures?.obs)}
  </tr></table>
</div>

<div class="foot">Dokumen dibuat otomatis oleh SkyGrid · ${esc(fmtDateTime(Date.now()))} · No. ${esc(docNo)}</div>
</body></html>`;
}


import { File, Paths } from 'expo-file-system';
import * as Print from 'expo-print';
import * as Sharing from 'expo-sharing';
import { Platform } from 'react-native';

import type { FlightRecord } from '@/lib/flight-types';

export { buildReportHTML } from '@/lib/report-html';

/* ───────── bagikan sebagai file .pdf ───────── */
function b64ToBytes(b64: string) {
  const chars = 'ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789+/';
  const clean = b64.replace(/[^A-Za-z0-9+/]/g, '');
  const out = new Uint8Array(Math.floor((clean.length * 3) / 4));
  let o = 0;
  for (let i = 0; i < clean.length; i += 4) {
    const a = chars.indexOf(clean[i]), b = chars.indexOf(clean[i + 1]);
    const c = chars.indexOf(clean[i + 2]), d = chars.indexOf(clean[i + 3]);
    out[o++] = (a << 2) | (b >> 4);
    if (c >= 0 && o < out.length) out[o++] = ((b & 15) << 4) | (c >> 2);
    if (d >= 0 && o < out.length) out[o++] = ((c & 3) << 6) | d;
  }
  return out;
}

export async function sharePDF(html: string, name: string): Promise<'shared' | 'saved' | 'unavailable'> {
  const safe = name.replace(/[^a-zA-Z0-9-_ ]/g, '').trim().replace(/\s+/g, '_') || 'Laporan_Penerbangan';
  if (Platform.OS === 'web') {
    await Print.printAsync({ html });
    return 'saved';
  }
  const { base64 } = await Print.printToFileAsync({ html, base64: true, width: 595, height: 842 });
  if (!base64) throw new Error('pdf');
  const file = new File(Paths.cache, `${safe}.pdf`);
  file.create({ overwrite: true });
  file.write(b64ToBytes(base64));
  if (!(await Sharing.isAvailableAsync())) return 'unavailable';
  await Sharing.shareAsync(file.uri, { mimeType: 'application/pdf', UTI: 'com.adobe.pdf', dialogTitle: `Laporan ${safe}.pdf` });
  return 'shared';
}

export const reportName = (f: FlightRecord) =>
  `Laporan_${f.missionName}_${new Date(f.createdAt).toISOString().slice(0, 10)}`;

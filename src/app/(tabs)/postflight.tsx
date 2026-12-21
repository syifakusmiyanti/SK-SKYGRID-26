import { useRouter } from 'expo-router';
import { useEffect, useMemo, useState } from 'react';
import { Pressable, TextInput, View } from 'react-native';

import { ChecklistGroup, NumField } from '@/components/sky/checklist-ui';
import SignaturePad, { type Signature } from '@/components/sky/SignaturePad';
import {
  Btn, Glass, Header, Icon, Ring, Screen, Step, StickyBar, Txt, useToast, type IconName,
} from '@/components/sky/ui';
import { C, F, TAB_H } from '@/constants/sky';
import { type MissionRecord } from '@/lib/app-context';
import { useAuth } from '@/lib/auth-context';
import { PATH, patchRecord, useCollection } from '@/lib/firebase';
import { buildReportHTML, reportName, sharePDF } from '@/lib/report';
import { evaluate, POST_GROUPS, type Answers, type Status, type Verdict } from '@/lib/checklists';
import { fmtTime } from '@/lib/flightplan';
import type { FlightRecord, PostRecord } from '@/lib/flight-types';

const VERDICT: Record<Verdict, { label: string; color: string; icon: IconName; note: string }> = {
  PASS: { label: 'DRONE SIAP', color: C.lime, icon: 'check-decagram', note: 'Semua aman, siap dipakai lagi.' },
  CAUTION: { label: 'PERLU PERHATIAN', color: C.amber, icon: 'alert-decagram-outline', note: 'Ada temuan non-kritis.' },
  FAIL: { label: 'PERLU PERAWATAN', color: C.red, icon: 'wrench-outline', note: 'Ada temuan kritis — cek sebelum terbang lagi.' },
  INCOMPLETE: { label: 'BELUM LENGKAP', color: C.sub, icon: 'clipboard-text-clock-outline', note: '' },
};

const num = (s: string) => (s.trim() === '' || isNaN(Number(s.replace(',', '.'))) ? undefined : Number(s.replace(',', '.')));
const fmtDate = (t: number) => new Date(t).toLocaleString('id-ID', { day: '2-digit', month: 'short', hour: '2-digit', minute: '2-digit' });

export default function PostFlightScreen() {
  const router = useRouter();
  const { items: flights } = useCollection<FlightRecord>(PATH.flights);
  const { items: missions } = useCollection<MissionRecord>(PATH.missions);
  const { displayName } = useAuth();
  const { show, node } = useToast();

  const open = flights.filter((f) => f.status === 'pre_ok');
  const [selId, setSelId] = useState<string | null>(null);
  const flight = open.find((f) => f.id === selId) ?? open[0] ?? null;

  const [answers, setAnswers] = useState<Answers>({});
  const [r, setR] = useState({ dur: '', dist: '', alt: '', photos: '', batt: '', battUsed: '' });
  const [notes, setNotes] = useState('');
  const [rating, setRating] = useState(0);
  const [saving, setSaving] = useState(false);
  const [doneFlight, setDoneFlight] = useState<FlightRecord | null>(null);
  const [sigPic, setSigPic] = useState<Signature | null>(null);
  const [sigObs, setSigObs] = useState<Signature | null>(null);
  const [drawing, setDrawing] = useState(false);
  const [pdfBusy, setPdfBusy] = useState(false);

  const planned = flight?.plannedPhotos ?? 0;
  const photos = num(r.photos);
  const coverage = planned > 0 && photos !== undefined ? Math.round((photos / planned) * 100) : undefined;
  const ev = useMemo(() => evaluate(POST_GROUPS, answers), [answers]);
  const V = VERDICT[ev.verdict];
  const dataDone = [r.dur, r.photos, r.batt].every((v) => v.trim() !== '');

  const setAns = (key: string, v: Status | undefined) => setAnswers((a) => ({ ...a, [key]: v }));
  const markAllOk = (keys: string[]) =>
    setAnswers((a) => {
      const n = { ...a };
      keys.forEach((k) => { n[k] = 'ok'; });
      return n;
    });

  useEffect(() => {
    if (coverage === undefined) return;
    setAnswers((a) => ({ ...a, dt_coverage: coverage >= 95 ? 'ok' : 'issue' }));
  }, [coverage]);

  // ganti penerbangan → form kosong lagi
  useEffect(() => {
    setAnswers({});
    setR({ dur: '', dist: '', alt: '', photos: '', batt: '', battUsed: '' });
    setNotes('');
    setRating(0);
    setSigPic(null);
    setSigObs(null);
  }, [flight?.id]);

  const save = async () => {
    if (!flight?.id) return;
    if (ev.verdict === 'INCOMPLETE') return show(`Masih ${ev.pending} item belum dijawab`, C.amber);
    if (!sigPic) return show('Tanda tangan Pilot 1 (PIC) wajib diisi', C.amber);
    setSaving(true);
    try {
      const post: PostRecord = {
        at: Date.now(),
        answers,
        readings: {
          durationMin: num(r.dur), distanceKm: num(r.dist), maxAlt: num(r.alt),
          photos, batteryLeft: num(r.batt), batteriesUsed: num(r.battUsed),
        },
        coveragePct: coverage,
        notes, rating, score: ev.score, verdict: ev.verdict,
        signatures: { pic: sigPic, ...(sigObs ? { obs: sigObs } : {}) },
        signedAt: Date.now(),
      };
      await patchRecord(PATH.flights, flight.id, { post, status: 'completed' });
      setDoneFlight({ ...flight, status: 'completed', post });
      show('Post-flight tersimpan ✓');
    } catch {
      show('Gagal menyimpan — cek koneksi / rules Firebase', C.red);
    } finally {
      setSaving(false);
    }
  };

  const plannedMin = (flight?.plannedTimeSec ?? 0) / 60;
  const actualMin = num(r.dur);

  return (
    <View style={{ flex: 1 }}>
      <Screen scrollEnabled={!drawing} contentStyle={{ paddingBottom: TAB_H + 120 }}>
        <Header title="Post-Flight" subtitle="Evaluasi setelah drone mendarat" />

        {doneFlight && (
          <Glass style={{ borderColor: C.lime + '77' }}>
            <View style={{ flexDirection: 'row', gap: 10, alignItems: 'center' }}>
              <Icon name="flag-checkered" size={26} color={C.lime} />
              <View style={{ flex: 1 }}>
                <Txt weight="semi" size={14}>Penerbangan “{doneFlight.missionName}” selesai</Txt>
                <Txt size={12} color={C.sub}>Tersimpan & ditandatangani. Unduh laporan resminya sekarang.</Txt>
              </View>
            </View>
            <View style={{ flexDirection: 'row', gap: 8, marginTop: 12 }}>
              <Btn
                label="Laporan PDF" icon="file-pdf-box" small loading={pdfBusy} style={{ flex: 1.4 }}
                onPress={async () => {
                  setPdfBusy(true);
                  try {
                    const m = missions.find((x) => x.id === doneFlight.missionId) ?? null;
                    await sharePDF(buildReportHTML(doneFlight, m, displayName), reportName(doneFlight));
                  } catch {
                    show('Gagal membuat PDF', C.red);
                  } finally {
                    setPdfBusy(false);
                  }
                }}
              />
              <Btn label="Logs" icon="history" small variant="ghost" style={{ flex: 1 }} onPress={() => router.navigate('/logs')} />
              <Btn label="Tutup" small variant="ghost" onPress={() => setDoneFlight(null)} />
            </View>
          </Glass>
        )}

        {!flight ? (
          <Glass style={{ alignItems: 'center', gap: 10, paddingVertical: 28 }}>
            <Icon name="airplane-clock" size={40} color={C.mute} />
            <Txt weight="semi" size={15}>Belum ada penerbangan menunggu</Txt>
            <Txt size={12} color={C.sub} style={{ textAlign: 'center' }}>
              Post-flight muncul setelah kamu menyimpan Pre-Flight dengan status GO.
            </Txt>
            <Btn label="Ke Pre-Flight" icon="airplane-takeoff" small onPress={() => router.navigate('/preflight')} />
          </Glass>
        ) : (
          <>
            {/* 1 */}
            <Step n={1} title="Pilih penerbangan" done>
              {open.map((f) => {
                const on = f.id === flight.id;
                return (
                  <Pressable key={f.id} onPress={() => setSelId(f.id)}>
                    <Glass pad={12} style={{ borderColor: on ? C.lime : C.border, backgroundColor: on ? C.limeDim : C.card }}>
                      <View style={{ flexDirection: 'row', alignItems: 'center', gap: 10 }}>
                        <Icon name={on ? 'radiobox-marked' : 'radiobox-blank'} size={20} color={on ? C.lime : C.mute} />
                        <View style={{ flex: 1, minWidth: 0 }}>
                          <Txt weight="semi" size={14} numberOfLines={1}>{f.missionName}</Txt>
                          <Txt size={11} color={C.sub} numberOfLines={1}>
                            {f.droneName} · {fmtDate(f.createdAt)} · pre {f.pre?.score ?? '-'}%
                          </Txt>
                        </View>
                      </View>
                    </Glass>
                  </Pressable>
                );
              })}
            </Step>

            {/* 2 */}
            <Step n={2} title="Data penerbangan" done={dataDone}>
              <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 8 }}>
                <NumField label="Durasi terbang" unit="mnt" value={r.dur} onChange={(t) => setR((x) => ({ ...x, dur: t }))} />
                <NumField label="Foto terambil" unit="foto" value={r.photos} onChange={(t) => setR((x) => ({ ...x, photos: t }))} />
                <NumField label="Sisa baterai" unit="%" value={r.batt} onChange={(t) => setR((x) => ({ ...x, batt: t }))} />
                <NumField label="Baterai dipakai" unit="pcs" value={r.battUsed} onChange={(t) => setR((x) => ({ ...x, battUsed: t }))} />
                <NumField label="Jarak tempuh" unit="km" value={r.dist} onChange={(t) => setR((x) => ({ ...x, dist: t }))} />
                <NumField label="Tinggi maks" unit="m" value={r.alt} onChange={(t) => setR((x) => ({ ...x, alt: t }))} />
              </View>
              <Glass>
                <Txt weight="semi" size={13} style={{ marginBottom: 10 }}>Rencana → Aktual</Txt>
                <Compare label="Foto" planned={planned} actual={photos} fmt={(v) => `${v}`} />
                <Compare
                  label="Waktu" planned={plannedMin} actual={actualMin} lowerIsBetter
                  fmt={(v) => (v >= 1 ? fmtTime(v * 60) : '<1m')}
                />
                {coverage !== undefined && (
                  <Txt size={12} color={coverage >= 95 ? C.lime : C.amber}>
                    Coverage {coverage}% {coverage >= 95 ? '— lengkap' : '— kemungkinan ada celah, pertimbangkan terbang ulang'}
                  </Txt>
                )}
              </Glass>
            </Step>

            {/* 3 */}
            <Step n={3} title="Checklist setelah terbang" done={ev.pending === 0} right={<Txt size={12} color={C.sub}>{ev.total - ev.pending}/{ev.total}</Txt>}>
              {POST_GROUPS.map((g, i) => (
                <ChecklistGroup key={g.id} group={g} answers={answers} onAnswer={setAns} onMarkAllOk={markAllOk} defaultOpen={i === 0} />
              ))}
            </Step>

            {/* 4 */}
            <Step n={4} title="Penilaian & catatan" done={rating > 0}>
              <Glass>
                <View style={{ flexDirection: 'row', gap: 6, marginBottom: 12 }}>
                  {[1, 2, 3, 4, 5].map((n) => (
                    <Pressable key={n} onPress={() => setRating(n)} hitSlop={4}>
                      <Icon name={n <= rating ? 'star' : 'star-outline'} size={32} color={n <= rating ? C.amber : C.mute} />
                    </Pressable>
                  ))}
                </View>
                <TextInput
                  value={notes}
                  onChangeText={setNotes}
                  multiline
                  placeholder="Kendala, insiden, hal yang perlu diperbaiki… (opsional)"
                  placeholderTextColor={C.mute}
                  style={{ color: C.text, fontFamily: F.reg, fontSize: 13, minHeight: 60, padding: 0, textAlignVertical: 'top' }}
                />
              </Glass>
              {ev.issues.length > 0 && (
                <Glass pad={12} style={{ borderColor: C.red + '55' }}>
                  <Txt size={12} weight="semi" color={C.red} style={{ marginBottom: 6 }}>Temuan ({ev.issues.length})</Txt>
                  {ev.issues.map((t, i) => <Txt key={i} size={12} color={C.sub}>• {t}</Txt>)}
                </Glass>
              )}
            </Step>

            {/* 5 */}
            <Step n={5} title="Tanda tangan" done={!!sigPic}>
              <Glass style={{ gap: 18 }}>
                <Txt size={12} color={C.sub}>
                  Dengan menandatangani, kamu menyatakan data di atas sesuai kondisi sebenarnya. Tanda tangan akan tercetak di laporan PDF.
                </Txt>
                <SignaturePad label="Pilot 1 (PIC) — wajib" name={flight.pilot || displayName} value={sigPic} onChange={setSigPic} onActive={setDrawing} />
                <SignaturePad label="Pilot 2 (Observer) — opsional" name={flight.pilot2 || ''} value={sigObs} onChange={setSigObs} onActive={setDrawing} />
              </Glass>
            </Step>
          </>
        )}
      </Screen>

      {flight && (
        <StickyBar>
          <Ring pct={ev.score} color={V.color} size={46} stroke={5}>
            <Txt size={11} weight="bold">{ev.score}</Txt>
          </Ring>
          <View style={{ flex: 1, minWidth: 0 }}>
            <Txt weight="bold" size={14} color={V.color} numberOfLines={1}>{V.label}</Txt>
            <Txt size={11} color={C.sub} numberOfLines={1}>
              {ev.verdict === 'INCOMPLETE' ? `${ev.pending} item belum dijawab` : V.note}
            </Txt>
          </View>
          <Btn label="Selesai" icon="flag-checkered" small loading={saving} onPress={save} />
        </StickyBar>
      )}
      {node}
    </View>
  );
}

function Compare({
  label, planned, actual, fmt, lowerIsBetter,
}: { label: string; planned: number; actual?: number; fmt: (v: number) => string; lowerIsBetter?: boolean }) {
  const max = Math.max(planned, actual ?? 0, 1);
  const good = actual === undefined ? true : lowerIsBetter ? actual <= planned * 1.15 : actual >= planned * 0.95;
  return (
    <View style={{ marginBottom: 10, gap: 5 }}>
      <View style={{ flexDirection: 'row', justifyContent: 'space-between' }}>
        <Txt size={12} color={C.sub}>{label}</Txt>
        <Txt size={12}>
          {planned ? fmt(planned) : '—'} <Txt size={12} color={C.mute}>→</Txt>{' '}
          <Txt size={12} weight="semi" color={good ? C.lime : C.amber}>{actual !== undefined ? fmt(actual) : '—'}</Txt>
        </Txt>
      </View>
      <View style={{ height: 6, borderRadius: 6, backgroundColor: 'rgba(255,255,255,0.08)' }}>
        <View style={{ position: 'absolute', height: 6, borderRadius: 6, width: `${(planned / max) * 100}%`, backgroundColor: 'rgba(255,255,255,0.25)' }} />
        <View style={{ height: 6, borderRadius: 6, width: `${((actual ?? 0) / max) * 100}%`, backgroundColor: good ? C.lime : C.amber, opacity: 0.9 }} />
      </View>
    </View>
  );
}

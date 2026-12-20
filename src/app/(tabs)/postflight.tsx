import { useEffect, useMemo, useState } from 'react';
import { Pressable, ScrollView, TextInput, View } from 'react-native';

import { ChecklistGroup, NumField } from '@/components/sky/checklist-ui';
import {
  Btn, Chip, Glass, Header, Icon, Ring, Screen, SectionTitle, Txt, useToast, type IconName,
} from '@/components/sky/ui';
import { C } from '@/constants/sky';
import { useApp } from '@/lib/app-context';
import { PATH, patchRecord, useCollection } from '@/lib/firebase';
import { evaluate, POST_GROUPS, type Answers, type Status, type Verdict } from '@/lib/checklists';
import { fmtTime } from '@/lib/flightplan';
import type { FlightRecord, PostRecord } from '@/lib/flight-types';

const VERDICT: Record<Verdict, { label: string; color: string; icon: IconName }> = {
  PASS: { label: 'DRONE SIAP', color: C.lime, icon: 'check-decagram' },
  CAUTION: { label: 'PERLU PERHATIAN', color: C.amber, icon: 'alert-decagram-outline' },
  FAIL: { label: 'PERLU PERAWATAN', color: C.red, icon: 'wrench-outline' },
  INCOMPLETE: { label: 'BELUM LENGKAP', color: C.sub, icon: 'clipboard-text-clock-outline' },
};

const num = (s: string) => (s.trim() === '' || isNaN(Number(s.replace(',', '.'))) ? undefined : Number(s.replace(',', '.')));

export default function PostFlightScreen() {
  const { drone } = useApp();
  const { items: flights } = useCollection<FlightRecord>(PATH.flights);
  const { show, node } = useToast();

  const open = flights.filter((f) => f.status !== 'completed' && f.status !== 'pre_nogo');
  const [selId, setSelId] = useState<string | null>(null);
  const flight = flights.find((f) => f.id === selId) ?? open[0] ?? null;

  const [answers, setAnswers] = useState<Answers>({});
  const [r, setR] = useState({ dur: '', dist: '', alt: '', photos: '', batt: '', battUsed: '' });
  const [notes, setNotes] = useState('');
  const [rating, setRating] = useState(0);
  const [saving, setSaving] = useState(false);

  const planned = flight?.plannedPhotos ?? 0;
  const photos = num(r.photos);
  const coverage = planned > 0 && photos !== undefined ? Math.round((photos / planned) * 100) : undefined;
  const ev = useMemo(() => evaluate(POST_GROUPS, answers), [answers]);
  const V = VERDICT[ev.verdict];

  const setAns = (key: string, v: Status | undefined) => setAnswers((a) => ({ ...a, [key]: v }));

  // auto: coverage ≥ 95% → OK
  useEffect(() => {
    if (coverage === undefined) return;
    setAnswers((a) => ({ ...a, dt_coverage: coverage >= 95 ? 'ok' : 'issue' }));
  }, [coverage]);

  // pindah penerbangan → reset form
  useEffect(() => {
    setAnswers({});
    setR({ dur: '', dist: '', alt: '', photos: '', batt: '', battUsed: '' });
    setNotes('');
    setRating(0);
  }, [flight?.id]);

  const save = async () => {
    if (!flight?.id) return show('Pilih penerbangan (simpan Pre-Flight dulu)', C.amber);
    if (ev.verdict === 'INCOMPLETE') return show(`Masih ${ev.pending} item belum dijawab`, C.amber);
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
      };
      await patchRecord(PATH.flights, flight.id, { post, status: 'completed' });
      show('Post-flight tersimpan ✓ — penerbangan selesai');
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
      <Screen>
        <Header title="Post-Flight" subtitle="Evaluasi setelah mendarat" />

        <SectionTitle title="Penerbangan" />
        {open.length === 0 ? (
          <Glass>
            <Txt size={13} color={C.sub}>
              Belum ada penerbangan yang menunggu post-flight. Simpan Pre-Flight (status GO) dulu di tab Pre-Flight.
            </Txt>
          </Glass>
        ) : (
          <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={{ gap: 8 }}>
            {open.map((f) => (
              <Chip
                key={f.id}
                icon="airplane"
                label={`${f.missionName} · ${new Date(f.createdAt).toLocaleDateString('id-ID', { day: '2-digit', month: 'short' })}`}
                active={f.id === flight?.id}
                onPress={() => setSelId(f.id)}
              />
            ))}
          </ScrollView>
        )}

        {flight && (
          <>
            {/* verdict */}
            <Glass style={{ borderColor: V.color + '66' }}>
              <View style={{ flexDirection: 'row', alignItems: 'center', gap: 16 }}>
                <Ring pct={ev.score} color={V.color} size={86}>
                  <Txt weight="bold" size={20}>{ev.score}</Txt>
                  <Txt size={9} color={C.sub}>SKOR %</Txt>
                </Ring>
                <View style={{ flex: 1, gap: 3 }}>
                  <View style={{ flexDirection: 'row', alignItems: 'center', gap: 6 }}>
                    <Icon name={V.icon} size={21} color={V.color} />
                    <Txt weight="bold" size={16} color={V.color}>{V.label}</Txt>
                  </View>
                  <Txt size={12} color={C.sub}>{flight.droneName} · {flight.pilot}</Txt>
                  <Txt size={11} color={C.mute}>{ev.ok} OK · {ev.issue} masalah · {ev.pending} belum</Txt>
                </View>
              </View>
            </Glass>

            {/* data penerbangan */}
            <SectionTitle title="Data Penerbangan" />
            <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 8 }}>
              <NumField label="Durasi terbang" unit="mnt" value={r.dur} onChange={(t) => setR((x) => ({ ...x, dur: t }))} />
              <NumField label="Jarak tempuh" unit="km" value={r.dist} onChange={(t) => setR((x) => ({ ...x, dist: t }))} />
              <NumField label="Ketinggian maks" unit="m" value={r.alt} onChange={(t) => setR((x) => ({ ...x, alt: t }))} />
              <NumField label="Foto terambil" unit="foto" value={r.photos} onChange={(t) => setR((x) => ({ ...x, photos: t }))} />
              <NumField label="Sisa baterai" unit="%" value={r.batt} onChange={(t) => setR((x) => ({ ...x, batt: t }))} />
              <NumField label="Baterai dipakai" unit="pcs" value={r.battUsed} onChange={(t) => setR((x) => ({ ...x, battUsed: t }))} />
            </View>

            {/* rencana vs aktual */}
            <Glass>
              <Txt weight="semi" size={14} style={{ marginBottom: 10 }}>Rencana vs Aktual</Txt>
              <Compare
                label="Foto"
                planned={planned}
                actual={photos}
                fmt={(v) => `${v}`}
              />
              <Compare
                label="Waktu"
                planned={plannedMin}
                actual={actualMin}
                fmt={(v) => (v >= 1 ? fmtTime(v * 60) : '<1m')}
                lowerIsBetter
              />
              {coverage !== undefined && (
                <Txt size={12} color={coverage >= 95 ? C.lime : C.amber} style={{ marginTop: 8 }}>
                  Coverage foto {coverage}% {coverage >= 95 ? '— lengkap' : '— kemungkinan ada celah, pertimbangkan terbang ulang'}
                </Txt>
              )}
            </Glass>

            {POST_GROUPS.map((g) => (
              <ChecklistGroup key={g.id} group={g} answers={answers} onAnswer={setAns} />
            ))}

            {/* rating */}
            <Glass>
              <Txt size={12} color={C.sub} style={{ marginBottom: 8 }}>Penilaian misi</Txt>
              <View style={{ flexDirection: 'row', gap: 6 }}>
                {[1, 2, 3, 4, 5].map((n) => (
                  <Pressable key={n} onPress={() => setRating(n)} hitSlop={4}>
                    <Icon name={n <= rating ? 'star' : 'star-outline'} size={32} color={n <= rating ? C.amber : C.mute} />
                  </Pressable>
                ))}
              </View>
              <Txt size={11} color={C.sub} style={{ marginTop: 12, marginBottom: 6 }}>Catatan / insiden</Txt>
              <TextInput
                value={notes}
                onChangeText={setNotes}
                multiline
                placeholder="Kendala di lapangan, insiden, hal yang perlu diperbaiki…"
                placeholderTextColor={C.mute}
                style={{ color: C.text, fontFamily: 'Poppins_400Regular', fontSize: 13, minHeight: 60, padding: 0, textAlignVertical: 'top' }}
              />
            </Glass>

            <Btn label="Simpan & Selesaikan Penerbangan" icon="flag-checkered" loading={saving} onPress={save} />
          </>
        )}
      </Screen>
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

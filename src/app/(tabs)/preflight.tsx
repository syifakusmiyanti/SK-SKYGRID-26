import { useEffect, useMemo, useState } from 'react';
import { useRouter } from 'expo-router';
import { ScrollView, TextInput, View } from 'react-native';

import { ChecklistGroup, NumField } from '@/components/sky/checklist-ui';
import {
  Badge, Btn, Chip, Glass, Header, Icon, Ring, Screen, Stat, Step, StickyBar, Txt, useToast, type IconName,
} from '@/components/sky/ui';
import { C, F, MAX_ALT_REGULATION, TAB_H } from '@/constants/sky';
import { assessWeather, useApp, weatherInfo, type MissionRecord } from '@/lib/app-context';
import { PATH, saveRecord, useCollection } from '@/lib/firebase';
import { evaluate, PRE_GROUPS, type Answers, type Status, type Verdict } from '@/lib/checklists';
import type { FlightRecord } from '@/lib/flight-types';

const VERDICT: Record<Verdict, { label: string; color: string; icon: IconName; note: string }> = {
  PASS: { label: 'GO', color: C.lime, icon: 'check-decagram', note: 'Semua item aman. Siap terbang.' },
  CAUTION: { label: 'GO — WASPADA', color: C.amber, icon: 'alert-decagram-outline', note: 'Ada item bermasalah non-kritis. Periksa lagi sebelum take-off.' },
  FAIL: { label: 'NO-GO', color: C.red, icon: 'close-octagon-outline', note: 'Ada masalah kritis. JANGAN terbang sebelum diperbaiki.' },
  INCOMPLETE: { label: 'BELUM LENGKAP', color: C.sub, icon: 'clipboard-text-clock-outline', note: 'Masih ada item yang belum dijawab.' },
};

const num = (s: string) => (s.trim() === '' || isNaN(Number(s.replace(',', '.'))) ? undefined : Number(s.replace(',', '.')));

export default function PreFlightScreen() {
  const router = useRouter();
  const { drone, pilot, pilot2, coords, weather, weatherLoading, refreshWeather, missionId, setMissionId } = useApp();
  const { items: missions } = useCollection<MissionRecord>(PATH.missions);
  const { show, node } = useToast();

  const [answers, setAnswers] = useState<Answers>({});
  const [read, setRead] = useState({ battery: '', remote: '', sats: '', sd: '' });
  const [notes, setNotes] = useState('');
  const [flightId, setFlightId] = useState<string | null>(null);
  const [savedVerdict, setSavedVerdict] = useState<Verdict | null>(null);
  const [saving, setSaving] = useState(false);

  const mission = missions.find((m) => m.id === missionId) ?? null;
  const wx = assessWeather(weather, drone);
  const info = weather ? weatherInfo(weather.code) : null;
  const ev = useMemo(() => evaluate(PRE_GROUPS, answers), [answers]);
  const V = VERDICT[ev.verdict];
  const readingsDone = Object.values(read).every((v) => v.trim() !== '');

  const setAns = (key: string, v: Status | undefined) => {
    setSavedVerdict(null);
    setAnswers((a) => ({ ...a, [key]: v }));
  };
  const markAllOk = (keys: string[]) => {
    setSavedVerdict(null);
    setAnswers((a) => {
      const n = { ...a };
      keys.forEach((k) => { n[k] = 'ok'; });
      return n;
    });
  };

  /* auto-isi dari cuaca (hanya item yang belum dijawab) */
  useEffect(() => {
    if (!weather) return;
    setAnswers((a) => ({
      ...a,
      w_wind: a.w_wind ?? (weather.gust <= drone.maxWind ? 'ok' : 'issue'),
      w_rain: a.w_rain ?? (weather.precip <= 0.1 && weather.code < 51 ? 'ok' : 'issue'),
      w_vis: a.w_vis ?? (weather.visibility >= 3000 ? 'ok' : 'issue'),
    }));
  }, [weather, drone.maxWind]);

  /* auto-isi ketinggian vs regulasi dari misi */
  useEffect(() => {
    if (!mission) return;
    setAnswers((a) => ({ ...a, m_alt: mission.params.altitude <= MAX_ALT_REGULATION ? 'ok' : 'issue', m_loaded: a.m_loaded ?? 'ok' }));
  }, [mission]);

  const needGb = Math.max(2, ((mission?.stats?.photos ?? 200) * 0.012) * 1.2);

  const onRead = (k: keyof typeof read, text: string) => {
    setRead((r) => ({ ...r, [k]: text }));
    const n = num(text);
    if (n === undefined) return;
    const map: Record<keyof typeof read, [string, boolean]> = {
      battery: ['p_battery', n >= 90],
      remote: ['p_remote', n >= 50],
      sats: ['n_gps', n >= 10],
      sd: ['m_sd', n >= needGb],
    };
    const [key, ok] = map[k];
    setAns(key, ok ? 'ok' : 'issue');
  };

  const reset = () => {
    setAnswers({});
    setRead({ battery: '', remote: '', sats: '', sd: '' });
    setNotes('');
    setFlightId(null);
    setSavedVerdict(null);
    refreshWeather();
  };

  const save = async () => {
    if (ev.verdict === 'INCOMPLETE') return show(`Masih ${ev.pending} item belum dijawab`, C.amber);
    setSaving(true);
    try {
      const rec: FlightRecord = {
        createdAt: Date.now(),
        missionId: mission?.id ?? null,
        missionName: mission?.name ?? 'Tanpa misi',
        plannedPhotos: mission?.stats?.photos ?? 0,
        plannedTimeSec: mission?.stats?.timeSec ?? 0,
        droneId: drone.id,
        droneName: drone.name,
        pilot: pilot || 'Tanpa nama',
        pilot2: pilot2 || '',
        status: ev.verdict === 'FAIL' ? 'pre_nogo' : 'pre_ok',
        pre: {
          at: Date.now(),
          answers,
          readings: {
            batteryPct: num(read.battery), remotePct: num(read.remote),
            satellites: num(read.sats), sdFreeGb: num(read.sd),
          },
          weather: weather ? { wind: weather.wind, gust: weather.gust, temp: weather.temp, precip: weather.precip } : null,
          notes, score: ev.score, verdict: ev.verdict,
        },
      };
      const id = await saveRecord(PATH.flights, rec, flightId);
      setFlightId(id);
      setSavedVerdict(ev.verdict);
      show(ev.verdict === 'FAIL' ? 'Tersimpan sebagai NO-GO' : 'Pre-flight tersimpan ✓', ev.verdict === 'FAIL' ? C.red : C.lime);
    } catch {
      show('Gagal menyimpan — cek koneksi / rules Firebase', C.red);
    } finally {
      setSaving(false);
    }
  };

  const firstOpen = PRE_GROUPS.find((g) => g.items.some((i) => !answers[i.key]))?.id;

  return (
    <View style={{ flex: 1 }}>
      <Screen contentStyle={{ paddingBottom: TAB_H + 120 }}>
        <Header
          title="Pre-Flight"
          subtitle="Selesaikan 4 langkah sebelum take-off"
          right={<Btn label="Reset" icon="restart" small variant="ghost" onPress={reset} />}
        />

        {savedVerdict && (
          <Glass style={{ borderColor: (savedVerdict === 'FAIL' ? C.red : C.lime) + '77' }}>
            <View style={{ flexDirection: 'row', gap: 10, alignItems: 'center' }}>
              <Icon name={savedVerdict === 'FAIL' ? 'close-octagon-outline' : 'check-decagram'} size={26} color={savedVerdict === 'FAIL' ? C.red : C.lime} />
              <View style={{ flex: 1 }}>
                <Txt weight="semi" size={14}>{savedVerdict === 'FAIL' ? 'Tersimpan sebagai NO-GO' : 'Pre-flight tersimpan'}</Txt>
                <Txt size={12} color={C.sub}>
                  {savedVerdict === 'FAIL' ? 'Perbaiki masalah kritis dulu, lalu cek ulang.' : 'Selamat terbang! Setelah mendarat, lanjut ke Post-Flight.'}
                </Txt>
              </View>
            </View>
            {savedVerdict !== 'FAIL' && (
              <Btn label="Lanjut ke Post-Flight" icon="airplane-landing" small style={{ marginTop: 12 }} onPress={() => router.navigate('/postflight')} />
            )}
          </Glass>
        )}

        {/* 1 — misi */}
        <Step n={1} title="Pilih misi" done={!!mission}>
          <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={{ gap: 8 }}>
            <Chip label="Tanpa misi" icon="minus-circle-outline" active={!mission} onPress={() => setMissionId(null)} />
            {missions.map((m) => (
              <Chip key={m.id} label={m.name} icon="map-marker-path" active={m.id === missionId} onPress={() => setMissionId(m.id)} />
            ))}
          </ScrollView>
          <Glass pad={14} style={{ flexDirection: 'row', gap: 12 }}>
            <Stat label="Drone" value={drone.name.replace('DJI ', '')} icon="quadcopter" />
            <Stat label="Foto rencana" value={mission?.stats?.photos ?? '—'} icon="camera-burst" color={C.teal} />
            <Stat label="Butuh SD" value={needGb.toFixed(1)} unit="GB" icon="sd" color={C.blue} />
          </Glass>
        </Step>

        {/* 2 — kondisi */}
        <Step n={2} title="Kondisi lapangan" done={readingsDone}>
          <Glass pad={12} style={{ flexDirection: 'row', alignItems: 'center', gap: 10 }}>
            <Icon name="account-multiple-outline" size={22} color={C.lime} />
            <Txt size={12} color={C.sub} style={{ flex: 1 }} numberOfLines={2}>
              PIC: <Txt size={12} weight="semi">{pilot || '—'}</Txt>  ·  Observer: <Txt size={12} weight="semi">{pilot2 || '—'}</Txt>
            </Txt>
          </Glass>
          <Glass>
            <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 8 }}>
              <View style={{ flexDirection: 'row', alignItems: 'center', gap: 10, flex: 1 }}>
                <Icon name={(info?.icon ?? 'weather-cloudy') as IconName} size={30} color={C.blue} />
                <View style={{ flex: 1 }}>
                  <Txt weight="semi" size={14}>{info?.text ?? 'Memuat…'}</Txt>
                  <Txt size={11} color={C.sub} numberOfLines={2}>
                    {weather ? `${Math.round(weather.temp)}°C · angin ${weather.wind.toFixed(1)} · gust ${weather.gust.toFixed(1)} m/s` : 'Cuaca lokasi kamu'}
                  </Txt>
                </View>
              </View>
              <Badge
                label={weatherLoading ? '…' : wx.level === 'go' ? 'AMAN' : wx.level === 'caution' ? 'WASPADA' : 'BAHAYA'}
                color={wx.level === 'go' ? C.lime : wx.level === 'caution' ? C.amber : C.red}
              />
            </View>
            {wx.reasons.map((r, i) => (
              <Txt key={i} size={11} color={C.amber} style={{ marginTop: 6 }}>• {r}</Txt>
            ))}
          </Glass>
          <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 8 }}>
            <NumField label="Baterai drone" unit="%" value={read.battery} onChange={(t) => onRead('battery', t)} />
            <NumField label="Baterai remote" unit="%" value={read.remote} onChange={(t) => onRead('remote', t)} />
            <NumField label="Satelit GPS" unit="sat" value={read.sats} onChange={(t) => onRead('sats', t)} />
            <NumField label="Sisa kartu SD" unit="GB" value={read.sd} onChange={(t) => onRead('sd', t)} />
          </View>
          <Txt size={11} color={C.mute}>Isi angka → item terkait di checklist terisi otomatis (ikon ✨).</Txt>
        </Step>

        {/* 3 — checklist */}
        <Step
          n={3}
          title="Checklist"
          done={ev.pending === 0}
          right={<Txt size={12} color={C.sub}>{ev.total - ev.pending}/{ev.total}</Txt>}>
          {PRE_GROUPS.map((g) => (
            <ChecklistGroup
              key={g.id}
              group={g}
              answers={answers}
              onAnswer={setAns}
              onMarkAllOk={markAllOk}
              defaultOpen={g.id === firstOpen}
            />
          ))}
        </Step>

        {/* 4 — catatan */}
        <Step n={4} title="Catatan & simpan" done={!!flightId}>
          <Glass pad={12}>
            <TextInput
              value={notes}
              onChangeText={setNotes}
              multiline
              placeholder="Kondisi lokasi, kendala, dll… (opsional)"
              placeholderTextColor={C.mute}
              style={{ color: C.text, fontFamily: F.reg, fontSize: 13, minHeight: 60, padding: 0, textAlignVertical: 'top' }}
            />
          </Glass>
          {ev.issues.length > 0 && (
            <Glass pad={12} style={{ borderColor: C.red + '55' }}>
              <Txt size={12} weight="semi" color={C.red} style={{ marginBottom: 6 }}>Masalah ({ev.issues.length})</Txt>
              {ev.issues.map((t, i) => <Txt key={i} size={12} color={C.sub}>• {t}</Txt>)}
            </Glass>
          )}
        </Step>
      </Screen>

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
        <Btn
          label={flightId ? 'Update' : 'Simpan'}
          icon="content-save-outline"
          small
          variant={ev.verdict === 'FAIL' ? 'danger' : 'primary'}
          loading={saving}
          onPress={save}
        />
      </StickyBar>
      {node}
    </View>
  );
}

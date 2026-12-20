import { useEffect, useMemo, useState } from 'react';
import { ScrollView, TextInput, View } from 'react-native';

import { ChecklistGroup, NumField } from '@/components/sky/checklist-ui';
import {
  Badge, Btn, Chip, Glass, Header, Icon, Ring, Screen, SectionTitle, Stat, Txt, useToast, type IconName,
} from '@/components/sky/ui';
import { C, MAX_ALT_REGULATION } from '@/constants/sky';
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
  const { drone, pilot, weather, weatherLoading, refreshWeather, missionId, setMissionId } = useApp();
  const { items: missions } = useCollection<MissionRecord>(PATH.missions);
  const { show, node } = useToast();

  const [answers, setAnswers] = useState<Answers>({});
  const [read, setRead] = useState({ battery: '', remote: '', sats: '', sd: '' });
  const [notes, setNotes] = useState('');
  const [flightId, setFlightId] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);

  const mission = missions.find((m) => m.id === missionId) ?? null;
  const wx = assessWeather(weather, drone);
  const info = weather ? weatherInfo(weather.code) : null;
  const ev = useMemo(() => evaluate(PRE_GROUPS, answers), [answers]);
  const V = VERDICT[ev.verdict];

  const setAns = (key: string, v: Status | undefined) => setAnswers((a) => ({ ...a, [key]: v }));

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
      show(ev.verdict === 'FAIL' ? 'Tersimpan sebagai NO-GO' : 'Pre-flight tersimpan ✓', ev.verdict === 'FAIL' ? C.red : C.lime);
    } catch {
      show('Gagal menyimpan — cek koneksi / rules Firebase', C.red);
    } finally {
      setSaving(false);
    }
  };

  return (
    <View style={{ flex: 1 }}>
      <Screen>
        <Header
          title="Pre-Flight"
          subtitle="Cek semuanya sebelum take-off"
          right={<Btn label="Reset" icon="restart" small variant="ghost" onPress={reset} />}
        />

        {/* verdict */}
        <Glass style={{ borderColor: V.color + '66' }}>
          <View style={{ flexDirection: 'row', alignItems: 'center', gap: 16 }}>
            <Ring pct={ev.score} color={V.color} size={92}>
              <Txt weight="bold" size={22}>{ev.score}</Txt>
              <Txt size={9} color={C.sub}>SKOR %</Txt>
            </Ring>
            <View style={{ flex: 1, gap: 4 }}>
              <View style={{ flexDirection: 'row', alignItems: 'center', gap: 6 }}>
                <Icon name={V.icon} size={22} color={V.color} />
                <Txt weight="bold" size={18} color={V.color}>{V.label}</Txt>
              </View>
              <Txt size={12} color={C.sub}>{V.note}</Txt>
              <Txt size={11} color={C.mute}>{ev.ok} OK · {ev.issue} masalah · {ev.pending} belum</Txt>
            </View>
          </View>
          {ev.criticalIssues.map((c, i) => (
            <View key={i} style={{ flexDirection: 'row', gap: 6, marginTop: 10 }}>
              <Icon name="close-octagon-outline" size={14} color={C.red} />
              <Txt size={11} color={C.red} style={{ flex: 1 }}>{c}</Txt>
            </View>
          ))}
        </Glass>

        {/* misi + drone */}
        <SectionTitle title="Misi" />
        <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={{ gap: 8 }}>
          <Chip label="Tanpa misi" icon="minus-circle-outline" active={!mission} onPress={() => setMissionId(null)} />
          {missions.map((m) => (
            <Chip key={m.id} label={m.name} icon="map-marker-path" active={m.id === missionId} onPress={() => setMissionId(m.id)} />
          ))}
        </ScrollView>
        <Glass pad={14} style={{ flexDirection: 'row', gap: 10 }}>
          <Stat label="Drone" value={drone.name.replace('DJI ', '')} icon="quadcopter" />
          <Stat label="Foto rencana" value={mission?.stats?.photos ?? '—'} icon="camera-burst" color={C.teal} />
          <Stat label="Butuh SD" value={needGb.toFixed(1)} unit="GB" icon="sd" color={C.blue} />
        </Glass>

        {/* cuaca */}
        <Glass>
          <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' }}>
            <View style={{ flexDirection: 'row', alignItems: 'center', gap: 10 }}>
              <Icon name={(info?.icon ?? 'weather-cloudy') as IconName} size={30} color={C.blue} />
              <View>
                <Txt weight="semi" size={14}>{info?.text ?? 'Memuat…'}</Txt>
                <Txt size={11} color={C.sub}>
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

        {/* pembacaan */}
        <SectionTitle title="Pembacaan Cepat" />
        <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 8 }}>
          <NumField label="Baterai drone" unit="%" value={read.battery} onChange={(t) => onRead('battery', t)} />
          <NumField label="Baterai remote" unit="%" value={read.remote} onChange={(t) => onRead('remote', t)} />
          <NumField label="Satelit GPS" unit="sat" value={read.sats} onChange={(t) => onRead('sats', t)} />
          <NumField label="Sisa kartu SD" unit="GB" value={read.sd} onChange={(t) => onRead('sd', t)} />
        </View>
        <Txt size={11} color={C.mute}>Isi angka → item terkait di checklist terisi otomatis (ikon ✨).</Txt>

        {/* checklist */}
        {PRE_GROUPS.map((g) => (
          <ChecklistGroup key={g.id} group={g} answers={answers} onAnswer={setAns} />
        ))}

        <Glass pad={12}>
          <Txt size={11} color={C.sub} style={{ marginBottom: 6 }}>Catatan pre-flight</Txt>
          <TextInput
            value={notes}
            onChangeText={setNotes}
            multiline
            placeholder="Kondisi lokasi, kendala, dll…"
            placeholderTextColor={C.mute}
            style={{ color: C.text, fontFamily: 'Poppins_400Regular', fontSize: 13, minHeight: 60, padding: 0, textAlignVertical: 'top' }}
          />
        </Glass>

        <Btn
          label={flightId ? 'Update Pre-Flight' : ev.verdict === 'FAIL' ? 'Simpan sebagai NO-GO' : 'Simpan Pre-Flight'}
          icon="content-save-outline"
          variant={ev.verdict === 'FAIL' ? 'danger' : 'primary'}
          loading={saving}
          onPress={save}
        />
      </Screen>
      {node}
    </View>
  );
}

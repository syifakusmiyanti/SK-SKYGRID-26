import { LinearGradient } from 'expo-linear-gradient';
import { useRouter } from 'expo-router';
import { useState } from 'react';
import { Alert, Pressable, ScrollView, StyleSheet, TextInput, View } from 'react-native';
import Svg, { Circle, Defs, Line, Path, RadialGradient, Rect, Stop } from 'react-native-svg';

import { LogoMark, Wordmark } from '@/components/sky/Logo';
import {
  Badge, Btn, Glass, Icon, Screen, SectionTitle, Stat, Txt, type IconName,
} from '@/components/sky/ui';
import { C, DRONES, F, MAX_ALT_REGULATION } from '@/constants/sky';
import { assessWeather, useApp, weatherInfo, type MissionRecord } from '@/lib/app-context';
import { useAuth } from '@/lib/auth-context';
import { PATH, useCollection } from '@/lib/firebase';
import type { FlightRecord } from '@/lib/flight-types';
import { fmtTime } from '@/lib/flightplan';

const LV = {
  go: { label: 'AMAN TERBANG', color: C.lime },
  caution: { label: 'WASPADA', color: C.amber },
  nogo: { label: 'JANGAN TERBANG', color: C.red },
} as const;

export default function HomeScreen() {
  const router = useRouter();
  const {
    drone, setDroneId, pilot, setPilot, pilot2, setPilot2, weather, weatherLoading, refreshWeather,
    openMission, locStatus,
  } = useApp();
  const { items: missions } = useCollection<MissionRecord>(PATH.missions);
  const { items: flights } = useCollection<FlightRecord>(PATH.flights);
  const { user, displayName, logout } = useAuth();
  const [showDrones, setShowDrones] = useState(false);
  const [hero, setHero] = useState<{ w: number; h: number } | null>(null);

  const wx = assessWeather(weather, drone);
  const info = weather ? weatherInfo(weather.code) : null;
  const totalHa = missions.reduce((s, m) => s + (m.stats?.areaHa ?? 0), 0);
  const done = flights.filter((f) => f.status === 'completed').length;
  const waiting = flights.filter((f) => f.status === 'pre_ok').length;
  const bars = missions.slice(0, 7).reverse();
  const maxHa = Math.max(0.01, ...bars.map((m) => m.stats?.areaHa ?? 0));

  const quick: { label: string; sub: string; icon: IconName; to: '/plan' | '/preflight' | '/postflight' | '/logs'; color: string }[] = [
    { label: 'Misi', sub: `${missions.length} tersimpan`, icon: 'map-marker-path', to: '/plan', color: C.lime },
    { label: 'Pre-Flight', sub: 'Checklist GO/NO-GO', icon: 'airplane-takeoff', to: '/preflight', color: C.teal },
    { label: 'Post-Flight', sub: `${waiting} menunggu`, icon: 'airplane-landing', to: '/postflight', color: C.blue },
    { label: 'Logs', sub: `${flights.length} penerbangan`, icon: 'history', to: '/logs', color: C.amber },
  ];

  return (
    <Screen>
      {/* top bar */}
      <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' }}>
        <View style={{ flexDirection: 'row', alignItems: 'center', gap: 10 }}>
          <LogoMark size={36} />
          <Wordmark size={17} />
        </View>
        <Badge label={weatherLoading ? 'MEMUAT…' : LV[wx.level].label} color={LV[wx.level].color} />
      </View>

      {/* hero */}
      <View
        onLayout={(e) => setHero({ w: e.nativeEvent.layout.width, h: e.nativeEvent.layout.height })}
        style={{ borderRadius: 30, overflow: 'hidden', borderWidth: 1, borderColor: C.border }}>
        <LinearGradient
          colors={['#18452B', '#0C1D14', '#08120C']}
          start={{ x: 0, y: 0 }} end={{ x: 1, y: 1 }}
          style={StyleSheet.absoluteFill}
        />
        {hero && <HeroArt w={hero.w} h={hero.h} />}
        <View style={{ padding: 22, minHeight: 250 }}>
          <Txt size={11} weight="semi" color={C.lime} style={{ letterSpacing: 3 }}>LET’S FLY</Txt>
          <Txt weight="display" size={31} style={{ marginTop: 8, lineHeight: 40 }}>
            Plan.{'\n'}Fly.{'\n'}
            <Txt weight="display" size={31} color={C.lime}>Verify.</Txt>
          </Txt>
          <Txt size={12} color={C.sub} style={{ marginTop: 10, maxWidth: 185 }}>
            Rencanakan jalur survei, cek keselamatan, lalu evaluasi hasilnya.
          </Txt>
          <View style={{ flexDirection: 'row', alignItems: 'center', gap: 10, marginTop: 18 }}>
            <Pressable
              onPress={() => router.navigate('/plan')}
              style={({ pressed }) => ({
                flexDirection: 'row', alignItems: 'center', gap: 8, backgroundColor: C.lime, borderRadius: 999,
                paddingVertical: 12, paddingHorizontal: 20, opacity: pressed ? 0.8 : 1,
              })}>
              <Icon name="play" size={18} color="#0A1408" />
              <Txt weight="bold" size={13} color="#0A1408">Rencana Baru</Txt>
            </Pressable>
            <Pressable
              onPress={refreshWeather}
              style={{
                flexDirection: 'row', alignItems: 'center', gap: 8, paddingVertical: 9, paddingHorizontal: 14,
                borderRadius: 999, backgroundColor: 'rgba(255,255,255,0.08)', borderWidth: 1, borderColor: C.border,
              }}>
              <Icon name={(info?.icon ?? 'weather-cloudy') as IconName} size={22} color={C.blue} />
              <View>
                <Txt weight="bold" size={14}>{weather ? `${Math.round(weather.temp)}°C` : '--'}</Txt>
                <Txt size={9} color={C.sub}>{info?.text ?? '…'}</Txt>
              </View>
            </Pressable>
          </View>
        </View>
      </View>

      {/* status strip */}
      <Glass pad={14}>
        <View style={{ flexDirection: 'row', gap: 12 }}>
          <Cell icon="eye-outline" label="Visibilitas" value={weather ? `${(weather.visibility / 1000).toFixed(0)} km` : '—'} color={weather && weather.visibility < 3000 ? C.amber : C.text} />
          <Cell icon="weather-windy" label="Hembusan" value={weather ? `${weather.gust.toFixed(1)} m/s` : '—'} color={wx.level === 'go' ? C.lime : LV[wx.level].color} />
        </View>
        <View style={{ height: 1, backgroundColor: 'rgba(255,255,255,0.07)', marginVertical: 12 }} />
        <View style={{ flexDirection: 'row', gap: 12 }}>
          <Cell icon="arrow-up-bold-box-outline" label="Maks tinggi" value={`${MAX_ALT_REGULATION} m`} color={C.text} />
          <Cell icon="crosshairs-gps" label="GPS" value={locStatus === 'ok' ? 'Aktif' : locStatus === 'denied' ? 'Izin ditolak' : '—'} color={locStatus === 'ok' ? C.lime : C.amber} />
        </View>
        {wx.reasons.map((r, i) => (
          <View key={i} style={{ flexDirection: 'row', gap: 6, marginTop: 12, alignItems: 'center' }}>
            <Icon name="alert-circle-outline" size={14} color={LV[wx.level].color} />
            <Txt size={11} color={LV[wx.level].color} style={{ flex: 1 }}>{r}</Txt>
          </View>
        ))}
      </Glass>

      {/* kartu navigasi */}
      <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={{ gap: 10 }} style={{ marginHorizontal: -18 }}>
        <View style={{ width: 8 }} />
        {quick.map((q) => (
          <Pressable
            key={q.label}
            onPress={() => router.navigate(q.to)}
            style={({ pressed }) => ({
              width: 150, borderRadius: 24, padding: 14, gap: 10, opacity: pressed ? 0.8 : 1,
              backgroundColor: C.card, borderWidth: 1, borderColor: C.border,
            })}>
            <View style={{ width: 40, height: 40, borderRadius: 13, backgroundColor: q.color + '22', alignItems: 'center', justifyContent: 'center' }}>
              <Icon name={q.icon} size={22} color={q.color} />
            </View>
            <View>
              <Txt weight="semi" size={14}>{q.label}</Txt>
              <Txt size={11} color={C.sub} numberOfLines={1}>{q.sub}</Txt>
            </View>
            <View style={{ flexDirection: 'row', alignItems: 'center', gap: 4 }}>
              <Txt size={11} weight="semi" color={q.color}>Buka</Txt>
              <Icon name="arrow-right" size={14} color={q.color} />
            </View>
          </Pressable>
        ))}
        <View style={{ width: 8 }} />
      </ScrollView>

      {/* kru */}
      <SectionTitle title="Kru Penerbangan" />
      <Glass pad={14} style={{ gap: 10 }}>
        <PilotField icon="account-star-outline" label="Pilot 1 · PIC" value={pilot} onCommit={setPilot} />
        <PilotField icon="account-eye-outline" label="Pilot 2 · Observer" value={pilot2} onCommit={setPilot2} />
      </Glass>

      {/* drone */}
      <SectionTitle
        title="Drone"
        right={
          <Pressable onPress={() => setShowDrones((v) => !v)} hitSlop={8}>
            <Txt size={12} weight="semi" color={C.lime}>{showDrones ? 'Tutup' : 'Ganti'}</Txt>
          </Pressable>
        }
      />
      {showDrones && (
        <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={{ gap: 8 }}>
          {DRONES.map((d) => {
            const active = d.id === drone.id;
            return (
              <Pressable
                key={d.id}
                onPress={() => setDroneId(d.id)}
                style={{
                  paddingHorizontal: 14, paddingVertical: 8, borderRadius: 999,
                  backgroundColor: active ? C.lime : 'rgba(255,255,255,0.07)', borderWidth: 1, borderColor: active ? C.lime : C.border,
                }}>
                <Txt size={12} weight="med" color={active ? '#0A1408' : C.sub}>{d.name}</Txt>
              </Pressable>
            );
          })}
        </ScrollView>
      )}
      <Glass>
        <View style={{ flexDirection: 'row', alignItems: 'center', gap: 14 }}>
          <View style={{ width: 60, height: 60, borderRadius: 20, backgroundColor: C.limeDim, alignItems: 'center', justifyContent: 'center' }}>
            <Icon name="quadcopter" size={36} color={C.lime} />
          </View>
          <View style={{ flex: 1, minWidth: 0 }}>
            <Txt weight="bold" size={17} numberOfLines={1}>{drone.name}</Txt>
            <Txt size={11} color={C.sub} numberOfLines={1}>{drone.sensorLabel} · {drone.imgW}×{drone.imgH}px · {drone.weightG} g</Txt>
          </View>
        </View>
        <View style={{ flexDirection: 'row', marginTop: 14, gap: 12 }}>
          <Stat label="Terbang" value={drone.flightMin} unit="mnt" icon="timer-outline" />
          <Stat label="Maks angin" value={drone.maxWind} unit="m/s" icon="weather-windy" />
          <Stat label="Kecepatan" value={drone.maxSpeed} unit="m/s" icon="speedometer" />
        </View>
      </Glass>

      {/* statistik */}
      <SectionTitle title="Ringkasan" />
      <Glass>
        <View style={{ gap: 14 }}>
          <View style={{ flexDirection: 'row', gap: 12 }}>
            <Stat label="Misi" value={missions.length} icon="map-marker-path" />
            <Stat label="Penerbangan" value={flights.length} icon="airplane" color={C.teal} />
          </View>
          <View style={{ flexDirection: 'row', gap: 12 }}>
            <Stat label="Selesai" value={done} icon="check-circle-outline" color={C.blue} />
            <Stat label="Total area" value={totalHa.toFixed(1)} unit="ha" icon="texture-box" color={C.amber} />
          </View>
        </View>
        {bars.length > 0 && (
          <View style={{ marginTop: 16 }}>
            <Txt size={11} color={C.sub} style={{ marginBottom: 8 }}>Luas area per misi (terbaru →)</Txt>
            <View style={{ flexDirection: 'row', alignItems: 'flex-end', gap: 8, height: 70 }}>
              {bars.map((m) => (
                <View
                  key={m.id}
                  style={{ flex: 1, height: Math.max(6, ((m.stats?.areaHa ?? 0) / maxHa) * 56), borderRadius: 8, backgroundColor: C.lime, opacity: 0.85 }}
                />
              ))}
            </View>
          </View>
        )}
      </Glass>

      {/* misi terbaru */}
      <SectionTitle title="Misi Terbaru" />
      {missions.length === 0 ? (
        <Glass><Txt size={13} color={C.sub}>Belum ada misi. Buka tab Plan, gambar area, lalu simpan.</Txt></Glass>
      ) : (
        missions.slice(0, 3).map((m) => (
          <Pressable key={m.id} onPress={() => { openMission(m); router.navigate('/plan'); }}>
            <Glass pad={14} style={{ flexDirection: 'row', alignItems: 'center', gap: 12 }}>
              <View style={{ width: 42, height: 42, borderRadius: 14, backgroundColor: C.limeDim, alignItems: 'center', justifyContent: 'center' }}>
                <Icon name="vector-polygon" size={22} color={C.lime} />
              </View>
              <View style={{ flex: 1, minWidth: 0 }}>
                <Txt weight="semi" size={14} numberOfLines={1}>{m.name}</Txt>
                <Txt size={11} color={C.sub} numberOfLines={1}>
                  {m.stats?.areaHa?.toFixed(2)} ha · {m.stats?.photos} foto · {fmtTime(m.stats?.timeSec ?? 0)}
                </Txt>
              </View>
              <Icon name="chevron-right" size={20} color={C.mute} />
            </Glass>
          </Pressable>
        ))
      )}
      {/* akun */}
      <SectionTitle title="Akun" />
      <Glass pad={14} style={{ gap: 14 }}>
        <View style={{ flexDirection: 'row', alignItems: 'center', gap: 12 }}>
          <View style={{ width: 46, height: 46, borderRadius: 23, backgroundColor: C.limeDim, alignItems: 'center', justifyContent: 'center' }}>
            <Txt weight="display" size={17} color={C.lime}>{(displayName || user?.email || '?').trim().charAt(0).toUpperCase()}</Txt>
          </View>
          <View style={{ flex: 1, minWidth: 0 }}>
            <Txt weight="semi" size={15} numberOfLines={1}>{displayName || 'Pilot'}</Txt>
            <Txt size={12} color={C.sub} numberOfLines={1}>{user?.email}</Txt>
          </View>
        </View>
        <Btn
          label="Keluar" icon="logout" variant="danger" small
          onPress={() =>
            Alert.alert('Keluar dari akun?', 'Data misi dan log tetap tersimpan di akunmu.', [
              { text: 'Batal', style: 'cancel' },
              { text: 'Keluar', style: 'destructive', onPress: () => logout() },
            ])
          }
        />
      </Glass>

    </Screen>
  );
}

function Cell({ icon, label, value, color }: { icon: IconName; label: string; value: string; color: string }) {
  return (
    <View style={{ flex: 1, minWidth: 0, flexDirection: 'row', alignItems: 'center', gap: 10 }}>
      <View style={{ width: 34, height: 34, borderRadius: 11, backgroundColor: 'rgba(255,255,255,0.06)', alignItems: 'center', justifyContent: 'center' }}>
        <Icon name={icon} size={18} color={color} />
      </View>
      <View style={{ flex: 1, minWidth: 0 }}>
        <Txt size={10} color={C.sub} numberOfLines={1}>{label}</Txt>
        <Txt size={13} weight="semi" color={color} numberOfLines={1}>{value}</Txt>
      </View>
    </View>
  );
}

function PilotField({
  icon, label, value, onCommit,
}: { icon: IconName; label: string; value: string; onCommit: (v: string) => void }) {
  const [draft, setDraft] = useState<string | null>(null);
  return (
    <View
      style={{
        flexDirection: 'row', alignItems: 'center', gap: 12, backgroundColor: 'rgba(255,255,255,0.05)',
        borderRadius: 16, paddingHorizontal: 12, paddingVertical: 8, borderWidth: 1, borderColor: C.border,
      }}>
      <Icon name={icon} size={22} color={C.lime} />
      <View style={{ flex: 1 }}>
        <Txt size={10} color={C.sub}>{label}</Txt>
        <TextInput
          value={draft ?? value}
          onChangeText={setDraft}
          onEndEditing={() => {
            if (draft !== null) onCommit(draft.trim());
            setDraft(null);
          }}
          placeholder="Nama lengkap"
          placeholderTextColor={C.mute}
          style={{ color: C.text, fontFamily: F.med, fontSize: 14, padding: 0 }}
        />
      </View>
    </View>
  );
}

/** ornamen hero — ukuran piksel dari onLayout supaya tidak ke-crop */
function HeroArt({ w, h }: { w: number; h: number }) {
  const lines = [];
  for (let i = 0; i <= w; i += 24) lines.push(<Line key={`v${i}`} x1={i} y1={0} x2={i} y2={h} stroke="rgba(255,255,255,0.04)" strokeWidth={1} />);
  for (let i = 0; i <= h; i += 24) lines.push(<Line key={`h${i}`} x1={0} y1={i} x2={w} y2={i} stroke="rgba(255,255,255,0.04)" strokeWidth={1} />);

  const x0 = w * 0.6;
  const x1 = w - 24;
  const y = 34;
  const r = 12;
  const path = `M${x0} ${y}H${x1 - r}A${r} ${r} 0 0 1 ${x1 - r} ${y + 2 * r}H${x0 + r}A${r} ${r} 0 0 0 ${x0 + r} ${y + 4 * r}H${x1 - r}`;

  const cx = w - 66;
  const cy = h * 0.55;
  const d = 22;
  const rot: [number, number][] = [[cx - d, cy - d], [cx + d, cy - d], [cx - d, cy + d], [cx + d, cy + d]];

  return (
    <Svg width={w} height={h} style={{ position: 'absolute', top: 0, left: 0 }}>
      <Defs>
        <RadialGradient id="glow" gradientUnits="userSpaceOnUse" cx={w * 0.8} cy={h * 0.3} r={w * 0.65}>
          <Stop offset="0" stopColor={C.lime} stopOpacity={0.16} />
          <Stop offset="1" stopColor={C.lime} stopOpacity={0} />
        </RadialGradient>
      </Defs>
      <Rect x={0} y={0} width={w} height={h} fill="url(#glow)" />
      {lines}
      <Path d={path} stroke={C.lime} strokeOpacity={0.5} strokeWidth={1.5} strokeDasharray="5 5" strokeLinecap="round" fill="none" />
      <Circle cx={x0} cy={y} r={4} fill={C.lime} />
      <Path d={`M${rot[0][0]} ${rot[0][1]}L${rot[3][0]} ${rot[3][1]}M${rot[1][0]} ${rot[1][1]}L${rot[2][0]} ${rot[2][1]}`} stroke={C.text} strokeOpacity={0.3} strokeWidth={3} strokeLinecap="round" />
      {rot.map(([x, yy], i) => (
        <Circle key={i} cx={x} cy={yy} r={12} stroke={C.lime} strokeOpacity={0.4} strokeWidth={2} fill="none" />
      ))}
      <Rect x={cx - 9} y={cy - 9} width={18} height={18} rx={6} fill={C.lime} fillOpacity={0.55} />
    </Svg>
  );
}

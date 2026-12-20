import { useRouter } from 'expo-router';
import { useState } from 'react';
import { Pressable, ScrollView, TextInput, View } from 'react-native';

import { LogoMark, Wordmark } from '@/components/sky/Logo';
import {
  Badge, Glass, Header, Icon, Screen, SectionTitle, Stat, Txt, type IconName,
} from '@/components/sky/ui';
import { C, DRONES } from '@/constants/sky';
import { assessWeather, useApp, weatherInfo, type MissionRecord } from '@/lib/app-context';
import { PATH, useCollection } from '@/lib/firebase';
import { fmtTime } from '@/lib/flightplan';
import type { FlightRecord } from '@/lib/flight-types';

const LV = {
  go: { label: 'AMAN TERBANG', color: C.lime },
  caution: { label: 'WASPADA', color: C.amber },
  nogo: { label: 'JANGAN TERBANG', color: C.red },
} as const;

export default function HomeScreen() {
  const router = useRouter();
  const { drone, setDroneId, pilot, setPilot, weather, weatherLoading, refreshWeather, openMission } = useApp();
  const { items: missions } = useCollection<MissionRecord>(PATH.missions);
  const { items: flights } = useCollection<FlightRecord>(PATH.flights);
  const [pilotDraft, setPilotDraft] = useState<string | null>(null);

  const wx = assessWeather(weather, drone);
  const info = weather ? weatherInfo(weather.code) : null;
  const totalHa = missions.reduce((s, m) => s + (m.stats?.areaHa ?? 0), 0);
  const done = flights.filter((f) => f.status === 'completed').length;
  const bars = missions.slice(0, 7).reverse();
  const maxHa = Math.max(0.01, ...bars.map((m) => m.stats?.areaHa ?? 0));

  const actions: { label: string; icon: IconName; to: '/plan' | '/preflight' | '/postflight'; color: string }[] = [
    { label: 'Rencana\nBaru', icon: 'map-marker-path', to: '/plan', color: C.lime },
    { label: 'Pre-\nFlight', icon: 'airplane-takeoff', to: '/preflight', color: C.teal },
    { label: 'Post-\nFlight', icon: 'airplane-landing', to: '/postflight', color: C.blue },
  ];

  return (
    <Screen>
      <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' }}>
        <View style={{ flexDirection: 'row', alignItems: 'center', gap: 10 }}>
          <LogoMark size={38} />
          <Wordmark size={22} />
        </View>
        <Badge label={weatherLoading ? 'Memuat…' : wx ? LV[wx.level].label : ''} color={LV[wx.level].color} />
      </View>

      <Header
        title={`Halo${pilot ? `, ${pilot}` : ''} 👋`}
        subtitle="Siap merencanakan misi pemetaan hari ini?"
      />

      {/* pilot */}
      <Glass pad={12} style={{ flexDirection: 'row', alignItems: 'center', gap: 10 }}>
        <Icon name="account-circle-outline" size={22} color={C.lime} />
        <TextInput
          value={pilotDraft ?? pilot}
          onChangeText={setPilotDraft}
          onEndEditing={() => { if (pilotDraft !== null) setPilot(pilotDraft.trim()); setPilotDraft(null); }}
          placeholder="Nama pilot (tersimpan di Firebase)"
          placeholderTextColor={C.mute}
          style={{ flex: 1, color: C.text, fontFamily: 'Poppins_500Medium', fontSize: 14, padding: 0 }}
        />
      </Glass>

      {/* drone terpilih */}
      <View>
        <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={{ gap: 8, paddingBottom: 10 }}>
          {DRONES.map((d) => {
            const active = d.id === drone.id;
            return (
              <Pressable
                key={d.id}
                onPress={() => setDroneId(d.id)}
                style={{
                  paddingHorizontal: 14, paddingVertical: 8, borderRadius: 999,
                  backgroundColor: active ? C.lime : 'rgba(255,255,255,0.07)',
                  borderWidth: 1, borderColor: active ? C.lime : C.border,
                }}>
                <Txt size={12} weight="med" color={active ? '#0A1408' : C.sub}>{d.name}</Txt>
              </Pressable>
            );
          })}
        </ScrollView>
        <Glass>
          <View style={{ flexDirection: 'row', alignItems: 'center', gap: 14 }}>
            <View style={{ width: 70, height: 70, borderRadius: 22, backgroundColor: C.limeDim, alignItems: 'center', justifyContent: 'center' }}>
              <Icon name="quadcopter" size={42} color={C.lime} />
            </View>
            <View style={{ flex: 1 }}>
              <Txt size={11} color={C.sub}>Drone aktif</Txt>
              <Txt weight="bold" size={19}>{drone.name}</Txt>
              <Txt size={12} color={C.sub}>{drone.sensorLabel} · {drone.imgW}×{drone.imgH}px · {drone.weightG} g</Txt>
            </View>
          </View>
          <View style={{ flexDirection: 'row', marginTop: 14, gap: 8 }}>
            <Stat label="Terbang" value={drone.flightMin} unit="mnt" icon="timer-outline" />
            <Stat label="Maks angin" value={drone.maxWind} unit="m/s" icon="weather-windy" />
            <Stat label="Kecepatan" value={drone.maxSpeed} unit="m/s" icon="speedometer" />
          </View>
        </Glass>
      </View>

      {/* cuaca */}
      <Glass>
        <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' }}>
          <View style={{ flexDirection: 'row', alignItems: 'center', gap: 12 }}>
            <Icon name={(info?.icon ?? 'weather-cloudy') as IconName} size={44} color={C.blue} />
            <View>
              <Txt weight="bold" size={30}>{weather ? `${Math.round(weather.temp)}°C` : '--'}</Txt>
              <Txt size={12} color={C.sub}>{info?.text ?? 'Memuat cuaca…'}</Txt>
            </View>
          </View>
          <Pressable onPress={refreshWeather} hitSlop={10}>
            <Icon name="refresh" size={22} color={C.sub} />
          </Pressable>
        </View>
        <View style={{ flexDirection: 'row', marginTop: 14, gap: 8 }}>
          <Stat label="Angin" value={weather ? weather.wind.toFixed(1) : '-'} unit="m/s" icon="weather-windy" color={C.blue} />
          <Stat label="Hembusan" value={weather ? weather.gust.toFixed(1) : '-'} unit="m/s" icon="weather-windy-variant" color={C.blue} />
          <Stat label="Hujan" value={weather ? weather.precip.toFixed(1) : '-'} unit="mm" icon="weather-rainy" color={C.blue} />
        </View>
        {wx.reasons.map((r, i) => (
          <View key={i} style={{ flexDirection: 'row', gap: 6, marginTop: 10, alignItems: 'center' }}>
            <Icon name="alert-circle-outline" size={14} color={LV[wx.level].color} />
            <Txt size={11} color={LV[wx.level].color}>{r}</Txt>
          </View>
        ))}
      </Glass>

      {/* aksi cepat */}
      <View style={{ flexDirection: 'row', gap: 10 }}>
        {actions.map((a) => (
          <Pressable
            key={a.to}
            onPress={() => router.navigate(a.to)}
            style={({ pressed }) => ({
              flex: 1, borderRadius: 22, padding: 14, gap: 12, opacity: pressed ? 0.75 : 1,
              backgroundColor: C.card, borderWidth: 1, borderColor: C.border,
            })}>
            <View style={{ width: 38, height: 38, borderRadius: 12, backgroundColor: a.color + '22', alignItems: 'center', justifyContent: 'center' }}>
              <Icon name={a.icon} size={22} color={a.color} />
            </View>
            <Txt size={13} weight="semi">{a.label}</Txt>
          </Pressable>
        ))}
      </View>

      {/* statistik */}
      <Glass>
        <View style={{ flexDirection: 'row', gap: 8 }}>
          <Stat label="Misi" value={missions.length} icon="map-marker-path" />
          <Stat label="Penerbangan" value={flights.length} icon="airplane" color={C.teal} />
          <Stat label="Selesai" value={done} icon="check-circle-outline" color={C.blue} />
          <Stat label="Total area" value={totalHa.toFixed(1)} unit="ha" icon="texture-box" color={C.amber} />
        </View>
        {bars.length > 0 && (
          <View style={{ marginTop: 16 }}>
            <Txt size={11} color={C.sub} style={{ marginBottom: 8 }}>Luas area per misi (terbaru →)</Txt>
            <View style={{ flexDirection: 'row', alignItems: 'flex-end', gap: 8, height: 70 }}>
              {bars.map((m) => (
                <View key={m.id} style={{ flex: 1, alignItems: 'center', gap: 4 }}>
                  <View
                    style={{
                      width: '100%', height: Math.max(6, ((m.stats?.areaHa ?? 0) / maxHa) * 56),
                      borderRadius: 8, backgroundColor: C.lime, opacity: 0.85,
                    }}
                  />
                </View>
              ))}
            </View>
          </View>
        )}
      </Glass>

      {/* misi terbaru */}
      <SectionTitle title="Misi Terbaru" />
      {missions.length === 0 ? (
        <Glass><Txt size={13} color={C.sub}>Belum ada misi. Buka tab Plann, gambar area, lalu simpan.</Txt></Glass>
      ) : (
        missions.slice(0, 3).map((m) => (
          <Pressable
            key={m.id}
            onPress={() => { openMission(m); router.navigate('/plan'); }}>
            <Glass pad={14} style={{ flexDirection: 'row', alignItems: 'center', gap: 12 }}>
              <View style={{ width: 42, height: 42, borderRadius: 14, backgroundColor: C.limeDim, alignItems: 'center', justifyContent: 'center' }}>
                <Icon name="vector-polygon" size={22} color={C.lime} />
              </View>
              <View style={{ flex: 1 }}>
                <Txt weight="semi" size={14} numberOfLines={1}>{m.name}</Txt>
                <Txt size={11} color={C.sub}>
                  {m.stats?.areaHa?.toFixed(2)} ha · {m.stats?.photos} foto · {fmtTime(m.stats?.timeSec ?? 0)}
                </Txt>
              </View>
              <Icon name="chevron-right" size={20} color={C.mute} />
            </Glass>
          </Pressable>
        ))
      )}
    </Screen>
  );
}

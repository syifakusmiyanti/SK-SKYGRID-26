import { useRouter } from 'expo-router';
import { useState } from 'react';
import { ActivityIndicator, Alert, Pressable, View } from 'react-native';

import {
  Badge, Btn, Chip, Glass, Header, Icon, Screen, Stat, Txt, type IconName,
} from '@/components/sky/ui';
import { C } from '@/constants/sky';
import { useApp, type MissionRecord } from '@/lib/app-context';
import { deleteRecord, PATH, useCollection } from '@/lib/firebase';
import { fmtTime } from '@/lib/flightplan';
import type { FlightRecord } from '@/lib/flight-types';

const STATUS: Record<FlightRecord['status'], { label: string; color: string }> = {
  pre_ok: { label: 'MENUNGGU POST-FLIGHT', color: C.amber },
  pre_nogo: { label: 'NO-GO', color: C.red },
  completed: { label: 'SELESAI', color: C.lime },
};

const fmtDate = (t: number) =>
  new Date(t).toLocaleString('id-ID', { day: '2-digit', month: 'short', year: 'numeric', hour: '2-digit', minute: '2-digit' });

export default function LogsScreen() {
  const router = useRouter();
  const { openMission } = useApp();
  const [tab, setTab] = useState<'missions' | 'flights'>('missions');
  const [openId, setOpenId] = useState<string | null>(null);
  const { items: missions, loading: lm } = useCollection<MissionRecord>(PATH.missions);
  const { items: flights, loading: lf } = useCollection<FlightRecord>(PATH.flights);

  const confirmDelete = (path: string, id: string, what: string) =>
    Alert.alert(`Hapus ${what}`, 'Data di Firebase akan dihapus permanen.', [
      { text: 'Batal', style: 'cancel' },
      { text: 'Hapus', style: 'destructive', onPress: () => deleteRecord(path, id) },
    ]);

  const loading = tab === 'missions' ? lm : lf;

  return (
    <Screen>
      <Header title="Logs" subtitle="Riwayat misi & penerbangan (Firebase)" />
      <View style={{ flexDirection: 'row', gap: 8 }}>
        <Chip label={`Misi (${missions.length})`} icon="map-marker-path" active={tab === 'missions'} onPress={() => setTab('missions')} />
        <Chip label={`Penerbangan (${flights.length})`} icon="airplane" active={tab === 'flights'} onPress={() => setTab('flights')} />
      </View>

      {loading && <ActivityIndicator color={C.lime} style={{ marginTop: 30 }} />}

      {!loading && tab === 'missions' && missions.length === 0 && <Empty icon="map-marker-off-outline" text="Belum ada misi tersimpan." />}
      {!loading && tab === 'flights' && flights.length === 0 && <Empty icon="airplane-off" text="Belum ada log penerbangan." />}

      {tab === 'missions' &&
        missions.map((m) => (
          <Glass key={m.id}>
            <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'flex-start' }}>
              <View style={{ flex: 1 }}>
                <Txt weight="semi" size={16} numberOfLines={1}>{m.name}</Txt>
                <Txt size={11} color={C.sub}>{m.droneName} · {fmtDate(m.updatedAt ?? m.createdAt)}</Txt>
              </View>
              <Pressable hitSlop={10} onPress={() => confirmDelete(PATH.missions, m.id, 'misi')}>
                <Icon name="trash-can-outline" size={20} color={C.mute} />
              </Pressable>
            </View>
            <View style={{ flexDirection: 'row', gap: 8, marginTop: 12 }}>
              <Stat label="Area" value={m.stats?.areaHa?.toFixed(2)} unit="ha" icon="texture-box" />
              <Stat label="Foto" value={m.stats?.photos} icon="camera-burst" color={C.teal} />
              <Stat label="Waktu" value={fmtTime(m.stats?.timeSec ?? 0)} icon="timer-outline" color={C.blue} />
            </View>
            <View style={{ flexDirection: 'row', gap: 8, marginTop: 12 }}>
              <Txt size={11} color={C.sub} style={{ flex: 1, alignSelf: 'center' }}>
                {m.params?.altitude} m · GSD {m.stats?.gsdCm} cm/px · overlap {m.params?.frontOverlap}/{m.params?.sideOverlap}%
              </Txt>
              <Btn
                label="Buka di Plan" icon="map-search-outline" small
                onPress={() => { openMission(m); router.navigate('/plan'); }}
              />
            </View>
          </Glass>
        ))}

      {tab === 'flights' &&
        flights.map((f) => {
          const st = STATUS[f.status];
          const expanded = openId === f.id;
          return (
            <Pressable key={f.id} onPress={() => setOpenId(expanded ? null : f.id)}>
              <Glass>
                <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'flex-start', gap: 8 }}>
                  <View style={{ flex: 1 }}>
                    <Txt weight="semi" size={16} numberOfLines={1}>{f.missionName}</Txt>
                    <Txt size={11} color={C.sub}>{f.droneName} · {f.pilot} · {fmtDate(f.createdAt)}</Txt>
                  </View>
                  <Badge label={st.label} color={st.color} />
                </View>

                <View style={{ flexDirection: 'row', gap: 8, marginTop: 12 }}>
                  <Stat label="Pre-flight" value={f.pre ? `${f.pre.score}%` : '—'} icon="airplane-takeoff" color={C.teal} />
                  <Stat label="Post-flight" value={f.post ? `${f.post.score}%` : '—'} icon="airplane-landing" color={C.blue} />
                  <Stat label="Coverage" value={f.post?.coveragePct !== undefined ? `${f.post.coveragePct}%` : '—'} icon="map-check-outline" />
                </View>

                {expanded && (
                  <View style={{ marginTop: 14, gap: 8 }}>
                    {f.pre?.weather && (
                      <Txt size={12} color={C.sub}>
                        Cuaca: {Math.round(f.pre.weather.temp)}°C · angin {f.pre.weather.wind.toFixed(1)} m/s · gust {f.pre.weather.gust.toFixed(1)} m/s
                      </Txt>
                    )}
                    {f.pre?.readings && (
                      <Txt size={12} color={C.sub}>
                        Pre: drone {f.pre.readings.batteryPct ?? '-'}% · remote {f.pre.readings.remotePct ?? '-'}% · {f.pre.readings.satellites ?? '-'} sat · SD {f.pre.readings.sdFreeGb ?? '-'} GB
                      </Txt>
                    )}
                    {f.post?.readings && (
                      <Txt size={12} color={C.sub}>
                        Post: {f.post.readings.durationMin ?? '-'} mnt · {f.post.readings.distanceKm ?? '-'} km · maks {f.post.readings.maxAlt ?? '-'} m · {f.post.readings.photos ?? '-'} foto · sisa {f.post.readings.batteryLeft ?? '-'}%
                      </Txt>
                    )}
                    {f.post && f.post.rating > 0 && (
                      <View style={{ flexDirection: 'row', gap: 2 }}>
                        {[1, 2, 3, 4, 5].map((n) => (
                          <Icon key={n} name={n <= f.post!.rating ? 'star' : 'star-outline'} size={16} color={C.amber} />
                        ))}
                      </View>
                    )}
                    {[...(f.pre?.notes ? [`Pre: ${f.pre.notes}`] : []), ...(f.post?.notes ? [`Post: ${f.post.notes}`] : [])].map((n, i) => (
                      <Txt key={i} size={12}>{n}</Txt>
                    ))}
                    <Btn label="Hapus log" icon="trash-can-outline" variant="danger" small onPress={() => confirmDelete(PATH.flights, f.id, 'log penerbangan')} />
                  </View>
                )}
                <View style={{ alignItems: 'center', marginTop: 6 }}>
                  <Icon name={expanded ? 'chevron-up' : 'chevron-down'} size={18} color={C.mute} />
                </View>
              </Glass>
            </Pressable>
          );
        })}
    </Screen>
  );
}

function Empty({ icon, text }: { icon: IconName; text: string }) {
  return (
    <Glass style={{ alignItems: 'center', gap: 10, paddingVertical: 30 }}>
      <Icon name={icon} size={38} color={C.mute} />
      <Txt size={13} color={C.sub}>{text}</Txt>
    </Glass>
  );
}

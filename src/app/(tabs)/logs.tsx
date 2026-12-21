import { useRouter } from 'expo-router';
import { useMemo, useState } from 'react';
import { ActivityIndicator, Alert, Pressable, ScrollView, View } from 'react-native';

import {
  Badge, Btn, Chip, Glass, Header, Icon, Stat, Txt, Screen, useToast, type IconName,
} from '@/components/sky/ui';
import { FlightEditSheet, MissionEditSheet } from '@/components/sky/EditSheets';
import { C } from '@/constants/sky';
import { useApp, type MissionRecord } from '@/lib/app-context';
import { evaluate, POST_GROUPS, PRE_GROUPS, type Verdict } from '@/lib/checklists';
import { kmlFromMission, shareKML } from '@/lib/export';
import { useAuth } from '@/lib/auth-context';
import { deleteRecord, PATH, useCollection } from '@/lib/firebase';
import { buildReportHTML, reportName, sharePDF } from '@/lib/report';
import { fmtTime } from '@/lib/flightplan';
import type { FlightRecord } from '@/lib/flight-types';

type Filter = 'all' | 'wait' | 'done' | 'nogo';

const VCOLOR: Record<Verdict, string> = { PASS: C.lime, CAUTION: C.amber, FAIL: C.red, INCOMPLETE: C.sub };
const STATUS: Record<FlightRecord['status'], { label: string; color: string }> = {
  pre_ok: { label: 'Menunggu post-flight', color: C.amber },
  pre_nogo: { label: 'NO-GO', color: C.red },
  completed: { label: 'Selesai', color: C.lime },
};

const fmtTimeOnly = (t: number) => new Date(t).toLocaleTimeString('id-ID', { hour: '2-digit', minute: '2-digit' });
function dayLabel(t: number) {
  const d = new Date(t);
  const today = new Date();
  const yest = new Date(Date.now() - 86400000);
  if (d.toDateString() === today.toDateString()) return 'Hari ini';
  if (d.toDateString() === yest.toDateString()) return 'Kemarin';
  return d.toLocaleDateString('id-ID', { weekday: 'long', day: 'numeric', month: 'long', year: 'numeric' });
}

export default function LogsScreen() {
  const router = useRouter();
  const { openMission } = useApp();
  const [tab, setTab] = useState<'flights' | 'missions'>('flights');
  const [filter, setFilter] = useState<Filter>('all');
  const [openId, setOpenId] = useState<string | null>(null);
  const { items: missions, loading: lm } = useCollection<MissionRecord>(PATH.missions);
  const { items: flights, loading: lf } = useCollection<FlightRecord>(PATH.flights);
  const { show, node } = useToast();
  const { displayName } = useAuth();
  const [editM, setEditM] = useState<(MissionRecord & { id: string }) | null>(null);
  const [editF, setEditF] = useState<(FlightRecord & { id: string }) | null>(null);

  const exportPDF = async (f: FlightRecord) => {
    try {
      const mission = missions.find((m) => m.id === f.missionId) ?? null;
      const r = await sharePDF(buildReportHTML(f, mission, displayName), reportName(f));
      if (r === 'unavailable') show('Fitur share tidak tersedia di perangkat ini', C.amber);
    } catch {
      show('Gagal membuat PDF', C.red);
    }
  };

  const exportMission = async (m: MissionRecord | undefined) => {
    if (!m) return show('Misi untuk log ini sudah dihapus', C.amber);
    const kml = kmlFromMission(m);
    if (!kml) return show('Jalur tidak bisa dibuat dari area ini', C.amber);
    try {
      const r = await shareKML(m.name, kml);
      if (r === 'unavailable') show('Fitur share tidak tersedia di perangkat ini', C.amber);
      else if (r === 'saved') show('File .kml terunduh ✓');
    } catch {
      show('Gagal membuat file KML', C.red);
    }
  };

  const confirmDelete = (path: string, id: string, what: string) =>
    Alert.alert(`Hapus ${what}`, 'Data di Firebase akan dihapus permanen.', [
      { text: 'Batal', style: 'cancel' },
      { text: 'Hapus', style: 'destructive', onPress: () => deleteRecord(path, id) },
    ]);

  const counts = {
    all: flights.length,
    wait: flights.filter((f) => f.status === 'pre_ok').length,
    done: flights.filter((f) => f.status === 'completed').length,
    nogo: flights.filter((f) => f.status === 'pre_nogo').length,
  };

  const grouped = useMemo(() => {
    const list = flights.filter((f) =>
      filter === 'all' ? true : filter === 'wait' ? f.status === 'pre_ok' : filter === 'done' ? f.status === 'completed' : f.status === 'pre_nogo',
    );
    const map = new Map<string, FlightRecord[]>();
    list.forEach((f) => {
      const k = dayLabel(f.createdAt);
      map.set(k, [...(map.get(k) ?? []), f]);
    });
    return [...map.entries()];
  }, [flights, filter]);

  const loading = tab === 'missions' ? lm : lf;

  return (
    <View style={{ flex: 1 }}>
    <Screen>
      <Header title="Logs" subtitle="Riwayat penerbangan & misi" />

      {/* ringkasan */}
      <Glass pad={14} style={{ flexDirection: 'row', gap: 12 }}>
        <Stat label="Penerbangan" value={counts.all} icon="airplane" color={C.teal} />
        <Stat label="Selesai" value={counts.done} icon="check-circle-outline" color={C.lime} />
        <Stat label="Menunggu" value={counts.wait} icon="timer-sand" color={C.amber} />
      </Glass>

      <View style={{ flexDirection: 'row', gap: 8 }}>
        <Chip label="Penerbangan" icon="airplane" active={tab === 'flights'} onPress={() => setTab('flights')} />
        <Chip label={`Misi (${missions.length})`} icon="map-marker-path" active={tab === 'missions'} onPress={() => setTab('missions')} />
      </View>

      {tab === 'flights' && (
        <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={{ gap: 8 }}>
          <Chip label={`Semua ${counts.all}`} active={filter === 'all'} onPress={() => setFilter('all')} />
          <Chip label={`Menunggu ${counts.wait}`} color={C.amber} active={filter === 'wait'} onPress={() => setFilter('wait')} />
          <Chip label={`Selesai ${counts.done}`} active={filter === 'done'} onPress={() => setFilter('done')} />
          <Chip label={`NO-GO ${counts.nogo}`} color={C.red} active={filter === 'nogo'} onPress={() => setFilter('nogo')} />
        </ScrollView>
      )}

      {loading && <ActivityIndicator color={C.lime} style={{ marginTop: 30 }} />}
      {!loading && tab === 'flights' && grouped.length === 0 && <Empty icon="airplane-off" text="Belum ada log penerbangan di filter ini." />}
      {!loading && tab === 'missions' && missions.length === 0 && <Empty icon="map-marker-off-outline" text="Belum ada misi tersimpan." />}

      {/* ── penerbangan, dikelompokkan per hari ── */}
      {tab === 'flights' &&
        grouped.map(([day, list]) => (
          <View key={day} style={{ gap: 10 }}>
            <Txt size={12} weight="semi" color={C.sub} style={{ letterSpacing: 0.5, marginTop: 4 }}>{day.toUpperCase()}</Txt>
            {list.map((f) => (
              <FlightCard
                key={f.id}
                f={f}
                expanded={openId === f.id}
                onToggle={() => setOpenId(openId === f.id ? null : f.id)}
                onDelete={() => confirmDelete(PATH.flights, f.id, 'log penerbangan')}
                onContinue={() => router.navigate('/postflight')}
                onEdit={() => setEditF(f)}
                onPDF={() => exportPDF(f)}
                onKML={() => exportMission(missions.find((m) => m.id === f.missionId))}
                hasMission={missions.some((m) => m.id === f.missionId)}
              />
            ))}
          </View>
        ))}

      {/* ── misi ── */}
      {tab === 'missions' &&
        missions.map((m) => {
          const n = flights.filter((f) => f.missionId === m.id).length;
          return (
            <Glass key={m.id}>
              <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'flex-start', gap: 8 }}>
                <View style={{ flex: 1, minWidth: 0 }}>
                  <Txt weight="semi" size={16} numberOfLines={1}>{m.name}</Txt>
                  <Txt size={11} color={C.sub} numberOfLines={1}>{m.droneName} · {n} penerbangan</Txt>
                </View>
                <Pressable hitSlop={10} onPress={() => confirmDelete(PATH.missions, m.id, 'misi')}>
                  <Icon name="trash-can-outline" size={20} color={C.red} />
                </Pressable>
              </View>
              <View style={{ flexDirection: 'row', gap: 12, marginTop: 12 }}>
                <Stat label="Area" value={m.stats?.areaHa?.toFixed(2)} unit="ha" icon="texture-box" />
                <Stat label="Foto" value={m.stats?.photos} icon="camera-burst" color={C.teal} />
                <Stat label="Waktu" value={fmtTime(m.stats?.timeSec ?? 0)} icon="timer-outline" color={C.blue} />
              </View>
              <Txt size={11} color={C.sub} style={{ marginTop: 10 }}>
                {m.params?.altitude} m · GSD {m.stats?.gsdCm} cm/px · overlap {m.params?.frontOverlap}/{m.params?.sideOverlap}%
              </Txt>
              {m.note ? <Txt size={12} color={C.sub} style={{ marginTop: 8, fontStyle: 'italic' }}>“{m.note}”</Txt> : null}
              <View style={{ flexDirection: 'row', gap: 8, marginTop: 12 }}>
                <Btn label="Buka" icon="map-search-outline" small style={{ flex: 1 }} onPress={() => { openMission(m); router.navigate('/plan'); }} />
                <Btn label="KML" icon="file-export-outline" small variant="ghost" style={{ flex: 1 }} onPress={() => exportMission(m)} />
                <Btn label="Edit" icon="pencil-outline" small variant="ghost" style={{ flex: 1 }} onPress={() => setEditM(m)} />
              </View>
            </Glass>
          );
        })}
    </Screen>
    {node}

    {editM && <MissionEditSheet key={editM.id} mission={editM} onClose={() => setEditM(null)} onDone={(m, ok) => show(m, ok ? C.lime : C.red)} />}
    {editF && <FlightEditSheet key={editF.id} flight={editF} onClose={() => setEditF(null)} onDone={(m, ok) => show(m, ok ? C.lime : C.red)} />}
    </View>
  );
}

/* ───────── kartu penerbangan dengan timeline ───────── */
function FlightCard({
  f, expanded, onToggle, onDelete, onContinue, onEdit, onKML, onPDF, hasMission,
}: {
  f: FlightRecord; expanded: boolean; onToggle: () => void; onDelete: () => void; onContinue: () => void;
  onEdit: () => void; onKML: () => void; onPDF: () => void; hasMission: boolean;
}) {
  const st = STATUS[f.status];
  const preEv = f.pre ? evaluate(PRE_GROUPS, f.pre.answers ?? {}) : null;
  const postEv = f.post ? evaluate(POST_GROUPS, f.post.answers ?? {}) : null;
  const nogo = f.status === 'pre_nogo';
  const flew = !!f.post;

  return (
    <Pressable onPress={onToggle}>
      <Glass pad={14} style={{ borderColor: st.color + '44' }}>
        <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'flex-start', gap: 8 }}>
          <View style={{ flex: 1, minWidth: 0 }}>
            <Txt weight="semi" size={15} numberOfLines={1}>{f.missionName}</Txt>
            <Txt size={11} color={C.sub} numberOfLines={1}>{fmtTimeOnly(f.createdAt)} · {f.droneName}</Txt>
            <Txt size={11} color={C.sub} numberOfLines={1}>PIC {f.pilot || '—'}{f.pilot2 ? ` · Obs ${f.pilot2}` : ''}</Txt>
          </View>
          <Badge label={st.label} color={st.color} />
        </View>

        {/* timeline: Pre → Terbang → Post */}
        <View style={{ flexDirection: 'row', alignItems: 'flex-start', marginTop: 16 }}>
          <Node
            icon="airplane-takeoff" label="Pre-Flight"
            sub={f.pre ? `${f.pre.score}% · ${f.pre.verdict === 'FAIL' ? 'NO-GO' : 'GO'}` : '-'}
            color={f.pre ? VCOLOR[f.pre.verdict] : C.mute} filled={!!f.pre}
          />
          <Line active={!nogo} />
          <Node
            icon="quadcopter" label="Terbang"
            sub={nogo ? 'Dibatalkan' : flew ? `${f.post?.readings?.durationMin ?? '-'} mnt` : 'Belum'}
            color={nogo ? C.mute : flew ? C.lime : C.amber} filled={flew}
          />
          <Line active={flew} />
          <Node
            icon="airplane-landing" label="Post-Flight"
            sub={f.post ? `${f.post.score}%` : nogo ? '-' : 'Menunggu'}
            color={f.post ? VCOLOR[f.post.verdict] : C.mute} filled={flew}
          />
        </View>

        {f.status === 'pre_ok' && (
          <Btn label="Isi Post-Flight" icon="airplane-landing" small style={{ marginTop: 14 }} onPress={onContinue} />
        )}

        {expanded && (
          <View style={{ marginTop: 14, gap: 14 }}>
            {f.pre && (
              <Section title="Pre-Flight" icon="airplane-takeoff" color={VCOLOR[f.pre.verdict]}>
                {f.pre.weather && (
                  <KV k="Cuaca" v={`${Math.round(f.pre.weather.temp)}°C · angin ${f.pre.weather.wind.toFixed(1)} · gust ${f.pre.weather.gust.toFixed(1)} m/s`} />
                )}
                <KV k="Baterai drone / remote" v={`${f.pre.readings?.batteryPct ?? '-'}% / ${f.pre.readings?.remotePct ?? '-'}%`} />
                <KV k="GPS / SD kosong" v={`${f.pre.readings?.satellites ?? '-'} sat / ${f.pre.readings?.sdFreeGb ?? '-'} GB`} />
                <Issues list={preEv?.issues ?? []} />
                {f.pre.notes ? <Note text={f.pre.notes} /> : null}
              </Section>
            )}
            {f.post && (
              <Section title="Post-Flight" icon="airplane-landing" color={VCOLOR[f.post.verdict]}>
                <KV k="Durasi / jarak" v={`${f.post.readings?.durationMin ?? '-'} mnt / ${f.post.readings?.distanceKm ?? '-'} km`} />
                <KV k="Foto" v={`${f.post.readings?.photos ?? '-'}${f.plannedPhotos ? ` dari ${f.plannedPhotos}` : ''}${f.post.coveragePct !== undefined ? ` (${f.post.coveragePct}%)` : ''}`} />
                <KV k="Tinggi maks / sisa baterai" v={`${f.post.readings?.maxAlt ?? '-'} m / ${f.post.readings?.batteryLeft ?? '-'}%`} />
                {f.post.rating > 0 && (
                  <View style={{ flexDirection: 'row', gap: 2 }}>
                    {[1, 2, 3, 4, 5].map((n) => (
                      <Icon key={n} name={n <= f.post!.rating ? 'star' : 'star-outline'} size={16} color={C.amber} />
                    ))}
                  </View>
                )}
                <Issues list={postEv?.issues ?? []} />
                {f.post.notes ? <Note text={f.post.notes} /> : null}
              </Section>
            )}
            <View style={{ flexDirection: 'row', gap: 8 }}>
              <Btn label="Laporan PDF" icon="file-pdf-box" small style={{ flex: 1.6 }} onPress={onPDF} />
              <Btn label="KML" icon="file-export-outline" small variant="ghost" style={{ flex: 1 }} disabled={!hasMission} onPress={onKML} />
            </View>
            <View style={{ flexDirection: 'row', gap: 8 }}>
              <Btn label="Edit" icon="pencil-outline" small variant="ghost" style={{ flex: 1 }} onPress={onEdit} />
              <Btn label="Hapus" icon="trash-can-outline" small variant="danger" style={{ flex: 1 }} onPress={onDelete} />
            </View>
          </View>
        )}

        <View style={{ alignItems: 'center', marginTop: 8 }}>
          <Icon name={expanded ? 'chevron-up' : 'chevron-down'} size={18} color={C.mute} />
        </View>
      </Glass>
    </Pressable>
  );
}

function Node({ icon, label, sub, color, filled }: { icon: IconName; label: string; sub: string; color: string; filled: boolean }) {
  return (
    <View style={{ alignItems: 'center', width: 78 }}>
      <View
        style={{
          width: 38, height: 38, borderRadius: 19, alignItems: 'center', justifyContent: 'center',
          backgroundColor: filled ? color : 'rgba(255,255,255,0.06)', borderWidth: 1.5, borderColor: color,
        }}>
        <Icon name={icon} size={19} color={filled ? '#0A1408' : color} />
      </View>
      <Txt size={11} weight="med" style={{ marginTop: 5 }} numberOfLines={1}>{label}</Txt>
      <Txt size={10} color={C.sub} numberOfLines={1}>{sub}</Txt>
    </View>
  );
}

function Line({ active }: { active: boolean }) {
  return <View style={{ flex: 1, height: 2, marginTop: 18, backgroundColor: active ? C.lime : 'rgba(255,255,255,0.12)' }} />;
}

function Section({ title, icon, color, children }: { title: string; icon: IconName; color: string; children: React.ReactNode }) {
  return (
    <View style={{ backgroundColor: 'rgba(255,255,255,0.04)', borderRadius: 16, padding: 12, gap: 8 }}>
      <View style={{ flexDirection: 'row', alignItems: 'center', gap: 6 }}>
        <Icon name={icon} size={16} color={color} />
        <Txt size={13} weight="semi" color={color}>{title}</Txt>
      </View>
      {children}
    </View>
  );
}

function KV({ k, v }: { k: string; v: string }) {
  return (
    <View style={{ flexDirection: 'row', justifyContent: 'space-between', gap: 12 }}>
      <Txt size={12} color={C.sub} style={{ flexShrink: 1 }}>{k}</Txt>
      <Txt size={12} weight="med" style={{ flexShrink: 1, textAlign: 'right' }}>{v}</Txt>
    </View>
  );
}

function Issues({ list }: { list: string[] }) {
  if (list.length === 0)
    return (
      <View style={{ flexDirection: 'row', gap: 6, alignItems: 'center' }}>
        <Icon name="check-circle-outline" size={14} color={C.lime} />
        <Txt size={12} color={C.lime}>Tidak ada masalah</Txt>
      </View>
    );
  return (
    <View style={{ gap: 3 }}>
      {list.map((t, i) => (
        <View key={i} style={{ flexDirection: 'row', gap: 6 }}>
          <Icon name="alert-outline" size={14} color={C.red} />
          <Txt size={12} color={C.red} style={{ flex: 1 }}>{t}</Txt>
        </View>
      ))}
    </View>
  );
}

function Note({ text }: { text: string }) {
  return <Txt size={12} color={C.sub} style={{ fontStyle: 'italic' }}>“{text}”</Txt>;
}

function Empty({ icon, text }: { icon: IconName; text: string }) {
  return (
    <Glass style={{ alignItems: 'center', gap: 10, paddingVertical: 30 }}>
      <Icon name={icon} size={38} color={C.mute} />
      <Txt size={13} color={C.sub}>{text}</Txt>
    </Glass>
  );
}

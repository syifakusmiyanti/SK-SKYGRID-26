import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { ScrollView, StyleSheet, TextInput, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useRouter } from 'expo-router';

import DroneMap from '@/components/sky/DroneMap';
import type { MapEvent, MapHandle, MapLayer } from '@/components/sky/map-types';
import { Btn, Icon, IconBtn, Stepper, Txt, useToast } from '@/components/sky/ui';
import { C, F, MAX_ALT_REGULATION, TAB_H } from '@/constants/sky';
import { toLatLngs, useApp, type MissionRecord } from '@/lib/app-context';
import { PATH, saveRecord } from '@/lib/firebase';
import { kmlFromPlan, shareKML } from '@/lib/export';
import {
  buildPlan, DEFAULT_PARAMS, fmtArea, fmtDist, fmtTime, type LatLng, type PlanParams,
} from '@/lib/flightplan';

const LAYERS: MapLayer[] = ['sat', 'dark', 'street'];
const LAYER_LABEL: Record<MapLayer, string> = { sat: 'Satelit', dark: 'Gelap', street: 'Jalan' };

export default function PlanScreen() {
  const insets = useSafeAreaInsets();
  const router = useRouter();
  const { drone, coords, refreshLocation, pendingMission, consumeMission, setMissionId } = useApp();
  const { show, node } = useToast();

  const map = useRef<MapHandle>(null);
  const [mapReady, setMapReady] = useState(false);
  const flewToUser = useRef(false);

  const [name, setName] = useState('Misi Baru');
  const [polygon, setPolygon] = useState<LatLng[]>([]);
  const [params, setParams] = useState<PlanParams>(DEFAULT_PARAMS);
  const [drawing, setDrawing] = useState(true);
  const [layer, setLayer] = useState<MapLayer>('sat');
  const [open, setOpen] = useState(true);
  const [simulating, setSimulating] = useState(false);
  const [saving, setSaving] = useState(false);
  const [docId, setDocId] = useState<string | null>(null);
  const [createdAt, setCreatedAt] = useState<number | null>(null);

  const plan = useMemo(() => buildPlan(polygon, params, drone), [polygon, params, drone]);
  const stats = plan?.stats;

  /* peta → RN */
  const onEvent = useCallback((e: MapEvent) => {
    if (e.type === 'ready') setMapReady(true);
    else if (e.type === 'polygon') setPolygon(e.points);
    else if (e.type === 'simdone') setSimulating(false);
  }, []);

  /* mode gambar */
  useEffect(() => {
    if (mapReady) map.current?.send({ cmd: 'mode', draw: drawing });
  }, [drawing, mapReady]);

  /* gambar jalur terbang */
  useEffect(() => {
    if (!mapReady) return;
    map.current?.send({
      cmd: 'path', points: plan?.waypoints ?? [], showPoints: (plan?.waypoints.length ?? 0) <= 120,
    });
  }, [plan, mapReady]);

  /* terbang ke posisi user sekali saja */
  useEffect(() => {
    if (mapReady && coords && !flewToUser.current && polygon.length === 0) {
      flewToUser.current = true;
      map.current?.send({ cmd: 'fly', lat: coords.lat, lng: coords.lng, zoom: 18, user: true });
    }
  }, [mapReady, coords, polygon.length]);

  /* buka misi dari tab Logs */
  useEffect(() => {
    if (!pendingMission || !mapReady) return;
    const m = pendingMission;
    const pts = toLatLngs(m.polygon);
    setName(m.name);
    setPolygon(pts);
    setParams(m.params);
    setDocId(m.id ?? null);
    setCreatedAt(m.createdAt);
    setDrawing(false);
    map.current?.send({ cmd: 'polygon', points: pts });
    if (m.id) setMissionId(m.id);
    consumeMission();
  }, [pendingMission, mapReady, consumeMission, setMissionId]);

  const set = <K extends keyof PlanParams>(k: K, v: PlanParams[K]) => setParams((p) => ({ ...p, [k]: v }));

  const cycleLayer = () => {
    const next = LAYERS[(LAYERS.indexOf(layer) + 1) % LAYERS.length];
    setLayer(next);
    map.current?.send({ cmd: 'layer', value: next });
    show(`Peta: ${LAYER_LABEL[next]}`, C.sub);
  };

  const locate = async () => {
    const c = coords ?? (await refreshLocation());
    if (c) map.current?.send({ cmd: 'fly', lat: c.lat, lng: c.lng, zoom: 18, user: true });
    else show('Lokasi tidak tersedia — cek izin GPS', C.amber);
  };

  const toggleSim = () => {
    if (!plan) return show('Gambar area dulu (min. 3 titik)', C.amber);
    if (simulating) {
      map.current?.send({ cmd: 'stopsim' });
      setSimulating(false);
    } else {
      map.current?.send({ cmd: 'simulate', points: plan.waypoints, durationMs: 10000 });
      setSimulating(true);
    }
  };

  const clearAll = () => {
    map.current?.send({ cmd: 'clear' });
    setPolygon([]);
    setDocId(null);
    setCreatedAt(null);
    setDrawing(true);
  };

  const warnings: { text: string; color: string }[] = [];
  if (stats) {
    if (params.altitude > MAX_ALT_REGULATION)
      warnings.push({ text: `Ketinggian ${params.altitude} m melebihi batas ${MAX_ALT_REGULATION} m`, color: C.red });
    if (params.speed > stats.maxSpeedForPhotos)
      warnings.push({
        text: `Kecepatan terlalu tinggi untuk interval foto 2 dtk — maks ${stats.maxSpeedForPhotos.toFixed(1)} m/s`,
        color: C.amber,
      });
    if (stats.batteries > 1)
      warnings.push({ text: `Butuh ${stats.batteries} baterai — pecah jadi beberapa misi / ganti baterai`, color: C.amber });
    if (stats.waypointCount > 99)
      warnings.push({ text: `${stats.waypointCount} waypoint (banyak app membatasi 99)`, color: C.amber });
  }

  const save = async () => {
    if (!plan || !stats) return show('Gambar area dulu (min. 3 titik)', C.amber);
    setSaving(true);
    try {
      const now = Date.now();
      const data: MissionRecord = {
        name: name.trim() || 'Misi Tanpa Nama',
        droneId: drone.id,
        droneName: drone.name,
        polygon: polygon.map(([lat, lng]) => ({ lat, lng })),
        params,
        stats: {
          areaHa: +stats.areaHa.toFixed(3), gsdCm: +stats.gsdCm.toFixed(2), photos: stats.photos,
          timeSec: Math.round(stats.timeSec), distanceM: Math.round(stats.distanceM),
          batteries: stats.batteries, waypoints: stats.waypointCount,
        },
        createdAt: createdAt ?? now,
        updatedAt: now,
      };
      const id = await saveRecord(PATH.missions, data, docId);
      setDocId(id);
      setCreatedAt(data.createdAt);
      setMissionId(id);
      show('Misi tersimpan ke Firebase ✓');
    } catch {
      show('Gagal menyimpan — cek koneksi / rules Firebase', C.red);
    } finally {
      setSaving(false);
    }
  };

  const exportKML = async () => {
    const kml = kmlFromPlan(name, polygon, params, drone.id);
    if (!kml) return show('Belum ada jalur untuk di-export', C.amber);
    try {
      const r = await shareKML(name, kml);
      if (r === 'unavailable') show('Fitur share tidak tersedia di perangkat ini', C.amber);
      else if (r === 'saved') show('File .kml terunduh ✓');
    } catch {
      show('Gagal membuat file KML', C.red);
    }
  };

  return (
    <View style={{ flex: 1, backgroundColor: C.bg }}>
      <DroneMap ref={map} onEvent={onEvent} />
      {node}

      {/* ── top bar ── */}
      <View style={[styles.top, { top: insets.top + 10 }]} pointerEvents="box-none">
        <View style={styles.nameBox}>
          <Icon name="map-marker-path" size={18} color={C.lime} />
          <TextInput
            value={name}
            onChangeText={setName}
            placeholder="Nama misi"
            placeholderTextColor={C.mute}
            style={styles.nameInput}
          />
        </View>
        <View style={styles.droneChip}>
          <Icon name="quadcopter" size={16} color={C.lime} />
          <Txt size={11} weight="med" numberOfLines={1}>{drone.name}</Txt>
        </View>
      </View>

      {/* ── tombol kanan ── */}
      <View style={[styles.side, { top: insets.top + 70 }]} pointerEvents="box-none">
        <IconBtn icon="layers-outline" onPress={cycleLayer} />
        <IconBtn icon="crosshairs-gps" onPress={locate} />
        <IconBtn
          icon={drawing ? 'check' : 'vector-polygon'}
          active={drawing}
          onPress={() => setDrawing((d) => !d)}
        />
        <IconBtn icon="undo" onPress={() => map.current?.send({ cmd: 'undo' })} />
        <IconBtn icon="fit-to-screen-outline" onPress={() => map.current?.send({ cmd: 'fit' })} />
        <IconBtn icon={simulating ? 'stop' : 'play'} active={simulating} onPress={toggleSim} />
        <IconBtn icon="trash-can-outline" color={C.red} onPress={clearAll} />
      </View>

      {drawing && (
        <View style={[styles.hint, { top: insets.top + 70 }]} pointerEvents="none">
          <Txt size={12} weight="med" color="#0A1408">
            {polygon.length < 3 ? `Tap peta untuk titik area (${polygon.length}/3+)` : 'Seret titik untuk geser · ✓ jika selesai'}
          </Txt>
        </View>
      )}

      {/* ── panel bawah ── */}
      <View style={[styles.sheet, { bottom: TAB_H + 4 }]}>
        <View style={styles.handleRow}>
          <View style={{ flexDirection: 'row', gap: 14, flex: 1 }}>
            <MiniStat icon="texture-box" v={stats ? fmtArea(stats.areaM2) : '—'} />
            <MiniStat icon="camera-burst" v={stats ? `${stats.photos}` : '—'} />
            <MiniStat icon="timer-outline" v={stats ? fmtTime(stats.timeSec) : '—'} />
            <MiniStat icon="battery-charging-60" v={stats ? `${stats.batteries}×` : '—'} />
          </View>
          <IconBtn icon={open ? 'chevron-down' : 'chevron-up'} onPress={() => setOpen((o) => !o)} size={22} />
        </View>

        {open && (
          <ScrollView style={{ maxHeight: 330 }} showsVerticalScrollIndicator={false} contentContainerStyle={{ gap: 12, paddingTop: 10 }}>
            {stats && (
              <View style={styles.statGrid}>
                <Cell label="GSD" value={`${stats.gsdCm.toFixed(2)} cm/px`} />
                <Cell label="Jalur" value={`${stats.lines} baris`} />
                <Cell label="Jarak" value={fmtDist(stats.distanceM)} />
                <Cell label="Waypoint" value={`${stats.waypointCount}`} />
                <Cell label="Jarak jalur" value={`${stats.lineSpacing.toFixed(1)} m`} />
                <Cell label="Jarak foto" value={`${stats.photoSpacing.toFixed(1)} m`} />
              </View>
            )}

            <View style={styles.steppers}>
              <Stepper label="Ketinggian" unit="m" value={params.altitude} min={20} max={150} step={5} onChange={(v) => set('altitude', v)} />
              <Stepper label="Kecepatan" unit="m/s" value={params.speed} min={2} max={drone.maxSpeed} step={1} onChange={(v) => set('speed', v)} />
              <Stepper label="Overlap Depan" unit="%" value={params.frontOverlap} min={60} max={90} step={5} onChange={(v) => set('frontOverlap', v)} />
              <Stepper label="Overlap Samping" unit="%" value={params.sideOverlap} min={50} max={85} step={5} onChange={(v) => set('sideOverlap', v)} />
              <Stepper label="Arah Jalur" unit="°" value={params.angle} min={0} max={165} step={15} wrap onChange={(v) => set('angle', v)} />
            </View>

            {warnings.map((w, i) => (
              <View key={i} style={[styles.warn, { borderColor: w.color + '55', backgroundColor: w.color + '14' }]}>
                <Icon name="alert-outline" size={16} color={w.color} />
                <Txt size={11} color={w.color} style={{ flex: 1 }}>{w.text}</Txt>
              </View>
            ))}

            <View style={{ flexDirection: 'row', gap: 8 }}>
              <Btn label={docId ? 'Update Misi' : 'Simpan Misi'} icon="content-save-outline" onPress={save} loading={saving} style={{ flex: 1.4 }} />
              <Btn label="KML" icon="export-variant" variant="ghost" onPress={exportKML} style={{ flex: 0.8 }} />
              <Btn
                label="Pre-Flight"
                icon="airplane-takeoff"
                variant="ghost"
                onPress={() => router.navigate('/preflight')}
                style={{ flex: 1.1 }}
              />
            </View>
          </ScrollView>
        )}
      </View>
    </View>
  );
}

function MiniStat({ icon, v }: { icon: React.ComponentProps<typeof Icon>['name']; v: string }) {
  return (
    <View style={{ flexDirection: 'row', alignItems: 'center', gap: 4 }}>
      <Icon name={icon} size={15} color={C.lime} />
      <Txt size={12} weight="semi">{v}</Txt>
    </View>
  );
}

function Cell({ label, value }: { label: string; value: string }) {
  return (
    <View style={styles.cell}>
      <Txt size={10} color={C.sub}>{label}</Txt>
      <Txt size={13} weight="semi">{value}</Txt>
    </View>
  );
}

const styles = StyleSheet.create({
  top: { position: 'absolute', left: 14, right: 14, flexDirection: 'row', gap: 8, alignItems: 'center' },
  nameBox: {
    flex: 1, flexDirection: 'row', alignItems: 'center', gap: 8, paddingHorizontal: 14, height: 46,
    borderRadius: 16, backgroundColor: 'rgba(10,18,13,0.88)', borderWidth: 1, borderColor: C.border,
  },
  nameInput: { flex: 1, color: C.text, fontFamily: F.med, fontSize: 14, padding: 0 },
  droneChip: {
    maxWidth: 130, height: 46, flexDirection: 'row', alignItems: 'center', gap: 6, paddingHorizontal: 12,
    borderRadius: 16, backgroundColor: 'rgba(10,18,13,0.88)', borderWidth: 1, borderColor: C.border,
  },
  side: { position: 'absolute', right: 14, gap: 8 },
  hint: {
    position: 'absolute', left: 14, right: 74, backgroundColor: C.lime, borderRadius: 14,
    paddingVertical: 9, paddingHorizontal: 12,
  },
  sheet: {
    position: 'absolute', left: 12, right: 12, borderRadius: 26, padding: 12,
    backgroundColor: 'rgba(10,18,13,0.94)', borderWidth: 1, borderColor: C.border,
  },
  handleRow: { flexDirection: 'row', alignItems: 'center', gap: 8 },
  statGrid: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
  cell: {
    flexGrow: 1, flexBasis: '30%', backgroundColor: 'rgba(255,255,255,0.05)', borderRadius: 12,
    paddingVertical: 8, paddingHorizontal: 10,
  },
  steppers: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
  warn: { flexDirection: 'row', gap: 8, alignItems: 'center', borderWidth: 1, borderRadius: 12, padding: 9 },
});

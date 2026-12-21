import { useMemo, useState, type ReactNode } from 'react';
import {
  KeyboardAvoidingView, Modal, Platform, Pressable, ScrollView, TextInput, View,
} from 'react-native';

import { ChecklistGroup, NumField } from '@/components/sky/checklist-ui';
import { Btn, Chip, Icon, Stepper, Txt } from '@/components/sky/ui';
import { C, DRONES, F, getDrone } from '@/constants/sky';
import type { MissionRecord } from '@/lib/app-context';
import { evaluate, POST_GROUPS, PRE_GROUPS, type Answers, type Status } from '@/lib/checklists';
import { patchRecord, PATH } from '@/lib/firebase';
import type { FlightRecord } from '@/lib/flight-types';
import { buildPlan, fmtTime, type LatLng, type PlanParams } from '@/lib/flightplan';

const num = (s: string) => (s.trim() === '' || isNaN(Number(s.replace(',', '.'))) ? undefined : Number(s.replace(',', '.')));
const str = (n?: number) => (n === undefined || n === null ? '' : String(n));

function Shell({
  title, saving, onClose, onSave, children,
}: { title: string; saving: boolean; onClose: () => void; onSave: () => void; children: ReactNode }) {
  return (
    <Modal visible transparent animationType="slide" onRequestClose={onClose}>
      <KeyboardAvoidingView behavior={Platform.OS === 'ios' ? 'padding' : undefined} style={{ flex: 1, justifyContent: 'flex-end', backgroundColor: 'rgba(0,0,0,0.6)' }}>
        <Pressable style={{ flex: 0.08 }} onPress={onClose} />
        <View style={{ flex: 0.92, backgroundColor: '#0B140F', borderTopLeftRadius: 28, borderTopRightRadius: 28, padding: 18, gap: 12, borderWidth: 1, borderColor: C.border }}>
          <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' }}>
            <Txt weight="bold" size={17}>{title}</Txt>
            <Pressable onPress={onClose} hitSlop={10}><Icon name="close" size={22} color={C.sub} /></Pressable>
          </View>
          <ScrollView contentContainerStyle={{ gap: 12, paddingBottom: 10 }} keyboardShouldPersistTaps="handled" showsVerticalScrollIndicator={false}>
            {children}
          </ScrollView>
          <Btn label="Simpan perubahan" icon="content-save-outline" loading={saving} onPress={onSave} />
        </View>
      </KeyboardAvoidingView>
    </Modal>
  );
}

function Field({ label, value, onChange, multiline }: { label: string; value: string; onChange: (v: string) => void; multiline?: boolean }) {
  return (
    <View style={{ backgroundColor: 'rgba(255,255,255,0.05)', borderRadius: 16, paddingHorizontal: 12, paddingVertical: 9, borderWidth: 1, borderColor: C.border }}>
      <Txt size={11} color={C.sub}>{label}</Txt>
      <TextInput
        value={value}
        onChangeText={onChange}
        multiline={multiline}
        placeholderTextColor={C.mute}
        style={{ color: C.text, fontFamily: F.med, fontSize: 14, padding: 0, minHeight: multiline ? 54 : undefined, textAlignVertical: multiline ? 'top' : 'center' }}
      />
    </View>
  );
}

const SectionLabel = ({ children }: { children: string }) => (
  <Txt size={12} weight="semi" color={C.lime} style={{ letterSpacing: 1, marginTop: 6 }}>{children.toUpperCase()}</Txt>
);

function DrondChips({ value, onChange }: { value: string; onChange: (id: string) => void }) {
  return (
    <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={{ gap: 8 }}>
      {DRONES.map((d) => <Chip key={d.id} label={d.name} icon="quadcopter" active={d.id === value} onPress={() => onChange(d.id)} />)}
    </ScrollView>
  );
}

/* ───────── edit MISI: semua pengaturan ───────── */
export function MissionEditSheet({
  mission, onClose, onDone,
}: { mission: MissionRecord & { id: string }; onClose: () => void; onDone: (msg: string, ok: boolean) => void }) {
  const [name, setName] = useState(mission.name);
  const [note, setNote] = useState(mission.note ?? '');
  const [droneId, setDroneId] = useState(mission.droneId);
  const [p, setP] = useState<PlanParams>(mission.params);
  const [saving, setSaving] = useState(false);
  const drone = getDrone(droneId);
  const poly = useMemo<LatLng[]>(() => mission.polygon.map((q) => [q.lat, q.lng] as LatLng), [mission.polygon]);
  const plan = useMemo(() => buildPlan(poly, p, drone), [poly, p, drone]);
  const set = <K extends keyof PlanParams>(k: K, v: PlanParams[K]) => setP((x) => ({ ...x, [k]: v }));

  const save = async () => {
    setSaving(true);
    try {
      const st = plan?.stats;
      await patchRecord(PATH.missions, mission.id, {
        name: name.trim() || mission.name, note: note.trim(), droneId, droneName: drone.name, params: p,
        ...(st ? {
          stats: {
            areaHa: +st.areaHa.toFixed(3), gsdCm: +st.gsdCm.toFixed(2), photos: st.photos, timeSec: Math.round(st.timeSec),
            distanceM: Math.round(st.distanceM), batteries: st.batteries, waypoints: st.waypointCount,
          },
        } : {}),
        updatedAt: Date.now(),
      });
      onDone('Misi diperbarui ✓', true);
      onClose();
    } catch {
      onDone('Gagal menyimpan perubahan', false);
      setSaving(false);
    }
  };

  return (
    <Shell title="Edit misi" saving={saving} onClose={onClose} onSave={save}>
      <Field label="Nama misi" value={name} onChange={setName} />
      <Field label="Catatan" value={note} onChange={setNote} multiline />
      <SectionLabel>Drone</SectionLabel>
      <DrondChips value={droneId} onChange={setDroneId} />
      <SectionLabel>Parameter terbang</SectionLabel>
      <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 8 }}>
        <Stepper label="Ketinggian" unit="m" value={p.altitude} min={20} max={150} step={5} onChange={(v) => set('altitude', v)} />
        <Stepper label="Kecepatan" unit="m/s" value={p.speed} min={2} max={drone.maxSpeed} step={1} onChange={(v) => set('speed', v)} />
        <Stepper label="Overlap depan" unit="%" value={p.frontOverlap} min={60} max={90} step={5} onChange={(v) => set('frontOverlap', v)} />
        <Stepper label="Overlap samping" unit="%" value={p.sideOverlap} min={50} max={85} step={5} onChange={(v) => set('sideOverlap', v)} />
        <Stepper label="Arah jalur" unit="°" value={p.angle} min={0} max={165} step={15} wrap onChange={(v) => set('angle', v)} />
      </View>
      {plan && (
        <View style={{ backgroundColor: C.limeDim, borderRadius: 14, padding: 12 }}>
          <Txt size={12} color={C.lime} weight="semi">Hasil perhitungan ulang</Txt>
          <Txt size={12} color={C.sub} style={{ marginTop: 2 }}>
            {plan.stats.areaHa.toFixed(2)} ha · GSD {plan.stats.gsdCm.toFixed(2)} cm/px · {plan.stats.photos} foto · {fmtTime(plan.stats.timeSec)} · {plan.stats.batteries} baterai
          </Txt>
        </View>
      )}
    </Shell>
  );
}

/* ───────── edit PENERBANGAN: semua data & checklist ───────── */
export function FlightEditSheet({
  flight, onClose, onDone,
}: { flight: FlightRecord & { id: string }; onClose: () => void; onDone: (msg: string, ok: boolean) => void }) {
  const [label, setLabel] = useState(flight.missionName);
  const [droneId, setDroneId] = useState(flight.droneId);
  const [pilot, setPilot] = useState(flight.pilot ?? '');
  const [pilot2, setPilot2] = useState(flight.pilot2 ?? '');
  const [saving, setSaving] = useState(false);

  const pr = flight.pre;
  const [preAns, setPreAns] = useState<Answers>(pr?.answers ?? {});
  const [pre, setPre] = useState({
    bat: str(pr?.readings?.batteryPct), rem: str(pr?.readings?.remotePct),
    sat: str(pr?.readings?.satellites), sd: str(pr?.readings?.sdFreeGb), notes: pr?.notes ?? '',
  });

  const po = flight.post;
  const [postAns, setPostAns] = useState<Answers>(po?.answers ?? {});
  const [post, setPost] = useState({
    dur: str(po?.readings?.durationMin), dist: str(po?.readings?.distanceKm), alt: str(po?.readings?.maxAlt),
    photos: str(po?.readings?.photos), batt: str(po?.readings?.batteryLeft), used: str(po?.readings?.batteriesUsed),
    notes: po?.notes ?? '', rating: po?.rating ?? 0,
  });

  const setA = (set: typeof setPreAns) => (k: string, v: Status | undefined) => set((a) => ({ ...a, [k]: v }));
  const allOk = (set: typeof setPreAns) => (keys: string[]) => set((a) => { const n = { ...a }; keys.forEach((k) => { n[k] = 'ok'; }); return n; });

  const save = async () => {
    setSaving(true);
    try {
      const patch: Record<string, unknown> = {
        missionName: label.trim() || flight.missionName, droneId, droneName: getDrone(droneId).name,
        pilot: pilot.trim(), pilot2: pilot2.trim(),
      };
      let status: FlightRecord['status'] = flight.status;
      if (pr) {
        const ev = evaluate(PRE_GROUPS, preAns);
        patch.pre = {
          ...pr, answers: preAns, notes: pre.notes.trim(), score: ev.score, verdict: ev.verdict,
          readings: { batteryPct: num(pre.bat), remotePct: num(pre.rem), satellites: num(pre.sat), sdFreeGb: num(pre.sd) },
        };
        if (!po) status = ev.verdict === 'FAIL' ? 'pre_nogo' : 'pre_ok';
      }
      if (po) {
        const ev = evaluate(POST_GROUPS, postAns);
        const photos = num(post.photos);
        patch.post = {
          ...po, answers: postAns, notes: post.notes.trim(), rating: post.rating, score: ev.score, verdict: ev.verdict,
          coveragePct: flight.plannedPhotos && photos !== undefined ? Math.round((photos / flight.plannedPhotos) * 100) : po.coveragePct ?? null,
          readings: {
            durationMin: num(post.dur), distanceKm: num(post.dist), maxAlt: num(post.alt),
            photos, batteryLeft: num(post.batt), batteriesUsed: num(post.used),
          },
        };
        status = 'completed';
      }
      patch.status = status;
      await patchRecord(PATH.flights, flight.id, patch);
      onDone('Log penerbangan diperbarui ✓', true);
      onClose();
    } catch {
      onDone('Gagal menyimpan perubahan', false);
      setSaving(false);
    }
  };

  return (
    <Shell title="Edit log penerbangan" saving={saving} onClose={onClose} onSave={save}>
      <SectionLabel>Umum</SectionLabel>
      <Field label="Nama misi (label)" value={label} onChange={setLabel} />
      <DrondChips value={droneId} onChange={setDroneId} />
      <Field label="Pilot 1 · PIC" value={pilot} onChange={setPilot} />
      <Field label="Pilot 2 · Observer" value={pilot2} onChange={setPilot2} />

      {pr && (
        <>
          <SectionLabel>Pre-Flight</SectionLabel>
          <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 8 }}>
            <NumField label="Baterai drone" unit="%" value={pre.bat} onChange={(t) => setPre((x) => ({ ...x, bat: t }))} />
            <NumField label="Baterai remote" unit="%" value={pre.rem} onChange={(t) => setPre((x) => ({ ...x, rem: t }))} />
            <NumField label="Satelit GPS" unit="sat" value={pre.sat} onChange={(t) => setPre((x) => ({ ...x, sat: t }))} />
            <NumField label="Sisa kartu SD" unit="GB" value={pre.sd} onChange={(t) => setPre((x) => ({ ...x, sd: t }))} />
          </View>
          {PRE_GROUPS.map((g) => (
            <ChecklistGroup key={g.id} group={g} answers={preAns} onAnswer={setA(setPreAns)} onMarkAllOk={allOk(setPreAns)} />
          ))}
          <Field label="Catatan pre-flight" value={pre.notes} onChange={(t) => setPre((x) => ({ ...x, notes: t }))} multiline />
        </>
      )}

      {po && (
        <>
          <SectionLabel>Post-Flight</SectionLabel>
          <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 8 }}>
            <NumField label="Durasi terbang" unit="mnt" value={post.dur} onChange={(t) => setPost((x) => ({ ...x, dur: t }))} />
            <NumField label="Foto terambil" unit="foto" value={post.photos} onChange={(t) => setPost((x) => ({ ...x, photos: t }))} />
            <NumField label="Sisa baterai" unit="%" value={post.batt} onChange={(t) => setPost((x) => ({ ...x, batt: t }))} />
            <NumField label="Baterai dipakai" unit="pcs" value={post.used} onChange={(t) => setPost((x) => ({ ...x, used: t }))} />
            <NumField label="Jarak tempuh" unit="km" value={post.dist} onChange={(t) => setPost((x) => ({ ...x, dist: t }))} />
            <NumField label="Tinggi maks" unit="m" value={post.alt} onChange={(t) => setPost((x) => ({ ...x, alt: t }))} />
          </View>
          {POST_GROUPS.map((g) => (
            <ChecklistGroup key={g.id} group={g} answers={postAns} onAnswer={setA(setPostAns)} onMarkAllOk={allOk(setPostAns)} />
          ))}
          <View style={{ flexDirection: 'row', gap: 6 }}>
            {[1, 2, 3, 4, 5].map((n) => (
              <Pressable key={n} onPress={() => setPost((x) => ({ ...x, rating: n === x.rating ? 0 : n }))} hitSlop={4}>
                <Icon name={n <= post.rating ? 'star' : 'star-outline'} size={30} color={n <= post.rating ? C.amber : C.mute} />
              </Pressable>
            ))}
          </View>
          <Field label="Catatan post-flight" value={post.notes} onChange={(t) => setPost((x) => ({ ...x, notes: t }))} multiline />
        </>
      )}
    </Shell>
  );
}

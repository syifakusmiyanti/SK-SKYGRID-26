import { useState } from 'react';
import { Pressable, TextInput, View } from 'react-native';

import { Glass, Icon, Txt } from '@/components/sky/ui';
import { C, F } from '@/constants/sky';
import type { Answers, CheckGroup, Status } from '@/lib/checklists';

const OPTS: { v: Status; label: string; color: string; icon: 'check' | 'alert-outline' | 'minus' }[] = [
  { v: 'ok', label: 'OK', color: C.lime, icon: 'check' },
  { v: 'issue', label: 'Masalah', color: C.red, icon: 'alert-outline' },
  { v: 'na', label: 'N/A', color: C.sub, icon: 'minus' },
];

/** Grup checklist yang bisa dilipat. */
export function ChecklistGroup({
  group, answers, onAnswer, onMarkAllOk, defaultOpen = false,
}: {
  group: CheckGroup; answers: Answers; defaultOpen?: boolean;
  onAnswer: (key: string, v: Status | undefined) => void;
  onMarkAllOk: (keys: string[]) => void;
}) {
  const [open, setOpen] = useState(defaultOpen);
  const total = group.items.length;
  const done = group.items.filter((i) => answers[i.key]).length;
  const issues = group.items.filter((i) => answers[i.key] === 'issue').length;
  const pendingKeys = group.items.filter((i) => !answers[i.key]).map((i) => i.key);
  const complete = done === total;
  const accent = issues > 0 ? C.red : complete ? C.lime : C.sub;

  return (
    <Glass pad={0} style={issues > 0 ? { borderColor: C.red + '66' } : undefined}>
      <Pressable onPress={() => setOpen((o) => !o)} style={{ padding: 14, gap: 10 }}>
        <View style={{ flexDirection: 'row', alignItems: 'center', gap: 10 }}>
          <View style={{ width: 34, height: 34, borderRadius: 11, backgroundColor: accent + '22', alignItems: 'center', justifyContent: 'center' }}>
            <Icon name={group.icon} size={19} color={accent} />
          </View>
          <View style={{ flex: 1 }}>
            <Txt weight="semi" size={14} numberOfLines={1}>{group.title}</Txt>
            <Txt size={11} color={issues > 0 ? C.red : C.sub}>
              {issues > 0 ? `${issues} masalah · ` : ''}{done}/{total} terjawab
            </Txt>
          </View>
          {complete && issues === 0 ? <Icon name="check-circle" size={20} color={C.lime} /> : null}
          <Icon name={open ? 'chevron-up' : 'chevron-down'} size={22} color={C.mute} />
        </View>
        <View style={{ height: 4, borderRadius: 4, backgroundColor: 'rgba(255,255,255,0.08)' }}>
          <View style={{ height: 4, borderRadius: 4, width: `${(done / total) * 100}%`, backgroundColor: accent }} />
        </View>
      </Pressable>

      {open && (
        <View style={{ paddingHorizontal: 14, paddingBottom: 14 }}>
          {pendingKeys.length > 0 && (
            <Pressable
              onPress={() => onMarkAllOk(pendingKeys)}
              style={{
                flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 6, paddingVertical: 8,
                borderRadius: 12, backgroundColor: C.limeDim, marginBottom: 4,
              }}>
              <Icon name="check-all" size={16} color={C.lime} />
              <Txt size={12} weight="med" color={C.lime}>Tandai sisa ({pendingKeys.length}) OK semua</Txt>
            </Pressable>
          )}
          {group.items.map((it, idx) => {
            const a = answers[it.key];
            return (
              <View
                key={it.key}
                style={{
                  paddingVertical: 11, gap: 9,
                  borderTopWidth: idx === 0 ? 0 : 1, borderTopColor: 'rgba(255,255,255,0.06)',
                }}>
                <View style={{ flexDirection: 'row', gap: 8, alignItems: 'flex-start' }}>
                  <Txt size={13} style={{ flex: 1 }}>{it.label}</Txt>
                  {it.critical ? <Icon name="shield-alert-outline" size={15} color={C.amber} /> : null}
                  {it.auto ? <Icon name="auto-fix" size={14} color={C.blue} /> : null}
                </View>
                <View style={{ flexDirection: 'row', gap: 8 }}>
                  {OPTS.map((o) => {
                    const on = a === o.v;
                    return (
                      <Pressable
                        key={o.v}
                        onPress={() => onAnswer(it.key, on ? undefined : o.v)}
                        style={{
                          flex: 1, flexDirection: 'row', gap: 5, alignItems: 'center', justifyContent: 'center',
                          paddingVertical: 8, borderRadius: 12, borderWidth: 1,
                          borderColor: on ? o.color : C.border,
                          backgroundColor: on ? o.color + '22' : 'rgba(255,255,255,0.03)',
                        }}>
                        <Icon name={o.icon} size={14} color={on ? o.color : C.mute} />
                        <Txt size={11} weight="med" color={on ? o.color : C.sub}>{o.label}</Txt>
                      </Pressable>
                    );
                  })}
                </View>
              </View>
            );
          })}
        </View>
      )}
    </Glass>
  );
}

export function NumField({
  label, unit, value, onChange, placeholder,
}: { label: string; unit: string; value: string; onChange: (v: string) => void; placeholder?: string }) {
  return (
    <View
      style={{
        width: '48%', flexGrow: 1, backgroundColor: 'rgba(255,255,255,0.05)', borderRadius: 16,
        paddingHorizontal: 12, paddingVertical: 9, borderWidth: 1, borderColor: C.border,
      }}>
      <Txt size={11} color={C.sub} numberOfLines={1}>{label}</Txt>
      <View style={{ flexDirection: 'row', alignItems: 'center', gap: 6 }}>
        <TextInput
          value={value}
          onChangeText={onChange}
          keyboardType="decimal-pad"
          placeholder={placeholder ?? '0'}
          placeholderTextColor={C.mute}
          style={{ flex: 1, minWidth: 0, color: C.text, fontFamily: F.semi, fontSize: 17, padding: 0 }}
        />
        <Txt size={11} color={C.sub}>{unit}</Txt>
      </View>
    </View>
  );
}

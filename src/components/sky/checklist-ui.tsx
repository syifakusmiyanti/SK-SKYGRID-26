import { Pressable, TextInput, View } from 'react-native';

import { Glass, Icon, Txt } from '@/components/sky/ui';
import { C } from '@/constants/sky';
import type { Answers, CheckGroup, Status } from '@/lib/checklists';

const OPTS: { v: Status; label: string; color: string; icon: 'check' | 'alert-outline' | 'minus' }[] = [
  { v: 'ok', label: 'OK', color: C.lime, icon: 'check' },
  { v: 'issue', label: 'Masalah', color: C.red, icon: 'alert-outline' },
  { v: 'na', label: 'N/A', color: C.sub, icon: 'minus' },
];

export function ChecklistGroup({
  group, answers, onAnswer,
}: { group: CheckGroup; answers: Answers; onAnswer: (key: string, v: Status | undefined) => void }) {
  const done = group.items.filter((i) => answers[i.key]).length;
  return (
    <Glass pad={14}>
      <View style={{ flexDirection: 'row', alignItems: 'center', gap: 10, marginBottom: 6 }}>
        <View style={{ width: 34, height: 34, borderRadius: 11, backgroundColor: C.limeDim, alignItems: 'center', justifyContent: 'center' }}>
          <Icon name={group.icon} size={19} color={C.lime} />
        </View>
        <Txt weight="semi" size={15} style={{ flex: 1 }}>{group.title}</Txt>
        <Txt size={12} color={done === group.items.length ? C.lime : C.sub} weight="med">
          {done}/{group.items.length}
        </Txt>
      </View>

      {group.items.map((it, idx) => {
        const a = answers[it.key];
        return (
          <View
            key={it.key}
            style={{
              paddingVertical: 11, gap: 9,
              borderTopWidth: idx === 0 ? 0 : 1, borderTopColor: 'rgba(255,255,255,0.06)',
            }}>
            <View style={{ flexDirection: 'row', gap: 8 }}>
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
    </Glass>
  );
}

export function NumField({
  label, unit, value, onChange, placeholder,
}: { label: string; unit: string; value: string; onChange: (v: string) => void; placeholder?: string }) {
  return (
    <View
      style={{
        flexGrow: 1, flexBasis: '47%', backgroundColor: 'rgba(255,255,255,0.05)', borderRadius: 16,
        paddingHorizontal: 12, paddingVertical: 9, borderWidth: 1, borderColor: C.border,
      }}>
      <Txt size={11} color={C.sub}>{label}</Txt>
      <View style={{ flexDirection: 'row', alignItems: 'center', gap: 6 }}>
        <TextInput
          value={value}
          onChangeText={onChange}
          keyboardType="decimal-pad"
          placeholder={placeholder ?? '0'}
          placeholderTextColor={C.mute}
          style={{ flex: 1, color: C.text, fontFamily: 'Poppins_600SemiBold', fontSize: 17, padding: 0 }}
        />
        <Txt size={11} color={C.sub}>{unit}</Txt>
      </View>
    </View>
  );
}

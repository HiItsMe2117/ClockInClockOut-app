import { useEffect, useState } from 'react';
import { Modal, View, Text, TouchableOpacity, StyleSheet } from 'react-native';
import { colors } from '../theme';
import { fmtTime, fmtDate } from '../format';
import { Button } from './ui';

const STEPS = [
  ['−1h', -60], ['−15', -15], ['−5', -5], ['−1', -1],
  ['+1', 1], ['+5', 5], ['+15', 15], ['+1h', 60],
];

// Pick a time by nudging it. Works the same on iPhone and Android with no extra native modules.
export default function TimeEditor({ visible, title, initial, onSave, onDelete, onClose }) {
  const [value, setValue] = useState(() => new Date(initial || Date.now()));

  useEffect(() => {
    if (visible) setValue(new Date(initial || Date.now()));
  }, [visible, initial]);

  const nudge = (mins) => setValue((v) => new Date(v.getTime() + mins * 60000));
  const shiftDay = (days) => setValue((v) => new Date(v.getTime() + days * 86400000));

  return (
    <Modal visible={visible} transparent animationType="slide" onRequestClose={onClose}>
      <View style={s.backdrop}>
        <View style={s.sheet}>
          <Text style={s.title}>{title}</Text>

          <View style={s.dayRow}>
            <TouchableOpacity onPress={() => shiftDay(-1)} style={s.dayBtn}><Text style={s.dayBtnText}>‹ Day</Text></TouchableOpacity>
            <Text style={s.date}>{fmtDate(value.toISOString())}</Text>
            <TouchableOpacity onPress={() => shiftDay(1)} style={s.dayBtn}><Text style={s.dayBtnText}>Day ›</Text></TouchableOpacity>
          </View>

          <Text style={s.time}>{fmtTime(value.toISOString())}</Text>

          <View style={s.steps}>
            {STEPS.map(([label, mins]) => (
              <TouchableOpacity key={label} style={s.step} onPress={() => nudge(mins)}>
                <Text style={s.stepText}>{label}</Text>
              </TouchableOpacity>
            ))}
          </View>

          <Button title="Save" onPress={() => onSave(value)} style={{ marginBottom: 8 }} />
          {onDelete ? <Button title="Delete" kind="danger" onPress={onDelete} style={{ marginBottom: 8 }} /> : null}
          <Button title="Cancel" kind="quiet" onPress={onClose} />
        </View>
      </View>
    </Modal>
  );
}

const s = StyleSheet.create({
  backdrop: { flex: 1, backgroundColor: 'rgba(0,0,0,0.6)', justifyContent: 'flex-end' },
  sheet: {
    backgroundColor: colors.surface, borderTopLeftRadius: 20, borderTopRightRadius: 20,
    padding: 20, paddingBottom: 36, borderWidth: 1, borderColor: colors.border,
  },
  title: { fontSize: 18, fontWeight: '800', color: colors.text, textAlign: 'center', marginBottom: 12 },
  dayRow: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' },
  dayBtn: { padding: 10 },
  dayBtnText: { color: colors.primary, fontWeight: '700', fontSize: 15 },
  date: { color: colors.muted, fontSize: 15, fontWeight: '600' },
  time: { fontSize: 48, fontWeight: '800', color: colors.text, textAlign: 'center', marginVertical: 12, fontVariant: ['tabular-nums'] },
  steps: { flexDirection: 'row', flexWrap: 'wrap', gap: 8, justifyContent: 'center', marginBottom: 20 },
  step: {
    width: '22%', paddingVertical: 12, borderRadius: 10, alignItems: 'center',
    backgroundColor: colors.surface2, borderWidth: 1, borderColor: colors.border,
  },
  stepText: { color: colors.text, fontWeight: '700', fontSize: 15 },
});

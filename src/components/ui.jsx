import { View, Text, TouchableOpacity, StyleSheet, ActivityIndicator } from 'react-native';
import { colors } from '../theme';

export function Card({ style, children, tone }) {
  return <View style={[ui.card, tone === 'good' && ui.cardGood, style]}>{children}</View>;
}

export function Label({ children, style }) {
  return <Text style={[ui.label, style]}>{children}</Text>;
}

export function Button({ title, onPress, kind = 'primary', disabled, busy, style }) {
  const k = { primary: ui.primary, success: ui.success, danger: ui.danger, ghost: ui.ghost, quiet: ui.quiet }[kind];
  const textStyle = kind === 'ghost' || kind === 'quiet' ? ui.ghostText : kind === 'danger' ? ui.dangerText : ui.btnText;
  return (
    <TouchableOpacity
      style={[ui.btn, k, (disabled || busy) && ui.disabled, style]}
      onPress={onPress}
      disabled={disabled || busy}
      activeOpacity={0.8}
    >
      {busy ? <ActivityIndicator color="#fff" /> : <Text style={textStyle}>{title}</Text>}
    </TouchableOpacity>
  );
}

export function Chip({ title, active, onPress }) {
  return (
    <TouchableOpacity style={[ui.chip, active && ui.chipActive]} onPress={onPress}>
      <Text style={[ui.chipText, active && ui.chipTextActive]}>{title}</Text>
    </TouchableOpacity>
  );
}

export const ui = StyleSheet.create({
  card: {
    backgroundColor: colors.surface, borderRadius: 12, padding: 16, marginBottom: 12,
    borderWidth: 1, borderColor: colors.border,
  },
  cardGood: { backgroundColor: 'rgba(34,197,94,0.08)', borderColor: 'rgba(34,197,94,0.3)' },
  label: { fontSize: 11, fontWeight: '700', letterSpacing: 1, color: colors.muted, marginBottom: 6, textTransform: 'uppercase' },
  heading: { fontSize: 26, fontWeight: '800', color: colors.text },
  sub: { fontSize: 14, color: colors.muted },
  text: { fontSize: 15, color: colors.text },

  btn: { borderRadius: 10, paddingVertical: 14, paddingHorizontal: 16, alignItems: 'center', justifyContent: 'center' },
  primary: { backgroundColor: colors.primary },
  success: { backgroundColor: colors.success },
  danger: { backgroundColor: 'rgba(239,68,68,0.15)' },
  ghost: { backgroundColor: colors.surface2, borderWidth: 1, borderColor: colors.border },
  quiet: { backgroundColor: 'transparent', paddingVertical: 8 },
  btnText: { color: '#fff', fontSize: 16, fontWeight: '800' },
  ghostText: { color: colors.text, fontSize: 15, fontWeight: '600' },
  dangerText: { color: colors.danger, fontSize: 15, fontWeight: '700' },
  disabled: { opacity: 0.5 },

  chip: {
    paddingVertical: 8, paddingHorizontal: 14, borderRadius: 20,
    backgroundColor: colors.surface2, borderWidth: 1, borderColor: colors.border,
  },
  chipActive: { backgroundColor: colors.primary, borderColor: colors.primary },
  chipText: { fontSize: 14, fontWeight: '600', color: colors.muted },
  chipTextActive: { color: '#fff' },

  input: {
    backgroundColor: colors.surface2, borderRadius: 10, borderWidth: 1, borderColor: colors.border,
    color: colors.text, fontSize: 16, paddingHorizontal: 14, paddingVertical: 12,
  },
  row: { flexDirection: 'row', alignItems: 'center', gap: 12 },
  flex1: { flex: 1 },
});

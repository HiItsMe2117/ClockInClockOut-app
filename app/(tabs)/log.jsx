import { View, Text, TouchableOpacity, StyleSheet, ScrollView, Alert } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useApp } from '../../src/context';
import { colors } from '../../src/theme';
import { fmtTime, fmtDate, fmtDur } from '../../src/format';

export default function LogScreen() {
  const { state, updateState } = useApp();
  const { log, isClockedIn } = state;

  const deleteEntry = (id) => {
    Alert.alert('Delete Entry', 'Remove this time entry?', [
      { text: 'Cancel', style: 'cancel' },
      {
        text: 'Delete', style: 'destructive',
        onPress: () => updateState({ log: log.filter((e) => e.id !== id) }),
      },
    ]);
  };

  const clearAll = () => {
    Alert.alert('Clear All', 'Delete all time log entries? This cannot be undone.', [
      { text: 'Cancel', style: 'cancel' },
      {
        text: 'Clear All', style: 'destructive',
        onPress: () => updateState({ log: [], isClockedIn: false, clockInTime: null }),
      },
    ]);
  };

  // Totals
  const todayStr = new Date().toDateString();
  const weekAgo = Date.now() - 7 * 24 * 60 * 60 * 1000;
  let todayMs = 0, weekMs = 0;
  log.forEach((e) => {
    const start = new Date(e.clockIn);
    const end = e.clockOut ? new Date(e.clockOut) : new Date();
    const dur = end - start;
    if (dur > 0) {
      if (start.toDateString() === todayStr) todayMs += dur;
      if (start.getTime() >= weekAgo) weekMs += dur;
    }
  });

  return (
    <SafeAreaView style={s.safe}>
      <ScrollView contentContainerStyle={s.content}>
        {/* Header */}
        <View style={s.headerRow}>
          <Text style={s.heading}>Time Log</Text>
          {log.length > 0 && (
            <TouchableOpacity onPress={clearAll}>
              <Text style={s.clearBtn}>Clear All</Text>
            </TouchableOpacity>
          )}
        </View>

        {/* Summary */}
        <View style={s.summaryCard}>
          <View>
            <Text style={s.summaryLabel}>Today's Total</Text>
            <Text style={s.summaryToday}>{todayMs > 0 ? fmtDur(todayMs) : '—'}</Text>
          </View>
          <View style={s.summaryRight}>
            <Text style={s.summaryLabel}>This Week</Text>
            <Text style={s.summaryWeek}>{weekMs > 0 ? fmtDur(weekMs) : '—'}</Text>
          </View>
        </View>

        {/* Entries */}
        {log.length === 0 ? (
          <View style={s.empty}>
            <Text style={s.emptyText}>No time entries yet.{'\n'}Clock in to start tracking your shifts.</Text>
          </View>
        ) : (
          log.map((entry) => {
            const active = !entry.clockOut;
            const dur = active
              ? fmtDur(Date.now() - new Date(entry.clockIn).getTime())
              : fmtDur(new Date(entry.clockOut) - new Date(entry.clockIn));
            return (
              <View key={entry.id} style={[s.entry, active && s.entryActive]}>
                <TouchableOpacity style={s.deleteBtn} onPress={() => deleteEntry(entry.id)}>
                  <Text style={s.deleteBtnText}>×</Text>
                </TouchableOpacity>

                <Text style={s.entryDate}>{fmtDate(entry.clockIn)}</Text>

                <View style={s.entryRow}>
                  <Text style={s.entryLabel}>Clocked In</Text>
                  <Text style={s.entryValue}>{fmtTime(entry.clockIn)}</Text>
                </View>
                <View style={s.entryRow}>
                  <Text style={s.entryLabel}>Clocked Out</Text>
                  <Text style={s.entryValue}>{entry.clockOut ? fmtTime(entry.clockOut) : '—'}</Text>
                </View>

                {active ? (
                  <View style={s.activeBadge}>
                    <Text style={s.activeBadgeText}>⏱ In Progress · {dur}</Text>
                  </View>
                ) : (
                  <View style={s.durBadge}>
                    <Text style={s.durBadgeText}>{dur}</Text>
                  </View>
                )}
              </View>
            );
          })
        )}
      </ScrollView>
    </SafeAreaView>
  );
}

const s = StyleSheet.create({
  safe: { flex: 1, backgroundColor: colors.bg },
  content: { padding: 16, paddingBottom: 24 },

  headerRow: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', marginBottom: 16 },
  heading: { fontSize: 24, fontWeight: '800', color: colors.text },
  clearBtn: { fontSize: 14, fontWeight: '600', color: colors.muted },

  summaryCard: {
    backgroundColor: colors.surface, borderRadius: 12,
    padding: 16, marginBottom: 12, borderWidth: 1, borderColor: colors.border,
    flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center',
  },
  summaryLabel: { fontSize: 12, fontWeight: '700', color: colors.muted, marginBottom: 2 },
  summaryToday: { fontSize: 26, fontWeight: '800', color: colors.success },
  summaryRight: { alignItems: 'flex-end' },
  summaryWeek: { fontSize: 20, fontWeight: '800', color: colors.text },

  entry: {
    backgroundColor: colors.surface, borderRadius: 12,
    padding: 14, marginBottom: 8, borderWidth: 1, borderColor: colors.border,
  },
  entryActive: { borderColor: 'rgba(34,197,94,0.3)' },
  deleteBtn: { position: 'absolute', top: 8, right: 8, padding: 6 },
  deleteBtnText: { fontSize: 20, color: colors.muted, lineHeight: 22 },
  entryDate: {
    fontSize: 11, fontWeight: '700', color: colors.muted,
    textTransform: 'uppercase', letterSpacing: 0.6, marginBottom: 8,
  },
  entryRow: { flexDirection: 'row', justifyContent: 'space-between', marginBottom: 4 },
  entryLabel: { fontSize: 14, color: colors.muted },
  entryValue: { fontSize: 14, fontWeight: '600', color: colors.text },
  durBadge: {
    alignSelf: 'flex-start', marginTop: 8,
    backgroundColor: 'rgba(79,142,247,0.15)',
    paddingHorizontal: 10, paddingVertical: 3, borderRadius: 20,
  },
  durBadgeText: { fontSize: 13, fontWeight: '600', color: colors.primary },
  activeBadge: {
    alignSelf: 'flex-start', marginTop: 8,
    backgroundColor: 'rgba(34,197,94,0.15)',
    paddingHorizontal: 10, paddingVertical: 3, borderRadius: 20,
  },
  activeBadgeText: { fontSize: 13, fontWeight: '600', color: colors.success },

  empty: { paddingVertical: 48, alignItems: 'center' },
  emptyText: { fontSize: 15, color: colors.muted, textAlign: 'center', lineHeight: 24 },
});

import { useState } from 'react';
import { View, Text, TouchableOpacity, StyleSheet, ScrollView, Alert, Share } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useApp } from '../../src/context';
import { colors } from '../../src/theme';
import { fmtTime, fmtDur } from '../../src/format';
import {
  livePlaces, clockPlace, daysForPlace, startOfWeek, addDays, weekTotalMs, weekReport,
} from '../../src/logic';
import { Card, Label, Chip, ui } from '../../src/components/ui';
import TimeEditor from '../../src/components/TimeEditor';

const TYPE_LABEL = { arrive: 'Arrived', leave: 'Left', in: 'Arrival (set by hand)', out: 'Return (set by hand)' };

export default function HistoryScreen() {
  const { state, setClockTime, updatePunch, deletePunch } = useApp();
  const places = livePlaces(state);
  const [placeId, setPlaceId] = useState(() => clockPlace(state)?.id || places[0]?.id);
  const [weekStart, setWeekStart] = useState(() => startOfWeek());
  const [open, setOpen] = useState(null); // day key
  const [editing, setEditing] = useState(null); // { kind: 'in'|'out', at, placeId } | { punch }

  const place = places.find((p) => p.id === placeId) || clockPlace(state) || places[0];
  const now = new Date();
  const days = place ? daysForPlace(state, place.id, { from: weekStart, to: addDays(weekStart, 7), now }) : [];
  const total = weekTotalMs(days);
  const isThisWeek = startOfWeek().getTime() === weekStart.getTime();

  const share = () => Share.share({ message: weekReport(state, place.id, weekStart, now) });

  const weekLabel = `${weekStart.toLocaleDateString('en-US', { month: 'short', day: 'numeric' })} – ${addDays(weekStart, 6).toLocaleDateString('en-US', { month: 'short', day: 'numeric' })}`;

  return (
    <SafeAreaView style={s.safe}>
      <ScrollView contentContainerStyle={s.content}>
        <View style={s.header}>
          <Text style={ui.heading}>History</Text>
          {place && days.length > 0 && (
            <TouchableOpacity onPress={share}><Text style={s.link}>Share week</Text></TouchableOpacity>
          )}
        </View>

        {places.length > 1 && (
          <View style={s.chips}>
            {places.map((p) => (
              <Chip key={p.id} title={p.name} active={p.id === place?.id} onPress={() => setPlaceId(p.id)} />
            ))}
          </View>
        )}

        <Card style={s.week}>
          <TouchableOpacity onPress={() => setWeekStart(addDays(weekStart, -7))} style={s.arrow}><Text style={s.arrowText}>‹</Text></TouchableOpacity>
          <View style={{ alignItems: 'center' }}>
            <Text style={ui.sub}>{isThisWeek ? 'This week' : weekLabel}</Text>
            <Text style={s.total}>{total ? fmtDur(total) : '—'}</Text>
          </View>
          <TouchableOpacity onPress={() => !isThisWeek && setWeekStart(addDays(weekStart, 7))} style={s.arrow} disabled={isThisWeek}>
            <Text style={[s.arrowText, isThisWeek && { opacity: 0.2 }]}>›</Text>
          </TouchableOpacity>
        </Card>

        {!place ? (
          <Text style={s.empty}>Add a place to start logging.</Text>
        ) : days.length === 0 ? (
          <Text style={s.empty}>Nothing logged this week.</Text>
        ) : (
          days.map((d) => (
            <Card key={d.key}>
              <TouchableOpacity onPress={() => setOpen(open === d.key ? null : d.key)}>
                <View style={s.dayHead}>
                  <Text style={s.dayName}>{d.date.toLocaleDateString('en-US', { weekday: 'long', month: 'short', day: 'numeric' })}</Text>
                  <Text style={s.dur}>{d.spanMs ? fmtDur(d.spanMs) : '—'}{d.running ? ' so far' : ''}</Text>
                </View>
              </TouchableOpacity>

              <View style={s.inout}>
                <TouchableOpacity style={s.half} onPress={() => setEditing({ kind: 'in', at: d.in?.at || d.date.toISOString() })}>
                  <Text style={s.small}>ARRIVED</Text>
                  <Text style={[s.time, !d.in && s.missing]}>{d.in ? fmtTime(d.in.at) : 'Not logged – tap to add'}</Text>
                </TouchableOpacity>
                <TouchableOpacity style={s.half} onPress={() => setEditing({ kind: 'out', at: d.out?.at || d.in?.at || d.date.toISOString() })}>
                  <Text style={s.small}>BACK</Text>
                  <Text style={[s.time, !d.out && !d.running && s.missing]}>
                    {d.out ? fmtTime(d.out.at) : d.running ? 'Not back yet' : 'Not logged – tap to add'}
                  </Text>
                </TouchableOpacity>
              </View>

              {open === d.key ? (
                <View style={s.punches}>
                  <Label>Everything logged</Label>
                  {d.punches.map((p) => (
                    <TouchableOpacity key={p.id} style={s.punch} onPress={() => setEditing({ punch: p })}>
                      <Text style={ui.text}>{TYPE_LABEL[p.type]}</Text>
                      <Text style={ui.sub}>{fmtTime(p.at)}</Text>
                    </TouchableOpacity>
                  ))}
                </View>
              ) : (
                <Text style={s.more}>Tap the date to see every arrival and departure</Text>
              )}
            </Card>
          ))
        )}
      </ScrollView>

      <TimeEditor
        visible={!!editing}
        title={editing?.punch ? TYPE_LABEL[editing.punch.type] : editing?.kind === 'in' ? 'Arrival time' : 'Return time'}
        initial={editing?.punch?.at || editing?.at}
        onClose={() => setEditing(null)}
        onSave={async (at) => {
          if (editing.punch) await updatePunch(editing.punch.id, at);
          else await setClockTime(place.id, editing.kind, at);
          setEditing(null);
        }}
        onDelete={
          editing?.punch
            ? () =>
                Alert.alert('Delete this entry?', '', [
                  { text: 'Cancel', style: 'cancel' },
                  {
                    text: 'Delete', style: 'destructive',
                    onPress: async () => {
                      await deletePunch(editing.punch.id);
                      setEditing(null);
                    },
                  },
                ])
            : undefined
        }
      />
    </SafeAreaView>
  );
}

const s = StyleSheet.create({
  safe: { flex: 1, backgroundColor: colors.bg },
  content: { padding: 16, paddingBottom: 32 },
  header: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', marginBottom: 12 },
  link: { color: colors.primary, fontWeight: '700', fontSize: 15 },
  chips: { flexDirection: 'row', flexWrap: 'wrap', gap: 8, marginBottom: 12 },
  week: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' },
  arrow: { padding: 8 },
  arrowText: { fontSize: 32, color: colors.primary, fontWeight: '300' },
  total: { fontSize: 28, fontWeight: '800', color: colors.text },
  empty: { color: colors.muted, textAlign: 'center', marginTop: 32, fontSize: 15 },
  dayHead: { flexDirection: 'row', justifyContent: 'space-between', marginBottom: 10 },
  dayName: { fontSize: 15, fontWeight: '700', color: colors.text },
  dur: { fontSize: 15, fontWeight: '700', color: colors.primary },
  inout: { flexDirection: 'row', gap: 8 },
  half: { flex: 1, backgroundColor: colors.surface2, borderRadius: 10, padding: 10 },
  small: { fontSize: 11, fontWeight: '700', color: colors.muted, marginBottom: 2 },
  time: { fontSize: 17, fontWeight: '700', color: colors.text },
  missing: { fontSize: 13, color: colors.warning },
  punches: { marginTop: 12 },
  punch: { flexDirection: 'row', justifyContent: 'space-between', paddingVertical: 8, borderTopWidth: 1, borderTopColor: colors.border },
  more: { fontSize: 12, color: colors.muted, marginTop: 8 },
});

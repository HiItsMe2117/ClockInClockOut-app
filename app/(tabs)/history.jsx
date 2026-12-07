import { useState } from 'react';
import { View, Text, TouchableOpacity, StyleSheet, ScrollView, Alert, Share } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useApp } from '../../src/context';
import { colors } from '../../src/theme';
import { fmtTime, fmtDur } from '../../src/format';
import {
  livePlaces, clockPlace, daysForPlace, startOfWeek, addDays, startOfMonth, addMonths,
  weekTotalMs, periodStats, groupIntoWeeks, weekReport, monthReport,
} from '../../src/logic';
import { Card, Label, Chip, ui } from '../../src/components/ui';
import TimeEditor from '../../src/components/TimeEditor';

const TYPE_LABEL = { arrive: 'Arrived', leave: 'Left', in: 'Arrival (set by hand)', out: 'Return (set by hand)' };
const md = (d) => d.toLocaleDateString('en-US', { month: 'short', day: 'numeric' });

export default function HistoryScreen() {
  const { state, setClockTime, updatePunch, deletePunch } = useApp();
  const places = livePlaces(state);
  const [placeId, setPlaceId] = useState(() => clockPlace(state)?.id || places[0]?.id);
  const [mode, setMode] = useState('week'); // 'week' | 'month'
  const [weekStart, setWeekStart] = useState(() => startOfWeek());
  const [monthStart, setMonthStart] = useState(() => startOfMonth());
  const [open, setOpen] = useState(null); // day key expanded in week view
  const [editing, setEditing] = useState(null); // { kind: 'in'|'out', at } | { punch }

  const place = places.find((p) => p.id === placeId) || clockPlace(state) || places[0];
  const now = new Date();

  const isWeek = mode === 'week';
  const from = isWeek ? weekStart : monthStart;
  const to = isWeek ? addDays(weekStart, 7) : addMonths(monthStart, 1);
  const days = place ? daysForPlace(state, place.id, { from, to, now }) : [];
  const total = weekTotalMs(days); // includes today's running time
  const stats = periodStats(days);
  const isCurrent = isWeek ? startOfWeek().getTime() === weekStart.getTime() : startOfMonth().getTime() === monthStart.getTime();

  const step = (n) => (isWeek ? setWeekStart(addDays(weekStart, 7 * n)) : setMonthStart(addMonths(monthStart, n)));
  const periodLabel = isWeek
    ? isCurrent ? 'This week' : `${md(weekStart)} – ${md(addDays(weekStart, 6))}`
    : monthStart.toLocaleDateString('en-US', { month: 'long', year: 'numeric' });

  const share = () =>
    Share.share({ message: isWeek ? weekReport(state, place.id, weekStart, now) : monthReport(state, place.id, monthStart, now) });

  // From the month table, jump to that day's week with the day opened for editing.
  const openDay = (d) => {
    setWeekStart(startOfWeek(d.date));
    setOpen(d.key);
    setMode('week');
  };

  return (
    <SafeAreaView style={s.safe}>
      <ScrollView contentContainerStyle={s.content}>
        <View style={s.header}>
          <Text style={ui.heading}>History</Text>
          {place && days.length > 0 && (
            <TouchableOpacity onPress={share}><Text style={s.link}>Share {isWeek ? 'week' : 'month'}</Text></TouchableOpacity>
          )}
        </View>

        <View style={s.segment}>
          {['week', 'month'].map((m) => (
            <TouchableOpacity key={m} style={[s.segBtn, mode === m && s.segActive]} onPress={() => setMode(m)}>
              <Text style={[s.segText, mode === m && s.segTextActive]}>{m === 'week' ? 'Week' : 'Month'}</Text>
            </TouchableOpacity>
          ))}
        </View>

        {places.length > 1 && (
          <View style={s.chips}>
            {places.map((p) => (
              <Chip key={p.id} title={p.name} active={p.id === place?.id} onPress={() => setPlaceId(p.id)} />
            ))}
          </View>
        )}

        <Card style={s.period}>
          <TouchableOpacity onPress={() => step(-1)} style={s.arrow}><Text style={s.arrowText}>‹</Text></TouchableOpacity>
          <View style={{ alignItems: 'center' }}>
            <Text style={ui.sub}>{periodLabel}</Text>
            <Text style={s.total}>{total ? fmtDur(total) : '—'}</Text>
            {stats.daysLogged > 0 ? (
              <Text style={s.stats}>
                {stats.daysLogged} day{stats.daysLogged === 1 ? '' : 's'} · avg {fmtDur(stats.avgMs)}
              </Text>
            ) : null}
          </View>
          <TouchableOpacity onPress={() => !isCurrent && step(1)} style={s.arrow} disabled={isCurrent}>
            <Text style={[s.arrowText, isCurrent && { opacity: 0.2 }]}>›</Text>
          </TouchableOpacity>
        </Card>

        {!place ? (
          <Text style={s.empty}>Add a place to start logging.</Text>
        ) : days.length === 0 ? (
          <Text style={s.empty}>Nothing logged this {isWeek ? 'week' : 'month'}.</Text>
        ) : isWeek ? (
          days.map((d) => (
            <DayCard key={d.key} d={d} open={open === d.key} onToggle={() => setOpen(open === d.key ? null : d.key)} onEdit={setEditing} />
          ))
        ) : (
          groupIntoWeeks(days).reverse().map((w) => (
            <Card key={w.weekStart.getTime()} style={s.monthWeek}>
              <View style={s.weekHead}>
                <Text style={s.weekTitle}>Week of {md(w.weekStart)}</Text>
                <Text style={s.dur}>{w.totalMs ? fmtDur(w.totalMs) : '—'}</Text>
              </View>
              <View style={s.tableHead}>
                <Text style={[s.th, s.cDay]}>Day</Text>
                <Text style={[s.th, s.cTime]}>Arrived</Text>
                <Text style={[s.th, s.cTime]}>Back</Text>
                <Text style={[s.th, s.cDur]}>Hours</Text>
              </View>
              {[...w.days].reverse().map((d) => (
                <TouchableOpacity key={d.key} style={s.row} onPress={() => openDay(d)}>
                  <Text style={[s.td, s.cDay]}>{d.date.toLocaleDateString('en-US', { weekday: 'short', day: 'numeric' })}</Text>
                  <Text style={[s.td, s.cTime, !d.in && s.missing]}>{d.in ? fmtTime(d.in.at) : 'missing'}</Text>
                  <Text style={[s.td, s.cTime, !d.out && !d.running && s.missing]}>
                    {d.out ? fmtTime(d.out.at) : d.running ? '…' : 'missing'}
                  </Text>
                  <Text style={[s.td, s.cDur]}>{d.spanMs ? fmtDur(d.spanMs) : '—'}</Text>
                </TouchableOpacity>
              ))}
            </Card>
          ))
        )}
        {!isWeek && days.length > 0 ? <Text style={s.more}>Tap a day to see or fix its times.</Text> : null}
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

function DayCard({ d, open, onToggle, onEdit }) {
  return (
    <Card>
      <TouchableOpacity onPress={onToggle}>
        <View style={s.dayHead}>
          <Text style={s.dayName}>{d.date.toLocaleDateString('en-US', { weekday: 'long', month: 'short', day: 'numeric' })}</Text>
          <Text style={s.dur}>{d.spanMs ? fmtDur(d.spanMs) : '—'}{d.running ? ' so far' : ''}</Text>
        </View>
      </TouchableOpacity>

      <View style={s.inout}>
        <TouchableOpacity style={s.half} onPress={() => onEdit({ kind: 'in', at: d.in?.at || d.date.toISOString() })}>
          <Text style={s.small}>ARRIVED</Text>
          <Text style={[s.time, !d.in && s.missingBig]}>{d.in ? fmtTime(d.in.at) : 'Not logged – tap to add'}</Text>
        </TouchableOpacity>
        <TouchableOpacity style={s.half} onPress={() => onEdit({ kind: 'out', at: d.out?.at || d.in?.at || d.date.toISOString() })}>
          <Text style={s.small}>BACK</Text>
          <Text style={[s.time, !d.out && !d.running && s.missingBig]}>
            {d.out ? fmtTime(d.out.at) : d.running ? 'Not back yet' : 'Not logged – tap to add'}
          </Text>
        </TouchableOpacity>
      </View>

      {open ? (
        <View style={s.punches}>
          <Label>Everything logged</Label>
          {d.punches.map((p) => (
            <TouchableOpacity key={p.id} style={s.punch} onPress={() => onEdit({ punch: p })}>
              <Text style={ui.text}>{TYPE_LABEL[p.type]}</Text>
              <Text style={ui.sub}>{fmtTime(p.at)}</Text>
            </TouchableOpacity>
          ))}
        </View>
      ) : (
        <Text style={s.more}>Tap the date to see every arrival and departure</Text>
      )}
    </Card>
  );
}

const s = StyleSheet.create({
  safe: { flex: 1, backgroundColor: colors.bg },
  content: { padding: 16, paddingBottom: 32 },
  header: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', marginBottom: 12 },
  link: { color: colors.primary, fontWeight: '700', fontSize: 15 },

  segment: {
    flexDirection: 'row', backgroundColor: colors.surface, borderRadius: 10, padding: 3,
    borderWidth: 1, borderColor: colors.border, marginBottom: 12,
  },
  segBtn: { flex: 1, paddingVertical: 8, borderRadius: 8, alignItems: 'center' },
  segActive: { backgroundColor: colors.primary },
  segText: { fontSize: 14, fontWeight: '700', color: colors.muted },
  segTextActive: { color: '#fff' },

  chips: { flexDirection: 'row', flexWrap: 'wrap', gap: 8, marginBottom: 12 },
  period: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' },
  arrow: { padding: 8 },
  arrowText: { fontSize: 32, color: colors.primary, fontWeight: '300' },
  total: { fontSize: 28, fontWeight: '800', color: colors.text },
  stats: { fontSize: 12, color: colors.muted, marginTop: 2 },
  empty: { color: colors.muted, textAlign: 'center', marginTop: 32, fontSize: 15 },

  dayHead: { flexDirection: 'row', justifyContent: 'space-between', marginBottom: 10 },
  dayName: { fontSize: 15, fontWeight: '700', color: colors.text },
  dur: { fontSize: 15, fontWeight: '700', color: colors.primary },
  inout: { flexDirection: 'row', gap: 8 },
  half: { flex: 1, backgroundColor: colors.surface2, borderRadius: 10, padding: 10 },
  small: { fontSize: 11, fontWeight: '700', color: colors.muted, marginBottom: 2 },
  time: { fontSize: 17, fontWeight: '700', color: colors.text },
  missingBig: { fontSize: 13, color: colors.warning },
  punches: { marginTop: 12 },
  punch: { flexDirection: 'row', justifyContent: 'space-between', paddingVertical: 8, borderTopWidth: 1, borderTopColor: colors.border },
  more: { fontSize: 12, color: colors.muted, marginTop: 8 },

  monthWeek: { paddingVertical: 12 },
  weekHead: { flexDirection: 'row', justifyContent: 'space-between', marginBottom: 8 },
  weekTitle: { fontSize: 15, fontWeight: '700', color: colors.text },
  tableHead: { flexDirection: 'row', paddingBottom: 6, borderBottomWidth: 1, borderBottomColor: colors.border },
  th: { fontSize: 11, fontWeight: '700', color: colors.muted, textTransform: 'uppercase' },
  row: { flexDirection: 'row', paddingVertical: 9, borderBottomWidth: 1, borderBottomColor: colors.border },
  td: { fontSize: 14, color: colors.text, fontVariant: ['tabular-nums'] },
  cDay: { flex: 1.1 },
  cTime: { flex: 1.3 },
  cDur: { flex: 1, textAlign: 'right' },
  missing: { color: colors.warning },
});

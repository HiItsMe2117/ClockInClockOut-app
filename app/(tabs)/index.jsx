import { useState, useEffect } from 'react';
import { View, Text, StyleSheet, ScrollView, TouchableOpacity } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useRouter } from 'expo-router';
import * as Haptics from 'expo-haptics';
import { useApp } from '../../src/context';
import { colors } from '../../src/theme';
import { fmtTime, fmtDur } from '../../src/format';
import { clockPlace, livePlaces, daysForPlace, dayKey } from '../../src/logic';
import { Card, Label, Button, ui } from '../../src/components/ui';
import TimeEditor from '../../src/components/TimeEditor';
import AutoClockCard from '../../src/components/AutoClockCard';

function useNow(intervalMs = 30000) {
  const [now, setNow] = useState(new Date());
  useEffect(() => {
    const id = setInterval(() => setNow(new Date()), intervalMs);
    return () => clearInterval(id);
  }, [intervalMs]);
  return now;
}

export default function TodayScreen() {
  const { state, tracking, setClockTime } = useApp();
  const router = useRouter();
  const now = useNow();
  const [editing, setEditing] = useState(null); // 'in' | 'out'

  const shop = clockPlace(state);
  const todayStart = new Date(now);
  todayStart.setHours(0, 0, 0, 0);
  const today = shop ? daysForPlace(state, shop.id, { from: todayStart, now })[0] : null;
  const atShop = shop ? state.presence[shop.id] : null;

  const punchNow = async (kind) => {
    await setClockTime(shop.id, kind, new Date());
    Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success);
  };

  // Visits to other places today (home, gym, ...).
  const otherVisits = livePlaces(state)
    .filter((p) => !p.isClock)
    .map((p) => ({ place: p, day: daysForPlace(state, p.id, { from: todayStart, now })[0] }))
    .filter((v) => v.day && v.day.key === dayKey(now));

  const dateLabel = now.toLocaleDateString('en-US', { weekday: 'long', month: 'long', day: 'numeric' });

  return (
    <SafeAreaView style={s.safe}>
      <ScrollView contentContainerStyle={s.content}>
        <Text style={ui.heading}>Today</Text>
        <Text style={[ui.sub, { marginBottom: 16 }]}>{dateLabel}</Text>

        {!shop ? (
          <Card>
            <Label>Get started</Label>
            <Text style={[ui.text, { marginBottom: 12 }]}>
              Add your shop. Backpunch logs when you get there in the morning and when you bring the van back, so you have the real times when you fix your timesheet.
            </Text>
            <Button title="Add my shop" onPress={() => router.push({ pathname: '/place/[id]', params: { id: 'new', clock: '1', name: 'Shop' } })} />
          </Card>
        ) : (
          <>
            <ClockCard
              shop={shop}
              today={today}
              atShop={atShop}
              tracking={tracking}
              onEdit={setEditing}
            />

            {!today?.in ? (
              <Button title="Log arrival now" kind="success" onPress={() => punchNow('in')} style={s.action} />
            ) : !today.out || !today.outIsFinal ? (
              <Button title="Log return now" kind="primary" onPress={() => punchNow('out')} style={s.action} />
            ) : null}
          </>
        )}

        <AutoClockCard />

        {otherVisits.length > 0 && (
          <Card>
            <Label>Other places today</Label>
            {otherVisits.map(({ place, day }) => (
              <View key={place.id} style={s.visit}>
                <Text style={ui.text}>{place.name}</Text>
                <Text style={ui.sub}>
                  {day.in ? fmtTime(day.in.at) : '?'} – {day.out ? fmtTime(day.out.at) : day.running ? 'now' : '?'}
                </Text>
              </View>
            ))}
          </Card>
        )}
      </ScrollView>

      <TimeEditor
        visible={!!editing}
        title={editing === 'in' ? 'Arrival time' : 'Return time'}
        initial={editing === 'in' ? today?.in?.at : today?.out?.at}
        onClose={() => setEditing(null)}
        onSave={async (d) => {
          await setClockTime(shop.id, editing, d);
          setEditing(null);
        }}
      />
    </SafeAreaView>
  );
}

function ClockCard({ shop, today, atShop, tracking, onEdit }) {
  const inT = today?.in;
  const outT = today?.out;

  let headline = 'Not at the shop yet';
  let note = tracking ? `Your arrival gets logged when you get to ${shop.name}.` : 'Log it below, or turn on automatic logging.';
  if (inT && !outT) {
    headline = 'Day in progress';
    note = atShop
      ? `At ${shop.name}.`
      : `Out on the job. Your return gets logged when you get back to ${shop.name}.`;
  } else if (inT && outT) {
    headline = 'Back at the shop';
    note = today.awayAfterOut
      ? `You left again. If you come back to ${shop.name} today, that return replaces this one.`
      : outT.type === 'out' ? 'Set by hand.' : `Back at ${shop.name}.`;
  }

  return (
    <Card tone={inT && !outT ? 'good' : undefined}>
      <Label>{shop.name}</Label>
      <Text style={[s.status, { color: inT && !outT ? colors.success : colors.text }]}>{headline}</Text>

      <View style={s.times}>
        <TimeBox label="Arrived" punch={inT} onPress={() => onEdit('in')} />
        <TimeBox label="Back" punch={outT} onPress={() => onEdit('out')} disabled={!inT} />
        <View style={s.timeBox}>
          <Text style={s.timeLabel}>Hours</Text>
          <Text style={s.timeValue}>{today?.spanMs ? fmtDur(today.spanMs) : '—'}</Text>
        </View>
      </View>

      <Text style={ui.sub}>{note}</Text>
      {inT ? <Text style={s.hint}>Tap a time to fix it.</Text> : null}
    </Card>
  );
}

function TimeBox({ label, punch, onPress, disabled }) {
  return (
    <TouchableOpacity style={s.timeBox} onPress={onPress} disabled={disabled}>
      <Text style={s.timeLabel}>{label}</Text>
      <Text style={s.timeValue}>{punch ? fmtTime(punch.at) : '—'}</Text>
      {punch?.source === 'manual' ? <Text style={s.manual}>edited</Text> : null}
    </TouchableOpacity>
  );
}

const s = StyleSheet.create({
  safe: { flex: 1, backgroundColor: colors.bg },
  content: { padding: 16, paddingBottom: 32 },
  status: { fontSize: 30, fontWeight: '800', marginBottom: 12 },
  times: { flexDirection: 'row', gap: 8, marginBottom: 12 },
  timeBox: { flex: 1, backgroundColor: colors.surface2, borderRadius: 10, padding: 10, borderWidth: 1, borderColor: colors.border },
  timeLabel: { fontSize: 11, fontWeight: '700', color: colors.muted, textTransform: 'uppercase', marginBottom: 2 },
  timeValue: { fontSize: 18, fontWeight: '800', color: colors.text, fontVariant: ['tabular-nums'] },
  manual: { fontSize: 10, color: colors.warning, fontWeight: '700', marginTop: 2 },
  hint: { fontSize: 12, color: colors.muted, marginTop: 6 },
  action: { marginBottom: 12, paddingVertical: 18 },
  visit: { flexDirection: 'row', justifyContent: 'space-between', paddingVertical: 6 },
});

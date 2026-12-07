import { useState } from 'react';
import { View, Text, Switch, StyleSheet, Alert, Platform } from 'react-native';
import { useApp } from '../context';
import { colors } from '../theme';
import { openSettings, SETTINGS_STEPS } from '../permissions';
import { Card, Button, ui } from './ui';

const EXPLAIN =
  Platform.OS === 'ios'
    ? 'iPhone will ask twice.\n\n1. Pick "Allow While Using App".\n2. Right after, pick "Change to Always Allow".\n\n"Always" is what lets Backpunch log you at the shop while the app is closed and your phone is in your pocket.'
    : 'Android will ask twice.\n\n1. Pick "While using the app".\n2. On the next screen, pick "Allow all the time".\n\nThat is what lets Backpunch log you at the shop while the app is closed.';

// Automatic logging switch, plus a loud warning whenever location isn't set to Always.
export default function AutoClockCard() {
  const { tracking, health, state, startTracking, stopTracking, requestNotifications } = useApp();
  const [busy, setBusy] = useState(false);

  const wants = tracking || state.wantsTracking;
  const always = health?.location === 'always';
  const needsLocation = wants && (!always || health?.precise === false);

  const sendToSettings = () =>
    Alert.alert('One more step', SETTINGS_STEPS + '\n\nAutomatic logging turns on by itself when you come back.', [
      { text: 'Not now', style: 'cancel' },
      { text: 'Open Settings', onPress: openSettings },
    ]);

  const turnOn = async () => {
    setBusy(true);
    try {
      const res = await startTracking();
      if (res.ok) {
        if (health && !health.notifications && !health.notificationsAsked) await requestNotifications();
      } else if (res.needsSettings) sendToSettings();
      else if (res.reason) Alert.alert('Automatic logging', res.reason);
    } finally {
      setBusy(false);
    }
  };

  const onToggle = (on) => {
    if (!on) return stopTracking();
    // Explain before the system popups appear, since they only show once.
    if (health && !always && health.location !== 'denied') {
      Alert.alert('Allow location "Always"', EXPLAIN, [
        { text: 'Cancel', style: 'cancel' },
        { text: 'Continue', onPress: turnOn },
      ]);
    } else turnOn();
  };

  return (
    <>
      {needsLocation ? (
        <Card style={s.warn}>
          <Text style={s.warnTitle}>⚠️ Automatic logging is waiting on location</Text>
          <Text style={s.warnBody}>
            {health?.precise === false
              ? 'Location is set to Approximate. Backpunch needs Precise location to tell when you reach the shop.'
              : health?.location === 'whenInUse'
                ? 'Location is set to "While Using the App". Backpunch can\'t log anything while it\'s closed, so you\'d miss arrivals.'
                : health?.location === 'notAsked'
                  ? 'Backpunch hasn\'t been given location access yet.'
                  : 'Location access is off, so Backpunch can\'t log anything automatically.'}
          </Text>
          {health?.location === 'notAsked' ? (
            <Button title="Allow location" onPress={() => onToggle(true)} />
          ) : (
            <>
              <Text style={s.warnSteps}>{SETTINGS_STEPS}</Text>
              <Button title="Open Settings" onPress={openSettings} />
            </>
          )}
        </Card>
      ) : null}

      <Card tone={tracking && always ? 'good' : undefined}>
        <View style={ui.row}>
          <View style={ui.flex1}>
            <Text style={s.label}>Automatic logging</Text>
            <Text style={ui.sub}>
              {tracking && always
                ? 'On. Works with the app closed and the phone locked.'
                : wants
                  ? 'Waiting for location access (see above).'
                  : "Off. Turn on so you don't have to remember."}
            </Text>
          </View>
          <Switch
            value={wants}
            onValueChange={onToggle}
            disabled={busy}
            trackColor={{ false: colors.border, true: colors.primary }}
            thumbColor="#fff"
          />
        </View>

        {tracking && always && health && !health.notifications ? (
          <View style={s.notif}>
            <Text style={[ui.sub, ui.flex1]}>Notifications are off, so you won't get the reminder to clock in when you arrive.</Text>
            <Button title="Turn on" kind="ghost" onPress={requestNotifications} style={s.notifBtn} />
          </View>
        ) : null}
      </Card>
    </>
  );
}

const s = StyleSheet.create({
  warn: { backgroundColor: 'rgba(245,158,11,0.10)', borderColor: 'rgba(245,158,11,0.5)' },
  warnTitle: { fontSize: 16, fontWeight: '800', color: colors.warning, marginBottom: 6 },
  warnBody: { fontSize: 14, color: colors.text, lineHeight: 20, marginBottom: 8 },
  warnSteps: { fontSize: 13, color: colors.muted, lineHeight: 19, marginBottom: 12 },
  label: { fontSize: 15, fontWeight: '700', color: colors.text, marginBottom: 2 },
  notif: { flexDirection: 'row', alignItems: 'center', gap: 10, marginTop: 12, paddingTop: 12, borderTopWidth: 1, borderTopColor: colors.border },
  notifBtn: { paddingVertical: 8 },
});

import { useState, useEffect, useCallback } from 'react';
import {
  View, Text, TouchableOpacity, Switch, StyleSheet, ScrollView,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import * as Location from 'expo-location';
import * as Haptics from 'expo-haptics';
import { useApp } from '../../src/context';
import { LOCATION_TASK } from '../../src/tasks';
import { colors } from '../../src/theme';
import { fmtTime, fmtDate, fmtDur } from '../../src/format';

export default function StatusScreen() {
  const { state, updateState } = useApp();
  const [tracking, setTracking] = useState(false);
  const [elapsed, setElapsed] = useState('');

  // Sync tracking state with what the OS actually has running
  useEffect(() => {
    Location.hasStartedLocationUpdatesAsync(LOCATION_TASK)
      .then(setTracking)
      .catch(() => setTracking(false));
  }, []);

  // Elapsed time ticker
  useEffect(() => {
    if (!state.isClockedIn || !state.clockInTime) { setElapsed(''); return; }
    const tick = () => setElapsed(fmtDur(Date.now() - new Date(state.clockInTime).getTime()));
    tick();
    const id = setInterval(tick, 30000);
    return () => clearInterval(id);
  }, [state.isClockedIn, state.clockInTime]);

  const clockIn = useCallback(async () => {
    const now = new Date().toISOString();
    await updateState({
      isClockedIn: true,
      clockInTime: now,
      log: [{ id: Date.now(), clockIn: now, clockOut: null }, ...state.log],
    });
    Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success);
  }, [state.log, updateState]);

  const clockOut = useCallback(async () => {
    const now = new Date().toISOString();
    const log = state.log.map((e) =>
      !e.clockOut ? { ...e, clockOut: now } : e
    );
    await updateState({ isClockedIn: false, clockInTime: null, log });
    Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success);
  }, [state.log, updateState]);

  const toggleTracking = useCallback(async () => {
    if (tracking) {
      await Location.stopLocationUpdatesAsync(LOCATION_TASK);
      await updateState({ locationStatus: 'unknown' });
      setTracking(false);
      return;
    }

    const { status: fg } = await Location.requestForegroundPermissionsAsync();
    if (fg !== 'granted') {
      alert('Location permission is required for auto clock in/out.');
      return;
    }
    const { status: bg } = await Location.requestBackgroundPermissionsAsync();
    if (bg !== 'granted') {
      alert('Background location was denied. Auto clock in/out will only work while the app is open.');
    }

    await Location.startLocationUpdatesAsync(LOCATION_TASK, {
      accuracy: Location.Accuracy.Balanced,
      timeInterval: 60000,       // Check at most once per minute
      distanceInterval: 30,      // Or when moved 30m
      showsBackgroundLocationIndicator: true,
      foregroundService: {
        notificationTitle: 'ClockIn is active',
        notificationBody: 'Monitoring your location for clock in/out',
        notificationColor: '#4f8ef7',
      },
      pausesUpdatesAutomatically: false,
    });
    setTracking(true);
  }, [tracking, updateState]);

  const { isClockedIn, locationStatus } = state;

  const locationInfo = {
    at_work:    { icon: '🏗️', label: 'At Work Site', sub: 'Within detection zone' },
    at_shop:    { icon: '🏠', label: 'At Shop / Depot', sub: 'Within detection zone' },
    in_transit: { icon: '🚐', label: 'In Transit', sub: 'Not near a saved location' },
  }[locationStatus] ?? {
    icon: '📡',
    label: tracking ? 'GPS Active' : 'Tracking Off',
    sub: tracking ? 'Set locations to enable detection' : 'Enable tracking to auto-detect arrivals',
  };

  return (
    <SafeAreaView style={s.safe}>
      <ScrollView contentContainerStyle={s.content}>
        <Text style={s.heading}>Clock In / Out</Text>

        {/* Status card */}
        <View style={[s.card, isClockedIn && s.cardActive]}>
          <Text style={s.cardLabel}>CURRENT STATUS</Text>
          <Text style={[s.statusText, isClockedIn ? s.statusIn : s.statusOut]}>
            {isClockedIn ? 'Clocked In' : 'Not Clocked In'}
          </Text>
          {isClockedIn ? (
            <>
              <Text style={s.cardSub}>
                Since {fmtTime(state.clockInTime)} · {fmtDate(state.clockInTime)}
              </Text>
              {elapsed ? (
                <View style={s.badge}>
                  <Text style={s.badgeText}>⏱ {elapsed}</Text>
                </View>
              ) : null}
            </>
          ) : (
            <Text style={s.cardSub}>
              {(() => {
                const last = state.log.find((e) => e.clockOut);
                return last
                  ? `Last out: ${fmtTime(last.clockOut)} · ${fmtDate(last.clockOut)}`
                  : 'No previous shifts';
              })()}
            </Text>
          )}
        </View>

        {/* Main action button */}
        <TouchableOpacity
          style={[s.actionBtn, isClockedIn ? s.btnOut : s.btnIn]}
          onPress={isClockedIn ? clockOut : clockIn}
          activeOpacity={0.8}
        >
          <Text style={s.actionBtnText}>{isClockedIn ? 'Clock Out' : 'Clock In'}</Text>
        </TouchableOpacity>

        {/* Tracking toggle */}
        <View style={s.card}>
          <View style={s.row}>
            <View style={s.flex1}>
              <Text style={s.rowLabel}>Location Tracking</Text>
              <Text style={s.rowSub}>
                {tracking ? 'Background GPS active — works with screen off' : 'Tap to start auto detection'}
              </Text>
            </View>
            <Switch
              value={tracking}
              onValueChange={toggleTracking}
              trackColor={{ false: colors.border, true: colors.primary }}
              thumbColor="#fff"
            />
          </View>
        </View>

        {/* Location status badge */}
        <View style={s.card}>
          <View style={s.row}>
            <Text style={s.locationIcon}>{locationInfo.icon}</Text>
            <View style={s.flex1}>
              <Text style={s.rowLabel}>{locationInfo.label}</Text>
              <Text style={s.rowSub}>{locationInfo.sub}</Text>
            </View>
          </View>
        </View>
      </ScrollView>
    </SafeAreaView>
  );
}

const s = StyleSheet.create({
  safe: { flex: 1, backgroundColor: colors.bg },
  content: { padding: 16, paddingBottom: 24 },
  heading: { fontSize: 24, fontWeight: '800', color: colors.text, marginBottom: 16 },

  card: {
    backgroundColor: colors.surface,
    borderRadius: 12,
    padding: 16,
    marginBottom: 12,
    borderWidth: 1,
    borderColor: colors.border,
  },
  cardActive: {
    backgroundColor: 'rgba(34,197,94,0.08)',
    borderColor: 'rgba(34,197,94,0.3)',
  },
  cardLabel: {
    fontSize: 11, fontWeight: '700', letterSpacing: 1,
    color: colors.muted, marginBottom: 4,
  },
  statusText: { fontSize: 30, fontWeight: '800', marginBottom: 4 },
  statusIn: { color: colors.success },
  statusOut: { color: colors.muted },
  cardSub: { fontSize: 14, color: colors.muted },
  badge: {
    alignSelf: 'flex-start', marginTop: 8,
    backgroundColor: 'rgba(34,197,94,0.18)',
    paddingHorizontal: 10, paddingVertical: 3, borderRadius: 20,
  },
  badgeText: { fontSize: 14, fontWeight: '700', color: colors.success },

  actionBtn: {
    borderRadius: 12, paddingVertical: 20,
    alignItems: 'center', marginBottom: 12,
  },
  btnIn: { backgroundColor: colors.success },
  btnOut: { backgroundColor: colors.danger },
  actionBtnText: { fontSize: 19, fontWeight: '800', color: '#fff', letterSpacing: 0.5 },

  row: { flexDirection: 'row', alignItems: 'center', gap: 12 },
  flex1: { flex: 1 },
  rowLabel: { fontSize: 15, fontWeight: '600', color: colors.text, marginBottom: 2 },
  rowSub: { fontSize: 12, color: colors.muted },
  locationIcon: { fontSize: 24 },
});

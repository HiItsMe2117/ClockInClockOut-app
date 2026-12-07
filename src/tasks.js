import * as TaskManager from 'expo-task-manager';
import * as Notifications from 'expo-notifications';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { haversine, fmtTime, fmtDur } from './format';

export const LOCATION_TASK = 'cico-background-location';
export const STORAGE_KEY = 'cico_state';

// Must be defined at the top level of the module, before any components mount.
TaskManager.defineTask(LOCATION_TASK, async ({ data, error }) => {
  if (error) return;
  if (!data?.locations?.length) return;

  const { latitude, longitude } = data.locations[0].coords;

  try {
    const raw = await AsyncStorage.getItem(STORAGE_KEY);
    if (!raw) return;
    const state = JSON.parse(raw);
    const { workLocation, shopLocation, radius = 200, isClockedIn, locationStatus: prevStatus } = state;

    // Determine new geofence status
    let newStatus = workLocation || shopLocation ? 'in_transit' : 'unknown';
    if (workLocation && haversine(latitude, longitude, workLocation.lat, workLocation.lng) <= radius) {
      newStatus = 'at_work';
    } else if (shopLocation && haversine(latitude, longitude, shopLocation.lat, shopLocation.lng) <= radius) {
      newStatus = 'at_shop';
    }

    // No change — nothing to do
    if (newStatus === prevStatus) return;

    const newState = { ...state, locationStatus: newStatus };

    if (newStatus === 'at_work' && !isClockedIn) {
      // Auto clock in
      const now = new Date().toISOString();
      newState.isClockedIn = true;
      newState.clockInTime = now;
      newState.log = [{ id: Date.now(), clockIn: now, clockOut: null }, ...(state.log || [])];
      await Notifications.scheduleNotificationAsync({
        content: {
          title: '✅ Clocked In',
          body: `Arrived at work · ${fmtTime(now)}`,
          sound: true,
        },
        trigger: null,
      });
    } else if (newStatus === 'at_shop' && isClockedIn) {
      // Auto clock out
      const now = new Date().toISOString();
      const log = [...(state.log || [])];
      const entry = log.find((e) => !e.clockOut);
      if (entry) entry.clockOut = now;
      const dur = entry ? fmtDur(new Date(now) - new Date(entry.clockIn)) : '';
      newState.isClockedIn = false;
      newState.clockInTime = null;
      newState.log = log;
      await Notifications.scheduleNotificationAsync({
        content: {
          title: '✅ Clocked Out',
          body: `Back at shop${dur ? ` · ${dur} shift` : ''}`,
          sound: true,
        },
        trigger: null,
      });
    }

    await AsyncStorage.setItem(STORAGE_KEY, JSON.stringify(newState));
  } catch (e) {
    // Silently ignore storage errors in background
  }
});

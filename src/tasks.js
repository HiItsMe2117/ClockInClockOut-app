import * as TaskManager from 'expo-task-manager';
import * as Location from 'expo-location';
import * as Notifications from 'expo-notifications';
import { loadState, mutate } from './storage';
import { applyAutoEvent, livePlaces, daysForPlace } from './logic';
import { syncNow } from './sync';
import { fmtTime } from './format';

export const GEOFENCE_TASK = 'cico-places-geofence';
const OLD_LOCATION_TASK = 'cico-background-location';

// Must be defined at the top level, before any screen mounts. The phone wakes the app and runs this
// when you cross the edge of a saved place, even if the app was closed.
TaskManager.defineTask(GEOFENCE_TASK, async ({ data, error }) => {
  if (error || !data?.region) return;
  const type =
    data.eventType === Location.GeofencingEventType.Enter ? 'arrive'
    : data.eventType === Location.GeofencingEventType.Exit ? 'leave'
    : null;
  if (!type) return;

  const placeId = data.region.identifier;
  const now = new Date();
  let logged = null;
  let state;
  try {
    state = await mutate((s) => {
      const r = applyAutoEvent(s, placeId, type, now);
      logged = r.logged;
      return r.state;
    });
  } catch (_) {
    return;
  }

  if (logged) {
    await notifyClock(state, placeId, logged).catch(() => {});
    await syncNow({ pull: false }).catch(() => {});
  }
});

// Only the clock place (the shop) gets a notification; home/gym visits are logged quietly.
async function notifyClock(state, placeId, punch) {
  const place = state.places.find((p) => p.id === placeId);
  if (!place?.isClock || punch.type !== 'arrive') return;
  const [today] = daysForPlace(state, placeId, { now: new Date(punch.at) });
  const isOut = today?.out?.id === punch.id;
  await Notifications.scheduleNotificationAsync({
    content: isOut
      ? { title: `Clocked out · ${fmtTime(punch.at)}`, body: `Back at ${place.name}. If you head out and come back again today, the later time counts.` }
      : { title: `Clocked in · ${fmtTime(punch.at)}`, body: `Arrived at ${place.name}.` },
    trigger: null,
  });
}

export async function isTracking() {
  try {
    return await Location.hasStartedGeofencingAsync(GEOFENCE_TASK);
  } catch (_) {
    return false;
  }
}

// Ask for location permission (including "Always"), then watch every saved place.
// Returns { ok: true } or { ok: false, reason }.
export async function startTracking() {
  const places = livePlaces(await loadState());
  if (!places.length) return { ok: false, reason: 'Add a place first (Places tab).' };

  const fg = await Location.requestForegroundPermissionsAsync();
  if (fg.status !== 'granted') {
    return { ok: false, reason: 'Location permission is needed to notice when you get to a place.' };
  }
  const bg = await Location.requestBackgroundPermissionsAsync();
  if (bg.status !== 'granted') {
    return {
      ok: false,
      reason:
        'Auto clock-in needs location set to "Always" (iPhone) or "Allow all the time" (Android). ' +
        'Change it in your phone Settings > ClockIn > Location, then try again.',
    };
  }
  await rearm(places);
  return { ok: true };
}

// (Re)start watching with the current list of places. Call after places change.
async function rearm(places) {
  await mutate((s) => ({ ...s, armedAt: new Date().toISOString() }));
  await Location.startGeofencingAsync(
    GEOFENCE_TASK,
    places.map((p) => ({
      identifier: p.id,
      latitude: p.lat,
      longitude: p.lng,
      radius: p.radius,
      notifyOnEnter: true,
      notifyOnExit: true,
    }))
  );
}

export async function refreshTracking() {
  if (!(await isTracking())) return;
  const places = livePlaces(await loadState());
  if (!places.length) return stopTracking();
  await rearm(places);
}

export async function stopTracking() {
  if (await isTracking()) await Location.stopGeofencingAsync(GEOFENCE_TASK);
  await mutate((s) => ({ ...s, presence: {} }));
}

// Version 1 of the app used continuous GPS. Turn that off if it's still registered.
export async function cleanupOldTracking() {
  try {
    if (await TaskManager.isTaskRegisteredAsync(OLD_LOCATION_TASK)) {
      await TaskManager.unregisterTaskAsync(OLD_LOCATION_TASK);
    }
  } catch (_) {}
}

import * as TaskManager from 'expo-task-manager';
import * as Location from 'expo-location';
import * as Notifications from 'expo-notifications';
import { loadState, mutate } from './storage';
import { applyAutoEvent, livePlaces, daysForPlace } from './logic';
import { fmtTime } from './format';
import { requestAlways } from './permissions';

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

  if (logged) await notifyClock(state, placeId, logged).catch(() => {});
});

// Only the shop gets a notification (with a nudge to punch in/out on your timesheet app); home/gym visits are logged quietly.
async function notifyClock(state, placeId, punch) {
  const place = state.places.find((p) => p.id === placeId);
  if (!place?.isClock || punch.type !== 'arrive') return;
  const [today] = daysForPlace(state, placeId, { now: new Date(punch.at) });
  const isOut = today?.out?.id === punch.id;
  const on = state.timesheetApp ? ` on ${state.timesheetApp}` : '';
  await Notifications.scheduleNotificationAsync({
    content: isOut
      ? { title: `Back at ${place.name} · ${fmtTime(punch.at)}`, body: `Logged. Don't forget to clock out${on}.` }
      : { title: `Arrived at ${place.name} · ${fmtTime(punch.at)}`, body: `Logged. Don't forget to clock in${on}.` },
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

// Ask for "Always" location if needed, then watch every saved place.
// Returns { ok: true } or { ok: false, reason, needsSettings }.
export async function startTracking() {
  // Ask first, even with no places yet: on iPhone the app doesn't appear under Settings > Location until it has asked.
  if ((await requestAlways()) !== 'always') return { ok: false, needsSettings: true };
  const places = livePlaces(await loadState());
  if (!places.length) return { ok: false, reason: 'Location is allowed. Now add your shop and automatic logging starts by itself.' };
  await rearm(places);
  return { ok: true };
}

// Start without prompting, if "Always" is already granted. Used when coming back from Settings.
export async function startIfAllowed() {
  const places = livePlaces(await loadState());
  if (!places.length || (await isTracking())) return false;
  const bg = await Location.getBackgroundPermissionsAsync();
  if (bg.status !== 'granted') return false;
  await rearm(places);
  return true;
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

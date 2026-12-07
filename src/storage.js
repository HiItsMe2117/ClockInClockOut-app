import AsyncStorage from '@react-native-async-storage/async-storage';
import { migrate, defaultState } from './logic';

const STORAGE_KEY = 'cico_state';

const listeners = new Set();
let queue = Promise.resolve();

export async function loadState() {
  try {
    const raw = await AsyncStorage.getItem(STORAGE_KEY);
    return migrate(raw ? JSON.parse(raw) : null);
  } catch (_) {
    return migrate(null);
  }
}

// Every write goes through here: read the latest saved state, change it, save it.
// Writes are queued so the background geofence task and the screens can't overwrite each other.
export function mutate(fn) {
  const run = queue.then(async () => {
    const next = fn(await loadState());
    await AsyncStorage.setItem(STORAGE_KEY, JSON.stringify(next));
    listeners.forEach((l) => l(next));
    return next;
  });
  queue = run.catch(() => {});
  return run;
}

// Wipe everything on this phone (used on sign-out so the next person can't see it).
export function clearState() {
  return mutate(() => ({ ...defaultState }));
}

export function subscribe(listener) {
  listeners.add(listener);
  return () => listeners.delete(listener);
}

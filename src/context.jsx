import React, { createContext, useContext, useState, useEffect, useCallback, useMemo } from 'react';
import { AppState } from 'react-native';
import { loadState, mutate, subscribe, clearState } from './storage';
import * as logic from './logic';
import { isTracking, startTracking, startIfAllowed, stopTracking, refreshTracking, cleanupOldTracking } from './tasks';
import { getPermissionHealth, requestNotifications } from './permissions';

// Everything is stored on this phone only. Nothing is sent anywhere.
const AppContext = createContext(null);

export function AppProvider({ children }) {
  const [state, setState] = useState(logic.defaultState);
  const [tracking, setTracking] = useState(false);
  const [health, setHealth] = useState(null);
  const [ready, setReady] = useState(false);

  // Re-read everything. Also runs every time the app comes back to the front, e.g. from Settings:
  // if auto clock-in was switched on but was waiting for "Always", it starts now by itself.
  const refresh = useCallback(async () => {
    const s = await loadState();
    setState(s);
    const h = await getPermissionHealth().catch(() => null);
    setHealth(h);
    if (s.wantsTracking && h?.location === 'always') await startIfAllowed().catch(() => {});
    setTracking(await isTracking());
  }, []);

  useEffect(() => {
    cleanupOldTracking();
    const unsub = subscribe(setState);
    refresh().finally(() => setReady(true));

    // The background task may have logged arrivals while the app was closed.
    const appSub = AppState.addEventListener('change', (next) => {
      if (next === 'active') refresh();
    });

    return () => {
      unsub();
      appSub.remove();
    };
  }, [refresh]);

  const actions = useMemo(
    () => ({
      setName: (name) => mutate((s) => ({ ...s, name: name.trim() })),
      setTimesheetApp: (v) => mutate((s) => ({ ...s, timesheetApp: v.trim() })),

      savePlace: async (place) => {
        await mutate((s) => logic.savePlace(s, place));
        await refreshTracking();
        await refresh(); // first place saved + auto clock-in already wanted -> start now
      },
      deletePlace: async (id) => {
        await mutate((s) => logic.deletePlace(s, id));
        await refreshTracking();
        setTracking(await isTracking());
      },

      setClockTime: (placeId, kind, at) => mutate((s) => logic.setClockTime(s, placeId, kind, at)),
      updatePunch: (id, at) => mutate((s) => logic.updatePunch(s, id, at)),
      deletePunch: (id) => mutate((s) => logic.deletePunch(s, id)),

      // Remembers that you want auto clock-in even if permission isn't there yet,
      // so it switches on by itself once "Always" is allowed.
      startTracking: async () => {
        await mutate((s) => ({ ...s, wantsTracking: true }));
        const res = await startTracking();
        setTracking(await isTracking());
        setHealth(await getPermissionHealth().catch(() => null));
        return res;
      },
      stopTracking: async () => {
        await mutate((s) => ({ ...s, wantsTracking: false }));
        await stopTracking();
        setTracking(false);
      },
      requestNotifications: async () => {
        await requestNotifications();
        setHealth(await getPermissionHealth().catch(() => null));
      },

      // Stop tracking and erase every place, log and setting on this phone.
      eraseEverything: async () => {
        await stopTracking();
        setTracking(false);
        await clearState();
      },
    }),
    [refresh]
  );

  if (!ready) return null;

  return <AppContext.Provider value={{ state, tracking, health, ...actions }}>{children}</AppContext.Provider>;
}

export const useApp = () => useContext(AppContext);

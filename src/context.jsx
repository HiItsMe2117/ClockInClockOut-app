import React, { createContext, useContext, useState, useEffect, useCallback, useMemo } from 'react';
import { AppState } from 'react-native';
import { loadState, mutate, subscribe, clearState } from './storage';
import * as logic from './logic';
import { isTracking, startTracking, stopTracking, refreshTracking, cleanupOldTracking } from './tasks';

// Everything is stored on this phone only. Nothing is sent anywhere.
const AppContext = createContext(null);

export function AppProvider({ children }) {
  const [state, setState] = useState(logic.defaultState);
  const [tracking, setTracking] = useState(false);
  const [ready, setReady] = useState(false);

  const refresh = useCallback(async () => {
    setState(await loadState());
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

      savePlace: async (place) => {
        await mutate((s) => logic.savePlace(s, place));
        await refreshTracking();
      },
      deletePlace: async (id) => {
        await mutate((s) => logic.deletePlace(s, id));
        await refreshTracking();
        setTracking(await isTracking());
      },

      setClockTime: (placeId, kind, at) => mutate((s) => logic.setClockTime(s, placeId, kind, at)),
      updatePunch: (id, at) => mutate((s) => logic.updatePunch(s, id, at)),
      deletePunch: (id) => mutate((s) => logic.deletePunch(s, id)),

      startTracking: async () => {
        const res = await startTracking();
        setTracking(await isTracking());
        return res;
      },
      stopTracking: async () => {
        await stopTracking();
        setTracking(false);
      },

      // Stop tracking and erase every place, log and setting on this phone.
      eraseEverything: async () => {
        await stopTracking();
        setTracking(false);
        await clearState();
      },
    }),
    []
  );

  if (!ready) return null;

  return <AppContext.Provider value={{ state, tracking, ...actions }}>{children}</AppContext.Provider>;
}

export const useApp = () => useContext(AppContext);

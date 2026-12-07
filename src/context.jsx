import React, { createContext, useContext, useState, useEffect, useCallback, useMemo } from 'react';
import { AppState } from 'react-native';
import { loadState, mutate, subscribe, clearState } from './storage';
import * as logic from './logic';
import { supabase } from './supabase';
import { syncNow } from './sync';
import { isTracking, startTracking, stopTracking, refreshTracking, cleanupOldTracking } from './tasks';

const AppContext = createContext(null);

// Tie the data on this phone to the signed-in account. If a different person signs in, start clean.
async function adoptUser(userId) {
  const s = await loadState();
  if (s.userId === userId) return;
  if (s.userId) {
    await stopTracking();
    await mutate(() => ({ ...logic.defaultState, userId }));
  } else {
    // First sign-in on this phone: keep anything set up before accounts existed (e.g. the old shop location).
    await mutate((st) => ({ ...st, userId }));
  }
}

export function AppProvider({ children }) {
  const [state, setState] = useState(logic.defaultState);
  const [session, setSession] = useState(null);
  const [tracking, setTracking] = useState(false);
  const [syncStatus, setSyncStatus] = useState({ busy: false, error: null });
  const [ready, setReady] = useState(false);

  const refresh = useCallback(async () => {
    setState(await loadState());
    setTracking(await isTracking());
  }, []);

  const sync = useCallback(async (opts) => {
    setSyncStatus((s) => ({ ...s, busy: true }));
    const res = await syncNow(opts);
    setSyncStatus({ busy: false, error: res.ok || res.reason === 'signed-out' ? null : res.reason });
    return res;
  }, []);

  useEffect(() => {
    cleanupOldTracking();
    const unsub = subscribe(setState);

    (async () => {
      if (supabase) {
        const { data } = await supabase.auth.getSession();
        if (data.session) await adoptUser(data.session.user.id);
        setSession(data.session);
      }
      await refresh();
      setReady(true);
      sync();
    })();

    // Don't call other Supabase methods inside this callback (it can deadlock); just record the session.
    const authSub = supabase?.auth.onAuthStateChange((_event, sess) => setSession(sess));

    // Background crossings may have been logged while the app was closed.
    const appSub = AppState.addEventListener('change', (next) => {
      if (next === 'active') refresh().then(() => sync());
    });

    return () => {
      unsub();
      authSub?.data.subscription.unsubscribe();
      appSub.remove();
    };
  }, [refresh, sync]);

  const actions = useMemo(() => {
    // Save locally first, then upload in the background.
    const change = async (fn) => {
      const next = await mutate(fn);
      sync({ pull: false });
      return next;
    };

    return {
      sync,

      signIn: async (email, password) => {
        const { data, error } = await supabase.auth.signInWithPassword({ email, password });
        if (error) return { error: error.message };
        await adoptUser(data.user.id);
        await refresh();
        sync();
        return {};
      },

      signUp: async (email, password) => {
        const { data, error } = await supabase.auth.signUp({ email, password });
        if (error) return { error: error.message };
        if (!data.session) return { needsConfirm: true };
        await adoptUser(data.user.id);
        await refresh();
        sync();
        return {};
      },

      // Stops tracking and wipes this phone's copy so the next person who signs in sees nothing of yours.
      // Everything already uploaded stays in your account.
      signOut: async () => {
        await sync({ pull: false });
        await stopTracking();
        setTracking(false);
        await clearState();
        await supabase.auth.signOut();
      },

      savePlace: async (place) => {
        await change((s) => logic.savePlace(s, place));
        await refreshTracking();
      },
      deletePlace: async (id) => {
        await change((s) => logic.deletePlace(s, id));
        await refreshTracking();
        setTracking(await isTracking());
      },

      setClockTime: (placeId, kind, at) => change((s) => logic.setClockTime(s, placeId, kind, at)),
      updatePunch: (id, at) => change((s) => logic.updatePunch(s, id, at)),
      deletePunch: (id) => change((s) => logic.deletePunch(s, id)),

      startTracking: async () => {
        const res = await startTracking();
        setTracking(await isTracking());
        return res;
      },
      stopTracking: async () => {
        await stopTracking();
        setTracking(false);
      },
    };
  }, [refresh, sync]);

  if (!ready) return null;

  return (
    <AppContext.Provider value={{ state, session, tracking, syncStatus, ...actions }}>
      {children}
    </AppContext.Provider>
  );
}

export const useApp = () => useContext(AppContext);

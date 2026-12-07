import React, { createContext, useContext, useState, useEffect, useCallback } from 'react';
import { AppState } from 'react-native';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { STORAGE_KEY } from './tasks';

const defaultState = {
  workLocation: null,
  shopLocation: null,
  radius: 200,
  isClockedIn: false,
  clockInTime: null,
  log: [],
  locationStatus: 'unknown',
};

const AppContext = createContext({
  state: defaultState,
  updateState: async () => {},
  refreshState: async () => {},
});

export function AppProvider({ children }) {
  const [state, setStateRaw] = useState(defaultState);
  const [loaded, setLoaded] = useState(false);

  const refreshState = useCallback(async () => {
    try {
      const raw = await AsyncStorage.getItem(STORAGE_KEY);
      if (raw) setStateRaw((prev) => ({ ...prev, ...JSON.parse(raw) }));
    } catch (_) {}
  }, []);

  // Load on mount
  useEffect(() => {
    refreshState().finally(() => setLoaded(true));
  }, []);

  // Sync when app comes back to foreground (background task may have updated storage)
  useEffect(() => {
    const sub = AppState.addEventListener('change', (next) => {
      if (next === 'active') refreshState();
    });
    return () => sub.remove();
  }, [refreshState]);

  const updateState = useCallback(async (updates) => {
    const newState = { ...state, ...updates };
    setStateRaw(newState);
    await AsyncStorage.setItem(STORAGE_KEY, JSON.stringify(newState));
  }, [state]);

  if (!loaded) return null;

  return (
    <AppContext.Provider value={{ state, updateState, refreshState }}>
      {children}
    </AppContext.Provider>
  );
}

export const useApp = () => useContext(AppContext);

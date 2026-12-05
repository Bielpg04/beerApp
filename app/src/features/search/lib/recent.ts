import AsyncStorage from '@react-native-async-storage/async-storage';
import { useCallback, useEffect, useState } from 'react';

const KEY = 'recent-searches';
const MAX = 10;

/** The last searches that led somewhere, newest first, kept on the device. */
export function useRecentSearches() {
  const [recent, setRecent] = useState<string[]>([]);

  useEffect(() => {
    let alive = true;
    AsyncStorage.getItem(KEY)
      .then((raw) => {
        if (alive && raw) setRecent(JSON.parse(raw) as string[]);
      })
      .catch(() => undefined);
    return () => {
      alive = false;
    };
  }, []);

  const remember = useCallback((term: string) => {
    const clean = term.trim();
    if (clean.length < 2) return;
    setRecent((current) => {
      const next = [clean, ...current.filter((x) => x.toLowerCase() !== clean.toLowerCase())].slice(0, MAX);
      void AsyncStorage.setItem(KEY, JSON.stringify(next)).catch(() => undefined);
      return next;
    });
  }, []);

  const clear = useCallback(() => {
    setRecent([]);
    void AsyncStorage.removeItem(KEY).catch(() => undefined);
  }, []);

  return { recent, remember, clear };
}

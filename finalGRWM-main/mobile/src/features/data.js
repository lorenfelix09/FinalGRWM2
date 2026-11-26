import { useCallback, useState } from 'react';
import { useFocusEffect } from 'expo-router';
import { useSession } from './session';

export function useData(paths) {
  const { load } = useSession();
  const key = paths.join('|');
  const [values, setValues] = useState({});
  const [busy, setBusy] = useState(true);
  const [error, setError] = useState('');
  const [offline, setOffline] = useState(false);
  const refresh = useCallback(async (active = () => true) => {
    setBusy(true); setError('');
    try {
      const results = await Promise.all(key.split('|').filter(Boolean).map(async path => [path, await load(path)]));
      if (active()) {
        setValues(Object.fromEntries(results.map(([path, result]) => [path, result.data])));
        setOffline(results.some(([, result]) => result.offline));
      }
    } catch (failure) {
      if (active()) setError(failure.message);
    } finally { if (active()) setBusy(false); }
  }, [key, load]);
  useFocusEffect(useCallback(() => {
    let active = true;
    refresh(() => active);
    return () => { active = false; };
  }, [refresh]));
  return { values, busy, error, offline, refresh };
}
export const path = kind => '/api/entries/' + kind;
export const today = () => {
  const now = new Date();
  now.setMinutes(now.getMinutes() - now.getTimezoneOffset());
  return now.toISOString().slice(0, 10);
};
export function shift(date, days) {
  return new Date(Date.parse(date) + days * 86400000).toISOString().slice(0, 10);
}
export function formatDate(value) {
  return /^\d{4}-\d{2}-\d{2}$/.test(value || '') ? value.split('-').reverse().join('/') : value;
}
export function daysBetween(start, end) {
  return Array.from({ length: 1 + (Date.parse(end) - Date.parse(start)) / 86400000 }, (_, index) => shift(start, index));
}

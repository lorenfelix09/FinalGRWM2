import AsyncStorage from '@react-native-async-storage/async-storage';
import * as SecureStore from 'expo-secure-store';
import { Platform } from 'react-native';

const base =
  process.env.EXPO_PUBLIC_API_URL ||
  'http://192.168.100.30:3000';

  const sessionKey = 'grwm.session';
export async function readSession() {
  const raw = Platform.OS === 'web' ? sessionStorage.getItem(sessionKey) : await SecureStore.getItemAsync(sessionKey);
  return raw ? JSON.parse(raw) : null;
}
export async function saveSession(value) {
  if (Platform.OS === 'web') {
    if (value) sessionStorage.setItem(sessionKey, JSON.stringify(value));
    else sessionStorage.removeItem(sessionKey);
  } else if (value) await SecureStore.setItemAsync(sessionKey, JSON.stringify(value));
  else await SecureStore.deleteItemAsync(sessionKey);
}
export async function request(session, path, method = 'GET', body) {
  const response = await fetch(base.replace(/\/$/, '') + path, {
    method, signal: AbortSignal.timeout ? AbortSignal.timeout(method === 'GET' ? 12000 : 55000) : undefined,
    headers: { 'Content-Type': 'application/json', ...(session ? { Authorization: 'Bearer ' + session.token } : {}) },
    ...(body === undefined ? {} : { body: JSON.stringify(body) }),
  }).catch(() => { throw new Error('Sem conexão com a API. Verifique a rede e o endereço do servidor.'); });
  const data = await response.json().catch(() => ({}));
  if (!response.ok) {
    const error = new Error(data.error || 'Serviço indisponível.');
    error.status = response.status;
    throw error;
  }
  return data;
}
const prefix = session => '@grwm:v2:' + session.userId + ':';
export async function cached(session, path) {
  const key = prefix(session) + path;
  try {
    const data = await request(session, path);
    await AsyncStorage.setItem(key, JSON.stringify(data)).catch(() => {});
    return { data, offline: false };
  } catch (error) {
    if (error.status && error.status < 500) throw error;
    const raw = await AsyncStorage.getItem(key);
    if (!raw) throw error;
    return { data: JSON.parse(raw), offline: true };
  }
}
export async function clearCache(session) {
  const keys = (await AsyncStorage.getAllKeys()).filter(key => key.startsWith(prefix(session)));
  if (keys.length) await AsyncStorage.multiRemove(keys);
}

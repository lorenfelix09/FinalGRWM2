import { createContext, useContext, useEffect, useState } from 'react';
import { cached, clearCache, readSession, request, saveSession } from './api';

const Context = createContext(null);
export const useSession = () => useContext(Context);

export function SessionProvider({ children }) {
  const [session, setSession] = useState(undefined);
  useEffect(() => { readSession().then(setSession).catch(() => setSession(null)); }, []);
  async function change(value) {
    await saveSession(value);
    setSession(value);
  }
  async function signOut() {
    await clearCache(session).catch(() => {});
    await change(null);
  }
  async function authorized(path, method, body) {
    try { return await request(session, path, method, body); }
    catch (error) {
      if (error.status === 401) await signOut();
      throw error;
    }
  }
  async function load(path) {
    try { return await cached(session, path); }
    catch (error) {
      if (error.status === 401) await signOut();
      throw error;
    }
  }
  return <Context.Provider value={{ session, change, signOut, authorized, load }}>{children}</Context.Provider>;
}

// Sign-in. Uses Supabase Auth when it's configured, otherwise the backend's development sign-in.
import AsyncStorage from '@react-native-async-storage/async-storage';
import { createClient, type SupabaseClient } from '@supabase/supabase-js';
import React, { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState } from 'react';
import { Platform } from 'react-native';

import { api, configureApi, type Me } from './api';

const SB_URL = process.env.EXPO_PUBLIC_SUPABASE_URL || '';
const SB_KEY = process.env.EXPO_PUBLIC_SUPABASE_PUBLISHABLE_KEY || '';
export const usingSupabase = Boolean(SB_URL && SB_KEY);

const supabase: SupabaseClient | null = usingSupabase
  ? createClient(SB_URL, SB_KEY, {
      auth: { storage: AsyncStorage, autoRefreshToken: true, persistSession: true, detectSessionInUrl: Platform.OS === 'web' },
    })
  : null;

const DEV_KEY = 'skindex.devToken';

type AuthState = {
  ready: boolean;
  me: Me | null;
  signUp: (name: string, email: string, password: string) => Promise<void>;
  signIn: (email: string, password: string) => Promise<void>;
  signOut: () => Promise<void>;
  refreshMe: () => Promise<Me | null>;
  setMe: (m: Me | null) => void;
};

const Ctx = createContext<AuthState | null>(null);

export function AuthProvider({ children }: { children: React.ReactNode }) {
  const [ready, setReady] = useState(false);
  const [me, setMe] = useState<Me | null>(null);
  const devToken = useRef<string | null>(null);

  const getToken = useCallback(async () => {
    if (supabase) return (await supabase.auth.getSession()).data.session?.access_token ?? null;
    return devToken.current;
  }, []);

  const clear = useCallback(async () => {
    devToken.current = null;
    await AsyncStorage.removeItem(DEV_KEY);
    setMe(null);
  }, []);

  useEffect(() => configureApi(getToken, () => { clear(); }), [getToken, clear]);

  const refreshMe = useCallback(async () => {
    try {
      const m = await api<Me>('/v1/me');
      setMe(m);
      return m;
    } catch {
      setMe(null);
      return null;
    }
  }, []);

  useEffect(() => {
    (async () => {
      if (!supabase) devToken.current = await AsyncStorage.getItem(DEV_KEY);
      if (await getToken()) await refreshMe();
      setReady(true);
    })();
    if (!supabase) return;
    const { data } = supabase.auth.onAuthStateChange((event) => {
      if (event === 'SIGNED_OUT') setMe(null);
    });
    return () => data.subscription.unsubscribe();
  }, [getToken, refreshMe]);

  const devSignIn = useCallback(async (email: string, name = '') => {
    const r = await api<{ access_token: string }>('/v1/dev/login', { method: 'POST', json: { email, name } });
    devToken.current = r.access_token;
    await AsyncStorage.setItem(DEV_KEY, r.access_token);
  }, []);

  const signUp = useCallback(async (name: string, email: string, password: string) => {
    if (supabase) {
      const { data, error } = await supabase.auth.signUp({ email, password, options: { data: { display_name: name } } });
      if (error) throw new Error(error.message);
      if (!data.session) throw new Error('Check your email to confirm your account, then log in.');
    } else {
      await devSignIn(email, name);
    }
    if (!(await refreshMe())) throw new Error("Signed up, but couldn't reach Skindex. Try logging in.");
  }, [devSignIn, refreshMe]);

  const signIn = useCallback(async (email: string, password: string) => {
    if (supabase) {
      const { error } = await supabase.auth.signInWithPassword({ email, password });
      if (error) throw new Error(error.message === 'Invalid login credentials'
        ? "That email and password don't match an account." : error.message);
    } else {
      await devSignIn(email);
    }
    if (!(await refreshMe())) throw new Error("Couldn't reach Skindex. Check that the server is running.");
  }, [devSignIn, refreshMe]);

  const signOut = useCallback(async () => {
    if (supabase) await supabase.auth.signOut();
    await clear();
  }, [clear]);

  const value = useMemo(() => ({ ready, me, signUp, signIn, signOut, refreshMe, setMe }),
    [ready, me, signUp, signIn, signOut, refreshMe]);
  return <Ctx.Provider value={value}>{children}</Ctx.Provider>;
}

export function useAuth() {
  const v = useContext(Ctx);
  if (!v) throw new Error('useAuth outside AuthProvider');
  return v;
}

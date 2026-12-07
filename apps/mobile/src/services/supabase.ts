import 'react-native-url-polyfill/auto';
import { AppState } from 'react-native';
import * as SecureStore from 'expo-secure-store';
import { createClient } from '@supabase/supabase-js';

const url = process.env.EXPO_PUBLIC_SUPABASE_URL?.trim();
const key = process.env.EXPO_PUBLIC_SUPABASE_PUBLISHABLE_KEY?.trim();

function mobileSupabaseFetch(publishableKey: string): typeof fetch {
  return async (input, init) => {
    const headers = new Headers(typeof Request !== 'undefined' && input instanceof Request ? input.headers : undefined);
    if (init?.headers) new Headers(init.headers).forEach((value, name) => headers.set(name, value));
    // Opaque publishable keys belong in apikey. Authenticated user JWTs remain Bearer tokens.
    if (headers.get('Authorization') === `Bearer ${publishableKey}`) headers.delete('Authorization');
    headers.set('apikey', publishableKey);
    return fetch(input, { ...init, headers });
  };
}

const secureStorage = {
  getItem: (name: string) => SecureStore.getItemAsync(name),
  setItem: (name: string, value: string) => SecureStore.setItemAsync(name, value),
  removeItem: (name: string) => SecureStore.deleteItemAsync(name),
};

export const backendConfigured = Boolean(url?.startsWith('https://') && key?.startsWith('sb_publishable_'));
export const supabase = createClient(url || 'https://unconfigured.supabase.co', key || 'unconfigured', {
  global: { fetch: mobileSupabaseFetch(key || 'unconfigured') },
  auth: {
    storage: secureStorage,
    autoRefreshToken: true,
    persistSession: true,
    detectSessionInUrl: false,
  },
});

AppState.addEventListener('change', (state) => {
  if (state === 'active') supabase.auth.startAutoRefresh();
  else supabase.auth.stopAutoRefresh();
});

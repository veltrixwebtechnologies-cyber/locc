import { create } from 'zustand';
import type { User } from '@supabase/supabase-js';
import { supabase } from '@/services/supabase';

type SessionState = {
  user: User | null;
  ready: boolean;
  setUser: (user: User | null) => void;
  setReady: () => void;
};

export const useSession = create<SessionState>((set) => ({
  user: null,
  ready: false,
  setUser: (user) => set({ user }),
  setReady: () => set({ ready: true }),
}));

let sessionStarted = false;
export function startSession() {
  if (sessionStarted) return;
  sessionStarted = true;
  supabase.auth.onAuthStateChange((_event, session) => useSession.getState().setUser(session?.user ?? null));
  supabase.auth.getSession().then(({ data }) => {
    useSession.getState().setUser(data.session?.user ?? null);
  }).finally(() => useSession.getState().setReady());
}

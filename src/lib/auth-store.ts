import { useEffect, useState } from "react";
import { supabase } from "@/integrations/supabase/client";
import { cartStore } from "@/modules/shopper/services/cart-store";
import { persistentCart } from "@/modules/shopper/services/persistent-cart";

interface AuthState {
  id: string | null;
  phone: string | null;
  email: string | null;
  name: string;
  demo?: boolean;
}

const EMPTY_AUTH: AuthState = { id: null, phone: null, email: null, name: "Guest" };
const DEMO_KEY = "localshore.demo-phone-session.v1";
let state = EMPTY_AUTH;
let initialized = false;
const listeners = new Set<() => void>();

function fromUser(
  user: {
    id?: string;
    phone?: string | null;
    email?: string | null;
    user_metadata?: Record<string, unknown>;
  } | null,
): AuthState {
  const displayName =
    typeof user?.user_metadata?.display_name === "string"
      ? user.user_metadata.display_name
      : typeof user?.user_metadata?.name === "string"
        ? user.user_metadata.name
        : (user?.email?.split("@")[0] ?? "Guest");
  return {
    id: user?.id ?? null,
    phone: user?.phone ?? null,
    email: user?.email ?? null,
    name: displayName || "Guest",
  };
}

function setState(next: AuthState) {
  state = next;
  listeners.forEach((listener) => listener());
}

function ensureAuthSubscription() {
  if (initialized || typeof window === "undefined") return;
  initialized = true;
  persistentCart.init();
  const demoPhone = sessionStorage.getItem(DEMO_KEY);
  if (demoPhone && /^\+[1-9]\d{6,16}$/.test(demoPhone))
    setState({ id: null, phone: demoPhone, email: null, name: "Demo customer", demo: true });
  let authRevision = 0;
  try {
    supabase.auth.onAuthStateChange((event, session) => {
      authRevision++;
      if (!session?.user && event !== "SIGNED_OUT" && state.demo) return;
      if (event === "SIGNED_OUT") sessionStorage.removeItem(DEMO_KEY);
      if (
        event === "SIGNED_OUT" ||
        (state.id !== null && state.id !== (session?.user?.id ?? null))
      ) {
        cartStore.clear();
        persistentCart.handleLogout();
      } else if (session?.user?.id) {
        const isNewLogin = state.id !== session.user.id && event === "SIGNED_IN";
        void persistentCart.handleLogin(session.user.id, isNewLogin);
      }
      setState(fromUser(session?.user ?? null));
    });
  } catch (error) {
    // The storefront should remain browseable when Supabase is not configured
    // in a preview/deployment environment. Auth and live data will be
    // unavailable, but local cart/demo flows can still render.
    console.warn("[LocalShore auth] Supabase auth is unavailable", error);
    setState(EMPTY_AUTH);
    return;
  }
  const initialRevision = authRevision;
  void supabase.auth
    .getSession()
    .then(({ data }) => {
      // A guest session is normal: preserve its basket. Ignore a stale initial
      // read if a newer sign-in/sign-out event has already updated the state.
      if (authRevision !== initialRevision) return;
      const user = data.session?.user ?? null;
      if (user?.id) {
        void persistentCart.handleLogin(user.id, false);
      }
      if (!user && state.demo) return;
      setState(fromUser(user));
    })
    .catch(() => {
      // Temporary auth connectivity failure must not erase a local basket.
    });
}

export const authStore = {
  startDemoSession(phone: string) {
    if (typeof window === "undefined") return;
    ensureAuthSubscription();
    sessionStorage.setItem(DEMO_KEY, phone);
    setState({ id: null, phone, email: null, name: "Demo customer", demo: true });
  },
  endDemoSession() {
    if (typeof window === "undefined") return;
    sessionStorage.removeItem(DEMO_KEY);
    setState(EMPTY_AUTH);
  },
  subscribe(listener: () => void) {
    ensureAuthSubscription();
    listeners.add(listener);
    return () => {
      listeners.delete(listener);
    };
  },
  getSnapshot() {
    ensureAuthSubscription();
    return state;
  },
  isSignedIn() {
    ensureAuthSubscription();
    return Boolean(state.phone || state.email);
  },
};

export const useAuth = () => {
  const [snapshot, setSnapshot] = useState<AuthState>(EMPTY_AUTH);
  useEffect(() => {
    ensureAuthSubscription();
    setSnapshot(state);
    const listener = () => setSnapshot(state);
    listeners.add(listener);
    return () => {
      listeners.delete(listener);
    };
  }, []);
  return snapshot;
};

# Decisions and approval gates

## 2026-12-01 — Native shopper app

The user approved an independent React Native/Expo app in `apps/mobile`, sharing the existing LocalShore Supabase backend and accounts. No WebView wrapper, duplicate Supabase project, unnecessary service, mock commerce data, or privileged key in the app. The website and mobile must run independently. The Phase 1 audit in `apps/mobile/PROGRESS.md` is preserved.

## 2026-12-01 — Preview gate

The user requested actual discovery, location, and OTP verification; a working Android preview; and review of the initial mobile UI before further commerce features. Do not proceed with cart, checkout, payment, order mutations, or later commerce work until the user reviews and approves the design direction. No live payments. Backend and database changes still require separate approval.

## Current technical choices

The mobile preview uses public Supabase URL and publishable key from the website environment, SecureStore for sessions, TanStack Query for read caching, and Zustand for local state. Direct RPC use is limited to public read discovery/search. Expo Go is used for initial UI review; EAS profiles exist for later signed builds. No signed artifact has been produced.

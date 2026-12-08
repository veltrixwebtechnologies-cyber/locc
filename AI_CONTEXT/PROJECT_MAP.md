# Project map

## Shopper repository

- `src/`: existing TanStack Start shopper website, server functions, browser UI, and integrations. Website changes require user approval for the current mobile task.
- `apps/mobile/`: independent native Expo SDK 58 shopper app. Its own `package.json`, lockfile, environment, routes, components, and EAS profiles live here.
- `packages/localshore-core/`: pure TypeScript business logic. Reuse only compatible, verified modules. The mobile audit records snapshot drift as P1-12.
- `supabase/migrations/`: checked-in intended schema; not proof of deployed schema or RLS.

## Existing backend boundary

Both website and mobile use the **same existing LocalShore Supabase project**. Mobile currently calls public catalog RPCs and Supabase Auth directly using only the publishable key. The website also has TanStack Start server functions for privileged flows. There is no separate mobile database or server.

The website's `.env` contains public Supabase URL/key plus server-only payment and service-role credentials. The ignored `apps/mobile/.env` contains only `EXPO_PUBLIC_SUPABASE_URL` and `EXPO_PUBLIC_SUPABASE_PUBLISHABLE_KEY`, sourced from the website's corresponding public values. Never copy any other value just because it appears in website environment files. Native maps and payment credentials are not configured in this preview.

## Current mobile read paths

- Shop discovery: `discover_nearby_shops`, with missing-RPC fallback to `get_customer_visible_shops`.
- Product discovery/search: `get_customer_visible_products`.
- Auth: Supabase phone/email OTP. The existing project returned `phone_provider_disabled` on 2026-12-01; email mode is present for preview but has not been end-to-end tested.

Backend calls and schema claims should be reverified against the current remote project before production use. Do not use direct client access for privileged order, cancellation, refund, or payment operations.

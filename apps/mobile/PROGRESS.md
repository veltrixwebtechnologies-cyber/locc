# LocalShore mobile development progress

## Status

Phase 1 repository audit completed on 2026-12-01. Phase 2 native foundation implementation is in progress. This document records source findings and outstanding deployment verification. No production site, database, or payment infrastructure was changed.

2026-12-07 source update: P1-01 webhook fallback and environment-dependent signature acceptance were removed locally; webhook HTTP routes now bound body size. P1-13's shopper service-role handlers now check authenticated owner/seller/rider/admin access, and a canonical SellerHub forward migration revokes direct authenticated execution of the cancellation RPCs. SellerHub seller cancellation calls were moved to authenticated server handlers. These are **local mitigations only**: deployed function bodies/grants, coordinated staging behavior, and cross-role denial remain unverified. Preserve the original audit findings below until staging and remote verification are complete.

## Scope and evidence

Reviewed the shopper routes and services, Supabase client and generated types, relevant migrations, Razorpay and webhook functions, shared core package, and existing architecture documentation. The repository contains a shared Supabase project used by shopper, seller, and delivery applications. Local migration files are evidence of intended schema, not proof of applied remote state. No isolated staging credentials, read-only database connection, or production catalog access was available for a full deployed-schema, RLS, or query-plan audit. `.env` values were not printed or copied. Live payment, phone, dispatch, and production database operations were not exercised.

Severity means impact on a mobile production release, not a claim that an unverified deployed system is currently exploitable.

| ID | Severity | Finding and evidence | Required action and affected files |
| --- | --- | --- | --- |
| P1-01 | Critical | Razorpay webhook code supplies a demo fallback secret and only rejects invalid signatures when `NODE_ENV` is `production`. A misconfigured non-production deployment can process unsigned events. | Fail closed for missing or invalid secrets in every environment, add bounded body size and webhook replay/duplicate tests, then verify deployed webhook configuration. `src/lib/razorpay-webhook.functions.ts`, `src/routes/api/webhooks/razorpay.ts`, `src/routes/api/razorpay-webhook.ts`. Requires separate approval before backend changes. |
| P1-13 | Critical | Cancellation endpoints accept the requested actor role from input. `cancelOrderWorkflowFn` uses a service-role Supabase client, and the checked-in `SECURITY DEFINER` cancellation functions grant execution to `authenticated` while the shown SQL checks ownership only for the `customer` branch. The admin override SQL shown contains no explicit administrator identity check. If these definitions are deployed, an authenticated caller may reach other-role cancellation paths. | Verify deployed function bodies and grants immediately using staging and a read-only production catalog query. Deny cross-role calls in staging, then require verified server-side role and order ownership inside each RPC, remove broad direct grants where appropriate, and never trust a client-supplied role. `src/lib/cancellation.functions.ts`, `supabase/migrations/20261110000000_production_cancellation_and_refunds.sql`, related SellerHub migrations. Requires explicit approval before backend changes. |
| P1-02 | High | Payment initiation creates a new gateway order before persisting a payment attempt. A database insert failure leaves an orphan gateway order. `receipt` uses current time and there is no client-provided stable checkout intent at initiation. | Design a durable checkout intent and idempotent initiation/recovery contract. Confirm provider retry semantics and reconcile orphan attempts. `src/lib/razorpay.functions.ts`, payment-attempt schema, `src/routes/checkout.tsx`. |
| P1-03 | High | Real order creation calls `place_order_once`, but `ordersStore.place` generates a fresh UUID for each attempt, defeating replay protection after a lost response. Payment verification instead reuses the persisted attempt ID. | Persist one request ID per checkout intent and recover by request ID before retrying. `src/modules/shopper/services/orders-store.ts`, `src/lib/razorpay.functions.ts`, deployed `place_order_once` implementation. |
| P1-04 | High | Generated Supabase `Database` type includes only `email_otps`; commerce calls use `as any`. The checked-in shopper migrations do not contain all core commerce tables or the `place_order_once` definition. Existing architecture notes also list remote objects requiring verification. | Verify deployed migration history, tables, RPC signatures, grants, and PostgREST cache with a read-only role in staging. Regenerate types from the verified schema and remove untyped commerce boundaries incrementally. `src/integrations/supabase/types.ts`, `src/shared/database.ts`, `docs/module-refactor/api-discrepancies.md`, migrations across shopper, SellerHub, and Delivery Partner Hub. |
| P1-05 | High | The mobile client cannot directly rely on TanStack Start server-function transport as a documented, versioned public API. Search trusts a caller-supplied `clientIp` for rate limiting. | Inventory each endpoint and publish a small stable HTTP contract for privileged mobile operations using the existing server and database. Derive rate-limit identity from trusted request metadata and authenticated user context. `src/lib/catalog.server.ts`, `src/lib/razorpay.functions.ts`, `src/lib/cancellation.functions.ts`, `src/lib/eta.functions.ts`. |
| P1-06 | High | `getOrderLatestEtaFn` and `recordOrderLifecycleEventFn` have no explicit auth middleware. They use the ambient Supabase client and rely on effective RLS, which is unverified. | Test cross-account reads/writes in staging, require caller identity at server entry, and ensure only authorized actors can record lifecycle events. `src/lib/eta.functions.ts`, `supabase/migrations/20261023_delivery_eta_and_lifecycle_events.sql`. |
| P1-07 | High | Imported public-shop items are generated samples. A dedicated Razorpay test checkout exists, and browser-local demo receipts are merged into order history. | Keep sample items and test gateway out of production commerce APIs and mobile checkout. Verify the real seller/catalog eligibility predicate end to end. `src/modules/shopper/services/imported-demo-cart.ts`, `src/lib/imported-razorpay.functions.ts`, `src/modules/shopper/services/orders-store.ts`, `src/routes/checkout.tsx`. |
| P1-08 | Medium | Order history fetches all rows and associated items without a limit, then separately fetches assignments for all order IDs. Search can request increasingly large prefixes using `limit * page`. | Introduce bounded, stable pagination and compact list DTOs. Check relevant indexes with `EXPLAIN (ANALYZE, BUFFERS)` in staging at representative scale. `src/modules/shopper/services/orders-store.ts`, `src/lib/catalog.server.ts`, relevant order/product migrations. |
| P1-09 | Medium | Web auth persists in `localStorage`, and cart, address, location, and demo-order services use browser globals. | Implement native Supabase session storage with SecureStore and mobile-specific storage/location adapters. Share only pure types and calculations. `src/integrations/supabase/client.ts`, `src/lib/auth-store.ts`, `src/modules/shopper/services/{cart-store,persistent-cart,addresses-store,orders-store}.ts`, `src/lib/location-store.ts`. |
| P1-10 | Medium | Redis is optional and falls back to direct Supabase. Reverse geocoding uses an in-process cache and timing gate, which do not coordinate across Vercel instances. | Measure cache effectiveness and geocoding traffic. Use a shared cache or provider-appropriate service only when required by measured demand. `src/lib/redis.server.ts`, `src/lib/catalog.server.ts`, `src/lib/geocoding.functions.ts`, `vite.config.ts`. |
| P1-11 | Medium | Server error capture is console-based and the analytics tracker writes directly to `ml_user_events` when present. No verified mobile crash/analytics pipeline or production alerting configuration was found. | Define redacted telemetry, crash and payment alerting, retention and consent, then select the smallest appropriate provider. `src/lib/error-capture.ts`, `src/lib/ml-tracker.ts`, deployment configuration. |
| P1-12 | Medium | Shared core is a checked-in snapshot. Its integrity check currently reports manifest drift; an architecture test also reports changed cart-store runtime behavior against a fixture. | Reconcile the canonical package and snapshot only after reviewing the divergence, then rerun all consumer checks. `packages/localshore-core`, `src/shared/core`, `tests/architecture.test.mjs`, `src/modules/shopper/services/cart-store.ts`. |

## Current controls worth retaining

- The payment verification path requires a Supabase bearer token, looks up the payment attempt by provider order and user, checks an HMAC signature with constant-time comparison, verifies captured provider payment, and uses the saved attempt ID for `place_order_once`.
- Server-only Supabase service credentials are loaded from runtime environment through `src/integrations/supabase/client.server.ts`.
- Checked-in migrations include RLS for cart items, notifications, imported-shop access, customer delivery entrances, ETA events, cancellation/refunds, and masked calls. Their deployed state and cross-role behavior remain unverified.
- The imported test gateway rejects live keys in `src/lib/imported-payment-security.server.ts`.
- The masked-call reservation RPC checks ownership, assignment, status, and rate limits before contacting Exotel. Deployment and provider callback authentication need staging validation.
- Pure models in `packages/localshore-core/src` are suitable for reuse after snapshot reconciliation. React DOM, browser storage, and server code are not mobile imports.

## Deployment and staging verification still pending

1. Obtain an isolated staging Supabase project or read-only credentials and a sanitized schema snapshot. Compare `supabase_migrations.schema_migrations`, `pg_class`, `pg_proc`, `pg_policies`, grants, indexes, and generated types across all three repositories. Do not apply migrations during the audit.
2. Run RLS denial tests with customer A/B, seller A/B, rider A/B, anon, and admin tokens for orders, items, cart, addresses, notifications, support, lifecycle, payment attempts, and cancellation/refund RPCs. Confirm no cross-account data exposure.
3. Inspect staging query plans for location discovery, search, shop products, paginated order history, active assignments, and tracking. Record p50/p95 latency and row counts at representative data volumes.
4. Exercise Razorpay test mode end to end in staging, including duplicate taps, app termination, lost responses, delayed and duplicate webhooks, mismatched captured amount, refunds, and order reconciliation. Inspect webhook secret configuration without disclosing it.
5. Confirm production integrations and restrictions for Supabase Auth, Razorpay, Google Maps, Redis, Firebase, Exotel, Nominatim, and crash/analytics services. Check real inventory provenance and eligibility before enabling native purchase flows.

## Phase decisions and dependencies

- Shopper mobile source belongs in this repository under `apps/mobile`. It will use the existing backend and `@localshore/core` contracts where pure and verified.
- Production commerce will use confirmed registered seller inventory. Sample imports and test receipts remain outside the real order path.
- Phase 2 mobile-only foundation was authorized on 2026-12-01. Backend fixes and production commerce remain gated on deployed verification and separate approval for backend modifications.
- No new backend service or recurring vendor subscription is approved by this audit.

## Verification results

- Read-only module-boundary check passed.
- Read-only core sync check reported one manifest discrepancy in Shopper.
- Selected local tests passed 13 of 15. Payment safety, recovery, pricing, imported test payment, and order-cache isolation tests passed. Two architecture assertions failed on the shared-core snapshot hash and cart-store runtime fixture. These failures are recorded as P1-12 and were not altered during the audit.
- No live Supabase authorization, payment, provider, or load tests were run. No staging environment was configured for this phase.

## Next phase status

Phase 2 native foundation is in progress. Before production commerce, verify the deployed state of P1-13 and resolve the Phase 1 release blockers with explicit approval for backend changes. Record each subsequent phase's completed tasks, pending tasks, decisions, tests, issues, and dependencies here.

## Phase 2 implementation — 2026-12-01

Completed: independent Expo SDK 57 package and lockfile; Expo Router stack and tabs; TypeScript project; native design tokens and reusable UI; SecureStore-backed Supabase auth session and location cache; phone OTP sign in and verification; current GPS or selected city; live shop discovery and product search using existing Supabase RPCs; TanStack Query caching, retries and paginated discovery; Zustand session and location state; NetInfo connectivity tracking, app error boundary, loading, empty, configuration and network failure states; EAS profiles for Android APK, Android AAB and iOS. The home, explore, search and account tabs are native React Native screens.

Decisions: direct public Supabase RPCs are used only for discovery and search, pending staging RLS verification. The mobile app makes no privileged payment/order calls. The city choices provide coordinates, not commerce records. No copied mock catalog or production secret is included. `localshore-core` was reviewed for pure logic, but no unverified checkout calculation is imported while P1-12 snapshot drift remains.

Verification: `npm run typecheck` passed. `npx expo install --check` passed after SDK alignment. `npx expo-doctor` passed 21/21 checks. `npx expo export --platform android --output-dir dist-android` produced an Android Hermes bundle. No emulator or device visual run, live staging Supabase query, OTP delivery, EAS cloud binary build or App Store submission has been verified.

Pending: device preview and interaction testing; staging Supabase and Auth settings; precise address/pin selection; splash artwork and app icons; performance measurement on low-end Android; signed build credentials. Phase 3 commerce and later phases remain pending. Critical P1-01 and P1-13 plus high severity payment/order contracts block release.

Known issues/dependencies: repository has no isolated staging credentials or remote schema access in this session. The current shop/product RPC response shape is based on website call sites and must be confirmed against deployed staging schema and RLS. EAS build configuration exists, but APK/AAB/iOS binaries need Expo account, signing credentials and build service access.

## Existing development backend and preview — 2026-12-01

The user clarified that LocalShore is in development/demonstration stage and authorized reuse of the existing project. The ignored `apps/mobile/.env` now contains only the website's public Supabase URL and publishable key. The mobile client follows the website's opaque publishable-key header handling. No new Supabase project, database, backend service, website source change, payment action, or production infrastructure change was made.

Read-only verification against the existing project: Auth health HTTP 200; `discover_nearby_shops` HTTP 200 with five bounded rows around both Coimbatore and Chennai, returning different shop sets; `get_customer_visible_products` HTTP 200 with five bounded rows for discovery and a search query. The returned fields match mobile mapping. These checks confirm public read paths, not RLS denial, product purchasability, or device UI rendering.

Phone OTP was attempted once using the number supplied by the user. Supabase returned HTTP 400 `phone_provider_disabled`, so SMS delivery and verification are currently blocked by the existing project's Auth configuration. The website's phone flow uses the same provider. The mobile UI now explains the condition and offers the existing email OTP mechanism; email delivery and verification are untested. No OTP code or phone number is recorded in this document.

Expo LAN Metro started on the development computer and its status endpoint returned `packager-status:running`. The phone preview address and exact restart steps are in `README.md` and `HANDOVER.md`. Whether Expo Go connects and renders on the user's Android phone is pending user confirmation. Further commerce features are paused until the user reviews and approves the initial mobile UI design direction. Critical P1-01/P1-13 and the other audit findings above remain open.

An account-independent `AI_CONTEXT/` knowledge base, root/mobile `AGENTS.md` instructions, and `HANDOVER.md` now describe the repository, verified state, security boundaries, approval gates, preview, and continuation steps.

Final verification after the mobile auth UI update: `npm run typecheck` passed; `npx expo-doctor` passed 21/21; Android Hermes export passed with the existing project's two public Expo environment variables loaded. `git check-ignore` confirmed `apps/mobile/.env` is excluded from version control.

## Expo Go SDK 58 compatibility — 2026-12-01

The user's Android Expo Go app reported SDK 58 while the project used SDK 57. The mobile app alone was upgraded to Expo SDK 58, React Native 0.88.1, React 19.3.0, Expo Router 58, and compatible native modules. The mobile lockfile was regenerated and a normal `npm install` succeeded. A stricter React Native 0.88 `FlatList` type was fixed in `app/(tabs)/explore.tsx`.

Verification after upgrade: `npm run typecheck` passed; `npx expo install --check` reported dependencies up to date; `npx expo-doctor` passed 20/20; Android Hermes export completed. The previous SDK 57 Metro process was stopped. Expo Go LAN server restarted with `npm start -- --lan --clear`; its LAN manifest returned HTTP 200 with `sdkVersion=58.0.0` and `projectName=LocalShore`. The user confirmed that LocalShore loads on their Android phone in Expo Go. Metro reported a deprecated React Native `SafeAreaView` warning, so the three affected mobile screens now import the supported safe-area-context component. UI design approval and feature interaction checks remain pending. This update did not change website source, backend, database, or prior audit findings.

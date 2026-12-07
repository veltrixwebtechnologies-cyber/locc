# Mobile handover — 2026-12-01

Read `../../AI_CONTEXT/README.md`, this directory's `AGENTS.md`, and `PROGRESS.md` before changing code. `PROGRESS.md` contains the original Phase 1 audit and must not be rewritten or shortened. The user is reviewing the initial mobile UI; further commerce development is paused until they approve its design direction.

## Current state

- Expo SDK 58 native app in `apps/mobile`, independent of the website. Home, Explore, Search, Account, location selection, and OTP UI are implemented. No WebView, mock catalog, separate database, or privileged key.
- `apps/mobile/.env` is ignored by Git and was populated with only the public Supabase URL and `sb_publishable_` key from the website's `.env`. Do not copy the website's service-role, Razorpay secret, OIDC token, or other server values. The remote project host was confirmed to match the website.
- The mobile Supabase fetch adapter places the opaque publishable key in `apikey`, matching the website client. SecureStore persists auth and selected location.
- The website has an unrelated existing local modification in `src/components/social-commerce/top-navbar.tsx`; leave it untouched.

## Verified on 2026-12-01

- Existing Supabase Auth health endpoint: HTTP 200.
- `discover_nearby_shops`: HTTP 200, five rows in each bounded Coimbatore and Chennai check. The two locations returned different shop sets. Returned fields match the mobile shop mapping.
- `get_customer_visible_products`: HTTP 200, five rows in bounded Coimbatore discovery and search checks. Returned fields match the mobile product mapping.
- Phone OTP request to the user-supplied number: HTTP 400, `phone_provider_disabled`. No SMS was delivered. The website uses the same Supabase phone OTP mechanism; enabling the phone provider is an existing-project configuration task, not a mobile code fix. No OTP code is stored here.
- After the SDK 58 upgrade, a normal `npm install`, `npm run typecheck`, `npx expo install --check`, and `npx expo-doctor` passed; Doctor passed 20/20. Android Hermes export passed with the existing project's public environment loaded. Expo LAN Metro was restarted for SDK 58; its LAN manifest returned HTTP 200 and `sdkVersion=58.0.0`. Verify the phone connection again.
- The user confirmed that the SDK 58 app loads in Expo Go on their Android phone. GPS permission, email OTP delivery/verification, phone OTP verification, and signed APK/AAB/iOS binaries remain unverified. UI design approval is still pending.

## Open the preview

From `apps/mobile` run `npm install` once, then `npm start -- --lan`. Keep the terminal open. The phone and computer must be on the same Wi-Fi network. In Expo Go, scan the terminal QR code or enter the `exp://` address displayed by Expo. On 2026-12-01 the address was `exp://172.31.211.162:8081`, but the Wi-Fi IP can change. The current Metro process was started for this review; restart it with the command above if it has stopped. See `README.md` for build profiles.

## Next actions after UI review

1. Capture the user's device feedback and fix only the initial mobile UI/discovery/auth issues they identify. Verify home, search, city selection, and current GPS on their Android device.
2. Confirm email OTP end to end using a user-controlled email. Configure the existing Supabase project's SMS provider if phone OTP is required; do not create another project.
3. Check deployed RLS and the Phase 1 payment/cancellation findings before enabling any privileged commerce path. Backend changes need separate approval.
4. Only after design approval, plan shop/product detail and cart work. Do not initiate live payments.

## Commands

`node scripts/verify-backend.mjs` runs bounded, public, read-only checks against the configured project. `npm run typecheck`, `npx expo install --check`, `npx expo-doctor`, and `npx expo export --platform android --output-dir dist-android` verify the app. Never print `.env` values to a log or document.

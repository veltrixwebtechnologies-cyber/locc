# LocalShore mobile

This is the native Expo shopper app. It runs independently of the TanStack Start website and uses the same Supabase project. This foundation currently provides location selection, live nearby shop discovery, live shop and product search, and phone OTP sign in. Purchase and post-purchase flows remain gated by the audit findings in [PROGRESS.md](./PROGRESS.md).

## Local preview

1. On this workspace, `apps/mobile/.env` already contains only the existing website project's public Supabase URL and publishable key. On another computer, copy `.env.example` to `.env` and set those same two public values. Never put service-role or Razorpay secrets in an `EXPO_PUBLIC_` variable.
2. In PowerShell, run `cd 'C:\Users\Sudhan M\Downloads\LocalShore-workspace\LocalShoree\ShorelineShopper-GMap\apps\mobile'`, then `npm install` and `npm start -- --lan`.
3. Keep that terminal open. Connect the Android phone to the same Wi-Fi network, install/open Expo Go for SDK 58, and scan the QR code or use **Enter URL manually** with the `exp://` address shown by Expo. On this machine at the time of verification, the address was `exp://172.31.211.162:8081`; this IP may change.
4. Select Coimbatore or use current location, then check Home, Explore, Search, and Account. The app reads actual shops and products from the existing Supabase project. For a custom development client later, use `npm run start:dev` after building one.

The preview uses the existing development Supabase project. Read-only discovery RPCs were verified live on 2026-12-01. The project's Supabase Auth rejected a phone OTP request with `phone_provider_disabled`, so SMS sign in cannot complete until the existing project's phone provider is enabled. The app offers the website's email OTP path for preview; email delivery and verification still need a user test. This is a native React Native UI, with no WebView screens.

## Build profiles

`eas build --profile preview --platform android` produces an internal APK. `eas build --profile production --platform android` produces a Play Store AAB. `eas build --profile production --platform ios` produces the iOS store build. EAS credentials, signing, bundle identifiers, and store accounts must be configured before these commands can complete. Configure the correct environment variables in each EAS environment. No store binary has been built or signed yet.

Run `npm run typecheck`, `npx expo install --check`, and `npx expo-doctor` before a build. `npx expo export --platform android --output-dir dist-android` checks Android JavaScript bundling.

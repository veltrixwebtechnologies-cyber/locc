# Mobile development instructions

Read the repository `AI_CONTEXT/README.md`, this directory's `PROGRESS.md`, and `HANDOVER.md` first. Work only in `apps/mobile` and documentation unless the user separately approves backend or website changes. Keep phone OTP, catalog, and location tied to the existing Supabase project. Never include service-role, Razorpay secret, webhook secret, or other privileged values in `EXPO_PUBLIC_` or committed files.

For every mobile change, run `npm run typecheck`; run `npx expo-doctor` for dependency/configuration changes and an Android export for route or bundling changes. Record what ran and what remained unverified. Do not turn on checkout, cancellation, payment, or order mutations while the Phase 1 authorization and payment findings remain unresolved. Stop after the initial mobile UI preview until the user reviews and approves its design direction.

# Community broadcasts handover — 2026-12-02

## Architecture and changes

The shopper website and SellerHub share one Supabase project. Approved shops are `public.sellers` rows, owned by `user_id`. The shopper Community page previously used localStorage discussions and static example data. Messages previously used in-memory example conversations. Both remain available in the classic Community and original Messages views, while the new broadcast and enquiry routes use Supabase data.

Apply `supabase/migrations/20261202090000_community_broadcasts.sql` **once** to the shared Supabase project before using these screens. It creates `community_posts`, `post_enquiries`, `enquiry_messages`, `post_reactions`, and `post_views`, plus owner/participant RLS and Realtime publication entries. Shop publication and enquiry reply notifications insert into the existing `public.notifications` outbox from database triggers, with unique event keys. No service role key is used in browser code.

SellerHub routes: `/seller/broadcasts` and `/seller/enquiries`. Shopper routes: `/community`, `/community/classic`, and `/messages/shop-enquiries`. The latter is linked from Messages and each broadcast's Ask This Shop button.

## Verified locally

- Shopper and SellerHub TypeScript typechecks passed.
- Both production builds passed when run with permission to trace dependencies outside the workspace sandbox.
- Module boundary checks passed in both builds.
- New seller route ESLint checks passed. Shopper broadcast ESLint was fixed after its first check; rerun to confirm.

## Deployment and acceptance limits

The migration has not been applied to a live project. Real user acceptance and cross-account RLS tests have not been run. The SQL must be tested with two customers and two approved shops before launch. No live push provider or preference table was identified; the new notifications are in-app outbox rows only. Broadcast fan-out currently happens inside the publishing transaction and needs a background queue before large audiences. Media uses URL input rather than secure multi-file upload. No official-author publisher role, shop analytics dashboard, view counts on cards, unread counters, or notification delivery/failure tracking is implemented yet. The old Messages view still contains demo conversations and simulated replies; shop enquiries use a separate persistent category route.

Do not describe this as production complete until those gaps are resolved and live RLS scenarios are verified. Preserve unrelated worktree changes in both apps.

## Shopper sign-in update — 2026-12-02

The shopper website `/auth` page now offers phone SMS OTP only. New and returning customers use the same Supabase `signInWithOtp` flow. The screen has number editing, OTP entry, resend cooldown, loading and error states, and restores a pending OTP step within the browser session. Email OTP and password controls were removed from this shopper page. SellerHub authentication was not changed. Existing email-only shopper accounts need a phone linking or migration plan before they can use this entry point. The last recorded live phone test returned `phone_provider_disabled`; enable and configure a supported SMS provider in the shared Supabase Auth settings, then verify end to end with a real phone before release.

## Temporary demo OTP — 2026-12-02

Until SMS is connected, the shopper website defaults to a **clearly labelled local preview**: enter any valid phone number, then use the displayed eight-digit demo code `12345678`. This creates only a browser-session `authStore` demo state with no Supabase user ID or session. Supabase RLS remains in force; orders, private messages, and other authenticated backend requests cannot use the demo state. Set `VITE_DEMO_PHONE_AUTH=false` at build time to restore real Supabase phone OTP when SMS is configured. Do not describe the demo as real authentication. SellerHub authentication is unchanged.

## Broadcast social actions — 2026-12-02

Apply `supabase/migrations/20261202110000_community_post_comments.sql` after the base broadcast migration. It adds persistent public comments, author display snapshots set by a database trigger, per-post engagement counts, and RLS. Published broadcasts and public engagement are readable to anonymous/demo visitors; writing likes or comments requires a real Supabase session. The Community feed now shows like/comment counts, recent comments, a comment composer, and per-post share links with native share or clipboard fallback. The older local-only groups/discussions page remains at `/community/classic`.

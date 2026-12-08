# LocalShore masked calling

The customer order screen and delivery partner order screen call the same Supabase Edge Function. The database reserves a session only after checking order ownership, the current assigned partner, an active assignment, eligible delivery status, and a three calls per 15 minutes limit. Exotel calls the initiator first and then bridges the recipient. Neither frontend receives a phone number or provider credential. A successful API request means **ringing**, not that both parties connected.

## Required configuration

1. Apply `supabase/migrations/20261129000000_order_masked_calls.sql` to the **shared** Supabase project used by Shopper and Delivery Partner Hub.
2. Deploy `initiate-order-call`, `get-order-call-status`, and `exotel-call-webhook` from `supabase/functions`. The webhook has `verify_jwt = false` in `supabase/config.toml`; it verifies provider callback credentials itself. Configure JWT verification for the other two functions as usual.
3. Set Supabase secrets: `EXOTEL_ACCOUNT_SID`, `EXOTEL_API_KEY`, `EXOTEL_API_TOKEN`, `EXOTEL_VIRTUAL_NUMBER`, `EXOTEL_SUBDOMAIN` (`api.in.exotel.com` for India), `EXOTEL_WEBHOOK_URL` (the HTTPS URL of `exotel-call-webhook`), `EXOTEL_WEBHOOK_USER`, and `EXOTEL_WEBHOOK_SECRET`. Set `EXOTEL_WEBHOOK_USER` and `EXOTEL_WEBHOOK_SECRET` to the Basic Auth credentials Exotel sends to the callback. Confirm support for Basic Auth on the v1 `StatusCallback` with Exotel before enabling live calls. The handler fails closed if credentials are absent.
4. Confirm the account's ExoPhone is enabled for outbound transactional calls and is permitted as `CallerId` for both legs. Confirm KYC, regional endpoint, calling permissions, and current callback source IP ranges with Exotel. Restrict callback traffic to those current ranges at the network edge when available.
5. Customer Supabase Auth phone must be confirmed; partner `delivery_partners.mobile_verified` must be true. Numbers must be E.164 or 10-digit Indian numbers. The latter are normalized to `+91`. No order-supplied phone number is used to dial.
6. Deploy the shopper and partner frontends after functions and migration. Both apps must use the same Supabase project.

`StatusCallbackEvents` requests answered and terminal updates. `Record=false`, `TimeLimit=300`, and `TimeOut=30`. The UI polls safe status every five seconds while visible, so it also works when Realtime is unavailable. Stale sessions close after six minutes on the next attempt. No calls are recorded by default.

## Verification

Run `node --test tests/order-call-status.test.mjs` in Shopper. Before production, run these integration cases in a staging Supabase/Exotel account with real verified test phones:

| Scenario | Expected result |
| --- | --- |
| Assigned partner calls customer | Session reserved, provider SID stored, caller ID is ExoPhone |
| Customer calls partner | Same behavior with the calling order reversed |
| Unassigned partner or another customer | RPC rejects before Exotel request |
| Delivered, cancelled, or expired assignment | RPC rejects before Exotel request |
| Missing or unverified phone | Session becomes failed; no provider request |
| Provider API error or network interruption | UI reports failure; no connected state claimed |
| Duplicate request | One active session per order; second request rejected |
| More than three attempts in 15 minutes | Rate limit rejects fourth request |
| No answer, busy, failed, completed | Webhook updates safe status and duration |
| Invalid credentials, account SID, call SID, or session ID | Webhook rejects without updating a session |
| Duplicate or late webhook | Terminal state remains unchanged |

Provider reference: [Connect Two Numbers](https://developer.exotel.com/docs/voice-v1/api-reference/connect-two-numbers), [Call Details callback fields](https://developer.exotel.com/docs/voice-v1/api-reference/call-details), and [Exotel authentication and webhook guidance](https://developer.exotel.com/docs/references/authentication).

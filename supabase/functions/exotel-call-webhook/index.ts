import { admin, reply, uuid } from "../_shared/order-calls.ts";
import { nextCallStatus, terminalStatuses } from "../_shared/call-status.mjs";

Deno.serve(async (req) => {
  if (req.method !== "POST") return reply({ error: "Method not allowed" }, 405);
  // Exotel support must configure Basic Auth on the callback endpoint.
  const user = Deno.env.get("EXOTEL_WEBHOOK_USER");
  const password = Deno.env.get("EXOTEL_WEBHOOK_SECRET");
  if (!user || !password || req.headers.get("Authorization") !== `Basic ${btoa(`${user}:${password}`)}`) return reply({ error: "Unauthorized" }, 401);
  let event: Record<string, unknown>;
  try {
    const type = req.headers.get("Content-Type") ?? "";
    event = type.includes("json") ? await req.json() : Object.fromEntries(await req.formData());
  } catch { return reply({ error: "Invalid event" }, 400); }
  const sid = event.CallSid;
  const accountSid = event.AccountSid;
  const sessionId = event.CustomField;
  if (typeof sid !== "string" || !sid || accountSid !== Deno.env.get("EXOTEL_ACCOUNT_SID") || !uuid(sessionId)) return reply({ error: "Unrelated event" }, 400);
  const db = admin();
  const { data: call } = await db.from("order_calls").select("id,provider_call_sid,call_status").eq("id", sessionId).single();
  if (!call || (call.provider_call_sid && call.provider_call_sid !== sid)) return reply({ error: "Unrelated event" }, 404);
  const next = nextCallStatus(call.call_status, event);
  if (!next) return reply({ error: "Unknown status" }, 400);
  if (terminalStatuses.has(call.call_status)) return reply({ ok: true });
  if (next === "in_progress" && call.call_status === "in_progress") return reply({ ok: true });
  const duration = Number(event.ConversationDuration ?? 0);
  const now = new Date().toISOString();
  const changes: Record<string, unknown> = { call_status: next, provider_call_sid: sid };
  if (next === "in_progress") changes.answered_at = now;
  if (terminalStatuses.has(next)) { changes.ended_at = now; changes.duration_seconds = Number.isFinite(duration) && duration >= 0 ? Math.floor(duration) : 0; }
  const { error } = await db.from("order_calls").update(changes).eq("id", sessionId);
  return error ? reply({ error: "Update failed" }, 500) : reply({ ok: true });
});

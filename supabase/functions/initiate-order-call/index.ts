import { admin, cors, reply, safeCall, userClient, uuid } from "../_shared/order-calls.ts";

Deno.serve(async (req) => {
  if (req.method === "OPTIONS") return new Response(null, { headers: cors });
  if (req.method !== "POST") return reply({ error: "Method not allowed" }, 405);
  let callId: string | null = null;
  try {
    const client = userClient(req);
    const { data: auth, error: authError } = await client.auth.getUser();
    if (authError || !auth.user) return reply({ error: "Authentication required" }, 401);
    const { order_id, direction } = await req.json();
    if (!uuid(order_id) || !["partner_to_customer", "customer_to_partner"].includes(direction)) return reply({ error: "Invalid request" }, 400);
    const { data: reserved, error: reserveError } = await client.rpc("reserve_order_call", { _order_id: order_id, _direction: direction });
    if (reserveError || !uuid(reserved)) return reply({ error: reserveError?.message ?? "Call unavailable" }, reserveError?.code === "23505" ? 409 : 403);
    callId = reserved;
    const db = admin();
    const { data: call, error: callError } = await db.from("order_calls").select("id,order_id,partner_id,customer_id,call_status,call_direction,started_at,answered_at,ended_at,duration_seconds").eq("id", callId).single();
    if (callError || !call) throw new Error("Call session unavailable");
    const { data: partner } = await db.from("delivery_partners").select("mobile,mobile_verified").eq("id", call.partner_id).single();
    const { data: customer, error: customerError } = await db.auth.admin.getUserById(call.customer_id);
    const normalize = (phone?: string) => phone && /^\d{10}$/.test(phone) ? `+91${phone}` : phone;
    const customerPhone = normalize(customer?.user?.phone);
    const partnerPhone = normalize(partner?.mobile);
    if (customerError || !customer?.user?.phone_confirmed_at || !/^\+\d{11,15}$/.test(customerPhone ?? "") || !partner?.mobile_verified || !/^\+\d{11,15}$/.test(partnerPhone ?? "")) throw new Error("Verified phone unavailable");
    const sid = Deno.env.get("EXOTEL_ACCOUNT_SID");
    const key = Deno.env.get("EXOTEL_API_KEY");
    const token = Deno.env.get("EXOTEL_API_TOKEN");
    const virtualNumber = Deno.env.get("EXOTEL_VIRTUAL_NUMBER");
    const subdomain = Deno.env.get("EXOTEL_SUBDOMAIN") ?? "api.in.exotel.com";
    const webhookBase = Deno.env.get("EXOTEL_WEBHOOK_URL");
    if (!sid || !key || !token || !virtualNumber || !webhookBase?.startsWith("https://") || !/^api(?:\.in)?\.exotel\.com$/.test(subdomain)) throw new Error("Calling is not configured");
    const body = new URLSearchParams({
      From: direction === "customer_to_partner" ? customerPhone! : partnerPhone!,
      To: direction === "customer_to_partner" ? partnerPhone! : customerPhone!,
      CallerId: virtualNumber,
      CallType: "trans", TimeLimit: "300", TimeOut: "30", Record: "false",
      StatusCallback: webhookBase, StatusCallbackContentType: "application/json",
      CustomField: callId,
    });
    body.append("StatusCallbackEvents", "answered");
    body.append("StatusCallbackEvents", "terminal");
    const response = await fetch(`https://${subdomain}/v1/Accounts/${encodeURIComponent(sid)}/Calls/connect`, {
      method: "POST", headers: { Authorization: `Basic ${btoa(`${key}:${token}`)}`, "Content-Type": "application/x-www-form-urlencoded" }, body, signal: AbortSignal.timeout(15000),
    });
    const provider = await response.json().catch(() => ({}));
    const providerCall = provider.Call ?? provider;
    if (!response.ok || typeof providerCall.Sid !== "string") throw new Error("Provider could not start the call");
    await db.from("order_calls").update({ provider_call_sid: providerCall.Sid, call_status: "ringing" }).eq("id", callId).eq("call_status", "initiated");
    const { data: latest } = await db.from("order_calls").select("id,order_id,call_status,call_direction,started_at,answered_at,ended_at,duration_seconds").eq("id", callId).single();
    return reply({ call: safeCall(latest ?? { ...call, call_status: "ringing" }) }, 202);
  } catch (error) {
    if (callId) await admin().from("order_calls").update({ call_status: "failed", ended_at: new Date().toISOString() }).eq("id", callId).eq("call_status", "initiated");
    return reply({ error: error instanceof Error ? error.message : "Call unavailable" }, 503);
  }
});

import { cors, reply, safeCall, userClient, uuid } from "../_shared/order-calls.ts";

Deno.serve(async (req) => {
  if (req.method === "OPTIONS") return new Response(null, { headers: cors });
  if (req.method !== "POST") return reply({ error: "Method not allowed" }, 405);
  try {
    const client = userClient(req);
    const { data: auth } = await client.auth.getUser();
    if (!auth.user) return reply({ error: "Authentication required" }, 401);
    const { order_id } = await req.json();
    if (!uuid(order_id)) return reply({ error: "Invalid order" }, 400);
    const { data, error } = await client.from("order_calls").select("id,order_id,call_status,call_direction,started_at,answered_at,ended_at,duration_seconds").eq("order_id", order_id).order("created_at", { ascending: false }).limit(1).maybeSingle();
    if (error) return reply({ error: "Call status unavailable" }, 403);
    return reply({ call: data ? safeCall(data) : null });
  } catch { return reply({ error: "Invalid request" }, 400); }
});

import { createClient } from "npm:@supabase/supabase-js@2";

export const cors = { "Access-Control-Allow-Origin": "*", "Access-Control-Allow-Headers": "authorization, apikey, content-type", "Access-Control-Allow-Methods": "POST, OPTIONS" };
export const reply = (body: unknown, status = 200) => new Response(JSON.stringify(body), { status, headers: { ...cors, "Content-Type": "application/json" } });
export const admin = () => createClient(Deno.env.get("SUPABASE_URL")!, Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!);
export function userClient(req: Request) {
  const token = req.headers.get("Authorization");
  if (!token?.startsWith("Bearer ")) throw new Error("Authentication required");
  return createClient(Deno.env.get("SUPABASE_URL")!, Deno.env.get("SUPABASE_ANON_KEY")!, { global: { headers: { Authorization: token } } });
}
export const uuid = (value: unknown): value is string => typeof value === "string" && /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(value);
export const safeCall = (row: Record<string, unknown>) => ({ id: row.id, order_id: row.order_id, call_status: row.call_status, call_direction: row.call_direction, started_at: row.started_at, answered_at: row.answered_at, ended_at: row.ended_at, duration_seconds: row.duration_seconds });

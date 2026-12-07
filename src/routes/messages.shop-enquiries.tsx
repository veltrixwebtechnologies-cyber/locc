import { createFileRoute, Link } from "@tanstack/react-router";
import { useCallback, useEffect, useState } from "react";
import { SocialCommerceShell } from "@/components/social-commerce/social-commerce-shell";
import { useAuth } from "@/lib/auth-store";
import { supabase } from "@/integrations/supabase/client";
import { toast } from "sonner";

export const Route = createFileRoute("/messages/shop-enquiries")({ component: ShopEnquiries });
const db = supabase as any;
type Enquiry = {
  id: string;
  post_id: string;
  shop_id: string;
  status: string;
  last_message_at: string;
  community_posts?: { title: string; category: string } | null;
  sellers?: { business_name: string | null } | null;
};
type Message = {
  id: string;
  sender_user_id: string;
  message: string;
  is_read: boolean;
  created_at: string;
};
function ShopEnquiries() {
  const auth = useAuth();
  const [items, setItems] = useState<Enquiry[]>([]);
  const [active, setActive] = useState<string | null>(null);
  const [messages, setMessages] = useState<Message[]>([]);
  const [input, setInput] = useState("");
  const [loading, setLoading] = useState(true);
  const [sending, setSending] = useState(false);
  const [error, setError] = useState("");
  const postId =
    typeof window !== "undefined" ? new URLSearchParams(window.location.search).get("post") : null;
  const load = useCallback(async () => {
    if (!auth.id) return;
    setLoading(true);
    const { data, error: loadError } = await db
      .from("post_enquiries")
      .select(
        "id,post_id,shop_id,status,last_message_at,community_posts(title,category),sellers(business_name)",
      )
      .eq("customer_id", auth.id)
      .order("last_message_at", { ascending: false })
      .limit(50);
    if (loadError) setError(loadError.message);
    else {
      setItems(data ?? []);
      if (!active && data?.length) setActive(data[0].id);
    }
    setLoading(false);
  }, [auth.id, active]);
  useEffect(() => {
    void load();
  }, [load]);
  useEffect(() => {
    if (!active || !auth.id) return;
    let live = true;
    const refresh = async () => {
      const { data, error: messageError } = await db
        .from("enquiry_messages")
        .select("id,sender_user_id,message,is_read,created_at")
        .eq("enquiry_id", active)
        .order("created_at", { ascending: false })
        .limit(100);
      if (live) {
        if (messageError) setError(messageError.message);
        else {
          setMessages((data ?? []).reverse());
          void db
            .from("enquiry_messages")
            .update({ is_read: true })
            .eq("enquiry_id", active)
            .neq("sender_user_id", auth.id)
            .eq("is_read", false);
        }
      }
    };
    void refresh();
    const channel = supabase
      .channel(`customer-enquiry-${active}`)
      .on(
        "postgres_changes",
        {
          event: "INSERT",
          schema: "public",
          table: "enquiry_messages",
          filter: `enquiry_id=eq.${active}`,
        },
        () => {
          void refresh();
        },
      )
      .subscribe();
    return () => {
      live = false;
      void supabase.removeChannel(channel);
    };
  }, [active, auth.id]);
  const send = async (event: React.FormEvent) => {
    event.preventDefault();
    if (!auth.id || !input.trim() || sending) return;
    setSending(true);
    setError("");
    let enquiryId = active;
    if (postId) {
      const { data: post, error: postError } = await db
        .from("community_posts")
        .select("id,shop_id")
        .eq("id", postId)
        .single();
      if (postError || !post) {
        setError(postError?.message || "Broadcast unavailable");
        setSending(false);
        return;
      }
      const { data: existing } = await db
        .from("post_enquiries")
        .select("id")
        .eq("post_id", postId)
        .eq("customer_id", auth.id)
        .maybeSingle();
      if (existing) enquiryId = existing.id;
      else {
        const { data: created, error: createError } = await db
          .from("post_enquiries")
          .insert({ post_id: postId, shop_id: post.shop_id, customer_id: auth.id })
          .select("id")
          .single();
        if (createError) {
          setError(createError.message);
          setSending(false);
          return;
        }
        enquiryId = created.id;
      }
    }
    if (!enquiryId) {
      setSending(false);
      return;
    }
    const { error: sendError } = await db
      .from("enquiry_messages")
      .insert({ enquiry_id: enquiryId, sender_user_id: auth.id, message: input.trim() });
    if (sendError) setError(sendError.message);
    else {
      setInput("");
      setActive(enquiryId);
      void load();
      if (postId) window.history.replaceState(null, "", "/messages/shop-enquiries");
    }
    setSending(false);
  };
  const current = items.find((item) => item.id === active);
  return (
    <SocialCommerceShell>
      <main className="mx-auto max-w-5xl space-y-5 px-4 py-6">
        <div>
          <Link to="/messages" className="text-sm text-[#8C359E]">
            â† Messages
          </Link>
          <h1 className="text-2xl font-bold">Shop Enquiries</h1>
          <p className="text-sm text-slate-600">Private conversations about shop broadcasts</p>
        </div>
        {!auth.id ? (
          <p className="rounded-xl border bg-white p-6">
            Please{" "}
            <Link to="/auth" className="text-[#8C359E] underline">
              sign in
            </Link>{" "}
            to ask shops questions.
          </p>
        ) : (
          <div className="grid min-h-96 gap-4 md:grid-cols-[18rem_1fr]">
            <aside className="rounded-2xl border bg-white p-3">
              <h2 className="mb-2 px-2 font-semibold">Conversations</h2>
              {loading ? (
                <p className="p-3 text-sm">Loadingâ€¦</p>
              ) : items.length === 0 ? (
                <p className="p-3 text-sm text-slate-500">No enquiries yet.</p>
              ) : (
                items.map((item) => (
                  <button
                    key={item.id}
                    onClick={() => setActive(item.id)}
                    className={`w-full rounded-xl p-3 text-left text-sm ${active === item.id ? "bg-[#F3E8FF]" : "hover:bg-slate-50"}`}
                  >
                    <strong className="block">{item.sellers?.business_name || "Shop"}</strong>
                    <span className="text-slate-600">{item.community_posts?.title}</span>
                    <small className="block text-slate-500">{item.status}</small>
                  </button>
                ))
              )}
            </aside>
            <section className="flex flex-col rounded-2xl border bg-white">
              <header className="border-b p-4 font-semibold">
                {postId
                  ? "Ask about this broadcast"
                  : current?.community_posts?.title || "Select a conversation"}
              </header>
              <div className="max-h-[28rem] min-h-64 flex-1 space-y-3 overflow-y-auto p-4">
                {messages.map((message) => (
                  <div
                    key={message.id}
                    className={`max-w-[85%] rounded-xl p-3 text-sm ${message.sender_user_id === auth.id ? "ml-auto bg-[#F3E8FF]" : "bg-slate-100"}`}
                  >
                    <p>{message.message}</p>
                    <time className="mt-1 block text-xs text-slate-500">
                      {new Date(message.created_at).toLocaleString()}
                    </time>
                  </div>
                ))}
              </div>
              {(active || postId) && (
                <form onSubmit={send} className="flex gap-2 border-t p-3">
                  <input
                    aria-label="Your question or reply"
                    value={input}
                    onChange={(event) => setInput(event.target.value)}
                    maxLength={4000}
                    className="min-w-0 flex-1 rounded-xl border px-3 py-2"
                    placeholder="Write a private messageâ€¦"
                  />
                  <button
                    disabled={sending || !input.trim()}
                    className="rounded-xl bg-[#A83DBB] px-5 py-2 text-white disabled:opacity-50"
                  >
                    Send
                  </button>
                </form>
              )}
            </section>
          </div>
        )}
        {error && (
          <p role="alert" className="text-sm text-red-700">
            {error}
          </p>
        )}
      </main>
    </SocialCommerceShell>
  );
}

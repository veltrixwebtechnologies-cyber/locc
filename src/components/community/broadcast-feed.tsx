import { useCallback, useEffect, useState } from "react";
import { Link } from "@tanstack/react-router";
import { Heart, MessageCircle, MessageSquare, Send, Share2 } from "lucide-react";
import { SocialCommerceShell } from "@/components/social-commerce/social-commerce-shell";
import { useAuth } from "@/lib/auth-store";
import { useDeliveryLocation } from "@/lib/location-store";
import { supabase } from "@/integrations/supabase/client";
import { toast } from "sonner";

type Post = {
  id: string;
  shop_id: string;
  title: string;
  description: string;
  category: string;
  location: string | null;
  published_at: string;
  expires_at: string | null;
  media_urls: string[];
  offer_details: Record<string, string | number>;
  sellers?: { business_name: string | null; full_name: string | null } | null;
};
const categories: Record<string, string> = {
  special_offer: "Special Offers",
  new_arrival: "New Arrivals",
  product_update: "Product Updates",
  shop_announcement: "Shop Announcements",
  event: "Events",
  important_notice: "Important Notices",
  general_update: "General Updates",
};
const tabs = [
  "All Updates",
  "Shop Broadcasts",
  "Official Announcements",
  "Events",
  "Community Updates",
];
const db = supabase as any;
type Comment = {
  id: string;
  user_id: string;
  author_name: string;
  body: string;
  created_at: string;
};
type Counts = { likes_count: number; comments_count: number };

export function BroadcastFeed() {
  const auth = useAuth();
  const [location] = useDeliveryLocation();
  const [tab, setTab] = useState(tabs[0]);
  const [query, setQuery] = useState("");
  const [posts, setPosts] = useState<Post[]>([]);
  const [page, setPage] = useState(0);
  const [more, setMore] = useState(false);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [liked, setLiked] = useState<Set<string>>(new Set());
  const [counts, setCounts] = useState<Record<string, Counts>>({});
  const [openComments, setOpenComments] = useState<string | null>(null);
  const [comments, setComments] = useState<Comment[]>([]);
  const [commentInput, setCommentInput] = useState("");
  const [commentBusy, setCommentBusy] = useState(false);
  const load = useCallback(
    async (nextPage: number, replace = false) => {
      setLoading(true);
      setError("");
      let request = db
        .from("community_posts")
        .select(
          "id,shop_id,title,description,category,location,published_at,expires_at,media_urls,offer_details,sellers(business_name,full_name)",
        )
        .eq("status", "published")
        .order("published_at", { ascending: false })
        .range(nextPage * 12, nextPage * 12 + 12);
      if (tab === "Events") request = request.eq("category", "event");
      if (tab === "Official Announcements") request = request.eq("category", "important_notice");
      if (tab === "Community Updates") request = request.eq("category", "general_update");
      if (query.trim())
        request = request.or(
          `title.ilike.%${query.trim().replace(/[,()%]/g, "")}%,description.ilike.%${query.trim().replace(/[,()%]/g, "")}%`,
        );
      const { data, error: loadError } = await request;
      if (loadError) setError(loadError.message);
      else {
        setPosts((current) =>
          replace ? (data ?? []).slice(0, 12) : [...current, ...(data ?? []).slice(0, 12)],
        );
        setMore((data?.length ?? 0) > 12);
        setPage(nextPage);
      }
      setLoading(false);
    },
    [tab, query],
  );
  useEffect(() => {
    void load(0, true);
  }, [load]);
  useEffect(() => {
    const postId = new URLSearchParams(window.location.search).get("post");
    if (!postId || !/^[0-9a-f-]{36}$/i.test(postId)) return;
    void db
      .from("community_posts")
      .select(
        "id,shop_id,title,description,category,location,published_at,expires_at,media_urls,offer_details,sellers(business_name,full_name)",
      )
      .eq("id", postId)
      .eq("status", "published")
      .maybeSingle()
      .then(({ data }: any) => {
        if (data)
          setPosts((current) =>
            current.some((post) => post.id === data.id) ? current : [data, ...current],
          );
      });
  }, []);
  useEffect(() => {
    const channel = supabase
      .channel("community-broadcast-feed")
      .on("postgres_changes", { event: "*", schema: "public", table: "community_posts" }, () => {
        void load(0, true);
      })
      .subscribe();
    return () => {
      void supabase.removeChannel(channel);
    };
  }, [load]);
  useEffect(() => {
    if (!auth.id || !posts.length) return;
    void db
      .from("post_reactions")
      .select("post_id")
      .eq("user_id", auth.id)
      .in(
        "post_id",
        posts.map((post) => post.id),
      )
      .then(({ data }: any) => setLiked(new Set((data ?? []).map((row: any) => row.post_id))));
    void db.from("post_views").upsert(
      posts.map((post) => ({ post_id: post.id, user_id: auth.id })),
      { onConflict: "post_id,user_id", ignoreDuplicates: true },
    );
  }, [auth.id, posts]);
  const loadCounts = useCallback(async (postIds: string[]) => {
    if (!postIds.length) return;
    const { data } = await db
      .from("community_post_engagement")
      .select("post_id,likes_count,comments_count")
      .in("post_id", postIds);
    if (data)
      setCounts((current) => ({
        ...current,
        ...Object.fromEntries(
          data.map((row: any) => [
            row.post_id,
            {
              likes_count: Number(row.likes_count),
              comments_count: Number(row.comments_count),
            },
          ]),
        ),
      }));
  }, []);
  useEffect(() => {
    void loadCounts(posts.map((post) => post.id));
  }, [posts, loadCounts]);
  const loadComments = useCallback(async (postId: string) => {
    const { data, error: commentsError } = await db
      .from("community_post_comments")
      .select("id,user_id,author_name,body,created_at")
      .eq("post_id", postId)
      .order("created_at", { ascending: false })
      .limit(30);
    if (commentsError) toast.error(commentsError.message);
    else setComments(data ?? []);
  }, []);
  useEffect(() => {
    if (!openComments) return;
    void loadComments(openComments);
    const channel = supabase
      .channel(`community-comments-${openComments}`)
      .on(
        "postgres_changes",
        {
          event: "*",
          schema: "public",
          table: "community_post_comments",
          filter: `post_id=eq.${openComments}`,
        },
        () => {
          void loadComments(openComments);
          void loadCounts([openComments]);
        },
      )
      .subscribe();
    return () => {
      void supabase.removeChannel(channel);
    };
  }, [openComments, loadComments, loadCounts]);
  const toggleLike = async (post: Post) => {
    if (!auth.id) {
      toast.error(
        auth.demo
          ? "Demo preview cannot save public likes. Verify your phone when SMS is enabled."
          : "Sign in to like updates",
      );
      return;
    }
    const wasLiked = liked.has(post.id);
    const next = new Set(liked);
    if (wasLiked) next.delete(post.id);
    else next.add(post.id);
    setLiked(next);
    const { error: likeError } = wasLiked
      ? await db.from("post_reactions").delete().eq("post_id", post.id).eq("user_id", auth.id)
      : await db.from("post_reactions").insert({ post_id: post.id, user_id: auth.id });
    if (likeError) {
      setLiked(liked);
      toast.error(likeError.message);
    } else void loadCounts([post.id]);
  };
  const sharePost = async (post: Post) => {
    const url = `${window.location.origin}/community?post=${post.id}`;
    try {
      if (navigator.share)
        await navigator.share({ title: post.title, text: post.description.slice(0, 120), url });
      else {
        await navigator.clipboard.writeText(url);
        toast.success("Post link copied");
      }
    } catch (cause) {
      if (cause instanceof Error && cause.name !== "AbortError")
        toast.error("Could not share this post");
    }
  };
  const addComment = async (event: React.FormEvent, postId: string) => {
    event.preventDefault();
    if (!auth.id) {
      toast.error("Real phone verification is needed to comment");
      return;
    }
    if (!commentInput.trim() || commentBusy) return;
    setCommentBusy(true);
    const { error: commentError } = await db
      .from("community_post_comments")
      .insert({ post_id: postId, user_id: auth.id, body: commentInput.trim() });
    if (commentError) toast.error(commentError.message);
    else {
      setCommentInput("");
      await loadComments(postId);
      void loadCounts([postId]);
    }
    setCommentBusy(false);
  };
  useEffect(() => {
    const postId = new URLSearchParams(window.location.search).get("post");
    if (!postId || !posts.some((post) => post.id === postId)) return;
    document.getElementById(`broadcast-${postId}`)?.scrollIntoView({ block: "center" });
  }, [posts]);
  return (
    <SocialCommerceShell>
      <main className="mx-auto max-w-4xl space-y-5 px-4 py-6 md:py-9">
        <header>
          <p className="text-sm font-medium text-[#8C359E]">
            {location?.area || location?.city || "Your neighbourhood"}
          </p>
          <h1 className="text-2xl font-bold text-slate-900">LocalShore Community</h1>
          <p className="text-sm text-slate-600">Updates from shops around LocalShore</p>
        </header>
        <input
          aria-label="Search community updates"
          placeholder="Search community updates"
          value={query}
          onChange={(event) => setQuery(event.target.value)}
          className="w-full rounded-xl border border-[#E2E8F0] bg-white px-4 py-3 outline-[#B067C0]"
        />
        <nav aria-label="Community sections" className="flex flex-wrap gap-2 pb-1">
          {tabs.map((item) => (
            <button
              key={item}
              onClick={() => setTab(item)}
              className={`whitespace-nowrap rounded-full px-4 py-2 text-sm ${tab === item ? "bg-[#A83DBB] text-white" : "border border-[#E2E8F0] bg-white text-slate-700 hover:bg-[#F3E8FF]"}`}
            >
              {item}
            </button>
          ))}
          <Link
            to="/community/classic"
            className="whitespace-nowrap rounded-full border border-[#E2E8F0] bg-white px-4 py-2 text-sm text-slate-700 hover:bg-[#F3E8FF]"
          >
            Groups & polls
          </Link>
        </nav>
        {error && (
          <div role="alert" className="rounded-xl border border-red-200 p-4 text-red-700">
            Could not load broadcasts: {error}{" "}
            <button className="underline" onClick={() => void load(0, true)}>
              Retry
            </button>
          </div>
        )}
        {posts.map((post) => (
          <article
            key={post.id}
            id={`broadcast-${post.id}`}
            className="overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-sm"
          >
            <div className="space-y-3 p-5">
              <div className="flex items-center gap-3">
                <div className="grid h-10 w-10 place-items-center rounded-full bg-[#F3E8FF] font-bold text-[#8C359E]">
                  {(post.sellers?.business_name || "S")[0]}
                </div>
                <div>
                  <div className="font-semibold text-slate-900">
                    {post.sellers?.business_name || post.sellers?.full_name || "Local shop"}{" "}
                    <span title="Approved shop" className="text-[#B067C0]">
                      ✓
                    </span>
                  </div>
                  <div className="text-xs text-slate-500">
                    {categories[post.category]} · {new Date(post.published_at).toLocaleDateString()}
                  </div>
                </div>
              </div>
              <h2 className="text-lg font-semibold">{post.title}</h2>
              <p className="whitespace-pre-wrap text-sm text-slate-700">{post.description}</p>
              {post.media_urls?.length > 0 && (
                <div className="grid grid-cols-2 gap-2">
                  {post.media_urls.map((url) => (
                    <img
                      key={url}
                      src={url}
                      loading="lazy"
                      alt="Broadcast media"
                      className="max-h-64 w-full rounded-xl object-cover"
                    />
                  ))}
                </div>
              )}
              {Object.keys(post.offer_details || {}).length > 0 && (
                <p className="text-sm font-medium text-[#8C359E]">
                  {Object.entries(post.offer_details)
                    .map(([key, value]) => `${key}: ${value}`)
                    .join(" · ")}
                </p>
              )}
              {(post.location || post.expires_at) && (
                <p className="text-xs text-slate-500">
                  {post.location}
                  {post.location && post.expires_at ? " · " : ""}
                  {post.expires_at
                    ? `Valid until ${new Date(post.expires_at).toLocaleDateString()}`
                    : ""}
                </p>
              )}
              <div className="flex flex-wrap items-center gap-2 border-t pt-3">
                <button
                  onClick={() => void toggleLike(post)}
                  aria-label="Like broadcast"
                  className={`flex items-center gap-1 rounded-lg px-3 py-2 text-sm ${liked.has(post.id) ? "text-[#8C359E]" : "text-slate-600"}`}
                >
                  <Heart className="h-4 w-4" fill={liked.has(post.id) ? "currentColor" : "none"} />
                  Like {counts[post.id]?.likes_count ?? 0}
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setOpenComments(openComments === post.id ? null : post.id);
                    setCommentInput("");
                  }}
                  className="flex items-center gap-1 rounded-lg px-3 py-2 text-sm text-slate-600 hover:text-[#8C359E]"
                >
                  <MessageSquare className="h-4 w-4" />
                  Comment {counts[post.id]?.comments_count ?? 0}
                </button>
                <button
                  onClick={() => void sharePost(post)}
                  className="flex items-center gap-1 rounded-lg px-3 py-2 text-sm text-slate-600"
                >
                  <Share2 className="h-4 w-4" />
                  Share
                </button>
                <Link
                  to="/messages/shop-enquiries"
                  search={{ post: post.id } as any}
                  className="ml-auto flex items-center gap-2 rounded-xl bg-[#A83DBB] px-4 py-2 text-sm font-semibold text-white hover:bg-[#8C359E]"
                >
                  <MessageCircle className="h-4 w-4" />
                  Ask This Shop
                </Link>
              </div>
              {openComments === post.id && (
                <section
                  aria-label={`Comments on ${post.title}`}
                  className="space-y-3 border-t pt-3"
                >
                  <h3 className="text-sm font-semibold text-slate-800">Comments</h3>
                  {comments.length === 0 && (
                    <p className="text-sm text-slate-500">Be the first to comment.</p>
                  )}
                  {comments.map((comment) => (
                    <div key={comment.id} className="rounded-xl bg-[#F8FAFC] p-3 text-sm">
                      <div className="flex justify-between gap-2">
                        <strong className="text-slate-800">{comment.author_name}</strong>
                        <time className="text-xs text-slate-500">
                          {new Date(comment.created_at).toLocaleString()}
                        </time>
                      </div>
                      <p className="mt-1 whitespace-pre-wrap text-slate-700">{comment.body}</p>
                    </div>
                  ))}
                  {auth.id ? (
                    <form
                      onSubmit={(event) => void addComment(event, post.id)}
                      className="flex gap-2"
                    >
                      <input
                        aria-label="Write a comment"
                        maxLength={1000}
                        value={commentInput}
                        onChange={(event) => setCommentInput(event.target.value)}
                        placeholder="Write a comment…"
                        className="min-w-0 flex-1 rounded-xl border border-[#E2E8F0] px-3 py-2 text-sm outline-[#B067C0]"
                      />
                      <button
                        disabled={commentBusy || !commentInput.trim()}
                        className="rounded-xl bg-[#A83DBB] px-4 py-2 text-white disabled:opacity-50"
                        aria-label="Post comment"
                      >
                        <Send className="h-4 w-4" />
                      </button>
                    </form>
                  ) : (
                    <p className="text-xs text-slate-500">
                      {auth.demo
                        ? "Demo preview cannot post public comments. Verify your phone when SMS is enabled."
                        : "Sign in to join the conversation."}
                    </p>
                  )}
                </section>
              )}
            </div>
          </article>
        ))}
        {!loading && !error && !posts.length && (
          <p className="rounded-xl border bg-white p-8 text-center text-slate-600">
            No broadcasts here yet.
          </p>
        )}
        {loading && <p className="text-center text-slate-500">Loading updates…</p>}
        {more && !loading && (
          <button
            onClick={() => void load(page + 1)}
            className="w-full rounded-xl border bg-white p-3 font-semibold text-[#8C359E]"
          >
            Load more updates
          </button>
        )}
      </main>
    </SocialCommerceShell>
  );
}

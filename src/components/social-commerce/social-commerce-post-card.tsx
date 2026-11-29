import { useState } from "react";
import { Link } from "@tanstack/react-router";
import {
  BadgeCheck,
  Heart,
  MessageCircle,
  Share2,
  Bookmark,
  MoreHorizontal,
  MapPin,
  Store,
  ArrowRight,
  Send,
  Smile,
  UserMinus,
  Share,
  Link2,
  EyeOff,
  Flag,
  X,
} from "lucide-react";
import { useIsFollowing, followingStore } from "@/lib/following-store";
import type { SocialPost, SocialComment } from "@/lib/social-feed-data";
import {
  DropdownMenu,
  DropdownMenuTrigger,
  DropdownMenuContent,
  DropdownMenuItem,
} from "@/components/ui/dropdown-menu";
import { Dialog, DialogContent, DialogTitle } from "@/components/ui/dialog";
import { toast } from "sonner";

interface SocialCommercePostCardProps {
  post: SocialPost;
  compact?: boolean;
  home?: boolean;
}

export function SocialCommercePostCard({ post, compact = false, home = false }: SocialCommercePostCardProps) {
  const [isLiked, setIsLiked] = useState(post.isLiked ?? false);
  const [likesCount, setLikesCount] = useState(post.likesCount || 342);
  const isFollowing = useIsFollowing(post.shopId);
  const [isSaved, setIsSaved] = useState(post.isSaved ?? false);
  const [isCommentsDialogOpen, setIsCommentsDialogOpen] = useState(false);
  const [newComment, setNewComment] = useState("");
  const [commentsList, setCommentsList] = useState<SocialComment[]>(
    post.comments && post.comments.length > 0
      ? post.comments
      : [
          {
            id: "c_karthik",
            userName: "Karthik R",
            userAvatar:
              "https://images.unsplash.com/photo-1507003211169-0a1dd7228f2d?auto=format&fit=crop&w=100&q=80",
            text: "The crust and texture look perfect! Just placed my order. ðŸ¥–",
            timestamp: "1h ago",
            likes: 4,
          },
          {
            id: "c_meena",
            userName: "Meena S",
            userAvatar:
              "https://images.unsplash.com/photo-1494790108377-be9c29b29330?auto=format&fit=crop&w=100&q=80",
            text: "Finally! Authentic sourdough in RS Puram ðŸ˜",
            timestamp: "58m ago",
            likes: 6,
          },
        ]
  );

  const handleToggleLike = () => {
    if (isLiked) {
      setIsLiked(false);
      setLikesCount((prev) => Math.max(0, prev - 1));
    } else {
      setIsLiked(true);
      setLikesCount((prev) => prev + 1);
    }
  };

  const handleToggleFollow = (e?: React.MouseEvent) => {
    e?.stopPropagation();
    const isNowFollowing = followingStore.toggle(post.shopId);
    if (isNowFollowing) {
      toast.success(`Following ${post.shopName}! ðŸŽ‰`);
    } else {
      toast.info(`Unfollowed ${post.shopName}`);
    }
  };

  const handleToggleSave = () => {
    setIsSaved((prev) => {
      const next = !prev;
      toast.success(next ? "Saved to your bookmarks" : "Removed from bookmarks");
      return next;
    });
  };

  const handleCopyLink = async () => {
    try {
      await navigator.clipboard.writeText(window.location.href);
      toast.success("Post link copied to clipboard!");
    } catch {
      toast.success("Post link ready to share!");
    }
  };

  const handleShare = async () => {
    if (navigator.share) {
      try {
        await navigator.share({
          title: post.title,
          text: post.description,
          url: window.location.href,
        });
      } catch {
        // User cancelled
      }
    } else {
      handleCopyLink();
    }
  };

  const handleAddComment = (e: React.FormEvent) => {
    e.preventDefault();
    if (!newComment.trim()) return;
    const commentItem: SocialComment = {
      id: `comm_${Date.now()}`,
      userName: "You",
      userAvatar:
        "https://images.unsplash.com/photo-1507003211169-0a1dd7228f2d?auto=format&fit=crop&w=100&q=80",
      text: newComment.trim(),
      timestamp: "Just now",
      likes: 0,
    };
    setCommentsList([...commentsList, commentItem]);
    setNewComment("");
    toast.success("Comment posted!");
  };

  const imagesList = post.images && post.images.length > 0 ? post.images : [post.shopAvatar];

  return (
    <article className={`flex h-full min-w-0 flex-col overflow-hidden border bg-card transition-all duration-200 ${home ? "localshore-home-feed-card gap-2.5 rounded-[20px] p-3" : compact ? "mx-auto w-full max-w-[530px] gap-3 rounded-3xl border-border/70 p-3.5 shadow-sm hover:shadow-md sm:p-4" : "gap-4 rounded-3xl border-border/70 p-4 shadow-sm hover:shadow-md sm:p-5"}`}>
      <header className="flex min-w-0 items-center justify-between gap-2">
        <div className="flex min-w-0 flex-1 items-center gap-2.5">
          <Link to="/store/$storeId" params={{ storeId: post.shopId }} className={`${compact || home ? "h-10 w-10" : "h-11 w-11"} shrink-0 overflow-hidden rounded-full ring-1 ring-border`}>
            <img src={post.shopAvatar} alt="" loading="lazy" className="h-full w-full object-cover" onError={(e) => { e.currentTarget.src = "/assets/ravis-bakery-logo.png"; }} />
          </Link>
          <div className="min-w-0">
            <div className="flex items-center gap-1.5">
              <Link to="/store/$storeId" params={{ storeId: post.shopId }} className={`truncate font-semibold text-foreground hover:text-primary ${home ? "text-xs sm:text-sm" : "text-sm sm:text-base"}`}>{post.shopName}</Link>
              {post.verified && <BadgeCheck className="h-4 w-4 shrink-0 text-primary" aria-label="Verified shop" />}
            </div>
            <div className="mt-1 flex items-center gap-1 text-xs text-muted-foreground">
              <MapPin className="h-3 w-3 shrink-0 text-primary" />
              <span className="truncate">{post.locationName}</span>
              {typeof post.distanceKm === "number" && <span className="shrink-0">· {post.distanceKm} km</span>}
            </div>
          </div>
        </div>
        <div className="flex shrink-0 items-center gap-1">
          {!home && <button type="button" onClick={handleToggleFollow} aria-label={isFollowing ? `Unfollow ${post.shopName}` : `Follow ${post.shopName}`} className="rounded-full border border-primary/40 px-3 py-1.5 text-xs font-semibold text-primary transition hover:bg-primary/5">
            {isFollowing ? "Following" : "Follow"}
          </button>}
          <DropdownMenu>
            <DropdownMenuTrigger asChild><button type="button" aria-label="More options" className="rounded-full p-2 text-muted-foreground hover:bg-muted hover:text-foreground"><MoreHorizontal className="h-4 w-4" /></button></DropdownMenuTrigger>
            <DropdownMenuContent align="end" className="z-[80] w-48 rounded-2xl border bg-popover p-1.5 text-xs shadow-xl">
              <DropdownMenuItem onClick={handleToggleFollow}><UserMinus className="mr-2 h-4 w-4" />{isFollowing ? "Unfollow shop" : "Follow shop"}</DropdownMenuItem>
              <DropdownMenuItem onClick={handleShare}><Share className="mr-2 h-4 w-4" />Share post</DropdownMenuItem>
              {home && <DropdownMenuItem onClick={handleToggleSave}><Bookmark className="mr-2 h-4 w-4" />{isSaved ? "Remove saved post" : "Save post"}</DropdownMenuItem>}
              <DropdownMenuItem onClick={handleCopyLink}><Link2 className="mr-2 h-4 w-4" />Copy link</DropdownMenuItem>
              <DropdownMenuItem onClick={() => toast.info("We'll show fewer posts like this.")}><EyeOff className="mr-2 h-4 w-4" />Not interested</DropdownMenuItem>
              <DropdownMenuItem onClick={() => toast.success("Thank you. Post reported for review.")}><Flag className="mr-2 h-4 w-4" />Report</DropdownMenuItem>
            </DropdownMenuContent>
          </DropdownMenu>
        </div>
      </header>

      <div className={`flex min-w-0 flex-col ${home ? "gap-2" : compact ? "gap-3" : "gap-4"}`}>
        <div className={`relative min-w-0 overflow-hidden bg-muted ${home ? "aspect-[2.45] rounded-[14px]" : compact ? "aspect-video max-h-[280px] rounded-xl" : "aspect-[16/10] rounded-xl"}`}>
          <img src={imagesList[0]} alt={post.title} loading="lazy" decoding="async" className="h-full w-full object-cover" />
          {post.badgeTag && <span className="absolute left-3 top-3 rounded-full bg-background/95 px-3 py-1 text-[10px] font-semibold text-foreground shadow-sm sm:text-xs">{post.badgeTag}</span>}
        </div>
          <div className={`flex min-w-0 flex-col justify-between py-0.5 ${compact || home ? "gap-2" : "gap-3"}`}>
          <div>
            <h3 className={`font-semibold leading-snug text-foreground ${home ? "line-clamp-1 text-sm" : "line-clamp-2 text-base sm:text-lg"}`}>{post.title}</h3>
            <p className={`text-xs leading-relaxed text-muted-foreground ${home ? "mt-0.5 line-clamp-1" : "mt-1.5 line-clamp-2 sm:text-sm"}`}>{post.description}</p>
          </div>
          {!home && <div className="flex flex-wrap gap-1.5 overflow-hidden">
            {(post.hashtags ?? []).slice(0, 2).map((tag) => <span key={tag} className="max-w-full truncate rounded-full bg-primary/8 px-2.5 py-1 text-[10px] font-medium text-primary sm:text-xs">{tag}</span>)}
          </div>}
        </div>
      </div>
      {/* â”€â”€ 4. SOCIAL ENGAGEMENT COUNTS & SHOP ACTION BUTTONS â”€â”€ */}
      <div className={`mt-auto flex flex-wrap items-center justify-between ${home ? "gap-2 pt-0" : `border-t border-border/60 ${compact ? "gap-2 pt-2.5" : "gap-3 pt-3"}`}`}>
        {/* Left: Engagement Counts (Likes, Comments, Shares, Save) */}
        <div className="flex min-w-0 items-center gap-3 text-xs font-medium text-muted-foreground sm:gap-4">
          <button
            type="button"
            onClick={handleToggleLike}
            className={`flex items-center gap-1 transition cursor-pointer ${
              isLiked ? "text-rose-600" : "hover:text-[#B067C0]"
            }`}
          >
            <Heart className={`h-4 w-4 ${isLiked ? "fill-current text-rose-600" : ""}`} />
            <span>{likesCount}</span>
          </button>

          <button
            type="button"
            onClick={() => setIsCommentsDialogOpen(true)}
            className="flex items-center gap-1 hover:text-primary transition"
          >
            <MessageCircle className="h-4 w-4" />
            <span>{commentsList.length}</span>
          </button>

          <button
            type="button"
            onClick={handleShare}
            className="flex items-center gap-1 hover:text-primary transition"
          >
            <Share2 className="h-4 w-4" />
            {!home && <span>{post.sharesCount || 12}</span>}
          </button>

          {!home && <span className="text-slate-300">|</span>}

          {!home && <button
            type="button"
            onClick={handleToggleSave}
            className={`flex items-center gap-1 transition cursor-pointer ${
              isSaved ? "text-[#B067C0]" : "hover:text-[#B067C0]"
            }`}
          >
            <Bookmark className={`h-4 w-4 ${isSaved ? "fill-current" : ""}`} />
            <span>Save</span>
          </button>}
        </div>

        {/* Right: View Shop button */}
        <div className="flex items-center shrink-0">
          <Link
            to="/store/$storeId"
            params={{ storeId: post.shopId }}
            className={`inline-flex items-center gap-1.5 rounded-full px-3.5 py-1.5 text-xs font-semibold transition active:scale-95 ${home ? "border border-primary/60 bg-background text-primary hover:bg-primary/5" : "bg-primary text-primary-foreground hover:bg-primary/90 sm:text-sm"}`}
          >
            {home ? <ArrowRight className="order-2 h-3.5 w-3.5" /> : <Store className="h-3.5 w-3.5" />}
            <span>View Shop</span>
          </Link>
        </div>
      </div>

      {/* â”€â”€ 5. DEDICATED COMMENTS DIALOG (Keeps Card Heights 100% Balanced & Equal) â”€â”€ */}
      <Dialog open={isCommentsDialogOpen} onOpenChange={setIsCommentsDialogOpen}>
        <DialogContent hideCloseButton className="max-w-md p-0 overflow-hidden border-none rounded-3xl bg-white shadow-2xl z-[130]">
          <DialogTitle className="sr-only">Comments on {post.title}</DialogTitle>
          <div className="p-4 border-b border-[#E2E8F0] flex items-center justify-between bg-[#F8FAFC]">
            <div className="flex items-center gap-2">
              <MessageCircle className="h-4 w-4 text-[#B067C0]" />
              <h3 className="text-sm font-bold text-[#0F172A]">
                Comments ({commentsList.length})
              </h3>
            </div>
            <button
              type="button"
              onClick={() => setIsCommentsDialogOpen(false)}
              className="rounded-full p-1 text-gray-400 hover:text-gray-600 hover:bg-gray-200"
            >
              <X className="h-4 w-4" />
            </button>
          </div>

          <div className="p-4 max-h-[360px] overflow-y-auto space-y-3">
            {commentsList.map((comm) => (
              <div key={comm.id} className="flex items-start gap-2.5 text-xs">
                <img
                  src={
                    comm.userAvatar ||
                    "https://images.unsplash.com/photo-1534528741775-53994a69daeb?auto=format&fit=crop&w=100&q=80"
                  }
                  alt=""
                  className="h-7 w-7 rounded-full object-cover shrink-0 mt-0.5 ring-1 ring-purple-100"
                />
                <div className="flex-1 bg-[#F8FAFC] rounded-2xl p-2.5">
                  <div className="flex items-center justify-between">
                    <span className="font-bold text-[#0F172A]">{comm.userName}</span>
                    <span className="text-[10px] text-[#8E82A3]">{comm.timestamp}</span>
                  </div>
                  <p className="text-[#504660] mt-1 leading-snug">{comm.text}</p>
                </div>
              </div>
            ))}
          </div>

          <form onSubmit={handleAddComment} className="p-3 border-t border-[#E2E8F0] bg-white flex items-center gap-2">
            <input
              type="text"
              value={newComment}
              onChange={(e) => setNewComment(e.target.value)}
              placeholder="Add a comment..."
              className="flex-1 rounded-full border border-purple-100 bg-[#F8FAFC] px-3.5 py-2 text-xs text-[#0F172A] placeholder-slate-400 focus:outline-none focus:border-[#B067C0]"
            />
            <button
              type="button"
              onClick={() => setNewComment((prev) => prev + " ðŸ¥")}
              className="text-slate-400 hover:text-slate-600"
            >
              <Smile className="h-4 w-4" />
            </button>
            <button
              type="submit"
              className="flex h-7 w-7 items-center justify-center rounded-full bg-[#B067C0] text-white hover:bg-[#8C359E] transition cursor-pointer shrink-0"
            >
              <Send className="h-3 w-3" />
            </button>
          </form>
        </DialogContent>
      </Dialog>
    </article>
  );
}

import { followingStore, useIsFollowing } from "@/lib/following-store";

export function FollowShopButton({
  shopId,
  shopName,
  className = "",
}: {
  shopId: string;
  shopName: string;
  className?: string;
}) {
  const isFollowing = useIsFollowing(shopId);

  return (
    <button
      type="button"
      aria-pressed={isFollowing}
      aria-label={`${isFollowing ? "Unfollow" : "Follow"} ${shopName}`}
      onClick={() => followingStore.toggle(shopId)}
      className={`inline-flex min-h-9 shrink-0 items-center justify-center rounded-full border px-3 text-xs font-bold transition-colors focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#B067C0] ${
        isFollowing
          ? "border-[#B067C0]/40 bg-[#FAF0FC] text-[#8C359E] hover:bg-[#F5E5F9]"
          : "border-[#E2E8F0] bg-white text-[#8C359E] hover:border-[#B067C0] hover:bg-[#FAF0FC]"
      } ${className}`}
    >
      {isFollowing ? "Following" : "Follow"}
    </button>
  );
}

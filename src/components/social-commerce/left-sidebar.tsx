import { Link, useRouterState } from "@tanstack/react-router";
import {
  Home,
  Compass,
  Users,
  MapPin,
  Radio,
  MessageSquare,
  ShoppingBag,
  Heart,
  MessageCircle,
  ChevronRight,
  Store,
  ArrowRight,
  Sparkles,
} from "lucide-react";
import { useWishlist, useWishlistProducts } from "@/lib/merchandising";
import { useDeliveryLocation } from "@/lib/location-store";

const SELLER_HUB_URL =
  import.meta.env.VITE_SELLER_HUB_URL || "https://vendor-admin-6f5h.vercel.app/";

interface LeftSidebarProps {
  dashboard?: boolean;
  onOpenLiveMarket?: () => void;
  onOpenMessages?: () => void;
  onOpenCommunity?: () => void;
  activeFeedTab?: string;
  onSelectFeedTab?: (tab: string) => void;
}

export function LeftSidebar({
  dashboard = false,
  onOpenLiveMarket,
  onOpenMessages,
  onOpenCommunity,
  activeFeedTab,
  onSelectFeedTab,
}: LeftSidebarProps) {
  const pathname = useRouterState({ select: (s) => s.location.pathname });
  const [deliveryLocation] = useDeliveryLocation();
  const wishlist = useWishlist();
  const wishlistProducts = useWishlistProducts();
  const savedCount = wishlistProducts.data?.length ?? wishlist.data?.length ?? 0;
  const isHomePage = pathname === "/";
  const neighborhoodArea =
    deliveryLocation?.area ||
    deliveryLocation?.label?.split(",")[0] ||
    "RS Puram";

  const NAV_ITEMS = [
    {
      label: "Home",
      to: "/",
      icon: Home,
      isActive: isHomePage && (!activeFeedTab || activeFeedTab === "for_you"),
      onClick: (e: React.MouseEvent) => {
        if (isHomePage) {
          e.preventDefault();
          onSelectFeedTab?.("for_you");
          window.scrollTo({ top: 0, behavior: "smooth" });
        }
      },
    },
    {
      label: "Explore",
      to: "/explore",
      icon: Compass,
      isActive: pathname.startsWith("/explore"),
    },
    {
      label: "Following",
      to: "/following",
      icon: Users,
      isActive: pathname.startsWith("/following") || (isHomePage && activeFeedTab === "following"),
    },
    {
      label: "Near Me",
      to: "/near-me",
      icon: MapPin,
      isActive: pathname.startsWith("/near-me") || (isHomePage && activeFeedTab === "nearby"),
    },
    {
      label: "Live Market",
      to: "/live-market",
      icon: Radio,
      isActive: pathname.startsWith("/live-market"),
      onClick: onOpenLiveMarket
        ? (e: React.MouseEvent) => {
            if (isHomePage && onOpenLiveMarket) {
              e.preventDefault();
              onOpenLiveMarket();
            }
          }
        : undefined,
    },
    {
      label: "Community",
      to: "/community",
      icon: MessageSquare,
      isActive: pathname.startsWith("/community") || pathname.startsWith("/news"),
    },
    {
      label: "My Orders",
      to: "/orders",
      icon: ShoppingBag,
      isActive: pathname.startsWith("/orders") || pathname.startsWith("/order/"),
    },
    {
      label: "Wishlist",
      to: "/wishlist",
      icon: Heart,
      badge: savedCount > 0 ? savedCount : undefined,
      isActive: pathname.startsWith("/wishlist"),
    },
    {
      label: "Messages",
      to: "/messages",
      icon: MessageCircle,
      badge: 3,
      isActive: pathname.startsWith("/messages"),
      onClick: onOpenMessages
        ? (e: React.MouseEvent) => {
            if (isHomePage && onOpenMessages) {
              e.preventDefault();
              onOpenMessages();
            }
          }
        : undefined,
    },
  ];

  return (
    <aside
      className={`sticky hidden min-w-0 shrink-0 flex-col rounded-3xl border border-slate-200 bg-white shadow-xs lg:flex ${dashboard ? "top-[calc(var(--shopper-header-height)+2rem)] w-full gap-2.5 p-2.5 xl:p-3" : "top-[var(--shopper-sidebar-top)] max-h-[calc(100dvh-var(--shopper-sidebar-top)-1rem)] w-60 gap-4 overflow-y-auto overscroll-contain p-3 xl:w-64 xl:p-4"}`}
    >
      {/* Navigation Links (Home through Messages) */}
      <nav className={`shrink-0 ${dashboard ? "space-y-0" : "space-y-0.5"}`}>
        {NAV_ITEMS.map((item) => {
          const Icon = item.icon;

          return (
            <Link
              key={item.label}
              to={item.to}
              onClick={item.onClick}
              className={`flex items-center justify-between rounded-xl font-semibold transition-colors cursor-pointer ${dashboard ? "min-h-9 px-2.5 py-1 text-sm" : "min-h-11 px-3 py-2 text-sm xl:text-base"} ${
                item.isActive
                  ? "bg-[#A83DBB] text-white shadow-[0_4px_16px_rgba(176,103,192,0.3)]"
                  : "text-[#10172F] hover:bg-white hover:text-[#A83DBB] hover:shadow-xs"
              }`}
            >
              <div className="flex items-center gap-3">
                <Icon className={`h-4 w-4 ${item.isActive ? "text-white" : "text-[#8C359E]"}`} />
                <span>{item.label}</span>
              </div>
              {item.badge !== undefined && (
                <span
                  className={`rounded-full px-2 py-0.5 text-[11px] font-mono font-bold ${
                    item.isActive ? "bg-white text-[#A83DBB]" : "bg-[#A83DBB] text-white"
                  }`}
                >
                  {item.badge}
                </span>
              )}
            </Link>
          );
        })}
      </nav>

      {/* Middle & Bottom Cards */}
      <div className={`shrink-0 ${dashboard ? "space-y-2 pt-0" : "space-y-3 pt-1"}`}>
        {/* Card 1: "Are you a Local Shop?" Card */}
        <div className={`relative overflow-hidden rounded-2xl bg-[#F8F0FC] border border-[#E2E8F0] shadow-xs ${dashboard ? "p-2.5" : "p-3.5"}`}>
          <div className="flex items-start gap-2.5">
            <div className="relative flex h-8 w-8 shrink-0 items-center justify-center rounded-xl bg-white shadow-xs border border-[#E2E8F0]">
              <Store className="h-4 w-4 text-[#A83DBB]" />
              <Sparkles className="absolute -top-1 -right-1 h-2.5 w-2.5 text-amber-400" />
            </div>
            <div>
              <h3 className="text-xs font-extrabold text-[#10172F] leading-tight">
                Are you a <span className="text-[#A83DBB]">Local Shop?</span>
              </h3>
              <p className={`mt-1 text-[#64748B] leading-snug ${dashboard ? "text-[10px]" : "text-[11px]"}`}>
                Create shop, share updates, and grow on LocalShore.
              </p>
            </div>
          </div>

          <a
            href={SELLER_HUB_URL}
            target="_blank"
            rel="noopener noreferrer"
            className={`mt-2 flex w-full items-center justify-center gap-1.5 rounded-full bg-[#A83DBB] font-semibold text-white shadow-xs hover:bg-[#9E4FB0] active:scale-95 transition-all cursor-pointer ${dashboard ? "min-h-8 text-xs" : "min-h-10 text-sm"}`}
          >
            <span>Open a Shop</span>
            <ArrowRight className="h-3 w-3" />
          </a>
        </div>

        {/* Card 2: "MY NEIGHBORHOOD" Card */}
        <div className={`rounded-2xl bg-white border border-[#E2E8F0] shadow-xs ${dashboard ? "p-2.5" : "p-3"}`}>
          <div className="flex items-center gap-2.5">
            <div className="flex h-6 w-6 items-center justify-center rounded-lg bg-[#F8FAFC] text-[#A83DBB] border border-purple-100/80">
              <MapPin className="h-3 w-3" />
            </div>
            <div>
              <span className="text-[9px] font-bold text-[#64748B] uppercase tracking-wider block">
                My Neighborhood
              </span>
              <span className="text-xs font-bold text-[#10172F] block">
                {neighborhoodArea}
              </span>
            </div>
          </div>
        </div>
      </div>
    </aside>
  );
}

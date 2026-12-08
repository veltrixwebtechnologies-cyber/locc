import { useState, useRef, useEffect } from "react";
import { Link, useNavigate, useRouterState } from "@tanstack/react-router";
import {
  MapPin,
  Search,
  Bell,
  MessageCircle,
  ChevronDown,
  User,
  LogIn,
  Store,
  Bike,
  LogOut,
  Mic,
  ShoppingCart,
  Menu,
  X,
  Home,
  Compass,
  Users,
  Radio,
  ShoppingBag,
  Heart,
  MessageSquare,
  Sparkles,
  Settings,
  HelpCircle,
  ChevronRight,
  Camera,
} from "lucide-react";
import { authStore, useAuth } from "@/lib/auth-store";
import { useProfileExtra, profileStore } from "@/lib/profile-store";
import { useLocalShoreRoles } from "@/lib/roles-store";
import { useDeliveryLocation } from "@/lib/location-store";
import { requestLocationModal } from "@/components/app-shell";
import { AnimatedSearchPlaceholder } from "@/components/ui/animated-search-placeholder";
import { SwiggyInstantSearchDropdown } from "@/components/ui/swiggy-instant-search-dropdown";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { Sheet, SheetContent } from "@/components/ui/sheet";
import { useCart, cartStore, cartTotals } from "@/modules/shopper/services/cart-store";
import { supabase } from "@/integrations/supabase/client";
import { toast } from "sonner";
import { useNotifications, type AppNotification } from "@/modules/shopper/services/notifications-store";
import { SAMPLE_REWARDS_SUMMARY } from "@/lib/rewards-data";
import { addRecentSearch } from "@/lib/recent-searches";

const SEARCH_PLACEHOLDERS = [
  "Search for farm-fresh, shops, services...",
  "Search for artisan sourdough & pastries...",
  "Search for Salem Alphonso mangoes...",
  "Search for local boutique fashion...",
  "Search for nearby grocery & essentials...",
];

const SELLER_HUB_URL =
  import.meta.env.VITE_SELLER_HUB_URL || "https://vendor-admin-6f5h.vercel.app/";
const DELIVERY_HUB_URL =
  import.meta.env.VITE_DELIVERY_HUB_URL || "https://delivery-hub-lilac.vercel.app/";

interface VoiceRecognition {
  lang: string;
  onresult: ((event: { results: ArrayLike<ArrayLike<{ transcript: string }>> }) => void) | null;
  onerror: (() => void) | null;
  onend: (() => void) | null;
  start(): void;
}

export function TopNavbar() {
  const navigate = useNavigate();
  const pathname = useRouterState({ select: (s) => s.location.pathname });
  const auth = useAuth();
  const [deliveryLocation] = useDeliveryLocation();
  const cart = useCart();
  const { itemCount } = cartTotals(cart.lines);
  const displayCartCount = itemCount;
  const desktopCartIcon = useRef<SVGSVGElement>(null);
  const mobileCartIcon = useRef<SVGSVGElement>(null);

  useEffect(() => {
    let animation: Animation | undefined;
    const unsubscribe = cartStore.subscribeToItemAdded(() => {
      animation?.cancel();
      if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;

      const icon = [desktopCartIcon.current, mobileCartIcon.current].find(
        (element) => element && element.getClientRects().length > 0,
      );
      animation = icon?.animate?.(
        [
          { transform: "scale(1)" },
          { transform: "translateY(-3px) scale(1.25)", offset: 0.4 },
          { transform: "scale(1)" },
        ],
        { duration: 340, easing: "ease-in-out" },
      );
    });
    return () => {
      unsubscribe();
      animation?.cancel();
    };
  }, []);

  const { notifications, unreadCount, markRead } = useNotifications(
    pathname === "/notifications" ? null : auth.id,
  );
  const [notifsOpen, setNotifsOpen] = useState(false);
  const [isMobileDrawerOpen, setIsMobileDrawerOpen] = useState(false);

  useEffect(() => {
    const desktop = window.matchMedia("(min-width: 1024px)");
    const closeOnDesktop = () => {
      if (desktop.matches) setIsMobileDrawerOpen(false);
    };
    closeOnDesktop();
    desktop.addEventListener("change", closeOnDesktop);
    return () => desktop.removeEventListener("change", closeOnDesktop);
  }, []);

  const [searchQuery, setSearchQuery] = useState("");
  const [searchFocused, setSearchFocused] = useState(false);
  const desktopSearchRef = useRef<HTMLDivElement>(null);
  const mobileSearchRef = useRef<HTMLDivElement>(null);
  const [listening, setListening] = useState(false);
  const [profileOpen, setProfileOpen] = useState(false);

  const profileExtra = useProfileExtra();
  const avatarUrl =
    profileExtra.avatarUrl ||
    "https://images.unsplash.com/photo-1534528741775-53994a69daeb?auto=format&fit=crop&w=200&q=80";

  const fileInputRef = useRef<HTMLInputElement>(null);

  const handlePhotoUpload = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;

    if (file.size > 5 * 1024 * 1024) {
      toast.error("Image must be smaller than 5 MB");
      return;
    }

    const reader = new FileReader();
    reader.onload = (event) => {
      const dataUrl = event.target?.result as string;
      if (dataUrl) {
        profileStore.setAvatarUrl(dataUrl);
        toast.success("Profile photo updated successfully! 📸");
      }
    };
    reader.readAsDataURL(file);
  };

  const isSignedIn = Boolean(auth.id || auth.phone || auth.email);
  const displayLocation =
    (deliveryLocation?.area && deliveryLocation.area !== "Live GPS Location"
      ? deliveryLocation.area
      : deliveryLocation?.label?.split(",")[0]?.trim() &&
        deliveryLocation.label.split(",")[0].trim() !== "Live GPS Location"
      ? deliveryLocation.label.split(",")[0].trim()
      : "") || "Coimbatore, TN";

  const search = (query: string) => {
    setSearchFocused(false);
    if (query.trim()) addRecentSearch(query.trim());
    void navigate({
      to: "/search",
      search: { q: query.trim() || undefined, category: undefined },
    });
  };

  useEffect(() => {
    const closeSearchOnOutsidePress = (event: PointerEvent) => {
      const target = event.target as Node;
      if (!desktopSearchRef.current?.contains(target) && !mobileSearchRef.current?.contains(target)) {
        setSearchFocused(false);
      }
    };
    document.addEventListener("pointerdown", closeSearchOnOutsidePress);
    return () => document.removeEventListener("pointerdown", closeSearchOnOutsidePress);
  }, []);

  const handleSearchSubmit = (event: React.FormEvent) => {
    event.preventDefault();
    search(searchQuery);
  };

  const handleVoiceSearch = () => {
    const browser = window as Window & {
      SpeechRecognition?: new () => VoiceRecognition;
      webkitSpeechRecognition?: new () => VoiceRecognition;
    };
    const Recognition = browser.SpeechRecognition ?? browser.webkitSpeechRecognition;
    if (!Recognition) {
      toast.info("Voice search is unavailable in this browser. You can type your search.");
      return;
    }

    const recognition = new Recognition();
    recognition.lang = navigator.language || "en-IN";
    recognition.onresult = (event) => {
      const query = event.results[0]?.[0]?.transcript.trim();
      if (!query) return;
      setSearchQuery(query);
      search(query);
    };
    recognition.onerror = () => {
      setListening(false);
      toast.error("Voice search could not listen. You can type your search.");
    };
    recognition.onend = () => setListening(false);
    try {
      recognition.start();
      setListening(true);
    } catch {
      toast.error("Voice search could not start.");
    }
  };

  const handleMarkAllNotificationsRead = async (event: React.MouseEvent) => {
    event.stopPropagation();
    const results = await Promise.all(
      notifications.filter((item) => !item.read_at).map((item) => markRead(item.id)),
    );
    if (results.every(Boolean)) toast.success("All notifications marked as read");
    else toast.error("Some notifications could not be marked as read");
  };

  const handleNotificationClick = (notification: AppNotification) => {
    if (!notification.read_at) void markRead(notification.id);
    setNotifsOpen(false);
    const link = notification.link;
    if (link?.startsWith("/") && !link.startsWith("//") && !link.includes("\\")) {
      void navigate({ href: link });
    }
  };

  return (
    <header className="sticky top-0 z-50 w-full bg-white/95 backdrop-blur-md border-b border-[#E2E8F0] shadow-xs">
      {/* ─────────────────────────────────────────────────────────────
          DESKTOP HEADER VIEW (≥ 768px)
      ────────────────────────────────────────────────────────────── */}
      <div className="mx-auto hidden h-16 sm:h-[68px] max-w-[1720px] items-center gap-4 px-4 sm:px-6 lg:flex xl:gap-6">
        {/* Brand Logo & Location */}
        <div className="flex items-center gap-3 shrink-0 w-[280px] xl:w-[320px]">
          <Link to="/" className="flex items-center group shrink-0">
            <img
              src="/assets/localshore-logo.png"
              alt="LocalShore - Connect • Shop • Thrive"
              className="h-10 w-auto max-w-44 object-contain xl:h-11 xl:max-w-48"
            />
          </Link>

          {/* Location Selector Pill */}
          <button
            type="button"
            onClick={requestLocationModal}
            className="flex items-center gap-1.5 rounded-full bg-[#F8FAFC] border border-[#E2E8F0] px-3 py-1.5 text-xs font-bold text-[#0F172A] hover:bg-[#F1F5F9] hover:border-[#A83DBB]/40 transition max-w-[170px] cursor-pointer"
          >
            <MapPin className="h-3.5 w-3.5 text-[#A83DBB] shrink-0" />
            <span className="truncate">{displayLocation}</span>
            <ChevronDown className="h-3 w-3 text-[#64748B] shrink-0" />
          </button>
        </div>

        {/* Center Search Bar (Desktop) */}
        <div ref={desktopSearchRef} className="relative mx-auto min-w-0 max-w-[40rem] flex-1 flex justify-center">
          <form
            onSubmit={handleSearchSubmit}
            className="relative flex items-center w-full min-h-11 sm:min-h-12 rounded-full border border-[#DAD5E8] bg-[#F7F6FB] px-4 text-sm transition-all focus-within:border-[#A83DBB] focus-within:bg-white focus-within:shadow-[0_4px_16px_rgba(176,103,192,0.1)]"
          >
            <button type="submit" aria-label="Search" className="mr-2.5 shrink-0 text-[#64748B] hover:text-[#8C359E]"><Search className="h-4 w-4" /></button>
            <div className="relative min-w-0 flex-1">
              <AnimatedSearchPlaceholder
                phrases={SEARCH_PLACEHOLDERS}
                active={!searchFocused && !searchQuery}
                className="text-sm text-[#64748B]"
              />
              <input
                type="search"
                aria-label="Search shops, products and services"
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                onFocus={() => setSearchFocused(true)}
                onKeyDown={(event) => { if (event.key === "Escape") setSearchFocused(false); }}
                className="relative z-10 w-full bg-transparent text-sm font-medium text-[#0F172A] outline-none"
              />
            </div>
            <button
              type="button"
              onClick={handleVoiceSearch}
              disabled={listening}
              aria-label={listening ? "Listening for your search" : "Voice search"}
              className="text-[#A83DBB] hover:text-[#8C359E] ml-2 cursor-pointer shrink-0"
              title="Voice Search"
            >
              <Mic className="h-4 w-4" />
            </button>
          </form>

          {searchFocused && (
            <div className="absolute left-0 right-0 top-full mt-2 z-50">
              <SwiggyInstantSearchDropdown
                query={searchQuery}
                onSelectResult={() => setSearchFocused(false)}
                onClearQuery={() => setSearchQuery("")}
              />
            </div>
          )}
        </div>

        {/* Right Actions Navigation (Desktop) */}
        <div className="flex items-center justify-end gap-2.5 shrink-0 w-[280px] xl:w-[320px]">
          {/* Desktop-Only Loyalty Points Pill (350) */}
          <Link
            to="/rewards"
            className="flex items-center gap-1.5 rounded-full bg-gradient-to-r from-[#FFFBEA] to-[#FEF3C7] border border-[#FDE68A] px-3 py-1 text-xs font-extrabold text-[#78350F] hover:shadow-xs transition"
          >
            <span className="flex h-4 w-4 items-center justify-center rounded-full bg-[#F59E0B] text-[10px] font-black text-[#0F172A] shadow-2xs">
              🪙
            </span>
            <span>{isSignedIn ? SAMPLE_REWARDS_SUMMARY.currentPoints : "Rewards"}</span>
          </Link>

          {/* Shopping Cart Button */}
          <Link
            to="/cart"
            className="relative flex h-9 w-9 items-center justify-center rounded-full bg-[#F8FAFC] border border-[#E2E8F0] text-[#8C359E] hover:bg-[#F1F5F9] hover:text-[#A83DBB] transition cursor-pointer"
            aria-label="Shopping Cart"
            title="Shopping Cart"
          >
            <ShoppingCart ref={desktopCartIcon} className="h-4.5 w-4.5" />
            {displayCartCount > 0 && (
              <span className="absolute -top-1 -right-1 flex h-4.5 w-4.5 items-center justify-center rounded-full bg-[#A83DBB] text-[10px] font-extrabold text-white shadow-xs">
                {displayCartCount}
              </span>
            )}
          </Link>

          {/* Interactive Notifications Bell Dropdown */}
          <DropdownMenu open={notifsOpen} onOpenChange={setNotifsOpen}>
            <DropdownMenuTrigger asChild>
              <button
                type="button"
                className="relative flex h-9 w-9 items-center justify-center rounded-full bg-[#F8FAFC] border border-[#E2E8F0] text-[#8C359E] hover:bg-[#F1F5F9] hover:text-[#A83DBB] transition cursor-pointer"
                aria-label="Notifications"
              >
                <Bell className="h-4.5 w-4.5" />
                {unreadCount > 0 && (
                  <span className="absolute -top-1 -right-1 flex h-4 w-4 items-center justify-center rounded-full bg-[#A83DBB] text-[10px] font-bold text-white shadow-xs">
                    {unreadCount}
                  </span>
                )}
              </button>
            </DropdownMenuTrigger>

            <DropdownMenuContent
              align="end"
              sideOffset={8}
              className="w-80 sm:w-96 rounded-3xl border border-[#EADFF0] bg-white p-3 text-[#0F172A] shadow-[0_16px_40px_rgba(30,10,50,0.15)] z-[70] space-y-2"
            >
              <div className="flex items-center justify-between px-2 pt-1 pb-2 border-b border-purple-50">
                <div className="flex items-center gap-2">
                  <h3 className="text-sm font-bold text-[#0F172A]">Notifications</h3>
                  {unreadCount > 0 && (
                    <span className="px-2 py-0.5 rounded-full bg-purple-100 text-[#A83DBB] text-[10px] font-extrabold">
                      {unreadCount} New
                    </span>
                  )}
                </div>
                {unreadCount > 0 && (
                  <button
                    onClick={handleMarkAllNotificationsRead}
                    className="text-[11px] font-bold text-[#A83DBB] hover:text-[#8C359E] cursor-pointer"
                  >
                    Mark all read
                  </button>
                )}
              </div>

              <div className="space-y-1.5 max-h-[300px] overflow-y-auto no-scrollbar">
                {notifications.length === 0 && (
                  <p className="px-2 py-3 text-sm text-slate-600">No notifications yet.</p>
                )}
                {notifications.map((notif) => (
                  <button
                    type="button"
                    key={notif.id}
                    onClick={() => handleNotificationClick(notif)}
                    className={`flex w-full items-start gap-3 rounded-xl p-2.5 text-left transition-colors ${
                      notif.read_at
                        ? "bg-white hover:bg-[#F8FAFC]"
                        : "bg-[#F8FAFC] hover:bg-[#F1F5F9] border border-purple-100"
                    }`}
                  >
                    <div className="h-8 w-8 rounded-full bg-purple-100 flex items-center justify-center text-xs shrink-0 text-[#A83DBB] font-bold">
                      <Bell aria-hidden="true" className="size-4" />
                    </div>
                    <div className="flex-1 min-w-0">
                      <div className="flex items-center justify-between gap-1">
                        <h4 className="text-xs font-bold text-[#0F172A] truncate">{notif.title}</h4>
                      </div>
                      <p className="text-[11px] text-[#64748B] line-clamp-1 mt-0.5">
                        {notif.body}
                      </p>
                    </div>
                  </button>
                ))}
              </div>
            </DropdownMenuContent>
          </DropdownMenu>

          {/* Desktop Customer Chat & Messages */}
          <Link
            to="/messages"
            className="relative flex h-9 w-9 items-center justify-center rounded-full bg-[#F8FAFC] border border-[#E2E8F0] text-[#8C359E] hover:bg-[#F1F5F9] hover:text-[#A83DBB] transition"
            aria-label="Messages"
            title="Messages"
          >
            <MessageCircle className="h-4.5 w-4.5" />
            <span className="absolute -top-1 -right-1 flex h-4 w-4 items-center justify-center rounded-full bg-[#A83DBB] text-[10px] font-bold text-white shadow-xs">
              3
            </span>
          </Link>

          {/* User Profile Avatar (Desktop Dropdown) */}
          <DropdownMenu open={profileOpen} onOpenChange={setProfileOpen}>
            <DropdownMenuTrigger asChild>
              <button
                type="button"
                className="flex items-center gap-1 rounded-full p-0.5 ring-2 ring-[#A83DBB]/20 hover:ring-[#A83DBB] transition cursor-pointer"
              >
                <div className="relative h-9 w-9 overflow-hidden rounded-full bg-[#A83DBB] flex items-center justify-center text-white font-bold text-xs">
                  <img
                    src={avatarUrl}
                    alt="User Profile"
                    className="h-full w-full object-cover"
                  />
                </div>
              </button>
            </DropdownMenuTrigger>

            <DropdownMenuContent
              align="end"
              sideOffset={8}
              className="w-56 rounded-2xl border border-[#EADFF0] bg-white p-2 text-[#0F172A] shadow-[0_16px_40px_rgba(30,10,50,0.12)] z-[70] space-y-1"
            >
              <div className="px-3 py-2 border-b border-[#F5EDFD]">
                <p className="text-xs font-bold text-[#0F172A]">
                  {auth.name && auth.name !== "Guest" ? auth.name : "Sudhan M"}
                </p>
                <p className="text-[11px] text-[#64748B] truncate">
                  {auth.demo ? `${auth.phone} · Demo preview` : auth.email || auth.phone || ""}
                </p>
              </div>

              <DropdownMenuItem
                onSelect={() => {
                  setProfileOpen(false);
                  void navigate({ to: "/profile" });
                }}
                className="flex items-center gap-2.5 rounded-xl px-3 py-2 text-xs font-semibold text-[#0F172A] hover:bg-purple-50 hover:text-[#A83DBB] focus:bg-purple-50 focus:text-[#A83DBB] transition cursor-pointer"
              >
                <User className="h-4 w-4" />
                <span>Your Profile</span>
              </DropdownMenuItem>

              <DropdownMenuItem
                onSelect={() => {
                  setProfileOpen(false);
                  void navigate({ to: "/orders" });
                }}
                className="flex items-center gap-2.5 rounded-xl px-3 py-2 text-xs font-semibold text-[#0F172A] hover:bg-purple-50 hover:text-[#A83DBB] focus:bg-purple-50 focus:text-[#A83DBB] transition cursor-pointer"
              >
                <ShoppingBag className="h-4 w-4" />
                <span>My Orders</span>
              </DropdownMenuItem>

              <DropdownMenuItem
                onSelect={() => {
                  setProfileOpen(false);
                  window.open(SELLER_HUB_URL, "_blank");
                }}
                className="flex items-center gap-2.5 rounded-xl px-3 py-2 text-xs font-semibold text-[#0F172A] hover:bg-purple-50 hover:text-[#A83DBB] focus:bg-purple-50 focus:text-[#A83DBB] transition cursor-pointer"
              >
                <Store className="h-4 w-4 text-[#A83DBB]" />
                <span>Open SellerHub</span>
              </DropdownMenuItem>

              <DropdownMenuItem
                onSelect={() => {
                  setProfileOpen(false);
                  window.open(DELIVERY_HUB_URL, "_blank");
                }}
                className="flex items-center gap-2.5 rounded-xl px-3 py-2 text-xs font-semibold text-[#0F172A] hover:bg-purple-50 hover:text-[#A83DBB] focus:bg-purple-50 focus:text-[#A83DBB] transition cursor-pointer"
              >
                <Bike className="h-4 w-4 text-emerald-600" />
                <span>Become a Delivery Partner</span>
              </DropdownMenuItem>

              <DropdownMenuSeparator className="bg-[#F5EDFD] my-1" />

              {isSignedIn ? (
                <DropdownMenuItem
                  onSelect={() => {
                    setProfileOpen(false);
                    if (auth.demo) authStore.endDemoSession();
                    supabase.auth.signOut().then(() => {
                      toast.success("Signed out successfully");
                      void navigate({ to: "/" });
                    });
                  }}
                  className="flex items-center gap-2.5 rounded-xl px-3 py-2 text-xs font-semibold text-rose-600 hover:bg-rose-50 focus:bg-rose-50 cursor-pointer transition"
                >
                  <LogOut className="h-4 w-4" />
                  <span>Sign Out</span>
                </DropdownMenuItem>
              ) : (
                <DropdownMenuItem
                  onSelect={() => {
                    setProfileOpen(false);
                    void navigate({
                      to: "/auth",
                      search: { redirect: pathname },
                    });
                  }}
                  className="flex items-center gap-2.5 rounded-xl bg-gradient-to-r from-[#A83DBB] to-[#8C359E] px-3 py-2.5 text-xs font-bold text-white hover:opacity-95 cursor-pointer transition"
                >
                  <LogIn className="h-4 w-4" />
                  <span>Sign In</span>
                </DropdownMenuItem>
              )}
            </DropdownMenuContent>
          </DropdownMenu>
        </div>
      </div>

      {/* ─────────────────────────────────────────────────────────────
          MOBILE VIEW (Exact match to Reference Image Screen 1)
      ────────────────────────────────────────────────────────────── */}
      <div className="lg:hidden">
        {/* Row 1: Hamburger Menu | Logo | (🪙 350 + 🔔 + User Avatar) */}
        <div className="flex min-h-12 items-center justify-between gap-2 px-2.5 py-2 sm:px-3 sm:py-2.5">
          <div className="flex min-w-0 items-center gap-1.5 sm:gap-2.5">
            {/* Hamburger Menu Button */}
            <button
              type="button"
              onClick={() => setIsMobileDrawerOpen((open) => !open)}
              className="flex size-8 shrink-0 items-center justify-center rounded-xl border border-[#E2E8F0] bg-[#F8FAFC] text-[#0F172A] transition-colors duration-200 hover:bg-[#F1F5F9] hover:text-[#A83DBB] sm:size-9 cursor-pointer"
              aria-label={isMobileDrawerOpen ? "Close navigation menu" : "Open navigation menu"}
              aria-expanded={isMobileDrawerOpen}
            >
              <Menu className="size-4.5 sm:size-5" />
            </button>

            {/* Brand Logo */}
            <Link to="/" className="flex min-w-0 items-center">
              <img
                src="/assets/localshore-logo.png"
                alt="LocalShore Connect • Shop • Thrive"
                className="h-auto w-[4.5rem] max-w-full object-contain min-[360px]:w-[5.25rem] sm:w-auto sm:h-8 sm:max-w-none"
              />
            </Link>
          </div>

          <div className="flex shrink-0 items-center gap-1 sm:gap-2">
            {/* Loyalty Points Pill (🪙 350) */}
            <Link
              to="/rewards"
              className="flex h-7 items-center gap-1 rounded-full border border-[#FDE68A] bg-[#FFFBEA] px-1.5 text-[10px] font-black tabular-nums text-[#78350F] shadow-2xs min-[360px]:px-2 min-[360px]:text-[11px] sm:px-2.5 sm:text-xs"
            >
              <span className="flex h-3.5 w-3.5 items-center justify-center rounded-full bg-[#F59E0B] text-[9px] font-black text-[#0F172A]">
                🪙
              </span>
              <span className={isSignedIn ? undefined : "hidden min-[360px]:inline"}>
                {isSignedIn ? SAMPLE_REWARDS_SUMMARY.currentPoints : "Rewards"}
              </span>
            </Link>

            <Link
              to="/cart"
              aria-label={displayCartCount ? `Cart, ${displayCartCount} items` : "Cart"}
              className="relative grid size-8 shrink-0 place-items-center rounded-full border border-slate-200 bg-slate-50 text-[#861B99] sm:size-9"
            >
              <ShoppingCart ref={mobileCartIcon} aria-hidden="true" className="size-4" />
              {displayCartCount > 0 && (
                <span aria-hidden="true" className="absolute -right-0.5 -top-0.5 rounded-full bg-[#86239B] px-1 text-[10px] font-semibold text-white">
                  {displayCartCount}
                </span>
              )}
            </Link>
            {/* Notifications Bell */}
            <Link
              to="/notifications"
              className="relative flex size-8 shrink-0 items-center justify-center rounded-full border border-[#E2E8F0] bg-[#F8FAFC] text-[#8C359E] cursor-pointer"
              aria-label="Notifications"
            >
              <Bell className="h-4 w-4" />
              {unreadCount > 0 && (
                <span className="absolute top-1 right-1 h-2 w-2 rounded-full bg-[#A83DBB] ring-2 ring-white" />
              )}
            </Link>

            {/* User Profile Avatar */}
            <button
              type="button"
              onClick={() => setIsMobileDrawerOpen(true)}
              className="flex size-8 shrink-0 items-center justify-center overflow-hidden rounded-full ring-2 ring-[#A83DBB] cursor-pointer"
            >
              <img
                src={avatarUrl}
                alt="Profile"
                className="h-full w-full object-cover"
              />
            </button>
          </div>
        </div>

        {/* Row 2: Location selector pill (📍 Coimbatore, TN ⌵) */}
        <div className="px-3 pb-2">
          <button
            type="button"
            onClick={requestLocationModal}
            className="inline-flex items-center gap-1.5 rounded-full bg-[#F8FAFC] border border-[#E2E8F0] px-3 py-1 text-xs font-bold text-[#0F172A] hover:bg-[#F1F5F9] transition cursor-pointer"
          >
            <MapPin className="h-3.5 w-3.5 text-[#A83DBB] shrink-0" />
            <span className="truncate max-w-[200px]">{displayLocation}</span>
            <ChevronDown className="h-3 w-3 text-[#64748B] shrink-0" />
          </button>
        </div>

        {/* Row 3: Search Bar (🔍 Search for farm-fresh, shops, services... 🎙️) */}
        <div ref={mobileSearchRef} className="relative px-3 pb-3">
          <form
            onSubmit={handleSearchSubmit}
            className="flex items-center justify-between rounded-full bg-[#F8FAFC] border border-[#E2E8F0] px-3.5 py-2.5 text-xs shadow-2xs focus-within:border-[#A83DBB] focus-within:bg-white"
          >
            <div className="flex items-center gap-2 flex-1 min-w-0">
              <button type="submit" aria-label="Search" className="shrink-0 text-[#64748B] hover:text-[#8C359E]"><Search className="h-4 w-4" /></button>
              <div className="relative flex-1">
                <AnimatedSearchPlaceholder
                  phrases={SEARCH_PLACEHOLDERS}
                  active={!searchQuery}
                  className="text-xs text-[#64748B]"
                />
                <input
                  type="search"
                  aria-label="Search shops, products and services"
                  value={searchQuery}
                  onChange={(e) => setSearchQuery(e.target.value)}
                  onFocus={() => setSearchFocused(true)}
                  onKeyDown={(event) => { if (event.key === "Escape") setSearchFocused(false); }}
                  className="relative z-10 w-full bg-transparent text-xs font-medium text-[#0F172A] outline-none"
                />
              </div>
            </div>
            <button
              type="button"
              onClick={handleVoiceSearch}
              disabled={listening}
              aria-label={listening ? "Listening for your search" : "Voice search"}
              className="text-[#A83DBB] hover:text-[#8C359E] pl-2 shrink-0 cursor-pointer"
              title="Voice Search"
            >
              <Mic className="h-4.5 w-4.5" />
            </button>
          </form>
          {searchFocused && <div className="absolute left-3 right-3 top-full z-50 mt-1"><SwiggyInstantSearchDropdown query={searchQuery} onSelectResult={() => setSearchFocused(false)} onClearQuery={() => setSearchQuery("")} /></div>}
        </div>
      </div>

      {/* ─────────────────────────────────────────────────────────────
          MOBILE SLIDE DRAWER (Exact match to Reference Image Screen 2)
      ────────────────────────────────────────────────────────────── */}
      <Sheet open={isMobileDrawerOpen} onOpenChange={setIsMobileDrawerOpen}>
        <SheetContent
          side="left"
          hideCloseButton
          className="w-[84vw] max-w-[340px] p-0 bg-white text-[#0F172A] flex flex-col h-full z-[100] border-r border-[#E2E8F0] data-[state=open]:duration-300 data-[state=closed]:duration-250 motion-reduce:data-[state=open]:duration-0 motion-reduce:data-[state=closed]:duration-0"
        >
          {/* Drawer Header with Logo & Close Button */}
          <div className="flex items-center justify-between p-4 border-b border-[#F0E6F7]">
            <Link
              to="/"
              onClick={() => setIsMobileDrawerOpen(false)}
              className="flex items-center gap-2"
            >
              <img
                src="/assets/localshore-logo.png"
                alt="LocalShore Connect • Shop • Thrive"
                className="h-7 w-auto object-contain"
              />
            </Link>
            <button
              type="button"
              onClick={() => setIsMobileDrawerOpen(false)}
              className="rounded-full p-1.5 text-[#64748B] hover:bg-[#F8FAFC] hover:text-[#0F172A] transition cursor-pointer"
              aria-label="Close menu"
            >
              <X className="h-5 w-5" />
            </button>
          </div>

          {/* Drawer Scrollable Content */}
          <div className="flex-1 overflow-y-auto no-scrollbar p-4 space-y-4">
            {/* User Profile Card matching Screen 2 with Photo Upload option */}
            <div className="flex items-center justify-between rounded-2xl bg-[#F8FAFC] border border-[#E2E8F0] p-3 shadow-2xs">
              {/* Hidden file input for photo upload */}
              <input
                type="file"
                ref={fileInputRef}
                onChange={handlePhotoUpload}
                accept="image/*"
                className="hidden"
                aria-label="Upload profile photo"
              />

              <div className="flex items-center gap-3 min-w-0">
                {/* Clickable Profile Photo with Camera Badge */}
                <div
                  onClick={() => fileInputRef.current?.click()}
                  className="relative group h-12 w-12 rounded-full ring-2 ring-[#A83DBB]/30 overflow-hidden shrink-0 cursor-pointer"
                  title="Click to upload profile photo"
                >
                  <img
                    src={avatarUrl}
                    alt="User Profile"
                    className="h-full w-full object-cover group-hover:opacity-85 transition"
                  />
                  {/* Hover Camera Overlay */}
                  <div className="absolute inset-0 bg-black/40 flex items-center justify-center opacity-0 group-hover:opacity-100 transition-opacity">
                    <Camera className="h-4 w-4 text-white" />
                  </div>
                  {/* Camera Icon Badge */}
                  <div className="absolute bottom-0 right-0 h-4 w-4 rounded-full bg-[#A83DBB] text-white flex items-center justify-center shadow-xs ring-1 ring-white">
                    <Camera className="h-2.5 w-2.5" />
                  </div>
                </div>

                <div className="min-w-0 flex-1">
                  <h3 className="text-sm font-bold text-[#0F172A] truncate">
                    {auth.name && auth.name !== "Guest" ? auth.name : "Sudhan M"}
                  </h3>
                  <div className="flex items-center gap-2 mt-0.5">
                    <Link
                      to="/profile"
                      onClick={() => setIsMobileDrawerOpen(false)}
                      className="inline-flex items-center text-xs font-semibold text-[#A83DBB] hover:underline"
                    >
                      <span>View Profile</span>
                      <ChevronRight className="h-3.5 w-3.5" />
                    </Link>
                    <span className="text-[#D1C4E9]">•</span>
                    <button
                      type="button"
                      onClick={() => fileInputRef.current?.click()}
                      className="inline-flex items-center gap-1 text-[11px] font-semibold text-[#8C359E] hover:text-[#A83DBB] cursor-pointer"
                      title="Upload new photo"
                    >
                      <Camera className="h-3 w-3" />
                      <span>Upload</span>
                    </button>
                  </div>
                </div>
              </div>
            </div>

            {/* Navigation List matching Screen 2 */}
            <nav className="space-y-1">
              {/* Home */}
              <Link
                to="/"
                onClick={() => setIsMobileDrawerOpen(false)}
                className={`flex items-center gap-3.5 rounded-xl px-3.5 py-2.5 text-sm font-bold transition-all ${
                  pathname === "/"
                    ? "bg-[#A83DBB] text-white shadow-xs"
                    : "text-[#0F172A] hover:bg-[#F8FAFC]"
                }`}
              >
                <Home className="h-4.5 w-4.5" />
                <span>Home</span>
              </Link>

              {/* Explore */}
              <Link
                to="/explore"
                onClick={() => setIsMobileDrawerOpen(false)}
                className={`flex items-center gap-3.5 rounded-xl px-3.5 py-2.5 text-sm font-bold transition-all ${
                  pathname.startsWith("/explore")
                    ? "bg-[#A83DBB] text-white shadow-xs"
                    : "text-[#0F172A] hover:bg-[#F8FAFC]"
                }`}
              >
                <Compass className="h-4.5 w-4.5" />
                <span>Explore</span>
              </Link>

              {/* Following */}
              <Link
                to="/following"
                onClick={() => setIsMobileDrawerOpen(false)}
                className={`flex items-center gap-3.5 rounded-xl px-3.5 py-2.5 text-sm font-bold transition-all ${
                  pathname.startsWith("/following")
                    ? "bg-[#A83DBB] text-white shadow-xs"
                    : "text-[#0F172A] hover:bg-[#F8FAFC]"
                }`}
              >
                <Users className="h-4.5 w-4.5" />
                <span>Following</span>
              </Link>

              {/* Near Me */}
              <Link
                to="/near-me"
                onClick={() => setIsMobileDrawerOpen(false)}
                className={`flex items-center gap-3.5 rounded-xl px-3.5 py-2.5 text-sm font-bold transition-all ${
                  pathname.startsWith("/near-me")
                    ? "bg-[#A83DBB] text-white shadow-xs"
                    : "text-[#0F172A] hover:bg-[#F8FAFC]"
                }`}
              >
                <MapPin className="h-4.5 w-4.5" />
                <span>Near Me</span>
              </Link>

              {/* Live Market */}
              <Link
                to="/live-market"
                onClick={() => setIsMobileDrawerOpen(false)}
                className={`flex items-center gap-3.5 rounded-xl px-3.5 py-2.5 text-sm font-bold transition-all ${
                  pathname.startsWith("/live-market")
                    ? "bg-[#A83DBB] text-white shadow-xs"
                    : "text-[#0F172A] hover:bg-[#F8FAFC]"
                }`}
              >
                <Radio className="h-4.5 w-4.5 text-rose-500" />
                <span>Live Market</span>
              </Link>

              {/* Community */}
              <Link
                to="/community"
                onClick={() => setIsMobileDrawerOpen(false)}
                className={`flex items-center gap-3.5 rounded-xl px-3.5 py-2.5 text-sm font-bold transition-all ${
                  pathname.startsWith("/community")
                    ? "bg-[#A83DBB] text-white shadow-xs"
                    : "text-[#0F172A] hover:bg-[#F8FAFC]"
                }`}
              >
                <MessageSquare className="h-4.5 w-4.5" />
                <span>Community</span>
              </Link>

              {/* My Orders */}
              <Link
                to="/orders"
                onClick={() => setIsMobileDrawerOpen(false)}
                className={`flex items-center gap-3.5 rounded-xl px-3.5 py-2.5 text-sm font-bold transition-all ${
                  pathname.startsWith("/orders") || pathname.startsWith("/order")
                    ? "bg-[#A83DBB] text-white shadow-xs"
                    : "text-[#0F172A] hover:bg-[#F8FAFC]"
                }`}
              >
                <ShoppingBag className="h-4.5 w-4.5" />
                <span>My Orders</span>
              </Link>

              {/* Wishlist with count 1 badge */}
              <Link
                to="/wishlist"
                onClick={() => setIsMobileDrawerOpen(false)}
                className="flex items-center justify-between rounded-xl px-3.5 py-2.5 text-sm font-bold text-[#0F172A] hover:bg-[#F8FAFC] transition-all"
              >
                <div className="flex items-center gap-3.5">
                  <Heart className="h-4.5 w-4.5" />
                  <span>Wishlist</span>
                </div>
                <span className="flex h-5 w-5 items-center justify-center rounded-full bg-[#A83DBB] text-[10px] font-extrabold text-white shadow-2xs">
                  1
                </span>
              </Link>

              {/* Messages with count 3 badge */}
              <Link
                to="/messages"
                onClick={() => setIsMobileDrawerOpen(false)}
                className="flex items-center justify-between rounded-xl px-3.5 py-2.5 text-sm font-bold text-[#0F172A] hover:bg-[#F8FAFC] transition-all"
              >
                <div className="flex items-center gap-3.5">
                  <MessageCircle className="h-4.5 w-4.5" />
                  <span>Messages</span>
                </div>
                <span className="flex h-5 w-5 items-center justify-center rounded-full bg-[#A83DBB] text-[10px] font-extrabold text-white shadow-2xs">
                  3
                </span>
              </Link>
            </nav>

            {/* "Are you a Local Shop?" Promotion Card matching Screen 2 */}
            <div className="rounded-2xl bg-gradient-to-br from-[#F8FAFC] via-[#F8EEFD] to-[#F3E8FF] border border-[#E2E8F0] p-4 space-y-2.5">
              <div className="flex items-center gap-2">
                <div className="relative flex h-10 w-10 items-center justify-center rounded-xl bg-white border border-[#E2E8F0] text-[#A83DBB] shadow-2xs">
                  <Store className="h-5 w-5" />
                  <Sparkles className="absolute -top-1 -right-1 h-3.5 w-3.5 text-amber-500 fill-amber-400" />
                </div>
                <h4 className="text-sm font-black text-[#0F172A]">
                  Are you a <br />Local Shop?
                </h4>
              </div>
              <p className="text-xs text-[#64748B] leading-relaxed">
                Create your shop, share updates, go live and grow your business on LocalShore.
              </p>
              <button
                type="button"
                onClick={() => {
                  setIsMobileDrawerOpen(false);
                  window.open(SELLER_HUB_URL, "_blank");
                }}
                className="w-full flex items-center justify-center gap-1.5 rounded-xl bg-[#A83DBB] hover:bg-[#8C359E] py-2.5 text-xs font-bold text-white shadow-sm transition cursor-pointer"
              >
                <span>Open a Shop</span>
                <ChevronRight className="h-3.5 w-3.5" />
              </button>
            </div>

            {/* Bottom Footer Items matching Screen 2 */}
            <div className="pt-2 border-t border-[#F0E6F7] space-y-1">
              <Link
                to="/profile"
                onClick={() => setIsMobileDrawerOpen(false)}
                className="flex items-center gap-3.5 rounded-xl px-3.5 py-2 text-sm font-semibold text-[#64748B] hover:bg-[#F8FAFC] hover:text-[#0F172A] transition"
              >
                <Settings className="h-4.5 w-4.5" />
                <span>Settings</span>
              </Link>
              <Link
                to="/support"
                onClick={() => setIsMobileDrawerOpen(false)}
                className="flex items-center gap-3.5 rounded-xl px-3.5 py-2 text-sm font-semibold text-[#64748B] hover:bg-[#F8FAFC] hover:text-[#0F172A] transition"
              >
                <HelpCircle className="h-4.5 w-4.5" />
                <span>Help & Support</span>
              </Link>
            </div>
          </div>
        </SheetContent>
      </Sheet>
    </header>
  );
}

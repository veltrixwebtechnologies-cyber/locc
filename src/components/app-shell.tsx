import { Link, useNavigate, useRouterState } from "@tanstack/react-router";
import {
  Home,
  ClipboardList,
  User,
  ShoppingBag,
  LogIn,
  Heart,
  MapPin,
  Search,
  ArrowRight,
  Clock3,
  ShieldCheck,
  Headphones,
  Gift,
  X,
  ChevronDown,
} from "lucide-react";
import { useCart, cartTotals } from "@/modules/shopper/services/cart-store";
import { useAuth } from "@/lib/auth-store";
import { useLocalShoreRoles } from "@/lib/roles-store";
import { CategoryMegaMenu, MobileCategoryStrip } from "@/components/category-mega-menu";
import { AnimatedSearchPlaceholder } from "@/components/ui/animated-search-placeholder";
import { Fragment, type ReactNode, useEffect, useState, useRef } from "react";
import { scrollToShops } from "@/lib/scroll-utils";
import { useWishlist, useWishlistProducts } from "@/lib/merchandising";
import { AnimatePresence, m } from "motion/react";
import { SwiggyInstantSearchDropdown } from "@/components/ui/swiggy-instant-search-dropdown";
import { hasUserChosenLocation, useDeliveryLocation, useGPSStatus } from "@/lib/location-store";
import { LocationModal } from "@/components/ui/location-modal";
import { supabase } from "@/integrations/supabase/client";
import { ReplaceCartDialog } from "@/components/cart/replace-cart-dialog";
import { TopNavbar } from "@/components/social-commerce/top-navbar";
import { addRecentSearch } from "@/lib/recent-searches";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";

const HEADER_SEARCH_PLACEHOLDERS = [
  "Search for shops, products and more",
  "Search for fresh vegetables",
  "Search for nearby bakeries",
  "Search for fashion stores",
  "Search for electronics shops",
  "Search for pharmacies",
  "Search for local favorites",
];

const OPEN_LOCATION_MODAL_EVENT = "localshore_open_location_modal";
const SELLER_HUB_URL =
  import.meta.env.VITE_SELLER_HUB_URL || "https://vendor-admin-6f5h.vercel.app/";
const DELIVERY_HUB_URL =
  import.meta.env.VITE_DELIVERY_HUB_URL || "https://delivery-hub-lilac.vercel.app/";

export function requestLocationModal() {
  if (typeof window !== "undefined") {
    window.dispatchEvent(new CustomEvent(OPEN_LOCATION_MODAL_EVENT));
  }
}

export function AppShell({
  children,
  hideFloatingCart = false,
}: {
  children: ReactNode;
  hideFloatingCart?: boolean;
}) {
  const pathname = useRouterState({ select: (s) => s.location.pathname });
  const urlQuery = useRouterState({ select: (s) => (s.location.search as { q?: string }).q });
  const navigate = useNavigate();
  const cart = useCart();
  const auth = useAuth();
  const roleState = useLocalShoreRoles();
  const wishlist = useWishlist();
  const wishlistProducts = useWishlistProducts();
  const [deliveryLocation] = useDeliveryLocation();
  const gpsState = useGPSStatus();
  const [isCartBarMinimized, setIsCartBarMinimized] = useState(false);
  const [scrolled, setScrolled] = useState(false);
  const [headerQuery, setHeaderQuery] = useState("");
  const [searchFocused, setSearchFocused] = useState(false);
  useEffect(() => {
    setHeaderQuery(typeof urlQuery === "string" ? urlQuery : "");
  }, [urlQuery, pathname]);
  const [profileMenuOpen, setProfileMenuOpen] = useState(false);
  const [mounted, setMounted] = useState(false);
  const { itemCount, subtotal } = cartTotals(cart.lines);
  const savedCount = wishlistProducts.data?.length ?? wishlist.data?.length ?? 0;
  const isSignedIn = Boolean(auth.id);
  const hasLocation = mounted && deliveryLocation !== null;

  const showFloatingCart =
    !hideFloatingCart &&
    itemCount > 0 &&
    !pathname.startsWith("/cart") &&
    !pathname.startsWith("/checkout");

  useEffect(() => {
    setMounted(true);

    // Keep location optional: let customers browse first, then offer a
    // dismissible location prompt if they continue browsing without choosing.
    const promptTimer = window.setTimeout(() => {
      if (deliveryLocation || hasUserChosenLocation()) return;
      requestLocationModal();
    }, 8000);

    return () => {
      window.clearTimeout(promptTimer);
    };
  }, []);

  // Supabase may send recovery links to the configured site root rather than
  // /auth. Catch the recovery event at the app shell so the token session is
  // established before navigating to the password form.
  useEffect(() => {
    let subscription: { unsubscribe: () => void } | null = null;
    try {
      const result = supabase.auth.onAuthStateChange((event) => {
        if (event === "PASSWORD_RECOVERY" && pathname !== "/auth") {
          void navigate({ to: "/auth", search: { flow: "password-recovery" } });
        }
      });
      subscription = result.data.subscription;
    } catch (error) {
      // Keep public browsing available when a preview has no Supabase config.
      console.warn("[LocalShore auth] Password recovery listener unavailable", error);
    }
    return () => subscription?.unsubscribe();
  }, [navigate, pathname]);

  useEffect(() => {
    let ticking = false;
    const update = () => {
      if (!ticking) {
        window.requestAnimationFrame(() => {
          const isScrolled = window.scrollY > 8;
          setScrolled((prev) => (prev !== isScrolled ? isScrolled : prev));
          ticking = false;
        });
        ticking = true;
      }
    };
    update();
    window.addEventListener("scroll", update, { passive: true });
    return () => window.removeEventListener("scroll", update);
  }, []);

  const tabs: Array<{
    to: string;
    label: string;
    icon: typeof Home;
    match: (p: string) => boolean;
  }> = [
    {
      to: "/cart",
      label: "Cart",
      icon: ShoppingBag,
      match: (p) => p.startsWith("/cart"),
    },
    {
      to: "/wishlist",
      label: "Saved",
      icon: Heart,
      match: (p) => p.startsWith("/wishlist"),
    },
  ];

  return (
    <div
      // Reserve a stable mobile footer/cart-bar gutter from the first render.
      // Cart state is hydrated from localStorage after SSR; changing page
      // padding when that state arrives causes a large layout shift.
      className={`min-h-screen bg-background pb-[calc(11rem+env(safe-area-inset-bottom,0px))] md:pb-8 ${
        pathname.startsWith("/cart") || pathname.startsWith("/checkout")
          ? "!pb-[calc(5.75rem+env(safe-area-inset-bottom,0px))] md:!pb-0"
          : ""
      }`}
    >
      {/* Unified Brand Navigation Header */}
      <TopNavbar />
      {/* Category navigation is part of the customer home page only. */}
      {pathname === "/" && (
        <>
          <CategoryMegaMenu />
          <MobileCategoryStrip sticky />
        </>
      )}

      <main className="mx-auto w-full max-w-[1600px] xl:max-w-[1800px] px-3 sm:px-4 md:px-6 lg:px-10 xl:px-12">
        {children}
      </main>

      <ShopperFooter />
      <ReplaceCartDialog />

      {/* Mobile bottom tab bar */}
      <nav className="fixed inset-x-0 bottom-0 z-40 border-t hairline bg-background/95 backdrop-blur pb-[env(safe-area-inset-bottom,0px)] md:hidden">
        <div className="mx-auto grid max-w-xl grid-cols-4">
          {[
            { to: "/", label: "Shops", icon: Home, match: (p: string) => p === "/" },
            {
              to: "/cart",
              label: "Cart",
              icon: ShoppingBag,
              match: (p: string) => p.startsWith("/cart"),
            },
            {
              to: "/orders",
              label: "Orders",
              icon: ClipboardList,
              match: (p: string) => p.startsWith("/orders") || p.startsWith("/order/"),
            },
            {
              to: "/profile",
              label: "Profile",
              icon: User,
              match: (p: string) => p.startsWith("/profile"),
            },
          ].map((t) => {
            const active = t.match(pathname);
            const Icon = t.icon;
            const badgeCount = t.to === "/cart" ? itemCount : 0;
            const showBadge = badgeCount > 0;
            return (
              <Link
                key={t.to}
                to={t.to}
                onClick={(e) => {
                  if (t.to === "/") {
                    if (pathname === "/") {
                      e.preventDefault();
                      scrollToShops();
                    } else {
                      setTimeout(() => scrollToShops(), 150);
                    }
                  }
                }}
                data-cart-target={t.to === "/cart" ? "" : undefined}
                className={`relative flex flex-col items-center justify-center gap-0.5 py-2 text-[10px] sm:text-[11px] font-medium transition-colors ${
                  active ? "text-primary font-bold" : "text-muted-foreground"
                }`}
              >
                <span className="relative">
                  <m.span animate={{ y: active ? -2 : 0 }} className="inline-flex">
                    <Icon className="h-5 w-5" strokeWidth={active ? 2.2 : 1.8} />
                  </m.span>
                  <AnimatePresence mode="popLayout">
                    {showBadge && (
                      <m.span
                        key={badgeCount}
                        initial={{ scale: 0.5, opacity: 0 }}
                        animate={{ scale: 1, opacity: 1 }}
                        exit={{ scale: 0.5, opacity: 0 }}
                        className="absolute -right-2.5 -top-1.5 min-w-[16px] rounded-full bg-[var(--marigold)] px-1 text-center font-mono text-[9px] font-bold leading-4 text-ink"
                      >
                        {badgeCount}
                      </m.span>
                    )}
                  </AnimatePresence>
                </span>
                <span className="truncate max-w-[56px] text-center">{t.label}</span>
              </Link>
            );
          })}
        </div>
      </nav>
      {/* Floating Bottom Cart Bar (Optimized for Mobile & Desktop) */}
      <AnimatePresence>
        {showFloatingCart && !isCartBarMinimized && (
          <m.div
            key="expanded-cart-bar"
            initial={{ y: 80, opacity: 0 }}
            animate={{ y: 0, opacity: 1 }}
            exit={{ y: 80, opacity: 0 }}
            transition={{ type: "spring", stiffness: 380, damping: 26 }}
            className="fixed bottom-[calc(4.4rem+env(safe-area-inset-bottom,0px))] inset-x-3 z-[45] pointer-events-auto md:bottom-6 md:right-8 md:inset-x-auto md:w-96"
          >
            <div className="flex items-center justify-between gap-2.5 rounded-2xl bg-[#B067C0] p-3 text-white shadow-[0_12px_36px_rgba(140,53,158,0.28)] ring-1 ring-[#f3d053]/40 backdrop-blur-xl">
              <div className="flex items-center gap-2.5 min-w-0 flex-1">
                <div className="relative grid h-10 w-10 shrink-0 place-items-center rounded-xl bg-white/20 text-white shadow-inner">
                  <ShoppingBag className="h-5 w-5 text-amber-300" />
                  <span className="absolute -right-1 -top-1 grid h-4 min-w-[16px] place-items-center rounded-full bg-[var(--marigold)] px-1 font-mono text-[9px] font-extrabold text-ink shadow-xs">
                    {itemCount}
                  </span>
                </div>
                <div className="min-w-0 flex-1">
                  <p className="text-xs font-bold text-white leading-tight truncate">
                    {itemCount} {itemCount === 1 ? "item" : "items"}{" "}
                    {cart.storeName ? `· ${cart.storeName}` : ""}
                  </p>
                  <p className="font-mono text-sm font-extrabold text-[#ffe566] tracking-wide">
                    ₹{subtotal}
                  </p>
                </div>
              </div>

              <div className="flex items-center gap-1.5 shrink-0">
                {pathname === "/" && (
                  <button
                    type="button"
                    onClick={() =>
                      window.dispatchEvent(new CustomEvent("localshore_open_nearby_map"))
                    }
                    aria-label="Open nearby shops map"
                    className="inline-flex min-h-10 shrink-0 items-center gap-1 rounded-xl bg-white/15 px-2.5 py-2 text-[11px] font-bold text-white transition hover:bg-white/25 active:scale-95"
                  >
                    <MapPin className="h-3.5 w-3.5" />
                    <span>Show map</span>
                  </button>
                )}
                <Link
                  to="/cart"
                  className="inline-flex min-h-10 shrink-0 items-center gap-1.5 rounded-xl bg-[var(--marigold)] px-3 py-2 text-xs font-extrabold text-ink shadow-md transition-all hover:brightness-105 active:scale-95 sm:px-3.5"
                >
                  <span className="hidden sm:inline">View Cart</span>
                  <span className="sm:hidden">Cart</span>
                  <ArrowRight className="h-4 w-4" />
                </Link>

                <button
                  type="button"
                  onClick={() => setIsCartBarMinimized(true)}
                  className="grid h-7 w-7 place-items-center rounded-full bg-black/20 hover:bg-black/40 text-white/80 hover:text-white transition-colors cursor-pointer"
                  title="Minimize cart bar"
                  aria-label="Minimize cart summary bar"
                >
                  <X className="h-3.5 w-3.5" />
                </button>
              </div>
            </div>
          </m.div>
        )}
      </AnimatePresence>

      <LocationModalHost />
    </div>
  );
}

export function LocationModalHost() {
  const [isOpen, setIsOpen] = useState(false);

  useEffect(() => {
    const open = () => setIsOpen(true);
    window.addEventListener(OPEN_LOCATION_MODAL_EVENT, open);
    return () => window.removeEventListener(OPEN_LOCATION_MODAL_EVENT, open);
  }, []);

  return <LocationModal isOpen={isOpen} onClose={() => setIsOpen(false)} />;
}

const footerColumns = [
  {
    title: "Life at LocalShoree",
    links: [
      ["Explore With LocalShoree", "/explore"],
      ["LocalShoree News", "/news"],
      ["Neighborhood Stories", "/news"],
      ["Snackables & Quick Picks", "/best-shops"],
    ],
  },
  {
    title: "Partner With Us",
    links: [
      ["Sell on LocalShore", "/help?topic=sell"],
      ["Brand Marketplace", "/brands"],
      ["Best Shops & Sellers", "/best-shops"],
      ["Cities We Deliver", "/cities"],
    ],
  },
  {
    title: "Help & Support",
    links: [
      ["Customer Care Center", "/customer-care"],
      ["Rewards & Loyalty", "/rewards"],
      ["Gift Cards", "/gift-cards"],
      ["Privacy & Terms", "/help?topic=privacy"],
    ],
  },
];

const footerCategories = [
  ["Daily groceries", "Fresh produce", "Pantry staples", "Breakfast", "Beverages", "Snacks"],
  ["Personal care", "Home essentials", "Health & wellness", "Baby care", "Kitchen", "Stationery"],
  ["Local favorites", "Bakery", "Ready to cook", "Gifts", "Electronics", "Seasonal picks"],
];

function ShopperFooter() {
  const roleState = useLocalShoreRoles();

  return (
    <footer className="mt-16 border-t border-[#e2dff0] bg-[#f2f2f7] px-5 pb-8 pt-12 text-slate-600 md:px-8 lg:px-10">
      <div className="mx-auto max-w-[1240px]">
        <div className="grid gap-10 md:grid-cols-[1.25fr_1fr_1fr_1fr] lg:gap-16">
          <section className="space-y-3">
            <div className="flex items-center gap-2">
              <Link
                to="/"
                search={{ category: undefined, q: undefined }}
                onClick={() => window.scrollTo({ top: 0, behavior: "smooth" })}
                aria-label="LocalShore home"
              >
                <img
                  src="/assets/localshore-logo.png"
                  alt="LocalShore"
                  width={200}
                  height={68}
                  className="h-16 w-[220px] object-cover object-center mix-blend-multiply"
                />
              </Link>
            </div>
            <p className="max-w-xs text-sm font-medium leading-relaxed">
              Everyday essentials and specialty products from verified neighborhood local sellers.
            </p>
            <p className="text-xs font-semibold text-slate-500">
              © LocalShore, 2026 · Made for nearby living.
            </p>
          </section>

          <section className="space-y-3">
            <h4 className="font-display text-base font-extrabold tracking-tight text-slate-900">
              Company
            </h4>
            <div className="space-y-2">
              {footerColumns[0].links.slice(0, 4).map(([label, href]) => (
                <Link
                  key={label}
                  to={href as any}
                  className="block text-sm font-medium transition-colors hover:text-[#B067C0]"
                >
                  {label}
                </Link>
              ))}
            </div>
          </section>

          <section className="space-y-3">
            <h4 className="font-display text-base font-extrabold tracking-tight text-slate-900">
              Contact & Legal
            </h4>
            <div className="space-y-2">
              {footerColumns[2].links.map(([label, href]) => (
                <Link
                  key={label}
                  to={href as any}
                  className="block text-sm font-medium transition-colors hover:text-[#B067C0]"
                >
                  {label}
                </Link>
              ))}
            </div>
            <h4 className="pt-3 font-display text-base font-extrabold tracking-tight text-slate-900">
              Partner With Us
            </h4>
            <a
              href={SELLER_HUB_URL}
              target="_blank"
              rel="noopener noreferrer"
              className="block text-sm font-medium transition-all duration-200 hover:-translate-y-0.5 hover:text-[#B067C0]"
            >
              {roleState.hasRole("seller") ? "Open SellerHub" : "Become a Seller"}
            </a>
            <a
              href={DELIVERY_HUB_URL}
              target="_blank"
              rel="noopener noreferrer"
              className="block text-sm font-medium transition-all duration-200 hover:-translate-y-0.5 hover:text-[#B067C0]"
            >
              {roleState.hasRole("delivery_partner")
                ? "Open Delivery Hub"
                : "Become a Delivery Partner"}
            </a>
          </section>

          <section className="space-y-3">
            <h4 className="font-display text-base font-extrabold tracking-tight text-slate-900">
              Available in
            </h4>
            <div className="space-y-2 text-sm font-medium">
              <p>Coimbatore</p>
              <p>Chennai</p>
              <p>Bengaluru</p>
              <p>Hyderabad</p>
              <p>More cities coming soon</p>
            </div>
            <h4 className="pt-3 font-display text-base font-extrabold tracking-tight text-slate-900">
              Social Links
            </h4>
            <div className="flex gap-2 text-xs font-bold text-slate-700" aria-label="Social links">
              {["in", "◎", "f", "p", "𝕏"].map((icon) => (
                <span
                  key={icon}
                  className="grid h-7 w-7 place-items-center rounded-full border border-slate-300 bg-white transition-all duration-200 ease-out hover:-translate-y-1 hover:scale-110 hover:border-[#B067C0] hover:bg-[#B067C0] hover:text-white hover:shadow-[0_8px_16px_rgba(152,20,149,0.22)] active:translate-y-0 active:scale-95"
                >
                  {icon}
                </span>
              ))}
            </div>
          </section>
        </div>

        <div className="mt-10 flex flex-col items-center justify-between gap-7 border-t border-slate-400/70 pt-7 md:flex-row md:gap-5">
          <div className="flex max-w-[340px] flex-wrap items-center justify-center gap-x-4 gap-y-2 text-xs md:max-w-none md:justify-start">
            <span className="w-full text-center font-bold text-slate-800 md:w-auto">
              Shop by need
            </span>
            <Link
              to="/"
              search={{ category: undefined, q: undefined }}
              className="font-semibold text-[#B067C0] transition-all duration-200 hover:-translate-y-0.5 hover:underline"
            >
              Browse all
            </Link>
            {footerCategories
              .flat()
              .slice(0, 7)
              .map((label) => (
                <Link
                  key={label}
                  to="/"
                  search={{ category: undefined, q: label }}
                  className="transition-all duration-200 hover:-translate-y-0.5 hover:text-[#B067C0]"
                >
                  {label}
                </Link>
              ))}
          </div>
          <div className="flex w-full max-w-[340px] flex-col items-center gap-3 md:w-auto md:max-w-none md:flex-row md:gap-3">
            <span className="w-full text-center font-display text-xs font-bold leading-tight text-slate-800 sm:text-sm md:w-auto md:text-left">
              Shop better with the LocalShore app
            </span>
            <div className="flex items-center gap-2">
              <span className="flex h-11 w-[112px] shrink-0 items-center justify-center gap-1.5 rounded-lg bg-black px-2 text-white shadow-sm transition-all duration-200 ease-out hover:-translate-y-1 hover:scale-105 hover:shadow-[0_10px_18px_rgba(0,0,0,0.22)] active:translate-y-0 active:scale-95">
                <span className="text-lg">●</span>
                <span className="whitespace-nowrap text-[8px] leading-tight">
                  DOWNLOAD ON THE
                  <br />
                  <strong className="text-xs">App Store</strong>
                </span>
              </span>
              <span className="flex h-11 w-[112px] shrink-0 items-center justify-center gap-1.5 rounded-lg bg-black px-2 text-white shadow-sm transition-all duration-200 ease-out hover:-translate-y-1 hover:scale-105 hover:shadow-[0_10px_18px_rgba(0,0,0,0.22)] active:translate-y-0 active:scale-95">
                <span className="text-lg text-[#3ddc84]">▶</span>
                <span className="whitespace-nowrap text-[8px] leading-tight">
                  GET IT ON
                  <br />
                  <strong className="text-xs">Google Play</strong>
                </span>
              </span>
            </div>
          </div>
        </div>
        <p className="mt-6 text-center text-xs text-slate-500">
          Availability and delivery times vary by neighborhood.
        </p>
      </div>
    </footer>
  );
}

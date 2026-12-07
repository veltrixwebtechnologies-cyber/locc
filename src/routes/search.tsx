import { useState, useEffect, useMemo, startTransition } from "react";
import { createFileRoute, useNavigate, Link } from "@tanstack/react-router";
import {
  ChevronLeft,
  X,
  Search as SearchIcon,
  SlidersHorizontal,
  Sparkles,
  Store as StoreIcon,
  ChevronRight,
  Star,
  MapPin,
  Clock,
  Compass,
} from "lucide-react";
import { requestLocationModal } from "@/components/app-shell";
import { SocialCommerceShell } from "@/components/social-commerce/social-commerce-shell";
import { Button } from "@/components/ui/button";
import { useMLTracker } from "@/hooks/use-ml-tracker";
import { parseQueryIntent } from "@/lib/ml-shop-ranker";
import { LottieLoading } from "@/components/ui/lottie-loading";
import {
  parseFilterParams,
  serializeFilterParams,
  reconcileFilterStateOnCategoryChange,
} from "@/lib/filter-utils";
import { useFilterDefinitions } from "@/hooks/use-filter-definitions";
import { useProductFilters } from "@/hooks/use-product-filters";
import { useShopDiscovery } from "@/modules/shopper/hooks/use-shop-discovery";
import { ShopCard } from "@/modules/shopper/components/shop-card";
import { DynamicFilterPanel } from "@/components/filters/dynamic-filter-panel";
import { FilterBottomSheet } from "@/components/filters/filter-bottom-sheet";
import { FilterChips } from "@/components/filters/filter-chips";
import { SortDropdown } from "@/components/filters/sort-dropdown";
import { getCategoryByIdOrSlug } from "@/lib/shop-categories";
import { LiquidGlassCategorySelector } from "@/components/liquid-glass-category-selector";
import { ProductCard } from "@/components/merchandising-sections";
import { useDeliveryLocation } from "@/lib/location-store";
import type { MerchandisingProduct } from "@/lib/merchandising";
import { RelatedProductsSection } from "@/components/related-products-section";
import { productsByStore, stores } from "@/lib/mock-data";
import { DEFAULT_SHOP_DISCOVERY_RADIUS_KM, hasConfirmedCoordinates } from "@/lib/location-visibility";
import { addRecentSearch } from "@/lib/recent-searches";

export const Route = createFileRoute("/search")({
  component: SwiggySearchPage,
  validateSearch: (search: Record<string, unknown>) => search,
});

function getCategoryShopHeading(categorySlug?: string): string {
  const norm = (categorySlug || "").toLowerCase();
  if (norm.includes("fashion")) return "🏪 Fashion Shops Near You";
  if (norm.includes("elec") || norm.includes("mobile"))
    return "🏪 Electronics & Tech Shops Near You";
  if (norm.includes("meat")) return "🏪 Meat & Fish Shops Near You";
  if (norm.includes("bakery") || norm.includes("sweet"))
    return "🏪 Bakeries & Sweet Shops Near You";
  if (norm.includes("home") || norm.includes("decor") || norm.includes("furniture"))
    return "🏪 Home & Decor Shops Near You";
  if (norm.includes("pharmacy")) return "🏪 Pharmacies Near You";
  if (norm.includes("fresh")) return "🏪 Fresh Produce Markets Near You";
  if (norm.includes("beauty")) return "🏪 Beauty & Care Boutiques Near You";
  return "🏪 Shops Near You";
}

function SwiggySearchPage() {
  const rawSearch = Route.useSearch();
  const navigate = useNavigate();
  const filterState = useMemo(() => parseFilterParams(rawSearch), [rawSearch]);
  const [deliveryLocation] = useDeliveryLocation();
  const hasConfirmedLocation = hasConfirmedCoordinates(deliveryLocation);

  const [query, setQuery] = useState(filterState.query || "");
  const [mobileFilterOpen, setMobileFilterOpen] = useState(false);
  const { trackSearch } = useMLTracker();

  const { data: filterDefs = [] } = useFilterDefinitions(
    filterState.category,
    filterState.subcategory,
    filterState.productType,
    filterState.query,
  );

  // Shop Discovery Engine (Local Shops matching search/filters)
  const { data: shopData, isLoading: shopsLoading, isError: shopsError, refetch: retryShops } = useShopDiscovery(filterState);
  const rawShops = shopData?.shops ?? [];
  const fallbackShops = useMemo(() => {
    const cat = (filterState.category || "").toLowerCase();
    const q = (query || "").toLowerCase();
    return stores
      .filter((s) => {
        if (!cat && !q) return true;
        const sCat = (s.category || "").toLowerCase();
        const sName = (s.name || "").toLowerCase();
        const sDesc = (s.tagline || "").toLowerCase();
        const matchesCat = !cat || sCat.includes(cat) || cat.includes(sCat);
        const matchesQ = !q || sName.includes(q) || sDesc.includes(q) || sCat.includes(q);
        return matchesCat && matchesQ;
      })
      .map((s) => ({
        id: s.id,
        name: s.name,
        category: s.category,
        imageUrl: s.imageUrl,
        rating: s.rating ?? 4.8,
        distanceKm: s.distanceKm ?? 0.5,
        isOpen: s.isOpen ?? true,
        address: s.address,
        description: s.tagline,
      }));
  }, [filterState.category, query]);
  const shops = rawShops.length > 0 ? rawShops : fallbackShops;
  const shopRadiusKm = shopData?.effectiveRadiusKm ?? filterState.maxDistanceKm ?? DEFAULT_SHOP_DISCOVERY_RADIUS_KM;

  // Product Filters Engine
  const { products, total, loading, facets, error: productsError, refetch: retryProducts } = useProductFilters(filterState);

  const intent = parseQueryIntent(query);

  const listingCandidates: MerchandisingProduct[] = products.map((product) => ({
    id: product.id,
    seller_id: product.seller_id,
    name: product.name,
    brand: product.brand,
    brand_id: product.brand_id,
    brand_name: product.brand_name,
    category: product.category,
    selling_price: Number(product.selling_price),
    mrp: Number(product.mrp),
    discount_price: product.discount_price ? Number(product.discount_price) : null,
    discount_starts_at: null,
    discount_ends_at: null,
    clearance: false,
    stock: Number(product.stock),
    image_url: product.image_url || null,
    created_at: "",
    average_rating: Number(product.rating),
    review_count: Number(product.review_count),
    shop_name: product.shop_name,
  }));
  const localListingCandidates: MerchandisingProduct[] = Object.values(productsByStore)
    .flat()
    .map((product) => {
      const shop = stores.find((store) => store.id === product.storeId);
      return {
        id: product.id,
        seller_id: product.storeId,
        name: product.name,
        brand: null,
        brand_id: null,
        brand_name: shop?.name ?? null,
        category: product.category,
        selling_price: product.price,
        mrp: product.price,
        discount_price: null,
        discount_starts_at: null,
        discount_ends_at: null,
        clearance: false,
        stock: product.stock ?? 20,
        image_url: product.imageUrl ?? null,
        created_at: "",
        average_rating: shop?.rating ?? 4.5,
        review_count: 0,
        shop_name: shop?.name ?? "LocalShore Partner",
      } satisfies MerchandisingProduct;
    });
  const listingSourceProduct = {
    id: "search-context",
    seller_id: "search-context",
    name: query || filterState.category || "",
    brand: null,
    brand_id: null,
    brand_name: null,
    category: filterState.category || "",
    selling_price: 0,
    mrp: 0,
    discount_price: null,
    discount_starts_at: null,
    discount_ends_at: null,
    clearance: false,
    stock: 1,
    image_url: null,
    created_at: "",
    average_rating: 0,
    review_count: 0,
    shop_name: "LocalShore search",
  } satisfies MerchandisingProduct;

  useEffect(() => {
    setQuery(filterState.query || "");
    if (filterState.query && filterState.query.trim().length > 1) {
      trackSearch(filterState.query, undefined, undefined, total);
    }
  }, [filterState.query]);

  useEffect(() => {
    if (query === (filterState.query || "")) return;
    const timer = setTimeout(() => {
      updateFilterState({ query: query.trim(), page: 1 });
    }, 220);
    return () => clearTimeout(timer);
  }, [query]);

  const updateFilterState = (patch: Partial<typeof filterState>) => {
    let nextState = { ...filterState, ...patch };
    if (patch.category !== undefined && patch.category !== filterState.category) {
      nextState = reconcileFilterStateOnCategoryChange(
        filterState,
        patch.category,
        patch.subcategory,
      );
      if (patch.brands) nextState.brands = patch.brands;
      if (patch.minPrice !== undefined) nextState.minPrice = patch.minPrice;
      if (patch.maxPrice !== undefined) nextState.maxPrice = patch.maxPrice;
      if (patch.minRating !== undefined) nextState.minRating = patch.minRating;
    }
    const serialized = serializeFilterParams(nextState);

    startTransition(() => {
      void navigate({
        to: "/search",
        search: serialized,
        resetScroll: false,
      });
    });
  };

  const handleClearAll = () => {
    setQuery("");
    void navigate({ to: "/search", search: {} });
  };

  const handleRemoveAttribute = (key: string, value: string) => {
    const currentVals = filterState.attributes[key] || [];
    const updated = currentVals.filter((v) => v !== value);
    const nextAttributes = { ...filterState.attributes };
    if (updated.length > 0) {
      nextAttributes[key] = updated;
    } else {
      delete nextAttributes[key];
    }
    updateFilterState({ attributes: nextAttributes, page: 1 });
  };

  const handleRemoveBrand = (brandName: string) => {
    const updated = filterState.brands.filter((b) => b !== brandName);
    updateFilterState({ brands: updated, page: 1 });
  };

  const handleRemovePrice = () => {
    updateFilterState({ minPrice: undefined, maxPrice: undefined, page: 1 });
  };

  const handleRemoveRating = () => {
    updateFilterState({ minRating: undefined, page: 1 });
  };

  const handleRemoveDistance = () => {
    updateFilterState({ maxDistanceKm: undefined, page: 1 });
  };

  const handleRemoveBoolean = (key: "inStock" | "onSale" | "openNow") => {
    updateFilterState({ [key]: false, page: 1 });
  };

  const handleSearchSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const trimmed = query.trim();
    if (trimmed) {
      addRecentSearch(trimmed);
    }
    updateFilterState({ query: trimmed, page: 1 });
  };

  const activeCategoryConfig = useMemo(() => {
    if (!filterState.category) return null;
    return getCategoryByIdOrSlug(filterState.category);
  }, [filterState.category]);

  const shopHeading = hasConfirmedLocation
    ? activeCategoryConfig
      ? `🏪 ${activeCategoryConfig.heading}`
      : getCategoryShopHeading(filterState.category)
    : "Recommended Shops";

  return (
    <SocialCommerceShell>
      <div className="min-h-screen w-full min-w-0 max-w-7xl mx-auto overflow-x-clip rounded-[28px] border border-[#eadff0] bg-[#fbf9fc] px-3 pb-20 pt-4 shadow-[0_16px_50px_rgba(76,29,149,0.06)] [touch-action:pan-y_pinch-zoom] sm:px-6">
        {/* Search Bar Header */}
        <form onSubmit={handleSearchSubmit} className="relative mb-4">
          <div className="flex min-w-0 items-center gap-2 rounded-full border border-[#eadff0] bg-white px-3 py-2.5 shadow-sm transition-all focus-within:border-primary focus-within:ring-2 focus-within:ring-primary/20 sm:gap-3 sm:px-4 sm:py-3">
            <button
              type="button"
              onClick={() => {
                setQuery("");
                void navigate({ to: "/", search: {} });
              }}
              className="grid h-9 w-9 shrink-0 place-items-center rounded-full text-foreground/80 transition-colors hover:bg-muted"
              title="Back"
              aria-label="Back to home"
            >
              <ChevronLeft className="w-6 h-6 stroke-[2.5]" />
            </button>

            <input
              type="text"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder="Search shops or products"
              className="min-w-0 flex-1 bg-transparent text-sm font-medium text-foreground outline-none placeholder:text-muted-foreground/70 sm:text-base md:text-lg"
              autoFocus
            />

            {query && (
              <button
                type="button"
                onClick={handleClearAll}
                className="grid h-8 w-8 shrink-0 place-items-center rounded-full text-muted-foreground transition-colors hover:bg-muted hover:text-foreground"
                title="Clear"
              >
                <X className="w-5 h-5 stroke-[2.5]" />
              </button>
            )}

            <button
              type="submit"
              className="grid h-9 w-9 shrink-0 place-items-center rounded-full bg-primary text-primary-foreground transition-colors hover:bg-primary/90"
              title="Search"
            >
              <SearchIcon className="w-5 h-5" />
            </button>
          </div>
        </form>

        {/* Dedicated Category Hero Banner (Swiggy-inspired visual header for shop discovery) */}
        {activeCategoryConfig && (
          <div className="relative mb-4 overflow-hidden rounded-2xl border border-primary/20 bg-gradient-to-r from-primary/10 via-background to-primary/5 p-4 sm:p-5 shadow-xs">
            <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
              <div className="flex items-center gap-3.5">
                <div className="grid h-12 w-12 shrink-0 place-items-center rounded-2xl bg-primary/15 text-primary border border-primary/25 shadow-xs">
                  {(() => {
                    const CatIcon = activeCategoryConfig.icon || StoreIcon;
                    return <CatIcon className="h-6 w-6" />;
                  })()}
                </div>
                <div>
                  <div className="flex items-center gap-2">
                    <span className="text-[10px] font-black uppercase tracking-[0.16em] text-primary">
                      Shop Type Discovery
                    </span>
                    <span className="inline-flex items-center rounded-full bg-primary/15 px-2 py-0.5 text-[10px] font-extrabold text-primary">
                      {shops.length} verified {shops.length === 1 ? "shop" : "shops"}
                    </span>
                  </div>
                  <h1 className="text-lg font-black text-foreground sm:text-xl">
                    {activeCategoryConfig.heading}
                  </h1>
                  <p className="text-xs font-medium text-muted-foreground line-clamp-1 mt-0.5">
                    {activeCategoryConfig.subheading}
                  </p>
                </div>
              </div>

              <div className="flex items-center gap-2 self-start sm:self-center">
                <Button
                  type="button"
                  variant="outline"
                  size="sm"
                  onClick={() => updateFilterState({ category: undefined, page: 1 })}
                  className="h-8 rounded-full border-border bg-background/80 px-3 text-xs font-bold hover:bg-muted text-muted-foreground hover:text-foreground"
                >
                  <X className="mr-1 h-3.5 w-3.5" />
                  Clear Category
                </Button>
              </div>
            </div>
          </div>
        )}

        {/* Horizontal Category Switcher Ribbon (Fast shop-type switching) */}
        <div className="mb-4">
          <LiquidGlassCategorySelector
            variant="pill"
            hasConfirmedLocation={hasConfirmedLocation}
          />
        </div>

        {/* Swiggy-Style Quick Filter Chips (Open Now, Rating 4.0+, Within 3 km) */}
        <div className="mb-4 flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={() => updateFilterState({ openNow: !filterState.openNow, page: 1 })}
            className={`inline-flex items-center gap-1.5 rounded-full px-3.5 py-1.5 text-xs font-bold transition-all border ${
              filterState.openNow
                ? "border-emerald-600 bg-emerald-50 text-emerald-700 shadow-xs"
                : "border-border bg-white text-muted-foreground hover:border-foreground/30 hover:text-foreground"
            }`}
          >
            <Clock className="h-3.5 w-3.5" />
            <span>Open Now</span>
            {filterState.openNow && <X className="ml-1 h-3 w-3 stroke-[2.5]" />}
          </button>

          <button
            type="button"
            onClick={() =>
              updateFilterState({
                minRating: filterState.minRating === 4 ? undefined : 4,
                page: 1,
              })
            }
            className={`inline-flex items-center gap-1.5 rounded-full px-3.5 py-1.5 text-xs font-bold transition-all border ${
              filterState.minRating === 4
                ? "border-amber-600 bg-amber-50 text-amber-800 shadow-xs"
                : "border-border bg-white text-muted-foreground hover:border-foreground/30 hover:text-foreground"
            }`}
          >
            <Star className="h-3.5 w-3.5 fill-current text-amber-500" />
            <span>Ratings 4.0+</span>
            {filterState.minRating === 4 && <X className="ml-1 h-3 w-3 stroke-[2.5]" />}
          </button>

          <button
            type="button"
            onClick={() =>
              updateFilterState({
                maxDistanceKm: filterState.maxDistanceKm === 3 ? undefined : 3,
                page: 1,
              })
            }
            className={`inline-flex items-center gap-1.5 rounded-full px-3.5 py-1.5 text-xs font-bold transition-all border ${
              filterState.maxDistanceKm === 3
                ? "border-primary bg-primary/10 text-primary shadow-xs"
                : "border-border bg-white text-muted-foreground hover:border-foreground/30 hover:text-foreground"
            }`}
          >
            <Compass className="h-3.5 w-3.5" />
            <span>Under 3 km</span>
            {filterState.maxDistanceKm === 3 && <X className="ml-1 h-3 w-3 stroke-[2.5]" />}
          </button>
        </div>

        {/* Intent Detection Banner */}
        {intent.category_intent && (
          <div className="flex items-center gap-2 px-3.5 py-2.5 rounded-xl bg-[#8C359E]/20 border border-[#c026d3]/20 text-xs text-[#f0abfc] mb-4">
            <Sparkles className="w-4 h-4 text-[#c026d3] shrink-0" />
            <span>
              Detected intent:{" "}
              <strong className="font-semibold text-foreground">{intent.category_intent}</strong>
            </span>
          </div>
        )}

        {/* Active Filter Chips */}
        <FilterChips
          filterState={filterState}
          onRemoveAttribute={handleRemoveAttribute}
          onRemoveBrand={handleRemoveBrand}
          onRemovePrice={handleRemovePrice}
          onRemoveRating={handleRemoveRating}
          onRemoveDistance={handleRemoveDistance}
          onRemoveBoolean={handleRemoveBoolean}
          onClearAll={handleClearAll}
        />

        {/* Results Header & Summary Bar: "8 Local Shops · 32 Products" */}
        <div className="mb-6 flex min-w-0 flex-col gap-3 rounded-2xl border border-[#eadff0] bg-white px-3 py-3 shadow-xs sm:flex-row sm:items-center sm:justify-between sm:gap-3 sm:px-4">
          <div>
            <p className="text-[10px] font-black uppercase tracking-[0.18em] text-primary">
              LocalShore catalog
            </p>
            <h1 className="font-display text-xl font-black text-foreground sm:text-2xl">
              {query
                ? `Results for "${query}"`
                : filterState.category
                  ? `Local Marketplace`
                  : "Local Marketplace"}
            </h1>
            <p className="text-xs text-muted-foreground font-semibold mt-0.5">
              <span className="text-primary font-bold">{shops.length} Local Shops</span>
              {" · "}
              <span className="text-foreground font-bold">{total} Products</span>
              {loading && (
                <span className="animate-pulse text-primary ml-2 font-extrabold">
                  • Updating...
                </span>
              )}
            </p>
          </div>

          <div className="flex w-full min-w-0 items-center justify-between gap-2 sm:w-auto sm:justify-end">
            {/* Mobile Filter Button */}
            <Button
              type="button"
              variant="outline"
              size="sm"
              onClick={() => setMobileFilterOpen(true)}
              className="md:hidden flex items-center gap-1.5 rounded-xl h-9 text-xs font-bold border-border bg-card shadow-xs"
            >
              <SlidersHorizontal className="h-3.5 w-3.5 text-primary" />
              <span>Filters</span>
            </Button>

            {/* Sort Dropdown */}
            <SortDropdown
              value={filterState.sortBy}
              onChange={(sortVal) => updateFilterState({ sortBy: sortVal, page: 1 })}
            />
          </div>
        </div>

        {/* Main Content: Desktop Split View */}
        <div className="flex items-start gap-6">
          {/* Desktop Left Sidebar: Dynamic Filter Panel (3 Logical Filter Groups) */}
          <div className="sticky top-20 hidden w-64 shrink-0 rounded-2xl border border-[#eadff0] bg-white p-3 shadow-xs md:block lg:w-72">
            <DynamicFilterPanel
              filterDefinitions={filterDefs}
              filterState={filterState}
              facets={facets}
              onUpdateState={updateFilterState}
              onClearAll={handleClearAll}
            />
          </div>

          {/* Right Main Discovery Area: Shop-First Hierarchy */}
          <div className="flex-1 min-w-0 space-y-8">
            {/* ============================================================ */}
            {/* 1. SHOPS NEAR YOU (MUST APPEAR BEFORE PRODUCTS)               */}
            {/* ============================================================ */}
            <section
              className="space-y-4 rounded-2xl border border-[#eadff0] bg-white p-4 shadow-xs sm:p-5"
              aria-label={hasConfirmedLocation ? "Shops Near You" : "Recommended Shops"}
            >
              <div className="flex items-center justify-between">
                <div>
                  <h2 className="text-lg sm:text-xl font-extrabold text-foreground flex items-center gap-2">
                    <span>{shopHeading}</span>
                    <span className="px-2.5 py-0.5 rounded-full text-xs font-bold bg-primary/10 text-primary border border-primary/20">
                      {shops.length}
                    </span>
                  </h2>
                  <div className="mt-1 h-0.5 w-10 bg-primary rounded-full" />
                  {deliveryLocation && (
                    <p className="mt-1 text-[11px] font-medium text-muted-foreground">
                      Within {shopRadiusKm} km of {deliveryLocation.area || deliveryLocation.label}
                    </p>
                  )}
                </div>

                <Link
                  to="/"
                  search={{ category: undefined, q: undefined }}
                  hash="shops-section"
                  className="text-xs font-extrabold text-primary hover:underline flex items-center gap-1 bg-primary/10 px-3 py-1.5 rounded-full border border-primary/20 transition-all"
                >
                  <span>View All Shops</span>
                  <ChevronRight className="h-3.5 w-3.5" />
                </Link>
              </div>

              {shopData?.legacyMode && (filterState.maxDistanceKm ?? DEFAULT_SHOP_DISCOVERY_RADIUS_KM) > shopRadiusKm && (
                <p className="text-sm text-muted-foreground" role="status">Showing shops within {shopRadiusKm} km. Wider-area search is temporarily unavailable.</p>
              )}
              {shopData?.expanded && (
                <div className="rounded-xl border border-amber-300 bg-amber-50 px-4 py-3 text-sm font-semibold text-amber-950" role="status">
                  Expanded search to nearby zones
                  {shopData.fallbackZoneNames.length > 0
                    ? ` · ${shopData.fallbackZoneNames.join(", ")}`
                    : ""}
                </div>
              )}

              {shopsLoading ? (
                <div className="grid grid-cols-1 gap-4 md:grid-cols-2 lg:grid-cols-3">
                  {[1, 2, 3].map((i) => (
                    <div
                      key={i}
                      className="h-64 w-full rounded-3xl border hairline bg-muted animate-pulse"
                    />
                  ))}
                </div>
              ) : shopsError ? (
                <div className="rounded-xl border border-amber-300 bg-amber-50 p-4 text-amber-950" role="alert">
                  <p>We couldn’t load nearby shops. Please try again.</p>
                  <button className="mt-2 rounded-lg px-3 py-2 font-semibold underline focus-visible:outline focus-visible:outline-2" onClick={() => void retryShops()}>Retry shops</button>
                </div>
              ) : shops.length === 0 ? (
                <div className="bg-card border hairline rounded-2xl p-6 sm:p-8 text-center">
                  <div className="mx-auto mb-3 grid h-14 w-14 place-items-center rounded-2xl bg-muted text-muted-foreground/60">
                    <StoreIcon className="w-8 h-8 stroke-1" />
                  </div>
                  <h4 className="text-base font-bold text-foreground">
                    {activeCategoryConfig
                      ? `No ${activeCategoryConfig.name} shops found nearby`
                      : "No matching local shops found"}
                  </h4>
                  <p className="text-xs text-muted-foreground mt-1.5 max-w-md mx-auto">
                    {activeCategoryConfig
                      ? `We couldn't find verified ${activeCategoryConfig.name} stores within ${shopRadiusKm} km of your confirmed location. You can view all nearby shops or choose another category.`
                      : "Try expanding your distance radius, adjusting filters, or searching for another term."}
                  </p>
                  <div className="mt-4 flex flex-wrap items-center justify-center gap-2">
                    {activeCategoryConfig && (
                      <Button
                        type="button"
                        variant="default"
                        size="sm"
                        onClick={() => updateFilterState({ category: undefined, page: 1 })}
                        className="rounded-full text-xs font-bold"
                      >
                        View All Nearby Shops
                      </Button>
                    )}
                    <Button
                      type="button"
                      variant="outline"
                      size="sm"
                      onClick={requestLocationModal}
                      className="rounded-full text-xs font-bold"
                    >
                      Change Location
                    </Button>
                  </div>
                </div>
              ) : (
                <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4 items-stretch">
                  {shops.map((shop, index) => (
                    <ShopCard
                      key={shop.id}
                      shop={shop}
                      priority={index === 0}
                      searchQuery={query}
                      activeCategory={filterState.category}
                      variant="wide"
                      className="h-full w-full"
                    />
                  ))}
                </div>
              )}
            </section>

            {/* ============================================================ */}
            {/* 2. PRODUCTS FROM LOCAL SHOPS (APPEARS AFTER SHOPS)            */}
            {/* ============================================================ */}
            <section
              className="space-y-4 rounded-2xl border border-[#eadff0] bg-white p-4 shadow-xs sm:p-5"
              aria-label="Products From Local Shops"
            >
              <div className="flex items-center justify-between">
                <div>
                  <h2 className="text-lg sm:text-xl font-extrabold text-foreground flex items-center gap-2">
                    <span>🛍️ Products From Local Shops</span>
                    <span className="px-2.5 py-0.5 rounded-full text-xs font-bold bg-muted text-muted-foreground border border-border">
                      {total}
                    </span>
                  </h2>
                  <div className="mt-1 h-0.5 w-10 bg-primary/60 rounded-full" />
                </div>
              </div>

              {loading ? (
                <div className="py-12 flex justify-center">
                  <LottieLoading
                    show={loading}
                    delayMs={150}
                    message={`Filtering products...`}
                    subtext="Applying category attributes & verified shop filters"
                    size="md"
                  />
                </div>
              ) : productsError ? (
                <div role="alert" className="rounded-xl border border-amber-300 bg-amber-50 p-4 text-amber-950">
                  <p>We couldn’t load products. Your filters have been kept.</p>
                  <button className="mt-2 rounded-lg px-3 py-2 font-semibold underline" onClick={() => void retryProducts()}>Retry products</button>
                </div>
              ) : !hasConfirmedLocation ? (
                <div className="rounded-2xl border border-primary/20 bg-primary/5 p-6 text-center" role="status">
                  <div className="grid h-12 w-12 place-items-center rounded-2xl bg-primary/10 text-primary mx-auto mb-3">
                    <SearchIcon className="h-6 w-6" />
                  </div>
                  <h3 className="text-base font-bold text-foreground">
                    Confirm your delivery location to view available products
                  </h3>
                  <p className="text-xs text-muted-foreground mt-1 max-w-md mx-auto">
                    Product availability, prices, and stock depend on which local shops serve your confirmed delivery area.
                  </p>
                  <Button
                    type="button"
                    onClick={requestLocationModal}
                    className="mt-4 rounded-xl bg-primary px-5 py-2.5 text-xs font-bold text-primary-foreground shadow-sm hover:bg-primary/90 transition cursor-pointer"
                  >
                    Select Delivery Location
                  </Button>
                </div>
              ) : products.length === 0 ? (
                <div className="text-center py-12 bg-card border hairline rounded-2xl p-8">
                  <div className="w-14 h-14 rounded-full bg-muted flex items-center justify-center mx-auto mb-3 text-muted-foreground">
                    <SearchIcon className="w-6 h-6" />
                  </div>
                  <h3 className="text-base font-bold text-foreground">
                    {shops.length > 0
                      ? "Shops found, but no matching products listed"
                      : "No products match your filters"}
                  </h3>
                  <p className="text-xs text-muted-foreground mt-1 max-w-md mx-auto">
                    Try broadening price range or clearing attribute filters to view available local
                    inventory.
                  </p>
                  <Button
                    type="button"
                    onClick={handleClearAll}
                    className="mt-4 rounded-xl text-xs font-bold"
                  >
                    Clear All Filters
                  </Button>
                </div>
              ) : (
                <div className="grid grid-cols-2 gap-3.5 md:grid-cols-3 xl:grid-cols-4 items-stretch">
                  {products.map((prod) => (
                    <ProductCard
                      key={prod.id}
                      product={{
                        id: prod.id,
                        seller_id: prod.seller_id,
                        name: prod.name,
                        brand: prod.brand,
                        brand_id: prod.brand_id,
                        brand_name: prod.brand_name,
                        category: prod.category,
                        selling_price: Number(prod.selling_price),
                        mrp: Number(prod.mrp),
                        discount_price: prod.discount_price ? Number(prod.discount_price) : null,
                        discount_starts_at: null,
                        discount_ends_at: null,
                        clearance: false,
                        stock: Number(prod.stock),
                        image_url: prod.image_url,
                        created_at: "",
                        average_rating: Number(prod.rating),
                        review_count: Number(prod.review_count),
                        shop_name: prod.shop_name,
                      }}
                    />
                  ))}
                </div>
              )}
            </section>

            <RelatedProductsSection
              sourceProduct={listingSourceProduct}
              candidates={[...listingCandidates, ...localListingCandidates]}
              queryLabel={query || filterState.category}
            />
          </div>
        </div>

        {/* Mobile Filter Bottom Sheet */}
        <FilterBottomSheet
          open={mobileFilterOpen}
          onOpenChange={setMobileFilterOpen}
          filterDefinitions={filterDefs}
          filterState={filterState}
          facets={facets}
          totalProducts={total}
          onUpdateState={updateFilterState}
          onClearAll={handleClearAll}
        />
      </div>
    </SocialCommerceShell>
  );
}

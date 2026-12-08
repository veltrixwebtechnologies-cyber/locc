import { createFileRoute, Link, notFound, useNavigate } from "@tanstack/react-router";
import { useEffect, useMemo, useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";
import {
  ArrowLeft,
  Search,
  Star,
  MapPin,
  Clock,
  SlidersHorizontal,
  Grid,
  List,
  ChevronRight,
  ShoppingBag,
  Sparkles,
  ShieldCheck,
  Store as StoreIcon,
  Package,
  ShoppingCart,
  ArrowRight,
  Layers,
  Armchair,
  Lamp,
  Lightbulb,
  Utensils,
  Coffee,
  CookingPot,
  Flame,
  Bed,
  Briefcase,
  Apple,
  Cake,
  Shirt,
  Smartphone,
  Flower2,
  Gift,
  BookOpen,
  Tag,
} from "lucide-react";
import {
  getStore,
  APPROVED_STORE,
  productsByStore,
  seedProducts,
  categoryColor,
  categoryLabel,
  stores,
  type Product,
  type Store,
} from "@/lib/mock-data";
import { cartStore, useCart, cartTotals } from "@/modules/shopper/services/cart-store";
import { cartConflictManager } from "@/modules/shopper/services/cart-conflict";
import { QtyStepper } from "@/components/qty-stepper";
import { ProductThumb } from "@/components/product-thumb";
import { recordProductEvent, recordRecentProductView } from "@/lib/merchandising";
import { WishlistButton } from "@/components/wishlist-button";
import { FollowShopButton } from "@/components/follow-shop-button";
import { getFallbackProductImage, getFallbackShopImage, resolveImageUrl } from "@/lib/image-utils";
import { getDemoNeighborhoodShop, type DemoNeighborhoodShop } from "@/lib/demo-neighborhood-shops";
import { useDeliveryLocation } from "@/lib/location-store";
import { isValidCoordinate, haversineDistanceKm } from "@/lib/geo";
import { toast } from "sonner";
import { SearchShopRecommendations } from "@/components/search-shop-recommendations";
import { calculateDynamicETA } from "@/lib/ml-eta-engine";
import { useMLTracker } from "@/hooks/use-ml-tracker";
import { ComplementaryShopsWidget } from "@/components/complementary-shops-widget";
import { NearbySimilarShopsWidget } from "@/components/nearby-similar-shops-widget";
import { scrollToShops } from "@/lib/scroll-utils";

const isUuid = (value: string) =>
  // Demo seller IDs are UUID-shaped MD5 values and don't necessarily carry
  // RFC 4122 version/variant bits. Match the UUID format, not those bit flags.
  /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(value);

function getCategoryIcon(categoryName: string) {
  const c = categoryName.toLowerCase();
  if (c === "all" || c === "all products") return Grid;
  if (c.includes("beverage") || c.includes("drink") || c.includes("coffee")) return Coffee;
  if (c.includes("biryani") || c.includes("rice")) return CookingPot;
  if (c.includes("starter") || c.includes("snack")) return Flame;
  if (c.includes("restaurant") || c.includes("meal")) return Utensils;
  if (c.includes("furniture") || c.includes("sofa") || c.includes("chair")) return Armchair;
  if (c.includes("decor") || c.includes("home")) return Lamp;
  if (c.includes("light") || c.includes("lamp")) return Lightbulb;
  if (c.includes("kitchen") || c.includes("cook") || c.includes("dine") || c.includes("dining")) return Utensils;
  if (c.includes("bed") || c.includes("sleep") || c.includes("mattress")) return Bed;
  if (c.includes("storage") || c.includes("box") || c.includes("shelf") || c.includes("closet")) return Package;
  if (c.includes("office") || c.includes("desk") || c.includes("work")) return Briefcase;
  if (c.includes("grocer") || c.includes("kirana") || c.includes("supermarket") || c.includes("market") || c.includes("staple")) return Apple;
  if (c.includes("bake") || c.includes("sweet") || c.includes("cake") || c.includes("bread")) return Cake;
  if (c.includes("cloth") || c.includes("fashion") || c.includes("apparel") || c.includes("wear")) return Shirt;
  if (c.includes("electro") || c.includes("gadget") || c.includes("mobile") || c.includes("phone")) return Smartphone;
  if (c.includes("flower") || c.includes("florist")) return Flower2;
  if (c.includes("gift")) return Gift;
  if (c.includes("book") || c.includes("stationery")) return BookOpen;
  return Tag;
}

import {
  CATEGORY_PHOTOS,
  catalogCategoryKey,
  getCategoryByIdOrSlug,
  toStoreCategory,
} from "@/lib/shop-categories";
import { isTestEntity } from "@/lib/map-service/store-engine";
import { LottieLoading } from "@/components/ui/lottie-loading";
import { RelatedProductsSection } from "@/components/related-products-section";
import { adaptMockProduct } from "@/lib/recommendations/recommendation-engine";
import { AppShell } from "@/components/app-shell";
import { fetchImportedShopById, cleanShopName } from "@/lib/imported-shops";
import { importedStorefront } from "@/modules/shopper/services/imported-storefront";
import { getBrandCatalogProducts } from "@/lib/brand-products-catalog";

export const Route = createFileRoute("/store/$storeId")({
  validateSearch: (search: Record<string, unknown>): { sq?: string; category?: string; shopLat?: number; shopLng?: number } => ({
    sq: (search.sq as string) || (search.q as string) || undefined,
    category: (search.category as string) || undefined,
    shopLat: search.shopLat != null && search.shopLat !== "" && Number.isFinite(Number(search.shopLat)) ? Number(search.shopLat) : undefined,
    shopLng: search.shopLng != null && search.shopLng !== "" && Number.isFinite(Number(search.shopLng)) ? Number(search.shopLng) : undefined,
  }),
  loader: ({ params }): { store: Store; products: Product[] } | { importedShopId: string } => {
    if (params.storeId.startsWith("imported:")) {
      if (!isUuid(params.storeId.slice("imported:".length))) throw notFound();
      return { importedShopId: params.storeId };
    }
    const demoShop = getDemoNeighborhoodShop(params.storeId);
    if (demoShop) {
      return {
        store: {
          id: demoShop.id,
          name: demoShop.name,
          category: demoShop.category,
          tagline: "Shop preview",
          rating: 0,
          isOpen: false,
          etaMin: 0,
          address: `${demoShop.area}, ${demoShop.city} (approximate area)`,
          lat: demoShop.lat,
          lng: demoShop.lng,
          imageUrl: getFallbackShopImage(demoShop.category, demoShop.name),
        },
        products: seedProducts(demoShop.id, demoShop.category),
      };
    }
    const store =
      params.storeId === APPROVED_STORE.id
        ? APPROVED_STORE
        : (getStore(params.storeId) ??
          (isUuid(params.storeId) ? { ...APPROVED_STORE, id: params.storeId } : undefined));
    if (!store) throw notFound();
    const storeProducts = (productsByStore[store.id] && productsByStore[store.id].length > 0)
      ? productsByStore[store.id]
      : seedProducts(store.id, store.category || "kirana");
    return { store, products: storeProducts };
  },
  component: StoreRoutePage,
  notFoundComponent: () => (
    <div className="grid min-h-screen place-items-center p-6 text-center">
      <div>
        <p className="font-display text-2xl">Shop not found</p>
        <Link
          to="/"
          search={{ category: undefined, q: undefined }}
          className="mt-3 inline-block text-sm text-primary underline-offset-4 hover:underline"
        >
          Back to shops
        </Link>
      </div>
    </div>
  ),
});

function StoreRoutePage() {
  const loaded = Route.useLoaderData();
  const search = Route.useSearch();
  return "importedShopId" in loaded
    ? <ImportedStorePage key={loaded.importedShopId} shopId={loaded.importedShopId} lat={search.shopLat} lng={search.shopLng} />
    : <StorePage />;
}

function StoreLoadingAnimation({ storeName }: { storeName?: string }) {
  return (
    <div className="min-h-[80vh] bg-[#f8f6fa] py-8 px-4 sm:px-6 flex flex-col justify-center items-center">
      <div className="w-full max-w-4xl">
        <div className="rounded-3xl border border-primary/10 bg-white p-8 sm:p-12 text-center shadow-lg shadow-primary/5">
          <LottieLoading
            size="xl"
            message={storeName ? `Opening ${storeName}...` : "Opening Neighborhood Shop..."}
            subtext="Connecting to live inventory, local pricing & fresh delivery slots"
          />
        </div>

        {/* Shimmer skeleton storefront preview */}
        <div className="mt-8 space-y-6 animate-pulse opacity-60">
          <div className="h-40 w-full rounded-3xl bg-slate-200 dark:bg-slate-800" />
          <div className="flex items-center gap-4">
            <div className="h-16 w-16 rounded-2xl bg-slate-200 dark:bg-slate-800" />
            <div className="space-y-2 flex-1">
              <div className="h-5 w-48 rounded-lg bg-slate-200 dark:bg-slate-800" />
              <div className="h-3 w-32 rounded bg-slate-200/70 dark:bg-slate-800/70" />
            </div>
          </div>
          <div className="grid grid-cols-2 sm:grid-cols-4 gap-4 pt-2">
            {[1, 2, 3, 4].map((i) => (
              <div key={i} className="h-52 rounded-2xl bg-white border border-slate-200/80 p-3 space-y-3">
                <div className="h-28 rounded-xl bg-slate-200 dark:bg-slate-800" />
                <div className="h-4 w-3/4 rounded bg-slate-200 dark:bg-slate-800" />
                <div className="h-4 w-1/3 rounded bg-slate-200/70 dark:bg-slate-800/70" />
              </div>
            ))}
          </div>
        </div>
      </div>
    </div>
  );
}

function ImportedStorePage({ shopId, lat, lng }: { shopId: string; lat?: number; lng?: number }) {
  const shop = useQuery({
    queryKey: ["imported-shop-detail", shopId, lat, lng],
    queryFn: () => fetchImportedShopById((name, args) => (supabase as any).rpc(name, args), shopId, lat, lng),
    staleTime: 300_000, retry: false,
  });
  return (
    <AppShell hideFloatingCart>
      {shop.isPending ? (
        <StoreLoadingAnimation />
      ) : shop.isError ? (
        <div className="p-8 text-center" role="alert">
          <p>{shop.error.message}</p>
          <button onClick={() => void shop.refetch()} className="mt-4 rounded-xl bg-primary px-5 py-3 text-primary-foreground">
            Try again
          </button>
        </div>
      ) : (
        <StorePage catalog={importedStorefront(shop.data)} />
      )}
    </AppShell>
  );
}


function DemoShopPreview({ shop }: { shop: DemoNeighborhoodShop }) {
  const [query, setQuery] = useState("");
  const visibleProducts = shop.sampleProducts
    .map((name, index) => ({ name, index }))
    .filter(({ name }) => name.toLowerCase().includes(query.trim().toLowerCase()));

  return (
    <main className="min-h-screen bg-[#F8F4FA] px-4 py-6 pb-32 sm:px-6">
      <div className="mx-auto max-w-6xl">
        <Link to="/" search={{ category: undefined, q: undefined }} className="mb-5 inline-flex items-center gap-2 text-sm font-semibold text-[#B067C0]">
          <ArrowLeft className="h-4 w-4" /> Back to shops
        </Link>
        <section className="overflow-hidden rounded-3xl border border-[#EBD9F0] bg-white shadow-sm">
          <div className="grid sm:grid-cols-[220px_1fr]">
            <img src={getFallbackShopImage(shop.category, shop.name)} alt="" className="h-48 w-full object-cover sm:h-full" />
            <div className="p-5 sm:p-7">
              <span className="inline-flex rounded-full bg-[#F4E5F5] px-3 py-1 text-xs font-bold text-[#B067C0]">Example shop · Not onboarded</span>
              <h1 className="mt-3 font-display text-2xl font-black text-[#21162B] sm:text-3xl">{shop.name}</h1>
              <p className="mt-2 text-sm text-slate-600">{shop.area}, {shop.city} · {shop.hub}</p>
              <p className="mt-3 text-sm text-slate-600">This is an illustrative neighborhood example, not a registered LocalShore seller. Its map pin is approximate and the items below are examples only. Browse registered shops for real products and ordering.</p>
            </div>
          </div>
        </section>
        <label className="mt-5 flex items-center gap-3 rounded-2xl border border-[#EBD9F0] bg-white px-4 py-3 shadow-sm focus-within:ring-2 focus-within:ring-[#B067C0]/30">
          <Search className="h-5 w-5 shrink-0 text-[#B067C0]" />
          <input value={query} onChange={(event) => setQuery(event.target.value)} placeholder={`Search sample products in ${shop.name}...`} className="w-full bg-transparent text-sm text-[#21162B] outline-none placeholder:text-slate-400" />
        </label>
        <section className="mt-6">
          <div className="flex items-end justify-between gap-3">
            <div>
              <h2 className="font-display text-xl font-bold text-[#21162B]">All Products</h2>
              <p className="mt-1 text-sm text-slate-600">Illustrative product types only · No live seller catalog or prices.</p>
            </div>
            <span className="shrink-0 text-xs font-semibold text-slate-500">{visibleProducts.length} items</span>
          </div>
          <div className="mt-4 grid grid-cols-2 gap-3 md:grid-cols-3 xl:grid-cols-4">
            {visibleProducts.map(({ name, index }) => (
              <article key={index} className="group flex min-w-0 flex-col overflow-hidden rounded-[17px] border border-[#EBD9F0] bg-white p-2.5 shadow-sm transition hover:border-[#B067C0]/50 hover:shadow-md sm:p-3">
                <div className="relative flex h-[138px] items-center justify-center overflow-hidden rounded-[13px] border border-[#F2E8FA] bg-[#FAF8FC] sm:h-[154px] md:h-[162px] xl:h-[170px]">
                  <img loading="lazy" decoding="async" src={shop.sampleProductImages[index]} alt={name} onError={(event) => { event.currentTarget.onerror = null; event.currentTarget.src = getFallbackProductImage(name, shop.category); }} className="h-full w-full object-contain p-2.5" />
                </div>
                <div className="flex min-h-[88px] flex-1 flex-col p-1 pt-2.5">
                  <h3 className="line-clamp-2 min-h-9 text-[13px] font-semibold leading-[18px] text-[#21162B] sm:text-sm">{name}</h3>
                  <p className="mt-1 text-xs text-slate-500">Example only · Not available to order</p>
                </div>
                <button type="button" disabled className="min-h-10 w-full rounded-xl bg-slate-100 px-2 py-2 text-xs font-bold text-slate-500">Preview only</button>
              </article>
            ))}
          </div>
          {visibleProducts.length === 0 && <p className="mt-4 rounded-2xl border border-[#EBD9F0] bg-white p-6 text-center text-sm text-slate-600">No sample products match your search.</p>}
        </section>
      </div>
    </main>
  );
}

function StorePage({ catalog }: { catalog?: ReturnType<typeof importedStorefront> } = {}) {
  const routeData = Route.useLoaderData();
  const loaded = catalog ?? routeData as { store: Store; products: Product[] };
  const isImported = Boolean(catalog?.imported);
  const demoShop = getDemoNeighborhoodShop(loaded.store.id);
  const searchParams = Route.useSearch();
  const requestedCategory = catalogCategoryKey(searchParams.category);
  const categoryContext = useMemo(() => {
    if (!searchParams.category || searchParams.category === "all" || searchParams.category === "all-shops") {
      return null;
    }
    return getCategoryByIdOrSlug(searchParams.category);
  }, [searchParams.category]);
  const approved = useQuery({
    // Bump the key so a previously cached cross-seller result cannot survive the
    // seller-ID scoping fix in this query.
    queryKey: ["approved-store-v6", loaded.store.id],
    enabled: loaded.store.id === APPROVED_STORE.id || isUuid(loaded.store.id),
    queryFn: async () => {
      let productQuery = (supabase as any)
        .from("approved_product_catalog")
        .select("id,seller_id,shop_name,name,category,selling_price,image_url,stock")
        .order("created_at", { ascending: false });
      if (loaded.store.id !== APPROVED_STORE.id) {
        productQuery = productQuery.eq("seller_id", loaded.store.id);
      }
      let { data, error } = await productQuery;
      if (error) {
        let fallbackQuery = (supabase as any)
          .from("products")
          .select("id,seller_id,name,category,selling_price,image_url,stock")
          .in("status", ["active", "approved"])
          .order("created_at", { ascending: false });
        if (loaded.store.id !== APPROVED_STORE.id) {
          fallbackQuery = fallbackQuery.eq("seller_id", loaded.store.id);
        }
        const fallback = await fallbackQuery;
        data = fallback.data;
        error = fallback.error;
      }
      if (error) throw error;
      // Keep a client-side ownership guard as well as the database seller_id
      // filter. This also protects storefronts if an older view/cache returns
      // rows from the wider approved catalog.
      const sellerRows = loaded.store.id === APPROVED_STORE.id
        ? (data ?? [])
        : (data ?? []).filter((p: any) => p.seller_id === loaded.store.id);
      const validRows = sellerRows.filter((p: any) => !isTestEntity(p.name));
      const products = await Promise.all(
        validRows.map(async (p: any) => {
          const rawImage = p.image_url ?? "";
          let imageUrl = rawImage;
          if (rawImage && !/^(https?:|data:)/i.test(rawImage)) {
            const { data: signed } = await supabase.storage
              .from("product-images")
              .createSignedUrl(rawImage, 60 * 60);
            imageUrl = signed?.signedUrl ?? "";
          }
          return {
            id: p.id,
            storeId: p.seller_id ?? APPROVED_STORE.id,
            shopName: p.shop_name ?? undefined,
            name: p.name,
            unit: p.unit || p.category || "1 unit",
            price: Number(p.selling_price),
            imageUrl,
            category: p.category ?? "Other",
            stock: Number(p.stock ?? 0),
          };
        }),
      );

      if (loaded.store.id === APPROVED_STORE.id) return { products, store: null };

      let { data: vendor } = await (supabase as any)
        .from("approved_vendor_catalog")
        .select(
          "id,shop_name,business_type,city,state,address_line1,category,shop_logo_path,shop_banner_path,lat,lng",
        )
        .eq("id", loaded.store.id)
        .maybeSingle();

      let storeName = vendor?.shop_name;
      // The vendor view's `category` comes from wizard_data and can lag behind
      // the admin-assigned seller.business_type. Prefer the authoritative type.
      let storeCategory = vendor?.business_type || vendor?.category;
      let storeTagline = vendor?.business_type || "Approved local vendor";
      let storeAddress = [vendor?.address_line1, vendor?.city, vendor?.state]
        .filter(Boolean)
        .join(", ");
      let imageUrl = (CATEGORY_PHOTOS[toStoreCategory(storeCategory)] || APPROVED_STORE.imageUrl)
        .replace("w=160", "w=800");

      const storefrontPath = vendor?.shop_banner_path || vendor?.shop_logo_path;
      if (storefrontPath) {
        const { data: signed } = await supabase.storage
          .from("seller-docs")
          .createSignedUrl(storefrontPath, 60 * 60);
        imageUrl = signed?.signedUrl ?? imageUrl;
      }

      if (!vendor) {
        const { data: rawSellerData, error: sellerError } = await (supabase as any)
          .from("sellers")
          .select("*")
          .eq("id", loaded.store.id)
          .maybeSingle();

        if (sellerError) throw sellerError;

        const sellerData = rawSellerData as any;
        if (sellerData) {
          const w = sellerData.wizard_data || {};
          storeName = sellerData.business_name || storeName;
          storeCategory = sellerData.business_type || w.category || storeCategory;
          storeTagline = w.description || sellerData.business_name || storeTagline;
          storeAddress = [sellerData.address_line1, sellerData.city, sellerData.state]
            .filter(Boolean)
            .join(", ");
          imageUrl = w.documents?.shopBanner?.url || w.documents?.shopBanner?.dataUrl || imageUrl;

          vendor = {
            id: sellerData.id,
            shop_name: storeName,
            lat: sellerData.lat,
            lng: sellerData.lng,
          };
        }
      }

      const isLocalShoreZoneDemo = /^LocalShore\s+(?:Demo\s+)?(?:CBE|BLR)-\d{2}\b/i.test(storeName || "");
      const expectedDemoCategory = toStoreCategory(storeCategory);
      // A category URL is a product filter, never a new shop identity.
      const contextualCategory = expectedDemoCategory;
      // Do NOT pre-filter by category here — all products for the seller are returned.
      // The UI filteredProducts memo is the single source of truth for category filtering.
      const storeProducts = isLocalShoreZoneDemo
        ? products.filter((product) => product.category.toLowerCase() === expectedDemoCategory)
        : products;

      return {
        products: storeProducts,
        store: vendor
          ? ({
              ...APPROVED_STORE,
              id: vendor.id,
              name: storeName || "Local shop",
              lat: isValidCoordinate(vendor.lat, vendor.lng) ? Number(vendor.lat) : NaN,
              lng: isValidCoordinate(vendor.lat, vendor.lng) ? Number(vendor.lng) : NaN,
              category: contextualCategory,
              tagline: storeTagline || "Approved local vendor",
              address: storeAddress || APPROVED_STORE.address,
              imageUrl,
            } as Store)
          : null,
      };
    },
  });

  const rawStore = approved.data?.store ?? loaded.store;
  const store = rawStore
    ? {
        ...rawStore,
        name: cleanShopName(rawStore.name, (rawStore as any).google_maps_url, rawStore.category),
      }
    : rawStore;
  const liveProds = approved.data?.products ?? [];
  const isLiveSellerStore = isUuid(loaded.store.id) && loaded.store.id !== APPROVED_STORE.id;
  const isDemoShop = Boolean(store && /\(Demo\)|^LocalShore\s+(?:Demo\s+)?(?:CBE|BLR)-/i.test(store.name));
  const displayStoreName = isDemoShop
    ? `${(categoryLabel as Record<string, string>)[store.category] || "Local shop"} preview`
    : store.name;
  const brandProducts = useMemo(() => {
    if (!isImported) return [];
    return getBrandCatalogProducts(loaded.store.id, loaded.store.name, loaded.store.category);
  }, [isImported, loaded.store.id, loaded.store.name, loaded.store.category]);

  const products = (
    isDemoShop
      ? seedProducts(store.id, store.category).filter((product) => !product.name.includes("local pick"))
      : isImported
      ? (brandProducts.length > 0 ? brandProducts : loaded.products)
      : isLiveSellerStore
        ? liveProds
        : loaded.products && loaded.products.length > 0
          ? loaded.products
          : (store?.id ? (productsByStore[store.id] ?? []) : [])
  ) as Product[];

  const navigate = useNavigate();
  const sq = searchParams.sq || "";
  const [query, setQuery] = useState(sq);
  const [selectedCategory, setSelectedCategory] = useState<string>(isDemoShop ? "all" : searchParams.category || "all");
  const [minPrice, setMinPrice] = useState<string>("");
  const [maxPrice, setMaxPrice] = useState<string>("");
  const [minRating, setMinRating] = useState<string>("");
  const [inStockOnly, setInStockOnly] = useState(false);
  const [discountedOnly, setDiscountedOnly] = useState(false);
  const [sortBy, setSortBy] = useState<"popular" | "newest" | "price-asc" | "price-desc">(
    "popular",
  );
  const [viewMode, setViewMode] = useState<"grid" | "list">("grid");
  const [showFilters, setShowFilters] = useState(false);

  useEffect(() => {
    setQuery(sq);
  }, [sq, loaded.store.id]);

  useEffect(() => {
    setSelectedCategory(isDemoShop ? "all" : searchParams.category || "all");
  }, [searchParams.category, loaded.store.id, isDemoShop]);

  const cart = useCart();
  const totals = cartTotals(cart.lines);
  const [deliveryLoc] = useDeliveryLocation();

  const computedDistanceKm =
    store &&
    typeof store.lat === "number" &&
    typeof store.lng === "number" &&
    isValidCoordinate(store.lat, store.lng) &&
    deliveryLoc &&
    typeof deliveryLoc.lat === "number" &&
    typeof deliveryLoc.lng === "number" &&
    isValidCoordinate(deliveryLoc.lat, deliveryLoc.lng)
      ? Math.round(
            haversineDistanceKm(store.lat, store.lng, deliveryLoc.lat, deliveryLoc.lng) * 10,
          ) / 10
      : undefined;

  const { trackShopView } = useMLTracker();

  useEffect(() => {
    if (store?.id) {
      if (!isImported) trackShopView(store.id, store.category, deliveryLoc?.lat, deliveryLoc?.lng);
    }
  }, [store?.id]);

  const dynamicEta = calculateDynamicETA({
    userLat: deliveryLoc?.lat,
    userLng: deliveryLoc?.lng,
    shopLat: store?.lat,
    shopLng: store?.lng,
    avgPrepTimeMins: 12,
  });

  const computedEtaMin = dynamicEta.minMins;

  // Categories extracted from available products
  const productCategories = useMemo(() => {
    const counts: Record<string, number> = {};
    products.forEach((p) => {
      const cat = p.category || "Other";
      counts[cat] = (counts[cat] || 0) + 1;
    });
    const catList = Object.entries(counts).map(([name, count]) => ({
      id: name,
      name,
      count,
    }));
    return [{ id: "all", name: "All Products", count: products.length }, ...catList];
  }, [products]);

  // Filtered & Sorted products list
  const filteredProducts = useMemo(() => {
    let list = [...products];

    if (selectedCategory && selectedCategory !== "all") {
      // Use catalogCategoryKey() for normalization so chip values (which are raw
      // category strings like "Furniture & Decor") match consistently regardless
      // of case or whitespace differences.
      list = list.filter(
        (p) => catalogCategoryKey(p.category || "Other") === catalogCategoryKey(selectedCategory),
      );
    }

    if (query.trim()) {
      const q = query.toLowerCase();
      list = list.filter(
        (p) => p.name.toLowerCase().includes(q) || p.category.toLowerCase().includes(q),
      );
    }

    if (minPrice !== "") {
      const min = Number(minPrice);
      if (!isNaN(min)) list = list.filter((p) => p.price >= min);
    }

    if (maxPrice !== "") {
      const max = Number(maxPrice);
      if (!isNaN(max)) list = list.filter((p) => p.price <= max);
    }

    if (inStockOnly) list = list.filter((product) => Number(product.stock) > 0);
    if (discountedOnly) {
      list = list.filter((product) => Number((product as any).mrp) > product.price);
    }
    if (minRating !== "") {
      const rating = Number(minRating);
      if (Number.isFinite(rating)) {
        list = list.filter((product) => Number((product as any).average_rating ?? 0) >= rating);
      }
    }

    if (sortBy === "price-asc") {
      list.sort((a, b) => a.price - b.price);
    } else if (sortBy === "price-desc") {
      list.sort((a, b) => b.price - a.price);
    } else if (sortBy === "newest") {
      list.reverse();
    }

    return list;
  }, [products, selectedCategory, query, minPrice, maxPrice, minRating, inStockOnly, discountedOnly, sortBy]);

  const activeFilterCount = [
    selectedCategory !== "all",
    minPrice !== "",
    maxPrice !== "",
    minRating !== "",
    inStockOnly,
    discountedOnly,
  ].filter(Boolean).length;

  const clearFilters = () => {
    setMinPrice("");
    setMaxPrice("");
    setMinRating("");
    setInStockOnly(false);
    setDiscountedOnly(false);
    setSortBy("popular");
    setSelectedCategory("all");
  };

  const qtyOf = (id: string) => cart.lines.find((l) => l.productId === id)?.qty ?? 0;

  const addProductToCart = (product: Product, event?: React.MouseEvent<HTMLButtonElement>) => {
    event?.preventDefault();
    event?.stopPropagation();

    if (!Number.isSafeInteger(product.stock) || Number(product.stock) <= 0) {
      toast.error("This product is out of stock.");
      return;
    }
    if (qtyOf(product.id) >= Number(product.stock)) {
      toast.error("You’ve reached the available quantity for this product.");
      return;
    }

    const added = cartConflictManager.addWithConflictCheck(
      product.storeId || store.id,
      product.shopName || store.name,
      product,
    );
    if (!added) return; // Cart conflict handled by ReplaceCartDialog
    if (!isImported) void recordProductEvent(product.id, "add_to_cart");
  };

  const recommendationCandidates = useMemo(
    () => products.map((product) => adaptMockProduct(product)),
    [products],
  );
  const recommendationSource = recommendationCandidates[0];

  if (isLiveSellerStore && approved.isPending) {
    return (
      <AppShell hideFloatingCart>
        <StoreLoadingAnimation storeName={store.name} />
      </AppShell>
    );
  }
  if (isLiveSellerStore && (approved.isError || !approved.data?.store)) {
    return <div className="grid min-h-screen place-items-center p-6 text-center"><div role="alert">
      <h1 className="text-xl font-bold">{approved.isError ? "We couldn’t load this shop" : "Shop not found"}</h1>
      {approved.isError && <button className="m-3 rounded-lg bg-primary px-4 py-2 text-primary-foreground" onClick={() => void approved.refetch()}>Try again</button>}
      <Link to="/" search={{category:undefined,q:undefined}} className="block mt-3 underline">Back to shops</Link>
    </div></div>;
  }

  if (demoShop) return <DemoShopPreview key={demoShop.id} shop={demoShop} />;

  return (
    <div className="min-h-screen bg-[#F8FAFC] pb-32 pt-3 sm:pt-5">
      <div className="mx-auto max-w-[1500px] px-3 sm:px-6 lg:px-8">
        {/* Breadcrumb Navigation */}
        <nav
          aria-label="Breadcrumb"
          className="mb-4 flex items-center gap-2 text-xs font-semibold text-slate-500"
        >
          <Link
            to="/"
            search={{ category: undefined, q: undefined }}
            className="flex items-center gap-1 hover:text-[#B067C0] transition-colors cursor-pointer"
          >
            <span className="text-slate-400">🏠</span>
            <span>Home</span>
          </Link>
          <ChevronRight className="h-3 w-3 text-slate-400" />
          {categoryContext ? (
            <>
              <Link
                to="/search"
                search={{ category: searchParams.category }}
                className="hover:text-[#B067C0] transition-colors cursor-pointer font-medium"
              >
                {categoryContext.name}
              </Link>
              <ChevronRight className="h-3 w-3 text-slate-400" />
            </>
          ) : (
            <>
              <Link
                to="/"
                search={{ category: "all-shops", q: undefined }}
                onClick={scrollToShops}
                className="hover:text-[#B067C0] transition-colors cursor-pointer"
              >
                Shops
              </Link>
              <ChevronRight className="h-3 w-3 text-slate-400" />
            </>
          )}
          <span className="text-slate-900 font-bold truncate max-w-[280px] sm:max-w-none">
            {displayStoreName}
          </span>
        </nav>

        {/* ── STORE HERO BANNER (Horizontal Full-Width Design) ── */}
        <div className="relative mb-5 flex min-h-[180px] items-center overflow-hidden rounded-2xl border border-[#E9DDF1] bg-white shadow-sm sm:min-h-[150px] group">
          {/* Full-width Background Image */}
          <img
            src={resolveImageUrl(store.imageUrl, store.name, store.category)}
            alt={store.name}
            className={`absolute inset-0 h-full w-full object-cover transition-transform duration-700 group-hover:scale-105 ${isDemoShop ? "object-right opacity-50" : "object-center"}`}
          />

          {/* Smooth Light Fade Gradient on Left */}
          <div className="absolute inset-0 bg-gradient-to-r from-white via-white/95 via-55% to-white/10 z-10" />
          <div className="absolute inset-0 bg-gradient-to-t from-white/95 via-white/70 to-white/30 z-10 md:hidden" />

          {/* Top Bar with Back Button on Left and Badge + Wishlist on Right */}
          <div className="absolute top-3.5 inset-x-3 sm:top-4 sm:inset-x-4 z-30 flex items-center justify-between gap-2 pointer-events-none">
            {categoryContext ? (
              <Link
                to="/search"
                search={{ category: searchParams.category }}
                className="pointer-events-auto inline-flex items-center gap-1.5 rounded-full bg-white/90 hover:bg-white text-[#0F172A] backdrop-blur-md px-3 py-1.5 sm:px-3.5 sm:py-1.5 text-[11px] sm:text-xs font-bold transition-all shadow-xs border border-[#E2E8F0] cursor-pointer shrink min-w-0 max-w-[58%] sm:max-w-none"
              >
                <ArrowLeft className="h-3.5 w-3.5 shrink-0 text-[#B067C0]" />
                <span className="truncate">Back to {categoryContext.name}</span>
              </Link>
            ) : (
              <Link
                to="/"
                search={{ category: "all-shops", q: undefined }}
                onClick={() => {
                  scrollToShops();
                }}
                className="pointer-events-auto inline-flex items-center gap-1.5 rounded-full bg-white/90 hover:bg-white text-[#0F172A] backdrop-blur-md px-3 py-1.5 sm:px-3.5 sm:py-1.5 text-[11px] sm:text-xs font-bold transition-all shadow-xs border border-[#E2E8F0] cursor-pointer shrink min-w-0 max-w-[58%] sm:max-w-none"
              >
                <ArrowLeft className="h-3.5 w-3.5 shrink-0 text-[#B067C0]" />
                <span className="truncate">All shops</span>
              </Link>
            )}

            <div className="pointer-events-auto flex items-center gap-1.5 sm:gap-2 shrink-0">
              <FollowShopButton shopId={store.id} shopName={displayStoreName} className="border-[#E2E8F0] bg-white/90" />
              <div className="hidden sm:inline-flex items-center gap-1 sm:gap-1.5 rounded-full bg-white/90 backdrop-blur-md px-2.5 py-1 sm:px-3.5 sm:py-1.5 text-[10px] sm:text-xs font-extrabold text-[#0F172A] shadow-xs border border-[#E2E8F0] whitespace-nowrap">
                {isDemoShop ? <StoreIcon className="h-3.5 w-3.5 text-[#B067C0] shrink-0" /> : <ShieldCheck className="h-3.5 w-3.5 text-[#B067C0] fill-[#B067C0]/20 shrink-0" />}
                <span>{isImported ? "Public shop" : isDemoShop ? "Shop preview" : "Verified Local Shop"}</span>
              </div>
              <WishlistButton
                productId={`shop-${store.id}`}
                productName={store.name}
                entityType="shop"
                className="bg-white/90 shadow-xs border-[#E2E8F0]"
                item={{
                  productId: `shop-${store.id}`,
                  name: store.name,
                  shopName: store.name,
                  category: store.category,
                  price: 0,
                  imageUrl: store.imageUrl,
                  sellerId: store.id,
                  itemType: "shop",
                }}
              />
            </div>
          </div>

          {/* Right Highlight Badge for Desktop */}
          {!isDemoShop && <div className="absolute bottom-4 right-6 z-20 text-right hidden sm:flex flex-col items-end gap-1.5 pointer-events-none">
            <div className="inline-flex items-center gap-1.5 rounded-full bg-white/90 backdrop-blur-md px-3.5 py-1.5 text-xs font-bold text-[#B067C0] shadow-xs border border-[#E2E8F0]">
              <Sparkles className="h-3.5 w-3.5 fill-[#B067C0]/20 text-[#B067C0]" />
              <span>Verified Neighborhood Merchant</span>
            </div>
            <div className="inline-flex items-center gap-1 rounded-full bg-emerald-50/90 backdrop-blur-xs px-2.5 py-1 text-[11px] font-bold text-emerald-800 border border-emerald-200/70 shadow-2xs">
              <Clock className="h-3 w-3 text-emerald-600" />
              <span>{deliveryLoc ? `Estimated ${dynamicEta.formattedRange} delivery` : "Add a delivery location for an estimate"}</span>
            </div>
          </div>}

          {/* Left Content Area (Store Avatar + Store Details) */}
          <div className="relative z-20 flex max-w-3xl flex-col items-start gap-3 p-4 pt-16 sm:flex-row sm:items-center sm:p-5 sm:pt-14">
            {/* Store Brand Avatar */}
            {!isDemoShop && <div className="relative h-16 w-16 sm:h-20 sm:w-20 rounded-2xl overflow-hidden bg-white ring-4 ring-white/95 shadow-md border border-[#E2E8F0] shrink-0">
              <img
                src={resolveImageUrl(store.imageUrl, store.name, store.category)}
                alt={store.name}
                className="h-full w-full object-cover"
                onError={(e) => {
                  e.currentTarget.style.display = "none";
                  if (e.currentTarget.parentElement) {
                    e.currentTarget.parentElement.innerHTML = `<div class="h-full w-full flex items-center justify-center bg-[#FAF3FF] text-[#B067C0] font-black text-2xl">🏪</div>`;
                  }
                }}
              />
            </div>}

            {/* Store Info & Ratings */}
            <div className="min-w-0 flex-1">
              <div className="flex items-center gap-2 mb-1">
                <span className="inline-flex items-center gap-1 rounded-full bg-[#FAF3FF] px-2.5 py-0.5 text-[10px] font-bold text-[#B067C0] border border-[#E2E8F0]">
                  <Sparkles className="h-3 w-3 fill-[#B067C0]/20 text-[#B067C0]" />
                  <span>{isDemoShop ? "Sample product catalog" : (store.category && (categoryLabel as Record<string, string>)[store.category]) || (isImported ? "Prototype catalog" : "LocalShore Merchant")}</span>
                </span>
              </div>

              <h1 className="font-display text-xl sm:text-2xl md:text-3xl font-black text-[#0F172A] leading-tight tracking-tight">
                {displayStoreName}
              </h1>

              <p className="text-xs sm:text-sm font-semibold text-[#64748B] truncate mt-0.5">
                {isDemoShop ? "Explore representative products. Prices and availability are illustrative." : store.tagline ||
                  `Authentic local ${(store.category && (categoryLabel as Record<string, string>)[store.category]) || "neighborhood"} store`}
              </p>

              {/* Info Badges Row */}
              <div className="mt-3 flex flex-wrap items-center gap-1.5 sm:gap-2 text-[11px] sm:text-xs font-bold text-slate-700">
                <div className="flex items-center gap-1 text-[#64748B] bg-white/90 backdrop-blur-xs px-2.5 py-1 rounded-full border border-[#E2E8F0] shadow-2xs max-w-full">
                  <MapPin className="h-3.5 w-3.5 text-[#B067C0] shrink-0" />
                  <span className="truncate max-w-[200px] sm:max-w-[280px]">{store.address}</span>
                </div>

                {!isDemoShop && <div className="flex items-center gap-1.5 rounded-full bg-emerald-50/90 px-2.5 py-1 text-emerald-800 border border-emerald-200/70 shadow-2xs">
                  <span className="h-2 w-2 rounded-full bg-emerald-500 animate-pulse shrink-0" />
                  <span className="truncate max-w-[220px] sm:max-w-none">{isImported || isLiveSellerStore ? "Check opening hours with shop" : store.isOpen ? "Open now" : "Closed"}</span>
                </div>}

                {!isLiveSellerStore && typeof store.rating === "number" && store.rating > 0 && (
                  <div className="flex items-center gap-1 rounded-full bg-amber-50 px-2.5 py-1 text-amber-900 border border-amber-200/80 shadow-2xs">
                    <Star className="h-3.5 w-3.5 fill-amber-400 text-amber-500 shrink-0" />
                    <span>{store.rating.toFixed(1)}</span>
                    {Boolean(isImported ? catalog?.reviewCount : (store as any).reviewCount ?? (store as any).review_count) && (
                      <span className="text-amber-800/80 font-normal">
                        ({isImported ? catalog?.reviewCount : ((store as any).reviewCount ?? (store as any).review_count)} reviews)
                      </span>
                    )}
                  </div>
                )}

                {!isDemoShop && deliveryLoc && computedDistanceKm !== undefined && (
                  <div className="flex items-center gap-1 rounded-full bg-[#FAF3FF] px-2.5 py-1 text-[#B067C0] border border-[#E2E8F0] shadow-2xs shrink-0 font-extrabold">
                    <span>
                      {computedDistanceKm} km · {computedEtaMin} mins
                    </span>
                  </div>
                )}
              </div>
            </div>
          </div>
        </div>

        {/* ── STORE SEARCH + CATEGORIES + COMPACT FILTER TOOLBAR ── */}
        <div className="relative mb-5 space-y-3">
          {/* Search bar + Filter Toggle */}
          <div className="flex items-center gap-2 sm:gap-3">
            <div className="flex min-w-0 flex-1 items-center gap-2.5 rounded-full border border-[#E9DDF1] bg-white px-4 py-3 shadow-xs transition-all focus-within:border-[#B067C0] focus-within:ring-2 focus-within:ring-[#B067C0]/20">
              <Search className="h-5 w-5 text-[#B067C0] shrink-0" />
              <input
                value={query}
                onChange={(e) => setQuery(e.target.value)}
                aria-label="Search products in this shop"
                placeholder={isDemoShop ? "Search sample products..." : `Search products in ${store.name}...`}
                className="min-w-0 w-full bg-transparent text-sm sm:text-base font-medium text-[#0F172A] outline-none placeholder:text-[#8E82A3]"
              />
              {query && (
                <button
                  type="button"
                  onClick={() => setQuery("")}
                  className="text-xs font-bold text-slate-400 hover:text-slate-600 px-2 cursor-pointer"
                >
                  Clear
                </button>
              )}
            </div>
            <select
              aria-label="Sort products"
              value={sortBy}
              onChange={(event) => setSortBy(event.target.value as typeof sortBy)}
              className="h-11 max-w-[130px] rounded-xl border border-[#E2E8F0] bg-white px-2 text-xs font-semibold text-slate-700 focus-visible:outline-2 focus-visible:outline-[#B067C0] sm:max-w-none"
            >
              <option value="popular">Popular</option>
              <option value="newest">New arrivals</option>
              <option value="price-asc">Price: low to high</option>
              <option value="price-desc">Price: high to low</option>
            </select>
            <button
              type="button"
              onClick={() => setShowFilters((f) => !f)}
              aria-expanded={showFilters}
              aria-label="Filters"
              className={`relative flex h-11 shrink-0 items-center justify-center gap-2 rounded-full border px-3 text-xs font-bold transition-all cursor-pointer sm:px-5 ${
                showFilters || activeFilterCount > 0 || sortBy !== "popular"
                  ? "bg-[#B067C0] text-white border-[#B067C0] shadow-xs"
                  : "bg-[#F8FAFC] text-[#B067C0] hover:bg-[#B067C0] hover:text-white border-[#E2E8F0]"
              }`}
              title="Toggle filters"
            >
              <SlidersHorizontal className="h-4 w-4" />
              <span>Filters</span>
              {(activeFilterCount > 0 || sortBy !== "popular") && (
                <span className="absolute -top-1 -right-1 flex h-3.5 w-3.5 items-center justify-center rounded-full bg-amber-400 text-[9px] font-black text-slate-900 ring-2 ring-white">
                  {activeFilterCount + (sortBy !== "popular" ? 1 : 0)}
                </span>
              )}
            </button>
          </div>

          {/* Horizontal Scrollable Category Chips for fast mobile browsing */}
          {productCategories.length > 1 && (
            <div className="flex items-center gap-2 overflow-x-auto pb-1.5 pt-0.5 no-scrollbar scroll-smooth">
              {productCategories.map((cat) => {
                const active =
                  selectedCategory.toLowerCase() === cat.id.toLowerCase() ||
                  (cat.id === "all" && selectedCategory === "all");
                const IconComponent = getCategoryIcon(cat.name);
                return (
                  <button
                    key={cat.id}
                    type="button"
                    onClick={() => setSelectedCategory(cat.id)}
                    aria-pressed={active}
                    className={`inline-flex shrink-0 items-center gap-2 rounded-full px-4 py-2.5 text-xs font-bold transition-all cursor-pointer border select-none ${
                      active
                        ? "bg-[#A83DBB] text-white border-[#A83DBB] shadow-[0_4px_14px_rgba(176,103,192,0.25)]"
                        : "bg-white text-[#0F172A] hover:bg-[#FAF3FF] border-[#E9DDF1] shadow-2xs"
                    }`}
                  >
                    <IconComponent className={`h-3.5 w-3.5 shrink-0 ${active ? "text-white" : "text-[#B067C0]"}`} />
                    <span>{cat.name}</span>
                    <span
                      className={`rounded-full px-2 py-0.5 text-[10px] font-extrabold ${
                        active ? "bg-white/20 text-white" : "bg-[#F8FAFC] text-[#64748B] border border-[#E2E8F0]"
                      }`}
                    >
                      {cat.count}
                    </span>
                  </button>
                );
              })}
            </div>
          )}

          {/* Collapsible compact inline filters */}
          {showFilters && (
            <div className="rounded-2xl bg-white border border-[#E2E8F0] p-4 shadow-sm flex flex-wrap items-end gap-4">
              {/* Price Range */}
              <div className="flex items-end gap-2">
                <div>
                  <label className="text-[10px] font-bold text-slate-400 block mb-1">Min ₹</label>
                  <input
                    type="number"
                    placeholder="Min"
                    value={minPrice}
                    onChange={(e) => setMinPrice(e.target.value)}
                    className="w-24 rounded-xl border border-[#E2E8F0] px-3 py-1.5 text-xs font-bold text-slate-900 outline-none focus:border-[#B067C0] bg-slate-50/50"
                  />
                </div>
                <span className="text-slate-400 font-bold text-sm mb-1.5">–</span>
                <div>
                  <label className="text-[10px] font-bold text-slate-400 block mb-1">Max ₹</label>
                  <input
                    type="number"
                    placeholder="Max"
                    value={maxPrice}
                    onChange={(e) => setMaxPrice(e.target.value)}
                    className="w-24 rounded-xl border border-[#E2E8F0] px-3 py-1.5 text-xs font-bold text-slate-900 outline-none focus:border-[#B067C0] bg-slate-50/50"
                  />
                </div>
              </div>

              {/* Sort By */}
              <div className="flex flex-wrap gap-1.5">
                {[
                  { id: "popular", label: "Popular" },
                  { id: "newest", label: "Newest" },
                  { id: "price-asc", label: "↑ Price" },
                  { id: "price-desc", label: "↓ Price" },
                ].map((opt) => {
                  const active = sortBy === opt.id;
                  return (
                    <button
                      key={opt.id}
                      type="button"
                      onClick={() => setSortBy(opt.id as any)}
                      className={`rounded-full px-3 py-1.5 text-xs font-bold transition-all cursor-pointer ${
                        active
                          ? "bg-[#B067C0] text-white shadow-xs"
                          : "bg-[#F8FAFC] text-[#64748B] hover:bg-[#F1F5F9] hover:text-[#0F172A] border border-[#E2E8F0]"
                      }`}
                    >
                      {opt.label}
                    </button>
                  );
                })}
              </div>

              <div className="flex items-end gap-3">
                <label className="text-[10px] font-bold text-slate-500">
                  Minimum rating
                  <select value={minRating} onChange={(event) => setMinRating(event.target.value)} className="mt-1 block rounded-lg border border-[#E2E8F0] bg-white px-2 py-2 text-xs text-slate-800">
                    <option value="">Any rating</option>
                    {[3, 4, 4.5].map((rating) => <option key={rating} value={rating}>{rating}+ stars</option>)}
                  </select>
                </label>
                <label className="flex items-center gap-2 text-xs font-semibold text-slate-700">
                  <input type="checkbox" checked={inStockOnly} onChange={(event) => setInStockOnly(event.target.checked)} /> In stock
                </label>
                <label className="flex items-center gap-2 text-xs font-semibold text-slate-700">
                  <input type="checkbox" checked={discountedOnly} onChange={(event) => setDiscountedOnly(event.target.checked)} /> Discounts
                </label>
              </div>

              {/* Reset filters */}
              {(activeFilterCount > 0 || sortBy !== "popular") && (
                <button
                  type="button"
                  onClick={clearFilters}
                  className="text-xs font-bold text-[#B067C0] hover:underline ml-auto cursor-pointer"
                >
                  Clear all{activeFilterCount > 0 ? ` (${activeFilterCount})` : ""}
                </button>
              )}
            </div>
          )}
        </div>

        {/* ── FULL-WIDTH PRODUCT SECTION ── */}
        <div>
          {/* Header Toolbar */}
          <div className="mb-5 flex flex-wrap items-center justify-between gap-3 border-l-4 border-[#A83DBB] pl-4">
            <div className="min-w-0">
              <h2 className="font-display text-xl sm:text-2xl font-extrabold text-slate-900 tracking-tight">
                {query.trim() ? `Products matching "${query.trim()}"` : "All Products"}
              </h2>
              <p className="text-xs text-slate-500 font-medium mt-0.5">
                {isDemoShop ? "Browse the preview catalog. No seller inventory is confirmed." : <>Discover the best deals from <strong className="text-slate-900">{store.name}</strong></>}
              </p>
            </div>

            <div className="flex items-center gap-3">
              <span className="text-xs font-bold text-slate-500">
                {filteredProducts.length} item{filteredProducts.length !== 1 ? "s" : ""}
              </span>

              {/* View Mode Toggle */}
              <div className="flex items-center rounded-full bg-white p-1 border border-[#E9DDF1] shadow-xs">
                <button
                  type="button"
                  onClick={() => setViewMode("grid")}
                  aria-label="Grid view"
                  aria-pressed={viewMode === "grid"}
                  className={`p-1.5 rounded-lg text-xs font-bold transition-all ${
                    viewMode === "grid"
                      ? "bg-[#fffafd] text-[#B067C0] shadow-xs"
                      : "text-slate-500 hover:text-slate-900"
                  }`}
                >
                  <Grid className="h-4 w-4" />
                </button>
                <button
                  type="button"
                  onClick={() => setViewMode("list")}
                  aria-label="List view"
                  aria-pressed={viewMode === "list"}
                  className={`p-1.5 rounded-lg text-xs font-bold transition-all ${
                    viewMode === "list"
                      ? "bg-[#fffafd] text-[#B067C0] shadow-xs"
                      : "text-slate-500 hover:text-slate-900"
                  }`}
                >
                  <List className="h-4 w-4" />
                </button>
              </div>
            </div>
          </div>

          {/* Product List Loading / Empty State */}
          {approved.isLoading ? (
            <div className="rounded-3xl border border-[var(--sand)] bg-[#fffafd] p-12 text-center flex justify-center">
              <LottieLoading
                message={`Loading catalog for ${store.name}...`}
                subtext="Fetching live inventory & neighborhood prices"
                size="md"
              />
            </div>
          ) : products.length === 0 ? (
            <div className="rounded-3xl border-2 border-dashed border-[#f0abfc]/80 bg-[#fffafd] p-12 text-center">
              <div className="mx-auto text-4xl mb-3">🏪</div>
              <p className="font-bold text-slate-900 text-base">This shop currently has no products listed</p>
              <p className="mt-1 text-xs text-slate-500 max-w-md mx-auto">
                We're actively coordinating with this neighborhood merchant to list their fresh inventory. Check back soon or explore other nearby shops.
              </p>
              <Link
                to="/"
                search={{ category: "all-shops", q: undefined }}
                className="mt-4 inline-flex items-center gap-1.5 rounded-full bg-[#B067C0] px-5 py-2 text-xs font-bold text-white shadow-md hover:bg-[#8C359E] transition-colors"
              >
                Explore other shops
              </Link>
            </div>
          ) : filteredProducts.length === 0 ? (
            <div className="rounded-3xl border-2 border-dashed border-[#f0abfc]/80 bg-[#fffafd] p-12 text-center">
              <div className="mx-auto text-4xl mb-3">🔍</div>
              <p className="font-bold text-slate-900 text-base">No products match your filters</p>
              <p className="mt-1 text-xs text-slate-500">
                Try clearing your search query or price filters.
              </p>
              <button
                type="button"
                onClick={() => {
                  setQuery("");
                  clearFilters();
                }}
                className="mt-4 inline-flex items-center gap-1.5 rounded-full bg-[#B067C0] px-4 py-2 text-xs font-bold text-white shadow-md hover:bg-[#8C359E] transition-colors cursor-pointer"
              >
                Reset all filters
              </button>
            </div>
          ) : (
            /* Product Cards Grid — full width, more columns available now */
            <div
              className={
                viewMode === "grid"
                  ? "grid grid-cols-1 gap-3 min-[380px]:grid-cols-2 sm:gap-4 md:grid-cols-3 xl:grid-cols-4"
                  : "space-y-4"
              }
            >
              {filteredProducts.map((p) => {
                const q = qtyOf(p.id);
                // Only show discounts supported by genuine MRP in the catalog data
                const mrp = (p as any).mrp != null && Number((p as any).mrp) > p.price ? Number((p as any).mrp) : null;
                const discountPct = mrp ? Math.round(((mrp - p.price) / mrp) * 100) : 0;
                const unit = p.unit || "1 unit";

                return (
                  <div
                    key={p.id}
                    data-product-id={p.id}
                    className={`group relative flex h-full flex-col overflow-hidden rounded-2xl border border-[#E2E8F0] bg-white shadow-xs transition-[border-color,box-shadow] duration-200 hover:border-[#B067C0]/50 hover:shadow-md ${viewMode === "grid" ? "p-2.5 sm:p-3" : "p-3"}`}
                  >
                    <div>
                      {/* Top Image Frame with floating badges */}
                      <div className="relative aspect-[4/3] w-full overflow-hidden rounded-2xl bg-[#F7F1F9]">
                        {/* Wishlist Button top-right */}
                        <div className="absolute right-2 top-2 z-10">
                          <WishlistButton
                            productId={p.id}
                            productName={p.name}
                            item={{
                              productId: p.id,
                              name: p.name,
                              shopName: p.shopName || store.name,
                              category: p.category,
                              price: p.price,
                              imageUrl: p.imageUrl,
                              sellerId: p.storeId,
                              itemType: "shop",
                            }}
                          />
                        </div>

                        {/* Unit weight tag bottom-left inside image frame */}
                        {discountPct > 0 && <span className="absolute left-2 top-2 z-10 rounded-full bg-[#FFF0CB] px-2.5 py-1 text-[10px] font-extrabold text-[#78350F] shadow-xs">{discountPct}% off</span>}
                        {Number(p.stock) <= 0 && <span className="absolute bottom-2 left-2 z-10 rounded-full bg-white/95 px-2.5 py-1 text-[10px] font-bold text-slate-700 shadow-xs">Out of stock</span>}

                        <Link to="/product/$productId" params={{ productId: p.id }} search={isImported ? { shopLat: store.lat, shopLng: store.lng } : {}} aria-label={`View details for ${p.name}`} className="block h-full w-full">
                          <ProductThumb
                            src={p.imageUrl}
                            alt={p.name}
                            category={p.category as Store["category"]}
                            size="lg"
                            fit="cover"
                            className="h-full w-full rounded-2xl transition-transform duration-300 group-hover:scale-[1.03]"
                          />
                        </Link>

                        {/* Keep the existing quick-add overlay in list view; grid cards use a footer control. */}
                        {viewMode === "list" && <div className="absolute right-2 bottom-2 z-20">
                          {q === 0 ? (
                            <button
                              type="button"
                              onClick={(event) => addProductToCart(p, event)}
                              disabled={!Number.isSafeInteger(p.stock) || Number(p.stock) <= 0}
                              className="rounded-lg bg-white/95 border border-[#B067C0] text-[#B067C0] hover:bg-[#B067C0] hover:text-white px-3.5 py-1 text-xs font-black uppercase tracking-wider shadow-xs transition-all active:scale-95 cursor-pointer flex items-center gap-1 backdrop-blur-xs"
                            >
                            <span>{Number.isSafeInteger(p.stock) && Number(p.stock) > 0 ? "ADD" : "Out of stock"}</span>
                            </button>
                          ) : (
                            <QtyStepper
                              qty={q}
                              max={p.stock}
                              onAdd={() => addProductToCart(p)}
                              onChange={(n) => cartStore.setQty(p.id, n)}
                              addClassName="rounded-lg bg-[#B067C0] text-white px-2 py-0.5 text-xs font-bold shadow-sm"
                            />
                          )}
                        </div>}
                      </div>

                      {/* Product details section */}
                      <Link
                        to="/product/$productId"
                        params={{ productId: p.id }}
                        search={isImported ? { shopLat: store.lat, shopLng: store.lng } : {}}
                        onClick={() => {
                          if (!isImported) {
                            void recordProductEvent(p.id, "view");
                            void recordRecentProductView(p.id);
                          }
                        }}
                        className="mt-3 block space-y-1.5"
                      >
                        {/* Price line with strikethrough MRP */}
                        <div className="flex min-h-6 items-baseline gap-1.5 overflow-hidden">
                          <span className="text-[17px] font-bold leading-tight text-[#0F172A]">
                            ₹{p.price.toLocaleString("en-IN")}
                          </span>
                          {mrp && mrp > p.price && (
                            <span className="text-[11px] font-medium text-[#8E82A3] line-through">
                              ₹{mrp.toLocaleString("en-IN")}
                            </span>
                          )}
                        </div>

                        {/* Title */}
                        <h3 className="line-clamp-2 min-h-9 text-[13px] font-semibold leading-[18px] text-[#0F172A] group-hover:text-[#B067C0] transition-colors sm:text-sm">
                          {p.name}
                        </h3>

                        <p className="truncate text-[11px] font-semibold text-[#64748B]">{unit}</p>
                        <p className="truncate text-[11px] text-[#64748B]">{p.shopName || store.name}</p>

                        {/* Rating & ETA */}
                        {isImported ? (
                          <p className="text-[11px] text-muted-foreground">Representative item · sample price</p>
                        ) : (
                          <div className="flex min-h-4 items-center gap-1.5 pt-0.5 text-[11px] font-semibold text-[#64748B]">
                            {Number((p as any).average_rating) > 0 && <span className="flex items-center gap-0.5 text-amber-700">
                              <Star className="h-3 w-3 fill-amber-400 text-amber-500" />
                              {Number((p as any).average_rating).toFixed(1)}
                            </span>}
                            {deliveryLoc && computedEtaMin > 0 && <span className="text-slate-300">•</span>}
                            {deliveryLoc && (
                              <span className="text-[#64748B]">⏱ {dynamicEta.formattedRange}</span>
                            )}
                          </div>
                        )}

                        {/* Category pill with arrow */}
                        <div className="pt-1">
                          <span className="inline-flex items-center gap-1 rounded-md bg-[#F8FAFC] px-2 py-0.5 text-[10px] font-bold text-[#64748B] group-hover:bg-[#F1F5F9] group-hover:text-[#B067C0] border border-[#E2E8F0] transition-colors">
                            <span>{p.category || "Item"}</span>
                            <span className="text-[8px]">▶</span>
                          </span>
                        </div>
                      </Link>
                    </div>
                    {viewMode === "grid" && <div className="mt-auto pt-2">
                      {q === 0 ? (
                        <button type="button" onClick={(event) => addProductToCart(p, event)} disabled={!Number.isSafeInteger(p.stock) || Number(p.stock) <= 0} className="flex min-h-9 w-full items-center justify-center gap-2 rounded-lg border border-[#B067C0] bg-white px-3 py-1.5 text-xs font-bold text-[#8C359E] transition-colors hover:bg-[#B067C0] hover:text-white disabled:cursor-not-allowed disabled:border-slate-200 disabled:text-slate-400">
                          {Number.isSafeInteger(p.stock) && Number(p.stock) > 0 ? <><ShoppingCart className="h-4 w-4" /> Add</> : "Out of stock"}
                        </button>
                      ) : (
                        <div className="flex justify-center">
                          <QtyStepper qty={q} max={p.stock} onAdd={() => addProductToCart(p)} onChange={(n) => cartStore.setQty(p.id, n)} fullWidth addClassName="min-h-11 w-full rounded-xl bg-[#B067C0] px-3 py-2 text-xs font-bold text-white shadow-sm" />
                        </div>
                      )}
                    </div>}
                  </div>
                );
              })}
            </div>
          )}
        </div>

        {!isImported && recommendationSource && recommendationCandidates.length > 1 && (
          <section className="mt-8" aria-label="Complete your purchase">
            <RelatedProductsSection
              sourceProduct={recommendationSource}
              candidates={recommendationCandidates}
              selectedShopId={store.id}
              selectedShopName={store.name}
              queryLabel={query.trim() || store.name}
            />
          </section>
        )}

        {/* ── STORE TRUST & ASSURANCE BANNER ── */}
        {!isImported && <div className="mt-12 rounded-3xl bg-gradient-to-r from-[#B067C0] via-[#8C359E] to-[#310938] text-white p-6 sm:p-8 shadow-xl border-2 border-[#f0abfc]/80">
          <div className="flex flex-col md:flex-row items-center justify-between gap-6">
            <div className="space-y-1 text-center md:text-left">
              <span className="inline-flex items-center gap-1.5 rounded-full bg-amber-400/20 px-3 py-1 text-xs font-black text-amber-300 border border-[#f0abfc]/40">
                <ShieldCheck className="h-4 w-4" />
                <span>LocalShore Shoreline Protection</span>
              </span>
              <h3 className="font-display text-xl sm:text-2xl font-black tracking-tight text-white mt-1">
                Directly from {store.name} to your doorstep
              </h3>
              <p className="text-xs sm:text-sm text-[#f0abfc] font-medium max-w-xl">
                Every order is fulfilled straight from verified local inventory with instant
                delivery, active tracking, and doorstep return support.
              </p>
            </div>

            <div className="grid grid-cols-2 sm:grid-cols-3 gap-3 w-full md:w-auto shrink-0">
              <div className="rounded-2xl bg-[#fffafd]/10 backdrop-blur-md p-3 border border-white/10 text-center">
                <p className="text-lg font-black text-amber-300">⚡ 30 MIN</p>
                <p className="text-[10px] font-bold text-slate-200">Express Delivery</p>
              </div>
              <div className="rounded-2xl bg-[#fffafd]/10 backdrop-blur-md p-3 border border-white/10 text-center">
                <p className="text-lg font-black text-amber-300">💯 GENUINE</p>
                <p className="text-[10px] font-bold text-slate-200">Physical Store Shelf</p>
              </div>
              <div className="rounded-2xl bg-[#fffafd]/10 backdrop-blur-md p-3 border border-white/10 text-center col-span-2 sm:col-span-1">
                <p className="text-lg font-black text-amber-300">🔄 EASY</p>
                <p className="text-[10px] font-bold text-slate-200">Doorstep Returns</p>
              </div>
            </div>
          </div>
        </div>

        }
        {/* ── SEARCH-BASED RECOMMENDED SHOPS ("Other Shops Selling What You Searched For") ── */}
        {!isImported && <SearchShopRecommendations
          searchQuery={query || sq || ""}
          currentShopId={store.id}
          currentShopName={store.name}
        />}

        {/* ── NEARBY RECOMMENDED SHOPS ── */}
        {!isImported && deliveryLoc && !(query || sq).trim() && (
          <div className="mt-12 mb-6">
            <div className="flex items-center justify-between mb-4">
              <div>
                <h3 className="font-display text-lg sm:text-xl font-extrabold text-slate-900 tracking-tight">
                  Explore Other Top Local Shops Nearby
                </h3>
                <p className="text-xs text-slate-500 font-medium">
                  Verified merchants in your delivery neighborhood
                </p>
              </div>
              <Link
                to="/"
                search={{ category: undefined, q: undefined }}
                className="text-xs font-bold text-[#B067C0] hover:underline flex items-center gap-1"
              >
                <span>View all shops</span>
                <ChevronRight className="h-3.5 w-3.5" />
              </Link>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-4 gap-4">
              {stores
                .filter((s) => s.id !== store.id)
                .slice(0, 4)
                .map((otherStore) => (
                  <Link
                    key={otherStore.id}
                    to="/store/$storeId"
                    params={{ storeId: otherStore.id }}
                    className="group flex flex-col justify-between overflow-hidden rounded-2xl bg-[#fffafd] border-2 border-[#f0abfc]/70 p-3 shadow-xs hover:border-[#c026d3] hover:shadow-md transition-all"
                  >
                    <div className="relative aspect-[16/10] w-full overflow-hidden rounded-xl bg-slate-100 mb-2.5">
                      <img
                        src={resolveImageUrl(
                          otherStore.imageUrl,
                          otherStore.name,
                          otherStore.category,
                        )}
                        alt={otherStore.name}
                        className="h-full w-full object-cover group-hover:scale-105 transition-transform duration-300"
                      />
                      <div className="absolute top-2 left-2 rounded-full bg-[#fffafd]/90 backdrop-blur-xs px-2 py-0.5 text-[9px] font-black text-slate-900 border border-[#f0abfc]/70">
                        ★ {otherStore.rating.toFixed(1)}
                      </div>
                    </div>
                    <div>
                      <h4 className="font-bold text-xs text-slate-900 truncate group-hover:text-[#B067C0] transition-colors">
                        {otherStore.name}
                      </h4>
                      <p className="text-[10px] font-medium text-slate-500 truncate mt-0.5">
                        {otherStore.tagline}
                      </p>
                      <div className="mt-2 flex items-center justify-between text-[10px] font-extrabold text-slate-700">
                        <span>🚀 {otherStore.etaMin} mins</span>
                        <span className="text-[#B067C0]">View Shop &rarr;</span>
                      </div>
                    </div>
                  </Link>
                ))}
            </div>
          </div>
        )}

        {!isImported && deliveryLoc && (
          <NearbySimilarShopsWidget
            currentCategory={store.category}
            currentStoreId={store.id}
            searchQuery={query || sq}
            title="Shops & Products Near Your Home"
            subtitle={`Verified local merchants near your address with matching products in ${store.category}`}
          />
        )}

        {!isImported && (
          <ComplementaryShopsWidget
            currentCategory={store.category}
            userLat={deliveryLoc?.lat}
            userLng={deliveryLoc?.lng}
            shops={stores
              .filter((s) => s.id !== store.id && isValidCoordinate(s.lat, s.lng))
              .slice(0, 3)
              .map((s) => ({
                id: s.id,
                business_name: s.name,
                business_type: categoryLabel[s.category] || s.category,
                rating: s.rating,
                lat: s.lat,
                lng: s.lng,
                image_url: s.imageUrl,
                matching_reason: `Nearby ${categoryLabel[s.category] || s.category} shop`,
              }))}
          />
        )}
      </div>

      {/* Floating Cart Review Footer Bar (Compact, Sleek & Presentable) */}
      {totals.itemCount > 0 && (
        <div className="fixed inset-x-0 bottom-4 z-[60] px-3 sm:px-4 pointer-events-none">
          <div className="mx-auto flex max-w-xl items-center justify-between gap-3 rounded-full bg-white/95 backdrop-blur-md border border-[#f0abfc]/80 shadow-[0_10px_35px_-5px_rgba(152,20,149,0.22)] px-3.5 py-2 pointer-events-auto transition-all">
            {/* Left: Cart Icon with item badge + text & compact thumbnail previews */}
            <div className="flex items-center gap-2.5 min-w-0">
              <div className="relative shrink-0">
                <div className="flex h-9 w-9 items-center justify-center rounded-full bg-purple-100/80 text-[#B067C0]">
                  <ShoppingCart className="h-4.5 w-4.5 text-[#B067C0]" />
                </div>
                <span className="absolute -top-1 -right-1 flex h-4 min-w-4 px-1 items-center justify-center rounded-full bg-rose-500 font-mono text-[9px] font-black text-white ring-2 ring-white">
                  {totals.itemCount}
                </span>
              </div>

              {/* Compact overlapping thumbnails */}
              <div className="hidden sm:flex items-center -space-x-2 shrink-0">
                {cart.lines.slice(0, 2).map((item, idx) => (
                  <img
                    key={item.productId || idx}
                    src={resolveImageUrl(item.imageUrl, item.name, item.category)}
                    alt={item.name}
                    className="h-7 w-7 rounded-full object-cover border-2 border-white bg-slate-50 shadow-2xs"
                  />
                ))}
              </div>

              <div className="min-w-0">
                <p className="font-bold text-xs text-slate-900 truncate">
                  {totals.itemCount} {totals.itemCount === 1 ? "item" : "items"}
                  <span className="font-normal text-slate-400"> · </span>
                  <span className="font-semibold text-[#B067C0] truncate">
                    {cart.storeName || store.name}
                  </span>
                </p>
              </div>
            </div>

            {/* Right: Total Price + Compact Action Button */}
            <div className="flex items-center gap-2.5 sm:gap-3 shrink-0">
              <div className="text-right">
                <span className="text-[9px] font-bold text-slate-400 uppercase tracking-wider block leading-none">
                  Total
                </span>
                <span className="font-display text-sm sm:text-base font-black text-[#B067C0] leading-tight">
                  ₹{totals.subtotal.toLocaleString("en-IN")}
                </span>
              </div>

              <button
                type="button"
                onClick={() => navigate({ to: "/cart" })}
                className="inline-flex items-center gap-1 rounded-full bg-amber-400 hover:bg-amber-500 active:scale-95 px-4 sm:px-5 py-2 text-xs sm:text-sm font-bold text-slate-950 shadow-xs transition-all cursor-pointer"
              >
                <span>Review Cart</span>
                <ArrowRight className="h-3.5 w-3.5" />
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}

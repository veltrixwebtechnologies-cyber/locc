import { Link } from "@tanstack/react-router";
import { ArrowRight, MapPin } from "lucide-react";
import { useDeliveryLocation } from "@/lib/location-store";
import { isBengaluruLocation } from "@/lib/social-feed-data";

export function CityHeroBanner() {
  const [deliveryLocation] = useDeliveryLocation();
  const isBLR = isBengaluruLocation(deliveryLocation);

  const cityName = isBLR
    ? "Bengaluru"
    : deliveryLocation?.city?.split(",")[0] || "Coimbatore";
  const areaName = deliveryLocation?.area || deliveryLocation?.label?.split(",")[0] || cityName;

  const marketPill = isBLR
    ? "Bengaluru Local Market"
    : `${cityName} Local Market`;

  const bannerImage = isBLR
    ? "https://images.unsplash.com/photo-1596176530529-78163a4f7af2?auto=format&fit=crop&w=600&q=80"
    : "https://images.unsplash.com/photo-1582510003544-4d00b7f74220?auto=format&fit=crop&w=600&q=80";

  return (
    <div className="relative w-full overflow-hidden rounded-3xl border border-[#EEE5F4] bg-[#F8F0FC]">
      {/* ── Refined Human-Crafted Hero Banner ── */}
      <div className="grid items-center gap-5 p-5 @[32rem]:grid-cols-[minmax(0,1.05fr)_minmax(0,1fr)] @[32rem]:p-6 @[46rem]:min-h-[20rem] @[46rem]:gap-7 @[46rem]:p-8">
        {/* Left Content */}
        <div className="min-w-0 space-y-3">
          <div className="inline-flex items-center gap-1.5 rounded-full bg-white/80 backdrop-blur-xs px-2.5 py-1 border border-purple-200/60 shadow-2xs">
            <span className="flex h-2 w-2 rounded-full bg-emerald-500" />
            <span className="text-xs font-semibold text-slate-700">Hyperlocal & Fast</span>
          </div>
          <h1 className="break-words text-[clamp(1.625rem,4.6cqw,2.5rem)] font-bold leading-[1.12] tracking-tight text-[#10172F]">
            Order fresh from
            local shops in <span className="text-[#A83DBB]">{areaName}</span>
          </h1>
          <p className="text-sm leading-relaxed text-slate-700 @[46rem]:text-base">
            Authentic neighborhood bakeries, daily groceries, and fresh produce delivered right to your doorstep.
          </p>

          <div className="pt-1 flex items-center gap-3">
            <Link
              to="/explore"
              className="inline-flex items-center gap-1.5 sm:gap-2 min-h-11 rounded-full bg-[#2F1047] px-5 text-sm font-semibold text-white transition-colors hover:bg-[#481960]"
            >
              <span>Explore Shops</span>
              <ArrowRight className="h-3.5 w-3.5 sm:h-4 sm:w-4" />
            </Link>
          </div>
        </div>

        {/* Right City Landscape / Illustration */}
        <div className="relative aspect-[16/9] w-full min-w-0 overflow-hidden rounded-2xl @[32rem]:aspect-[8/5]">
          <img
            src={bannerImage}
            alt={marketPill}
            className="h-full w-full object-cover"
          />
          <div className="absolute inset-0 bg-gradient-to-t from-slate-900/60 via-transparent to-transparent rounded-2xl" />

          {/* Pill: Local Market */}
          <div className="absolute bottom-2 right-2 sm:bottom-2.5 sm:right-2.5 flex items-center gap-1 sm:gap-1.5 rounded-full bg-white/95 px-2.5 sm:px-3 py-1 text-[10px] sm:text-xs font-semibold text-slate-800 shadow-xs backdrop-blur-xs">
            <MapPin className="h-3 w-3 text-[#A83DBB]" />
            <span className="truncate max-w-[120px] sm:max-w-none">{marketPill}</span>
          </div>
        </div>
      </div>
    </div>
  );
}

import { createFileRoute, Link, useNavigate } from "@tanstack/react-router";
import { useEffect, useMemo, useState } from "react";
import { AppShell } from "@/components/app-shell";
import {
  useOrdersState,
  getCachedOrder,
  orderStatusFlow,
  orderStatusLabel,
  cancelOrder,
  type OrderStatus,
  type Order,
} from "@/modules/shopper/services/orders-store";
import { cartStore } from "@/modules/shopper/services/cart-store";
import { getStore } from "@/lib/mock-data";
import { DeliveryMap } from "@/components/delivery-map";
import {
  Clock,
  MessageCircle,
  Phone,
  ShieldCheck,
  Star,
  XCircle,
  Printer,
  FileText,
  RotateCcw,
  X,
  ShoppingBag,
  Check,
  PackageCheck,
  Store,
  Bike,
  Navigation,
  Sparkles,
  Play,
  Pause,
  FastForward,
  MapPin,
} from "lucide-react";
import { toast } from "sonner";
import { m } from "motion/react";
import { OrderSupport } from "@/components/order-support";
import { DeliveryAnimation } from "@/components/delivery-animation";
import { LottieLoading } from "@/components/ui/lottie-loading";
import { OrderRefundPanel } from "@/components/order-refund-panel";
import { getEstimatedArrivalLabel, getOrderProgressIndex } from "@/lib/order-progress";
import { supabase } from "@/integrations/supabase/client";

export const Route = createFileRoute("/order/$orderId")({
  component: OrderRoutePage,
});

function OrderRoutePage() {
  return <OrderPage />;
}

const stepDetails: Record<
  string,
  { label: string; desc: string; icon: any; timeEstimate: string }
> = {
  new: {
    label: "Order placed",
    desc: "Your order has been sent to the shop for confirmation.",
    icon: ShoppingBag,
    timeEstimate: "Just now",
  },
  vendor_accepted: {
    label: "Shop Accepted & Preparing",
    desc: "The merchant has accepted your order and fresh packing is underway.",
    icon: Store,
    timeEstimate: "~3 mins",
  },
  ready_for_pickup: {
    label: "Packed & Ready for Pickup",
    desc: "Order packed with quality check and sealed with tamper-proof tape.",
    icon: PackageCheck,
    timeEstimate: "~8 mins",
  },
  delivery_partner_assigned: {
    label: "Delivery Partner Assigned",
    desc: "Dedicated top-rated rider assigned and navigating toward the shop.",
    icon: ShieldCheck,
    timeEstimate: "~10 mins",
  },
  arrived_at_vendor: {
    label: "Partner Arrived at Shop",
    desc: "Rider reached store counter to collect your sealed package.",
    icon: MapPin,
    timeEstimate: "~14 mins",
  },
  picked_up: {
    label: "Order Picked Up",
    desc: "Rider collected your order after verifying the items and OTP.",
    icon: Bike,
    timeEstimate: "~17 mins",
  },
  out_for_delivery: {
    label: "Out for Delivery",
    desc: "Your rider is en route to your address. Live GPS tracking active.",
    icon: Navigation,
    timeEstimate: "~22 mins",
  },
  delivered: {
    label: "Delivered Successfully",
    desc: "Package handed over with care. Thank you for shopping local!",
    icon: Sparkles,
    timeEstimate: "Complete",
  },
};

function DeliveryTimingHero({ order }: { order: Order }) {
  const estimate = getEstimatedArrivalLabel(order);

  if (!estimate) return null;

  return (
    <section className="flex items-center gap-2 rounded-xl border border-slate-200 bg-white px-4 py-3 text-sm text-slate-700">
      <Clock aria-hidden="true" className="size-4 shrink-0 text-slate-600" />
      <p>Estimated arrival <strong className="font-semibold text-slate-900">{estimate}</strong></p>
    </section>
  );
}

function DeliveryPartnerCard({
  partner,
  orderStatus,
  orderId,
}: {
  partner?: Order["partner"];
  orderStatus: OrderStatus;
  orderId: string;
}) {
  const [userRating, setUserRating] = useState<number | null>(partner?.userRating ?? null);
  const [hoverRating, setHoverRating] = useState<number | null>(null);
  const [callBusy, setCallBusy] = useState(false);
  const [callStatus, setCallStatus] = useState<string | null>(null);

  useEffect(() => {
    if (!partner || ["delivered", "cancelled", "returned"].includes(orderStatus)) return;
    let active = true;
    const refresh = async () => {
      const { data } = await supabase.functions.invoke("get-order-call-status", { body: { order_id: orderId } });
      if (active && data?.call?.call_status) setCallStatus(data.call.call_status);
    };
    void refresh();
    const timer = window.setInterval(() => { if (document.visibilityState === "visible") void refresh(); }, 5000);
    return () => { active = false; window.clearInterval(timer); };
  }, [orderId, orderStatus, partner]);

  const callPartner = async () => {
    if (callBusy) return;
    setCallBusy(true);
    setCallStatus("initiated");
    const { data, error } = await supabase.functions.invoke("initiate-order-call", { body: { order_id: orderId, direction: "customer_to_partner" } });
    setCallBusy(false);
    if (error || data?.error) { setCallStatus("failed"); toast.error(data?.error ?? "Could not start the call"); return; }
    setCallStatus(data?.call?.call_status ?? "ringing");
    toast.info("Calling your delivery partner through LocalShore");
  };

  const handleRate = (rating: number) => {
    setUserRating(rating);
    toast.success(`Thank you! You rated the delivery partner ${rating} ★`);
  };

  if (!partner) {
    if (orderStatus === "delivered" || orderStatus === "cancelled" || orderStatus === "returned") {
      return null;
    }
    return (
      <div className="rounded-2xl bg-card p-4 border border-dashed border-primary/30 ring-1 ring-black/[0.04] text-center shadow-sm">
        <div className="flex items-center justify-center gap-2 text-primary font-semibold text-sm">
          <ShieldCheck className="h-4 w-4 text-emerald-600" />
          Assigning Top-Rated Local Rider
        </div>
        <p className="mt-1 text-xs text-muted-foreground">
          All Local Shore delivery partners maintain a 4.8★+ safety and speed rating.
        </p>
      </div>
    );
  }

  const ratingValue = userRating ?? partner.rating ?? 4.9;

  return (
    <section className="rounded-2xl bg-card p-5 ring-1 ring-black/[0.06] shadow-sm">
      <div className="flex items-center justify-between">
        <div className="flex items-center gap-3">
          <div className="relative">
            <div className="grid h-12 w-12 place-items-center rounded-full bg-emerald-600 text-white font-display text-lg font-bold shadow-md">
              {partner.name
                .split(" ")
                .map((n) => n[0])
                .join("")}
            </div>
            <div
              className="absolute -bottom-1 -right-1 grid h-5 w-5 place-items-center rounded-full bg-amber-400 text-slate-950 ring-2 ring-card"
              title="Verified Partner"
            >
              <ShieldCheck className="h-3 w-3" />
            </div>
          </div>
          <div>
            <div className="flex items-center gap-2">
              <p className="font-semibold text-foreground">{partner.name}</p>
              <span className="rounded-full bg-emerald-500/10 px-2 py-0.5 text-[10px] font-medium text-emerald-700">
                Verified Rider
              </span>
            </div>
            <p className="text-xs text-muted-foreground">
              {partner.vehicle ?? "Hero Electric Scooter"}
            </p>
            <div className="mt-1 flex items-center gap-1 font-mono text-xs">
              <Star className="h-3.5 w-3.5 fill-amber-400 text-amber-400 stroke-amber-400" />
              <span className="font-bold text-foreground">{ratingValue.toFixed(1)}</span>
              <span className="text-muted-foreground">
                ({partner.deliveriesCount ?? 340}+ orders)
              </span>
            </div>
          </div>
        </div>

        <div className="flex items-center gap-2">
          {!(["delivered", "cancelled", "returned"] as string[]).includes(orderStatus) && <button
            type="button"
            onClick={callPartner}
            disabled={callBusy || ["initiated", "ringing", "in_progress"].includes(callStatus ?? "")}
            aria-label="Call delivery partner"
            className="grid h-10 w-10 place-items-center rounded-full bg-primary text-primary-foreground shadow-sm hover:brightness-110 active:scale-95 transition-all"
          >
            <Phone className="h-4 w-4" />
          </button>}
          <button
            type="button"
            onClick={() => toast.info(`Opening chat with ${partner.name}...`)}
            aria-label="Message Rider"
            className="grid h-10 w-10 place-items-center rounded-full border hairline bg-card text-foreground hover:bg-muted active:scale-95 transition-all"
          >
            <MessageCircle className="h-4 w-4" />
          </button>
        </div>
      </div>
      {callStatus && <p className="mt-2 text-xs text-muted-foreground" role="status">Call: {callBusy ? "connecting" : callStatus.replaceAll("_", " ")}</p>}

      {/* Interactive Rider Star Rating Block */}
      <div className="mt-4 border-t hairline pt-3">
        <div className="flex items-center justify-between">
          <span className="text-xs font-medium text-muted-foreground">
            {userRating ? "Your Rating for Rider:" : "Rate Rider Experience:"}
          </span>
          <div className="flex items-center gap-1">
            {[1, 2, 3, 4, 5].map((star) => (
              <button
                key={star}
                type="button"
                onMouseEnter={() => setHoverRating(star)}
                onMouseLeave={() => setHoverRating(null)}
                onClick={() => handleRate(star)}
                className="p-1 hover:scale-125 transition-transform"
                title={`Rate ${star} star${star > 1 ? "s" : ""}`}
              >
                <Star
                  className={`h-4 w-4 transition-colors ${(hoverRating ?? userRating ?? 0) >= star
                    ? "fill-amber-400 text-amber-400"
                    : "text-muted-foreground/30"
                    }`}
                />
              </button>
            ))}
          </div>
        </div>
      </div>
    </section>
  );
}

function OrderPage() {
  const { orderId } = Route.useParams();
  const navigate = useNavigate();
  const { orders, isLoading } = useOrdersState();
  const [isCancelModalOpen, setIsCancelModalOpen] = useState(false);
  const [isInvoiceModalOpen, setIsInvoiceModalOpen] = useState(false);

  const baseOrder =
    orders.find(
      (o) =>
        o.id === orderId ||
        o.code === orderId ||
        (o.code && o.code.toLowerCase() === orderId.toLowerCase()),
    ) || getCachedOrder(orderId);

  const [simulatedStatus, setSimulatedStatus] = useState<OrderStatus | null>(null);
  const [isAutoSimulating, setIsAutoSimulating] = useState(false);

  const isDemo = Boolean(
    baseOrder && (baseOrder.isDemoPayment || baseOrder.id.startsWith("demo-")),
  );
  const currentStatus = simulatedStatus && isDemo ? simulatedStatus : (baseOrder?.status ?? "new");
  const order: Order | undefined = baseOrder ? { ...baseOrder, status: currentStatus } : undefined;

  useEffect(() => {
    if (!isAutoSimulating || !isDemo || !order) return;
    const currentIdx = orderStatusFlow.indexOf(currentStatus);
    if (currentIdx === -1 || currentIdx >= orderStatusFlow.length - 1) {
      setIsAutoSimulating(false);
      return;
    }
    const timer = setTimeout(() => {
      const nextStatus = orderStatusFlow[currentIdx + 1];
      setSimulatedStatus(nextStatus);
      toast.info(`Simulation: ${orderStatusLabel[nextStatus]}`, {
        icon: "🛵",
        duration: 4000,
      });
      if (nextStatus === "delivered") {
        toast.success("Simulation complete. No delivery was made.");
      }
    }, 4500);
    return () => clearTimeout(timer);
  }, [isAutoSimulating, isDemo, currentStatus, order]);

  const handleSimulateNextStep = () => {
    const currentIdx = orderStatusFlow.indexOf(currentStatus);
    if (currentIdx < orderStatusFlow.length - 1) {
      const nextStatus = orderStatusFlow[currentIdx + 1];
      setSimulatedStatus(nextStatus);
      toast.info(`Simulation: ${orderStatusLabel[nextStatus]}`);
    } else {
      toast.info("Order is already delivered! Click Reset to restart.");
    }
  };

  const handleResetSimulation = () => {
    setSimulatedStatus("new");
    setIsAutoSimulating(false);
    toast.info("Simulation reset to Order Placed.");
  };

  const repeatOrder = () => {
    if (!order || !order.lines || order.lines.length === 0) return;
    order.lines.forEach((l) => {
      cartStore.add(order.storeId, order.storeName, {
        id: l.productId,
        name: l.name,
        unit: l.unit,
        price: l.price,
        stock: l.availableStock,
        imageUrl: l.imageUrl,
      });
    });
    toast.success(`Added ${order.lines.length} items from Order #${order.code} to basket!`);
    navigate({ to: "/cart" });
  };

  const store = order ? getStore(order.storeId) : undefined;
  const currentIndex = order ? getOrderProgressIndex(order.status) : 0;
  const status = order?.status;
  const canCancel =
    order &&
    !isDemo &&
    ["new", "accepted", "vendor_accepted", "preparing", "packed", "ready_for_pickup"].includes(
      order.status,
    );

  const destination = useMemo(() => {
    return order?.destination ?? null;
  }, [order?.destination]);

  const courier = useMemo(() => {
    if (order?.partner?.lat && order?.partner?.lng && destination) {
      return { lat: order.partner.lat, lng: order.partner.lng, label: order.partner.name };
    }
    // Never interpolate a fake rider position from order status. The map gets
    // the authoritative live position from delivery_assignments.
    return undefined;
  }, [order?.partner, order?.storeCoordinates, store, destination, currentIndex, status]);

  if (isLoading) {
    return (
      <AppShell>
        <div className="mx-auto max-w-xl py-16 px-4 flex justify-center">
          <LottieLoading
            message="Loading your order details..."
            subtext="Syncing live order tracking & delivery location"
            size="lg"
          />
        </div>
      </AppShell>
    );
  }

  if (!order) {
    return (
      <AppShell>
        <div className="mx-5 mt-8 rounded-xl border hairline bg-card p-6 text-center">
          <p className="font-display text-lg">Order not found</p>
          <Link
            to="/orders"
            className="mt-3 inline-block text-sm text-primary underline-offset-4 hover:underline"
          >
            All orders
          </Link>
        </div>
      </AppShell>
    );
  }

  const progress = currentIndex < 0 ? 0 : ((currentIndex + 1) / orderStatusFlow.length) * 100;

  return (
    <AppShell>
      <div className="mx-auto max-w-6xl space-y-5 py-5 sm:space-y-6 sm:py-8">
        <Link to="/orders" className="inline-flex min-h-11 items-center gap-2 text-sm font-semibold text-primary hover:underline">
          <span aria-hidden="true">←</span> All orders
        </Link>
        <header className="flex flex-col gap-5 rounded-3xl border border-primary/15 bg-gradient-to-br from-card to-primary/10 p-5 sm:p-7 lg:flex-row lg:items-end lg:justify-between">
          <div className="min-w-0">
            <div className="flex flex-wrap items-center gap-2">
              <p className="break-all text-sm font-medium text-muted-foreground">Order {order.code}</p>
              {isDemo && (
                <span className="rounded-full bg-amber-100 px-2.5 py-1 text-xs font-semibold text-amber-900">
                  Test order
                </span>
              )}
            </div>
            <h1 className="mt-2 font-display text-3xl font-bold leading-tight tracking-tight sm:text-4xl">
              {isDemo ? "Order tracking preview" : orderStatusLabel[order.status]}
            </h1>
            <p className="mt-1 text-sm text-muted-foreground">
              From {order.storeName} · <span className="font-mono">₹{order.total}</span>
            </p>
          </div>

          <div className="flex shrink-0 flex-wrap items-center gap-2">
            {!isDemo && (
              <button
                type="button"
                onClick={() => setIsInvoiceModalOpen(true)}
                className="inline-flex min-h-11 items-center gap-2 rounded-lg border border-slate-200 bg-card px-3 text-sm font-medium text-foreground hover:bg-muted focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary"
              >
                <FileText className="h-3.5 w-3.5 text-primary" />
                <span>Tax invoice</span>
              </button>
            )}

            <button
              type="button"
              onClick={repeatOrder}
              className="inline-flex min-h-11 items-center gap-2 rounded-lg border border-slate-200 bg-card px-3 text-sm font-medium text-foreground hover:bg-muted focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary"
            >
              <RotateCcw className="h-3.5 w-3.5" />
              <span>Reorder</span>
            </button>

            {canCancel && (
              <button
                type="button"
                onClick={() => setIsCancelModalOpen(true)}
                className="inline-flex min-h-11 items-center gap-2 rounded-lg border border-rose-200 bg-card px-3 text-sm font-medium text-rose-700 hover:bg-rose-50 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-rose-700"
              >
                <XCircle className="h-3.5 w-3.5 text-rose-600" />
                <span>Cancel</span>
              </button>
            )}
          </div>
        </header>

        {order.status === "cancelled" && (
          <div className="rounded-2xl border border-rose-200 bg-rose-50 p-4 dark:border-rose-900/50 dark:bg-rose-950/40">
            <div className="flex items-start gap-3">
              <XCircle className="mt-0.5 h-5 w-5 text-rose-600 dark:text-rose-400 shrink-0" />
              <div>
                <h3 className="font-display text-sm font-bold text-rose-900 dark:text-rose-200">
                  This Order Has Been Cancelled
                </h3>
                {order.cancellationReason && (
                  <p className="mt-1 text-xs text-rose-700 dark:text-rose-300">
                    <strong>Reason:</strong> {order.cancellationReason}
                  </p>
                )}
                <p className="mt-1 text-[11px] text-rose-600/80 dark:text-rose-400/80">
                  If a payment was captured, check the refund status below or contact Customer Care.
                  Cancellation alone does not confirm a refund.
                </p>
              </div>
            </div>
          </div>
        )}

        {isDemo ? (
          <div className="flex items-start gap-3 rounded-2xl border border-amber-200 bg-amber-50 p-4 text-amber-950">
            <FileText aria-hidden="true" className="mt-0.5 size-5 shrink-0" />
            <div>
              <p className="text-sm font-bold">Sandbox checkout</p>
              <p className="mt-1 text-sm leading-relaxed text-amber-900">
                Payment and delivery are simulated. No money was charged, and no shop or delivery partner was contacted.
              </p>
            </div>
          </div>
        ) : (
          <DeliveryTimingHero order={order} />
        )}

        {!isDemo && order.status === "delivered" && (
          <section
            className="overflow-hidden rounded-2xl bg-primary/5 ring-1 ring-primary/15"
            aria-label="Delivery completed"
          >
            <DeliveryAnimation className="h-32 w-full" />
            <div className="-mt-2 px-4 pb-4 text-center">
              <p className="font-display text-lg font-semibold text-primary">Delivered with care</p>
              <p className="mt-1 text-xs text-muted-foreground">
                Thanks for shopping local with Local Shore.
              </p>
            </div>
          </section>
        )}

        <div className="grid items-start gap-5 lg:grid-cols-[minmax(0,1.65fr)_minmax(0,1fr)]">
          <div className="min-w-0 space-y-5">
            {/* Live delivery map */}
            {!isDemo && currentIndex >= 3 && order.status !== "delivered" && (
              <div className="min-w-0">
                <DeliveryMap
                  orderId={order.id}
                  orderStatus={order.status}
                  store={store ? { lat: store.lat, lng: store.lng, label: store.name } : undefined}
                  destination={destination}
                  courier={courier}
                  height={220}
                />
              </div>
            )}

            {/* Delivery Partner & Rider Star Rating Card */}
            {!isDemo && currentIndex >= 3 && (
              <DeliveryPartnerCard partner={order.partner} orderStatus={order.status} orderId={order.id} />
            )}

            {/* Live Order Journey - 7-8 Step Interactive Animated Timeline */}
            <section className="rounded-2xl border border-border bg-card p-4 shadow-sm sm:p-6">
              <div className="mb-5 flex flex-col gap-4 border-b border-border pb-4">
                <div>
                  <div className="flex flex-wrap items-center gap-2">
                    <h2 className="font-display text-base sm:text-lg font-bold text-foreground">
                      Delivery timeline
                    </h2>
                    {currentIndex >= 0 && (
                      <span className="rounded-full bg-primary/10 px-2.5 py-0.5 text-xs font-semibold text-primary">
                        Step {Math.min(currentIndex + 1, orderStatusFlow.length)} of{" "}
                        {orderStatusFlow.length}
                      </span>
                    )}
                  </div>
                </div>

                {/* Interactive Simulation Controls for Demo & Test Orders */}
                {isDemo && (
                  <div className="flex flex-wrap items-center gap-2">
                    <button
                      type="button"
                      onClick={handleSimulateNextStep}
                      disabled={currentIndex >= orderStatusFlow.length - 1}
                      className="inline-flex min-h-11 items-center gap-1.5 rounded-xl bg-primary px-3 text-xs font-bold text-primary-foreground shadow-sm hover:brightness-110 disabled:opacity-50"
                      title="Advance to next delivery status step"
                    >
                      <FastForward className="h-3.5 w-3.5" />
                      <span>Next Step</span>
                    </button>

                    <button
                      type="button"
                      onClick={() => setIsAutoSimulating((prev) => !prev)}
                      aria-pressed={isAutoSimulating}
                      disabled={currentIndex >= orderStatusFlow.length - 1}
                      className={`inline-flex min-h-11 items-center gap-1.5 rounded-xl border px-3 text-xs font-bold transition-colors disabled:opacity-50 ${
                        isAutoSimulating
                          ? "border-primary/30 bg-primary/10 text-foreground"
                          : "bg-muted/70 border-border text-foreground hover:bg-muted"
                      }`}
                      title="Play through the delivery preview"
                    >
                      {isAutoSimulating ? (
                        <Pause className="h-3.5 w-3.5" />
                      ) : (
                        <Play className="h-3.5 w-3.5" />
                      )}
                      <span>{isAutoSimulating ? "Pause preview" : "Play preview"}</span>
                    </button>

                    <button
                      type="button"
                      onClick={handleResetSimulation}
                      className="inline-flex min-h-11 items-center gap-1 rounded-xl border border-border bg-card px-3 text-xs font-medium text-muted-foreground hover:bg-muted hover:text-foreground"
                      title="Reset simulation to initial placed state"
                    >
                      <RotateCcw className="h-3.5 w-3.5" />
                      <span>Reset</span>
                    </button>
                  </div>
                )}
              </div>

              {/* Global Progress Bar */}
              <div className="mb-6">
                <div className="flex items-center justify-between text-xs font-medium text-muted-foreground mb-1.5">
                  <span>Overall Progress</span>
                  <span className="font-mono font-bold text-primary">{Math.round(progress)}%</span>
                </div>
                <div role="progressbar" aria-label="Delivery progress" aria-valuenow={Math.round(progress)} className="h-2 w-full overflow-hidden rounded-full bg-muted">
                  <m.div
                    className="h-full bg-primary"
                    initial={{ width: 0 }}
                    animate={{ width: `${progress}%` }}
                    transition={{ duration: 0.7, ease: [0.22, 1, 0.36, 1] }}
                  />
                </div>
              </div>

              {/* Vertical Step Timeline */}
              <div className="relative pl-1 sm:pl-2">
                {orderStatusFlow.map((s, i) => {
                  const step = stepDetails[s] || {
                    label: orderStatusLabel[s as OrderStatus] || s,
                    desc: "Status update confirmed.",
                    icon: Clock,
                    timeEstimate: "",
                  };
                  const StepIcon = step.icon;
                  const done = currentIndex >= 0 && i <= currentIndex;
                  const active = i === currentIndex && s !== "delivered";
                  const isLast = i === orderStatusFlow.length - 1;

                  return (
                    <m.div
                      key={s}
                      initial={{ opacity: 0, y: 8 }}
                      animate={{ opacity: 1, y: 0 }}
                      transition={{ delay: i * 0.04 }}
                      aria-current={i === currentIndex ? "step" : undefined}
                      className="relative flex items-start gap-3 pb-6 last:pb-2 sm:gap-4"
                    >
                      {/* Connecting Line */}
                      {!isLast && (
                        <div
                          className={`absolute left-[19px] top-10 bottom-0 w-0.5 transition-colors duration-500 ${
                            done && currentIndex > i ? "bg-primary/40" : "bg-border/60"
                          }`}
                        />
                      )}

                      {/* Step Circle Badge */}
                      <div className="relative z-10 shrink-0">
                        {done && !active ? (
                          <div className="grid h-10 w-10 place-items-center rounded-full bg-primary/10 text-primary">
                            <Check className="h-5 w-5 stroke-[3]" />
                          </div>
                        ) : active ? (
                          <div className="relative grid h-10 w-10 place-items-center rounded-full bg-primary text-primary-foreground">
                            <StepIcon className="h-5 w-5" />
                          </div>
                        ) : (
                          <div className="grid h-10 w-10 place-items-center rounded-full border border-slate-200 bg-white text-slate-600">
                            <span className="font-mono text-xs font-bold">{i + 1}</span>
                          </div>
                        )}
                      </div>

                      {/* Step Content */}
                      <div className="flex-1 min-w-0 pt-0.5">
                        <div className="flex flex-wrap items-center justify-between gap-2">
                          <h3
                            className={`text-sm sm:text-base font-bold transition-colors ${
                              active
                                ? "text-primary"
                                : done
                                  ? "text-foreground"
                                  : "text-muted-foreground/80"
                            }`}
                          >
                            {step.label}
                          </h3>
                          <div className="flex items-center gap-2">
                            {active && (
                              <span className="inline-flex items-center gap-1.5 rounded-full bg-primary/10 px-2.5 py-1 text-xs font-semibold text-foreground">
                                <span aria-hidden="true" className="size-1.5 rounded-full bg-primary" />
                                {isDemo ? "Previewing" : "Current status"}
                              </span>
                            )}
                            {done && !active && (
                              <span className="text-[11px] font-mono font-medium text-emerald-600">
                                Completed ✓
                              </span>
                            )}
                            {isDemo && !done && (
                              <span className="text-[11px] font-mono text-muted-foreground/60">
                                {step.timeEstimate}
                              </span>
                            )}
                          </div>
                        </div>
                        {(!isDemo || active) && <p
                          className={`mt-1 text-xs leading-relaxed transition-colors ${
                            active ? "text-foreground/90 font-medium" : "text-muted-foreground"
                          }`}
                        >
                          {isDemo
                            ? "This step is simulated."
                            : step.desc}
                        </p>}
                      </div>
                    </m.div>
                  );
                })}
              </div>
            </section>
          </div>
          <aside aria-label="Order summary" className="min-w-0 space-y-5">
            {order.deliveryOtp &&
            order.status !== "delivered" &&
            order.status !== "cancelled" &&
            order.status !== "returned" ? (
              <section className="rounded-xl border border-primary/30 bg-primary/5 p-4 text-center">
                <p className="text-xs font-semibold uppercase tracking-widest text-primary">
                  Delivery OTP
                </p>
                <p className="mt-2 font-mono text-3xl font-bold tracking-[0.35em] text-foreground">
                  {order.deliveryOtp}
                </p>
                <p className="mt-2 text-xs text-muted-foreground">
                  Share this code with the delivery partner when your order arrives.
                </p>
              </section>
            ) : null}

            {/* Items */}
            <section className="rounded-2xl border border-border bg-card p-4 shadow-sm sm:p-6">
              <h2 className="font-display text-lg font-bold">Order summary</h2>
              <ul className="mt-2 divide-y divide-[color-mix(in_oklab,var(--teal)_15%,transparent)]">
                {order.lines.map((l) => (
                  <li
                    key={l.productId}
                    className="flex items-center justify-between gap-3 py-2 text-sm"
                  >
                    <span className="min-w-0 flex-1 break-words">
                      <span className="font-mono text-xs text-muted-foreground">{l.qty}×</span>{" "}
                      {l.name}
                    </span>
                    <span className="shrink-0 tabular-nums">₹{l.qty * l.price}</span>
                  </li>
                ))}
              </ul>
              <div className="mt-3 space-y-2 border-t hairline pt-3 text-sm tabular-nums">
                <Row label="Item subtotal" value={`₹${order.subtotal}`} />
                {!isDemo && (
                  <Row
                    label="Govt. Taxes & GST (5% incl.)"
                    value={`₹${Math.round(order.subtotal * 0.05)}`}
                  />
                )}
                <Row
                  label="Delivery fee"
                  value={order.deliveryFee === 0 ? "FREE" : `₹${order.deliveryFee}`}
                />
                {!isDemo && (
                  <Row
                    label="Platform & packaging fee"
                    value={order.subtotal > 500 ? "FREE" : "₹5"}
                  />
                )}
                {order.discountAmount && order.discountAmount > 0 ? (
                  <div className="flex items-center justify-between text-xs text-emerald-600 font-bold py-0.5">
                    <span>Coupon savings ({order.couponCode || "DISCOUNT"})</span>
                    <span>−₹{order.discountAmount}</span>
                  </div>
                ) : null}
                <div className="rounded-xl bg-muted px-3 py-2.5">
                  <Row label="Order total" value={`₹${order.total}`} bold />
                </div>
                <Row label="Payment mode" value={order.paymentMethod} />
              </div>
              <div className="mt-4 border-t border-border pt-3">
                <p className="text-xs font-semibold">{isDemo ? "Sample delivery address" : "Delivery address"}</p>
                <p className="mt-1 break-words text-xs leading-relaxed text-muted-foreground">{order.address}</p>
              </div>
            </section>

            {!isDemo && <OrderRefundPanel order={order} />}

            {!isDemo && order.status === "delivered" && <OrderSupport order={order} />}
          </aside>
        </div>
      </div>

      {/* Cancel Order Modal */}
      {isCancelModalOpen && (
        <CancelOrderModal
          order={order}
          onClose={() => setIsCancelModalOpen(false)}
          onCancelled={() => {
            setIsCancelModalOpen(false);
          }}
        />
      )}

      {/* Printable Tax Invoice Modal */}
      {isInvoiceModalOpen && (
        <TaxInvoiceModal order={order} onClose={() => setIsInvoiceModalOpen(false)} />
      )}
    </AppShell>
  );
}

const CANCEL_REASONS = [
  { id: "delay", icon: "🕒", label: "Delivery is taking longer than expected" },
  { id: "mistake", icon: "🛒", label: "Placed order by mistake / Changed my mind" },
  { id: "address", icon: "📍", label: "Incorrect delivery address or phone number" },
  { id: "payment", icon: "💳", label: "Want to change payment method or coupon" },
  { id: "duplicate", icon: "📦", label: "Ordered duplicate items / No longer needed" },
  { id: "modify", icon: "✏️", label: "Need to change items or quantities" },
  { id: "other", icon: "💬", label: "Other reason" },
];

function CancelOrderModal({
  order,
  onClose,
  onCancelled,
}: {
  order: Order;
  onClose: () => void;
  onCancelled: () => void;
}) {
  const [selectedReason, setSelectedReason] = useState(CANCEL_REASONS[0].label);
  const [customReason, setCustomReason] = useState("");
  const [isSubmitting, setIsSubmitting] = useState(false);

  const handleConfirmCancel = async () => {
    const finalReason =
      selectedReason === "Other reason" && customReason.trim()
        ? customReason.trim()
        : selectedReason;

    setIsSubmitting(true);
    try {
      const cancelled = await cancelOrder(order.id, finalReason);
      if (!cancelled) {
        throw new Error("This order can no longer be cancelled or was not found.");
      }
      toast.success(`Order #${order.code} cancelled successfully`);
      onCancelled();
    } catch (err: any) {
      toast.error(err.message || "Failed to cancel order");
    } finally {
      setIsSubmitting(false);
    }
  };

  return (
    <div className="fixed inset-0 z-[9999] flex items-center justify-center bg-slate-950/60 p-4 backdrop-blur-xs animate-in fade-in duration-200">
      <div className="w-full max-w-md overflow-hidden rounded-3xl bg-card border border-border shadow-2xl animate-in zoom-in-95 duration-200">
        {/* Modal Header */}
        <div className="flex items-center justify-between border-b border-border px-6 py-4 bg-secondary/30">
          <div className="flex items-center gap-2.5">
            <div className="grid h-9 w-9 place-items-center rounded-full bg-rose-100 dark:bg-rose-950 text-rose-600 font-bold">
              <XCircle className="h-5 w-5" />
            </div>
            <div>
              <h3 className="font-display text-base font-bold text-foreground">Cancel Order</h3>
              <p className="text-[11px] text-muted-foreground font-mono">Order #{order.code}</p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="grid h-8 w-8 place-items-center rounded-full bg-secondary text-muted-foreground hover:text-foreground hover:bg-muted font-bold text-sm"
          >
            ✕
          </button>
        </div>

        {/* Modal Content - Reasons */}
        <div className="p-6 space-y-4 max-h-[75vh] overflow-y-auto">
          <p className="text-xs font-semibold text-foreground">
            Please select a reason for cancelling your order:
          </p>

          <div className="space-y-2">
            {CANCEL_REASONS.map((r) => {
              const isSelected = selectedReason === r.label;
              return (
                <label
                  key={r.id}
                  onClick={() => setSelectedReason(r.label)}
                  className={`flex items-center justify-between p-3 rounded-2xl border cursor-pointer transition-all ${isSelected
                    ? "border-rose-500 bg-rose-50/50 dark:bg-rose-950/30 ring-1 ring-rose-500/30"
                    : "border-border hover:border-muted-foreground/30 hover:bg-muted/30"
                    }`}
                >
                  <div className="flex items-center gap-3">
                    <span className="text-base">{r.icon}</span>
                    <span className="text-xs font-medium text-foreground">{r.label}</span>
                  </div>
                  <input
                    type="radio"
                    name="cancel_reason"
                    checked={isSelected}
                    onChange={() => setSelectedReason(r.label)}
                    className="h-4 w-4 accent-rose-600"
                  />
                </label>
              );
            })}
          </div>

          {selectedReason === "Other reason" && (
            <div className="pt-2">
              <label className="text-[11px] font-semibold text-muted-foreground block mb-1">
                Tell us more about your reason:
              </label>
              <textarea
                value={customReason}
                onChange={(e) => setCustomReason(e.target.value)}
                placeholder="Enter custom cancellation reason..."
                rows={2}
                className="w-full rounded-xl border border-border bg-background p-2.5 text-xs text-foreground focus:border-rose-500 focus:outline-none"
              />
            </div>
          )}

          <div className="rounded-xl bg-amber-50 dark:bg-amber-950/30 border border-amber-200/60 p-3 text-[11px] text-amber-800 dark:text-amber-300">
            💡 <strong>Note:</strong> Cancellation does not itself process a payment refund. Any
            refund request and its status are shown separately on the order page.
          </div>
        </div>

        {/* Modal Actions */}
        <div className="flex items-center justify-end gap-3 border-t border-border px-6 py-4 bg-secondary/30">
          <button
            type="button"
            onClick={onClose}
            disabled={isSubmitting}
            className="rounded-xl px-4 py-2.5 text-xs font-bold text-muted-foreground hover:text-foreground hover:bg-muted transition-all"
          >
            Keep Order
          </button>
          <button
            type="button"
            onClick={handleConfirmCancel}
            disabled={isSubmitting}
            className="rounded-xl bg-rose-600 px-5 py-2.5 text-xs font-bold text-white shadow-md hover:bg-rose-700 active:scale-95 transition-all disabled:opacity-50"
          >
            {isSubmitting ? "Cancelling..." : "Confirm Cancellation"}
          </button>
        </div>
      </div>
    </div>
  );
}

function Row({ label, value, bold }: { label: string; value: string; bold?: boolean }) {
  return (
    <div className="flex items-center justify-between">
      <span className="text-muted-foreground">{label}</span>
      <span className={bold ? "text-sm font-semibold text-foreground" : ""}>{value}</span>
    </div>
  );
}

function TaxInvoiceModal({ order, onClose }: { order: Order; onClose: () => void }) {
  const handlePrint = () => {
    window.print();
  };

  const invoiceNumber = `INV-${order.code}`;
  const formattedDate = new Date(order.createdAt).toLocaleDateString("en-IN", {
    day: "numeric",
    month: "short",
    year: "numeric",
    hour: "2-digit",
    minute: "2-digit",
  });
  const gstAmount = Math.round(order.subtotal * 0.05);
  const halfGst = (gstAmount / 2).toFixed(2);

  return (
    <div className="fixed inset-0 z-50 flex items-end sm:items-center justify-center bg-black/60 p-0 sm:p-4 backdrop-blur-xs animate-in fade-in">
      <div className="relative w-full max-w-xl max-h-[92vh] sm:max-h-[90vh] overflow-y-auto rounded-t-3xl sm:rounded-3xl bg-card border border-border shadow-2xl p-4 sm:p-6 lg:p-8">
        {/* Print & Close Controls */}
        <div className="flex flex-wrap items-center justify-between gap-2 border-b border-border/80 pb-4 print:hidden">
          <div className="flex items-center gap-2 min-w-0">
            <div className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg bg-primary/10 text-primary">
              <FileText className="h-4 w-4" />
            </div>
            <div className="min-w-0">
              <h3 className="font-display text-sm font-bold text-foreground truncate">Tax Invoice / Receipt</h3>
              <p className="text-[10px] text-muted-foreground font-mono truncate">{invoiceNumber}</p>
            </div>
          </div>
          <div className="flex items-center gap-2 shrink-0">
            <button
              type="button"
              onClick={handlePrint}
              className="inline-flex items-center gap-1.5 rounded-xl bg-primary px-3 py-2 text-xs font-bold text-primary-foreground hover:brightness-110 active:scale-95 transition-all shadow-xs cursor-pointer"
            >
              <Printer className="h-3.5 w-3.5" />
              <span>Print / PDF</span>
            </button>
            <button
              type="button"
              onClick={onClose}
              className="rounded-xl border border-border/80 p-2 text-muted-foreground hover:bg-muted hover:text-foreground transition-colors cursor-pointer"
            >
              <X className="h-4 w-4" />
            </button>
          </div>
        </div>

        {/* Invoice Printable Sheet Content */}
        <div className="pt-6 font-sans text-xs space-y-5">
          {/* Header */}
          <div className="flex flex-wrap items-start justify-between gap-3 border-b border-dashed border-border/80 pb-4">
            <div className="min-w-0">
              <h2 className="font-display text-base sm:text-lg font-black text-foreground">LocalShore Marketplace</h2>
              <p className="text-[11px] text-muted-foreground">Hyperlocal Neighborhood Quick-Commerce</p>
              <p className="text-[10px] text-muted-foreground font-mono mt-1">GSTIN: 33AAACL1234F1Z5</p>
            </div>
            <div className="text-right font-mono text-[11px] shrink-0">
              <span className="rounded-md bg-emerald-100 text-emerald-800 px-2 py-0.5 text-[10px] font-bold uppercase inline-block mb-1">
                PAID &amp; CONFIRMED
              </span>
              <p className="text-muted-foreground">Invoice: <strong className="text-foreground">{invoiceNumber}</strong></p>
              <p className="text-muted-foreground">{formattedDate}</p>
            </div>
          </div>

          {/* Vendor and Customer Information */}
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 text-xs">
            <div className="rounded-2xl border border-border/70 bg-muted/20 p-3">
              <span className="text-[10px] font-bold uppercase tracking-wider text-muted-foreground block mb-1">
                Fulfilled By:
              </span>
              <p className="font-bold text-foreground">{order.storeName}</p>
              <p className="text-[11px] text-muted-foreground mt-0.5">Verified Local Vendor Partner</p>
            </div>
            <div className="rounded-2xl border border-border/70 bg-muted/20 p-3">
              <span className="text-[10px] font-bold uppercase tracking-wider text-muted-foreground block mb-1">
                Delivered To:
              </span>
              <p className="font-semibold text-foreground line-clamp-2">{order.address}</p>
              <p className="text-[11px] text-muted-foreground font-mono mt-0.5">Method: {order.paymentMethod}</p>
            </div>
          </div>

          {/* Itemized Line Items Table */}
          <div className="rounded-2xl border border-border/80 overflow-hidden overflow-x-auto">
            <table className="w-full text-left border-collapse">
              <thead>
                <tr className="bg-muted/40 border-b border-border/80 text-[10px] font-bold uppercase tracking-wider text-muted-foreground">
                  <th className="py-2.5 px-3">Item Description</th>
                  <th className="py-2.5 px-3 text-center">Qty</th>
                  <th className="py-2.5 px-3 text-right">Unit Price</th>
                  <th className="py-2.5 px-3 text-right">Total</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-border/60 font-mono text-xs">
                {order.lines.map((item) => (
                  <tr key={item.productId} className="hover:bg-muted/10">
                    <td className="py-2.5 px-3 font-sans font-medium text-foreground">{item.name}</td>
                    <td className="py-2.5 px-3 text-center">{item.qty}</td>
                    <td className="py-2.5 px-3 text-right">₹{item.price}</td>
                    <td className="py-2.5 px-3 text-right font-bold">₹{item.qty * item.price}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>

          {/* Tax Breakdown & Totals */}
          <div className="space-y-1.5 font-mono text-xs border-t border-dashed border-border/80 pt-3">
            <div className="flex justify-between">
              <span className="text-muted-foreground">Items Subtotal:</span>
              <span>₹{order.subtotal}</span>
            </div>
            <div className="flex justify-between text-[11px] text-muted-foreground">
              <span>CGST (2.5% incl.):</span>
              <span>₹{halfGst}</span>
            </div>
            <div className="flex justify-between text-[11px] text-muted-foreground">
              <span>SGST (2.5% incl.):</span>
              <span>₹{halfGst}</span>
            </div>
            <div className="flex justify-between">
              <span className="text-muted-foreground">Delivery Partner Fee:</span>
              <span>{order.deliveryFee === 0 ? "FREE" : `₹${order.deliveryFee}`}</span>
            </div>
            {order.discountAmount && order.discountAmount > 0 && (
              <div className="flex justify-between text-emerald-600 font-bold">
                <span>Coupon Savings ({order.couponCode || "COUPON"}):</span>
                <span>−₹{order.discountAmount}</span>
              </div>
            )}
            <div className="border-t border-border/80 my-1.5" />
            <div className="flex justify-between text-sm font-bold text-foreground">
              <span className="font-sans">Grand Total:</span>
              <span className="text-base text-primary">₹{order.total}</span>
            </div>
          </div>

          {/* Footer Note */}
          <div className="pt-2 text-center text-[10px] text-muted-foreground border-t border-border/40">
            <p>This is a computer-generated tax invoice. No physical signature required.</p>
            <p className="mt-0.5">Thank you for supporting your local neighbourhood businesses!</p>
          </div>
        </div>
      </div>
    </div>
  );
}


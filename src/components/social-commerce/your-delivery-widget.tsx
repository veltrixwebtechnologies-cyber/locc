import { Link } from "@tanstack/react-router";
import { Check, Package } from "lucide-react";
import { getEstimatedArrivalLabel, getOrderProgressIndex } from "@/lib/order-progress";
import { orderStatusLabel, useOrders } from "@/modules/shopper/services/orders-store";

const milestones = ["Placed", "At the shop", "On the way", "Arriving"];

export function YourDeliveryWidget() {
  const orders = useOrders();
  const activeOrder = orders.find(({ status, isDemoPayment, id, code }) => {
    const progress = getOrderProgressIndex(status);
    return (
      !isDemoPayment &&
      Boolean(id || code) &&
      status !== "delivered" &&
      (progress >= 0 || status === "assignment_failed")
    );
  });

  if (!activeOrder) return null;

  const { status, code, id, storeName } = activeOrder;
  const progress = getOrderProgressIndex(status);
  const currentStep = progress >= 7 ? 3 : progress >= 5 ? 2 : progress >= 1 ? 1 : 0;
  const estimate = getEstimatedArrivalLabel(activeOrder);

  return (
    <section
      aria-label="Active delivery"
      className="rounded-3xl border border-slate-200 bg-white p-4 shadow-xs sm:p-6"
    >
      <div className="flex items-start gap-3">
        <div className="grid size-11 shrink-0 place-items-center rounded-xl bg-[#F8F0FC] text-[#A83DBB]">
          <Package aria-hidden="true" className="size-5" />
        </div>
        <div className="min-w-0 flex-1">
          <h2 className="text-lg font-semibold text-[#10172F] sm:text-xl">Your delivery</h2>
          <p className="mt-0.5 break-words text-sm leading-5 text-slate-600">
            Order #{code || id.slice(0, 8).toUpperCase()} · {storeName}
          </p>
          <p className="mt-2 text-sm font-semibold text-slate-900">{orderStatusLabel[status]}</p>
          {estimate && <p className="mt-1 text-sm text-slate-700">Estimated arrival {estimate}</p>}
        </div>
      </div>

      {progress >= 0 && (
        <ol
          aria-label="Delivery progress"
          className="mt-4 grid grid-cols-4 gap-1 rounded-xl bg-[#F7F5FB] px-1 py-3 text-center sm:px-3"
        >
          {milestones.map((label, index) => (
            <li
              key={label}
              aria-current={index === currentStep ? "step" : undefined}
              className="relative flex min-w-0 flex-col items-center gap-1.5 text-sm"
            >
              {index > 0 && (
                <span
                  aria-hidden="true"
                  className={`absolute right-1/2 top-[9px] h-0.5 w-[calc(100%+0.25rem)] ${
                    index <= currentStep ? "bg-[#A83DBB]" : "bg-slate-200"
                  }`}
                />
              )}
              <span
                aria-hidden="true"
                className={`relative grid size-5 place-items-center rounded-full border ring-4 ring-[#F7F5FB] ${
                  index <= currentStep
                    ? "border-[#A83DBB] bg-[#A83DBB] text-white"
                    : "border-slate-300 bg-white"
                }`}
              >
                {index < currentStep && <Check className="size-3" strokeWidth={3} />}
                {index === currentStep && <span className="size-2 rounded-full bg-white" />}
              </span>
              <span
                className={
                  index === currentStep ? "font-semibold text-slate-900" : "text-slate-600"
                }
              >
                {index < currentStep && <span className="sr-only">Completed: </span>}
                {label}
              </span>
            </li>
          ))}
        </ol>
      )}
      <div className="mt-3 flex flex-wrap items-center justify-end gap-x-3 gap-y-1">
        <Link
          to="/orders"
          className="inline-flex min-h-11 items-center rounded px-2 text-sm font-medium text-slate-700 underline-offset-4 hover:underline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary"
        >
          All orders
        </Link>
        <Link
          to="/order/$orderId"
          params={{ orderId: id || code }}
          className="inline-flex min-h-11 items-center rounded-full bg-[#2F1047] px-5 text-sm font-semibold text-white hover:bg-[#481960] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary"
        >
          Track order
        </Link>
      </div>
    </section>
  );
}

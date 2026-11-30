import { Minus, Plus, ShoppingCart } from "lucide-react";
import { useEffect, useState } from "react";
import { AnimatePresence, m } from "motion/react";

export function QtyStepper({
  qty,
  onChange,
  onAdd,
  max,
  addClassName,
  fullWidth = false,
}: {
  qty: number;
  onChange: (n: number) => void;
  onAdd: () => void;
  max?: number;
  addClassName?: string;
  fullWidth?: boolean;
}) {
  const [pop, setPop] = useState(false);
  useEffect(() => {
    if (qty > 0) {
      setPop(true);
      const t = setTimeout(() => setPop(false), 280);
      return () => clearTimeout(t);
    }
  }, [qty]);

  if (qty === 0) {
    return (
      <m.button
        type="button"
        onClick={onAdd}
        className={
          addClassName ??
          "inline-flex min-h-11 items-center justify-center gap-2 rounded-xl bg-gradient-to-r from-[#B067C0] to-[#9B36B0] px-4 text-sm font-bold text-white shadow-[0_4px_12px_rgba(140,53,158,0.2)] transition-shadow hover:shadow-[0_6px_16px_rgba(140,53,158,0.3)]"
        }
        whileHover={{ scale: 1.04 }}
        whileTap={{ scale: 0.94 }}
      >
        <ShoppingCart aria-hidden="true" className="size-4" /> Add
      </m.button>
    );
  }
  return (
    <div
      className={`${fullWidth ? "flex min-h-11 w-full justify-between" : "inline-flex"} items-center overflow-hidden rounded-xl bg-gradient-to-r from-[#B067C0] to-[#9B36B0] font-semibold text-white shadow-[0_4px_12px_rgba(140,53,158,0.2)] ${pop ? "cart-pop" : ""}`}
    >
      <button
        type="button"
        aria-label="Decrease"
        onClick={() => onChange(qty - 1)}
        className={`grid place-items-center transition-colors hover:bg-white/15 focus-visible:outline-2 focus-visible:outline-offset-[-3px] focus-visible:outline-white ${fullWidth ? "h-11 w-11" : "h-7 w-7"}`}
      >
        <Minus className="h-3.5 w-3.5" />
      </button>
      <span className={`relative grid place-items-center overflow-hidden text-center text-sm tabular-nums ${fullWidth ? "h-11 flex-1" : "h-7 w-6"}`}>
        <AnimatePresence mode="popLayout" initial={false}>
          <m.span
            key={qty}
            initial={{ opacity: 0, y: 8 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: -8 }}
            transition={{ duration: 0.16 }}
          >
            {qty}
          </m.span>
        </AnimatePresence>
      </span>
      <button
        type="button"
        aria-label="Increase"
        disabled={max != null && qty >= max}
        onClick={() => onChange(qty + 1)}
        className={`grid place-items-center transition-colors hover:bg-white/15 focus-visible:outline-2 focus-visible:outline-offset-[-3px] focus-visible:outline-white disabled:cursor-not-allowed disabled:opacity-40 ${fullWidth ? "h-11 w-11" : "h-7 w-7"}`}
      >
        <Plus className="h-3.5 w-3.5" />
      </button>
    </div>
  );
}

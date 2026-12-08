import test from "node:test";
import assert from "node:assert/strict";
import { sourceLoader } from "./load-source.mjs";

test("cached and demo orders stay within the signed-in account", async () => {
  const previousWindow = globalThis.window;
  const previousStorage = globalThis.localStorage;
  const previousUser = globalThis.__testOrdersUserId;
  const entries = new Map();
  entries.set("localshore.orders_cache.v2", JSON.stringify([{ id: "legacy-order" }]));
  globalThis.window = {};
  globalThis.localStorage = {
    getItem: (key) => entries.get(key) ?? null,
    setItem: (key, value) => entries.set(key, value),
    removeItem: (key) => entries.delete(key),
  };
  globalThis.__testOrdersUserId = "account-a";
  try {
    const load = sourceLoader(process.cwd(), {
      "react": "export const useEffect = () => {}; export const useState = () => {};",
      "sonner": "export const toast = { info() {} };",
      "@/integrations/supabase/client": "export const supabase = {};",
      "@/lib/auth-store": "export const authStore = { getSnapshot: () => ({ id: globalThis.__testOrdersUserId }) };",
      "@/lib/coordinates": "export const parseCoordinates = () => null;",
      "@/lib/geo": "export const isValidCoordinate = () => false; export const normalizeCoordinate = () => null; export const haversineDistanceKm = () => 0;",
      "@/modules/shopper/services/imported-storefront": "export const importedCatalogProducts = [];",
      "@/modules/shopper/services/demo-payment": "export const buildDemoReceipt = () => ({});",
    });
    const { addPlacedOrderToCache, getCachedOrder } = await load(
      "src/modules/shopper/services/orders-store.ts",
    );
    addPlacedOrderToCache({ id: "private-a", code: "A-1" });
    assert.equal(entries.has("localshore.orders_cache.v2"), false);
    entries.set("localshore.demo-orders.account-a.v1", JSON.stringify([{ id: "demo-a" }]));
    assert.equal(getCachedOrder("private-a")?.id, "private-a");
    assert.equal(getCachedOrder("demo-a")?.id, "demo-a");

    globalThis.__testOrdersUserId = "account-b";
    assert.equal(getCachedOrder("private-a"), undefined);
    assert.equal(getCachedOrder("demo-a"), undefined);
    addPlacedOrderToCache({ id: "private-b", code: "B-1" });
    assert.equal(getCachedOrder("private-b")?.id, "private-b");

    globalThis.__testOrdersUserId = "account-a";
    assert.equal(getCachedOrder("private-a")?.id, "private-a");
    assert.equal(getCachedOrder("private-b"), undefined);
    globalThis.__testOrdersUserId = null;
    assert.equal(getCachedOrder("private-a"), undefined);
  } finally {
    globalThis.window = previousWindow;
    globalThis.localStorage = previousStorage;
    globalThis.__testOrdersUserId = previousUser;
  }
});

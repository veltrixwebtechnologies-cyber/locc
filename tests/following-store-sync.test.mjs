import test from "node:test";
import assert from "node:assert/strict";

test("following changes notify every shop view, persist, and sync across tabs", async () => {
  const values = new Map();
  const handlers = new Map();
  globalThis.localStorage = {
    getItem: (key) => values.get(key) ?? null,
    setItem: (key, value) => values.set(key, value),
  };
  globalThis.window = {
    addEventListener: (name, handler) => handlers.set(name, handler),
  };

  try {
    const { followingStore } = await import("../src/lib/following-store.ts?test=sync");
    const shopId = "imported:12345678-1234-1234-1234-123456789abc";
    let notifications = 0;
    const unsubscribe = followingStore.subscribe(() => notifications++);

    assert.equal(followingStore.isFollowing(shopId), false);
    assert.equal(followingStore.toggle(shopId), true);
    assert.equal(followingStore.isFollowing(shopId), true);
    assert.ok(followingStore.getFollowedShopIds().includes(shopId));
    assert.ok(JSON.parse(values.get("localshore.following.v1")).includes(shopId));
    assert.equal(followingStore.toggle(shopId), false);
    assert.equal(followingStore.isFollowing(shopId), false);
    assert.equal(notifications, 2);

    values.set("localshore.following.v1", JSON.stringify([shopId]));
    handlers.get("storage")({ key: "localshore.following.v1" });
    assert.equal(followingStore.isFollowing(shopId), true);
    assert.equal(notifications, 3);
    unsubscribe();
  } finally {
    delete globalThis.localStorage;
    delete globalThis.window;
  }
});

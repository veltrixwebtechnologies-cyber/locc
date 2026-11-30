import test from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";
import crypto from "node:crypto";
import ts from "typescript";

test("module graph, compatibility routes, migrations and shared snapshots remain valid", async () => {
  await import("../scripts/check-module-boundaries.mjs");
  assert.notEqual(process.exitCode, 1);
});

test("shared core is a verified snapshot, not another backend", () => {
  const dir = path.join(process.cwd(), "src/shared/core");
  const manifest = JSON.parse(fs.readFileSync(path.join(dir, "manifest.json"), "utf8"));
  assert.equal(manifest.version, "0.1.0");
  for (const [name, hash] of Object.entries(manifest.files)) {
    const bytes = fs.readFileSync(path.join(dir, name));
    assert.equal(crypto.createHash("sha256").update(bytes).digest("hex"), hash);
    assert.doesNotMatch(bytes.toString(), /createClient\(|SERVICE_ROLE_KEY|RAZORPAY_KEY_SECRET/);
  }
  assert.ok(manifest.files["orders.ts"]);
  assert.ok(manifest.files["catalog.ts"]);
  assert.ok(manifest.files["delivery.ts"]);
});

test("shared order contracts cannot import role implementations", () => {
  const dir = path.join(process.cwd(), "src/shared/core");
  for (const name of ["orders.ts", "shopper-order.ts", "seller.ts"]) {
    assert.doesNotMatch(
      fs.readFileSync(path.join(dir, name), "utf8"),
      /modules\/|orders-store|demo-payment/,
    );
  }
});

test("extracted runtime syntax trees match reviewed behavior", () => {
  const baseline = JSON.parse(
    fs.readFileSync("docs/module-refactor/behavior-baseline.json", "utf8"),
  );
  // Shopper order loading, ETA display, placement, and caching intentionally changed after
  // the original extraction. Keep the historical baseline and pin the reviewed
  // implementations so later changes still require an explicit review.
  const reviewedOrderChanges = {
    fromRow: "d834516f0a1471f3b7e28070502cf312bb1987200bac2a664879d51a8201069d",
    ORDERS_CACHE_KEY: undefined,
    getInitialCachedOrders: "0c105fac367acd7f4956d199848c3b95a4763df2f2fe62bd258c3a0a8533f26c",
    updateOrdersCache: "7ecd9eb0ee50518e0837bc188376e339921acadc99fd742cea90d59fa862681a",
    loadOrders: "079e5b4b687130f52b87fec9e44a4dd9f98f5d24100297727b90d286e18706da",
    ordersStore: "8cdd992b5012377060484deff4b620f3335caee3d2ae93ac42a77df15975f421",
    useOrdersState: "407b6274cf5de81ea6660d2f388c940bc7c9cf24f8cc325ee0faf8b6b9e987b7",
  };
  function digest(node) {
    function shape(n) {
      if (ts.isParenthesizedExpression(n)) return shape(n.expression);
      const children = [];
      ts.forEachChild(n, (child) => {
        children.push(shape(child));
      });
      let value = n.text;
      if (ts.isStringLiteral(n) && (/^@\//.test(value) || /^\.\//.test(value)))
        value = path.posix.basename(value);
      return [n.kind, value ?? null, children];
    }
    return crypto
      .createHash("sha256")
      .update(JSON.stringify(Array.isArray(node) ? node.map(shape) : shape(node)))
      .digest("hex");
  }
  for (const entry of baseline) {
    let actual;
    for (const file of entry.targets) {
      const source = ts.createSourceFile(
        file,
        fs.readFileSync(file, "utf8"),
        ts.ScriptTarget.Latest,
        true,
      );
      for (const node of source.statements) {
        if (
          entry.kind === "function" &&
          ts.isFunctionDeclaration(node) &&
          node.name?.text === entry.name
        )
          actual = digest(node.body);
        if (entry.kind === "class" && ts.isClassDeclaration(node) && node.name?.text === entry.name)
          actual = digest([...node.members]);
        if (entry.kind === "variable" && ts.isVariableStatement(node))
          for (const declaration of node.declarationList.declarations)
            if (declaration.name.getText(source) === entry.name)
              actual = digest(declaration.initializer);
      }
    }
    const expected =
      entry.original === "src/lib/orders-store.ts" &&
      Object.hasOwn(reviewedOrderChanges, entry.name)
        ? reviewedOrderChanges[entry.name]
        : entry.original === "src/lib/notifications-store.ts" && entry.name === "useNotifications"
          // The dashboard bell now shares this hook. Scope visible alerts to the active user.
          ? "011ab1d2d04e6aa048647bbd237ab12ad105c8eecf7f58e844ac0abe21714d4d"
          : entry.hash;
    assert.equal(actual, expected, `${entry.original}: ${entry.name} runtime behavior changed`);
  }
});

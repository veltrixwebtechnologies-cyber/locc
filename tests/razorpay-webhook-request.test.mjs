import test from "node:test";
import assert from "node:assert/strict";
import { sourceLoader } from "./load-source.mjs";

const load = sourceLoader(process.cwd(), {
  "./razorpay-webhook.functions": "export const MAX_RAZORPAY_WEBHOOK_BYTES = 1024 * 1024;",
});
const { readBoundedWebhookBody } = await load("src/lib/razorpay-webhook-request.server.ts");

test("webhook body reader accepts raw payload and rejects large streamed bodies", async () => {
  const raw = '{"event":"payment.captured"}';
  assert.equal(await readBoundedWebhookBody(new Request("https://example.test", {
    method: "POST", body: raw,
  })), raw);

  const oversized = new Request("https://example.test", {
    method: "POST",
    body: new ReadableStream({
      start(controller) {
        controller.enqueue(new Uint8Array(1024 * 1024));
        controller.enqueue(new Uint8Array([1]));
        controller.close();
      },
    }),
    duplex: "half",
  });
  await assert.rejects(readBoundedWebhookBody(oversized), /too large/);
});

import { MAX_RAZORPAY_WEBHOOK_BYTES } from "./razorpay-webhook.functions";

export async function readBoundedWebhookBody(request: Request): Promise<string> {
  const length = Number(request.headers.get("content-length"));
  if (Number.isFinite(length) && length > MAX_RAZORPAY_WEBHOOK_BYTES) {
    throw new Error("Webhook body too large");
  }
  const reader = request.body?.getReader();
  if (!reader) throw new Error("Missing webhook body");
  const chunks: Uint8Array[] = [];
  let size = 0;
  while (true) {
    const { done, value } = await reader.read();
    if (done) break;
    size += value.byteLength;
    if (size > MAX_RAZORPAY_WEBHOOK_BYTES) {
      await reader.cancel();
      throw new Error("Webhook body too large");
    }
    chunks.push(value);
  }
  return new TextDecoder("utf-8", { fatal: true }).decode(Buffer.concat(chunks));
}

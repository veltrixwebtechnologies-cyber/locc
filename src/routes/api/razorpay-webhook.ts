import { createFileRoute } from "@tanstack/react-router";
import { processRazorpayWebhookFn } from "@/lib/razorpay-webhook.functions";
import { readBoundedWebhookBody } from "@/lib/razorpay-webhook-request.server";

export const Route = createFileRoute("/api/razorpay-webhook")({
  server: {
    handlers: {
      POST: async ({ request }) => {
        try {
          const rawBody = await readBoundedWebhookBody(request);
          const signature = request.headers.get("x-razorpay-signature") || "";

          const result = await processRazorpayWebhookFn({
            data: {
              rawBody,
              signature,
            },
          });

          return Response.json(result, { status: 200 });
        } catch (err) {
          console.error("[api/razorpay-webhook] Error handling webhook:", err);
          return Response.json(
            { error: "Webhook rejected" },
            { status: 400 },
          );
        }
      },
    },
  },
});

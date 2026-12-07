import { createFileRoute } from "@tanstack/react-router";
import { BroadcastFeed } from "@/components/community/broadcast-feed";
export const Route = createFileRoute("/community")({ component: BroadcastFeed });

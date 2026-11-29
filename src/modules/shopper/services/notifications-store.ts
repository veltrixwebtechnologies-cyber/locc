import type { AppNotification } from "@/shared/core/notifications";
export type { AppNotification } from "@/shared/core/notifications";
import { useEffect, useState } from "react";
import { supabase } from "@/integrations/supabase/client";

export function useNotifications(userId: string | null) {
  const [notifications, setNotifications] = useState<AppNotification[]>([]);
  const [loadedUserId, setLoadedUserId] = useState<string | null>(null);
  const [loading, setLoading] = useState(Boolean(userId));

  useEffect(() => {
    setNotifications([]);
    setLoadedUserId(null);
    if (!userId) {
      setLoading(false);
      return;
    }

    let alive = true;
    const load = async () => {
      setLoading(true);
      const { data, error } = await (supabase as any)
        .from("notifications")
        .select("id,title,body,kind,link,read_at,created_at")
        .eq("recipient_user_id", userId)
        .eq("audience", "customer")
        .order("created_at", { ascending: false })
        .limit(50);
      if (alive) {
        if (!error) setNotifications(data ?? []);
        setLoadedUserId(userId);
        setLoading(false);
      }
    };

    void load();
    const channel = supabase
      .channel(`customer-notifications-${userId}`)
      .on(
        "postgres_changes",
        {
          event: "INSERT",
          schema: "public",
          table: "notifications",
          filter: `recipient_user_id=eq.${userId}`,
        },
        (payload: any) => {
          if (!alive || payload.new?.audience !== "customer") return;
          setNotifications((current) => [payload.new, ...current].slice(0, 50));
        },
      )
      .subscribe();

    return () => {
      alive = false;
      supabase.removeChannel(channel);
    };
  }, [userId]);

  const markRead = async (notificationId: string) => {
    if (!userId || loadedUserId !== userId) return false;
    setNotifications((current) =>
      current.map((item) =>
        item.id === notificationId ? { ...item, read_at: new Date().toISOString() } : item,
      ),
    );
    const { error } = await (supabase as any)
      .from("notifications")
      .update({ read_at: new Date().toISOString() })
      .eq("id", notificationId)
      .eq("recipient_user_id", userId)
      .is("read_at", null);
    return !error;
  };

  const visibleNotifications = loadedUserId === userId ? notifications : [];
  return {
    notifications: visibleNotifications,
    loading: Boolean(userId) && (loadedUserId !== userId || loading),
    unreadCount: visibleNotifications.filter((item) => !item.read_at).length,
    markRead,
  };
}

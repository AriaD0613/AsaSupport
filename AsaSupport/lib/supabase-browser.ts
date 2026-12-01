"use client";

import { createClient, SupabaseClient, RealtimeChannel } from "@supabase/supabase-js";

let browserClient: SupabaseClient | null = null;
let liveChannel: RealtimeChannel | null = null;

export function getSupabaseBrowser(): SupabaseClient | null {
  if (typeof window === "undefined") return null;
  if (browserClient) return browserClient;

  const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const anonKey = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY;
  if (!url || !anonKey) return null;

  browserClient = createClient(url, anonKey, {
    auth: { persistSession: false },
  });
  return browserClient;
}

export function subscribeLiveUpdates(
  onRefresh: () => void,
  onStatusChange?: (connected: boolean) => void
): () => void {
  const client = getSupabaseBrowser();
  if (!client) {
    onStatusChange?.(false);
    return () => {};
  }

  const channel = client
    .channel("asasupport-live-sync", {
      config: { broadcast: { self: false } },
    })
    .on("broadcast", { event: "refresh" }, () => {
      onRefresh();
    })
    .subscribe((status) => {
      onStatusChange?.(status === "SUBSCRIBED");
    });

  liveChannel = channel;

  return () => {
    client.removeChannel(channel);
    if (liveChannel === channel) liveChannel = null;
  };
}

export async function broadcastLiveUpdate() {
  try {
    if (liveChannel) {
      await liveChannel.send({
        type: "broadcast",
        event: "refresh",
        payload: { ts: Date.now() },
      });
      return;
    }
    const client = getSupabaseBrowser();
    if (!client) return;
    const temp = client.channel("asasupport-live-sync");
    temp.subscribe(async (status) => {
      if (status === "SUBSCRIBED") {
        await temp.send({
          type: "broadcast",
          event: "refresh",
          payload: { ts: Date.now() },
        });
        client.removeChannel(temp);
      }
    });
  } catch {
    // خطای شبکه در broadcast نباید عملیات کاربر را مختل کند
  }
}

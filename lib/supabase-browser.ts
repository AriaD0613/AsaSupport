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
    auth: { persistSession: false, autoRefreshToken: false },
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

  let debounceTimer: ReturnType<typeof setTimeout> | null = null;
  let disposed = false;

  const channelName = "asasupport-live-sync";
  const channel = client
    .channel(channelName, {
      config: { broadcast: { self: false } },
    })
    .on("broadcast", { event: "refresh" }, () => {
      if (disposed) return;
      if (debounceTimer) clearTimeout(debounceTimer);
      debounceTimer = setTimeout(() => {
        if (!disposed) onRefresh();
      }, 650);
    })
    .subscribe((status) => {
      if (disposed) return;
      onStatusChange?.(status === "SUBSCRIBED");
    });

  liveChannel = channel;

  return () => {
    disposed = true;
    if (debounceTimer) clearTimeout(debounceTimer);
    if (liveChannel === channel) liveChannel = null;
    try {
      client.removeChannel(channel);
    } catch {}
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
    }
  } catch {
    // خطای شبکه در broadcast نباید عملیات کاربر را مختل کند
  }
}

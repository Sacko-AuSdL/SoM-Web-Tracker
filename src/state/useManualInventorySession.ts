import { useCallback, useEffect, useRef, useState } from "react";
import type { InventoryId } from "../data/inventoryDefinitions";
import { INVENTORY_SESSION_CHANNEL, ManualInventorySession } from "./manualInventorySession";

export function useManualInventorySession(scope = "standalone") {
  const [items, setItems] = useState<ReadonlySet<InventoryId>>(() => new Set());
  const session = useRef<ManualInventorySession | null>(null);
  useEffect(() => {
    let channel: BroadcastChannel | null = null;
    try { if (typeof BroadcastChannel !== "undefined") channel = new BroadcastChannel(scope === "standalone" ? INVENTORY_SESSION_CHANNEL : `${INVENTORY_SESSION_CHANNEL}:${scope}`); } catch { /* Isolated/older browsers keep local-only marks. */ }
    const active = new ManualInventorySession(channel);
    session.current = active;
    const unsubscribe = active.subscribe(setItems); active.start();
    return () => { unsubscribe(); active.close(); session.current = null; };
  }, [scope]);
  const toggle = useCallback((id: InventoryId) => session.current?.toggle(id), []);
  const clear = useCallback(() => session.current?.clear(), []);
  return [items, toggle, clear] as const;
}

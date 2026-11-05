import { AP_REWARDS } from "../data/apLocations";
import { LOCATION_DEFINITIONS } from "../data/locationDefinitions";
import type { LocationDiagnostic } from "../domain/tracker";
import type { LocationPollResult } from "./LocationAutotracker";
import type { SniClient } from "./SniClient";

export function aggregateApRewards(ids: readonly number[], rewards: Readonly<Record<number, boolean | null>>): boolean | null {
  if (!ids.length || ids.some(id => rewards[id] == null)) return null;
  return ids.every(id => rewards[id] === true);
}

export class ApLocationAutotracker {
  constructor(private readonly client: Pick<SniClient, "readMemory">) {}
  async poll(): Promise<LocationPollResult> {
    let flags: Uint8Array | null = null, error: string | null = null;
    try {
      flags = await this.client.readMemory(0xf5cf00, 0x100);
      if (flags.length !== 0x100) throw new Error("Incomplete AP location flag read");
    } catch (reason) { flags = null; error = reason instanceof Error ? reason.message : String(reason); }
    const checks: LocationPollResult["checks"] = {}, diagnostics: Record<string, LocationDiagnostic> = {};
    const rewards = Object.fromEntries(AP_REWARDS.map(r => [r.id, flags ? flags[r.flag] >= r.threshold : null]));
    for (const location of LOCATION_DEFINITIONS) {
      const bindings = AP_REWARDS.filter(r => location.events.some(e => e.eventNumber === r.event));
      checks[location.id] = aggregateApRewards(bindings.map(r => r.id), rewards);
      diagnostics[location.id] = { id: location.id, apRewardIds: bindings.map(r => r.id),
        error: bindings.length ? error : "Not part of the supported AP location table",
        events: bindings.filter((r,i) => bindings.findIndex(b => b.event === r.event) === i).map(r => ({ eventNumber: r.event, eventPointerTable: null, eventPointer: null,
          strategy: { kind: "flag", flagAddress: 0x7ecf00 + r.flag, flagOffset: r.flag, completedValue: r.threshold },
          complete: rewards[r.id], flagValue: flags?.[r.flag] ?? null, currentEventPointer: null, error })) };
    }
    return { checks, diagnostics };
  }
}

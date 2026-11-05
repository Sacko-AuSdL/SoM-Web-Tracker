import type { RomProfile } from "../autotracking/apRom";
import { emptyWorldState, loadWorldState, WORLD_STORAGE_KEY } from "./worldState";

export function emptyProfileWorldState(scope: string) {
  const world = emptyWorldState();
  if (scope !== "standalone") {
    // No resolved AP configuration ABI is available. Do not invent a starting
    // Boy, a role assignment, or an eight-seed MTR requirement.
    world.settings.startingCharacter = "unresolved";
    world.settings.roleMode = "random";
    world.settings.reviveSeedCount = null;
  }
  return world;
}

export function loadProfileWorldState(storage: Storage, scope: string) {
  return scope !== "standalone" && storage.getItem(WORLD_STORAGE_KEY) === null
    ? emptyProfileWorldState(scope) : loadWorldState(storage);
}

export function trackingScope(profile?: RomProfile): string {
  if (!profile || profile.kind === "standalone") return "standalone";
  return profile.identity ? `ap:${encodeURIComponent(profile.identity)}` : "unverified";
}

// All legacy fallback keys are namespaced too: AP must never migrate solo marks.
export function scopedStorage(storage: Storage, scope: string): Storage {
  if (scope === "standalone") return storage;
  const key = (name: string) => `${name}:${scope}`;
  return {
    get length() { return storage.length; },
    key: index => storage.key(index),
    getItem: name => storage.getItem(key(name)),
    setItem: (name, value) => storage.setItem(key(name), value),
    removeItem: name => storage.removeItem(key(name)),
    clear() { throw new Error("Use the tracker reset actions to clear this seed"); },
  };
}

export function scopedKey(key: string, scope: string): string {
  return scope === "standalone" ? key : `${key}:${scope}`;
}

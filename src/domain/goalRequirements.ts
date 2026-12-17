import type { RamState } from "../state/trackerState";
import type { WorldSettings, WorldState } from "../state/worldState";
import type { InventoryId } from "../data/inventoryDefinitions";
import { MANA_SEED_MIN, MANA_SEED_MAX, revivalRequiredCount } from "./revival";

export const FORGE_WEAPONS = ["gloves", "sword", "axe", "spear", "whip", "bow", "boomerang", "javelin"] as const;
export type ForgeWeapon = typeof FORGE_WEAPONS[number];
export const MANDATORY_SEEDS = ["water", "earth", "wind", "fire", "light", "dark", "moon", "tree"] as const;
export type MandatorySeed = typeof MANDATORY_SEEDS[number];
export type WeaponMaster = { mode: "any" | "random" | "specific"; weapon: ForgeWeapon };
export type MandatoryRequirements = { mode: "none" | "random" | "specific"; count: number | null; seeds: MandatorySeed[] };

export function weaponTarget(world: WorldState): ForgeWeapon | null {
  const config = world.settings.weaponMaster;
  if (config?.mode === "specific") return config.weapon;
  return config?.mode === "random" ? world.manualWeaponTarget ?? null : null;
}

export function mandatoryProgress(world: WorldState, ram: RamState, manual: ReadonlySet<InventoryId>) {
  const config = world.settings.mandatorySeeds;
  const total = revivalRequiredCount(world);
  const acquired = (seed: MandatorySeed) => ram.inventory[`seed-${seed}`] === true || manual.has(`seed-${seed}`);
  const seeds = config?.mode === "specific" ? config.seeds : config?.mode === "random" ? world.manualMandatorySeeds ?? [] : [];
  const count = config?.mode === "specific" ? seeds.length : config?.mode === "random" ? config.count ?? world.manualMandatoryCount ?? null : 0;
  const missing = seeds.filter(seed => !acquired(seed));
  const collected = MANDATORY_SEEDS.filter(acquired).length;
  const resolved = !(config?.mode === "specific" && count === 0) && count !== null && seeds.length === count && (total === null || count <= total);
  return { seeds, count, missing, collected, resolved, satisfied: resolved && !missing.length && total !== null && collected >= total };
}

export function revivalSettingsError(settings: Pick<WorldSettings, "reviveSeedCount" | "reviveSeedRange" | "mandatorySeeds">): string | null {
  const mandatory = settings.mandatorySeeds;
  if (!mandatory || mandatory.mode === "none") return null;
  const count = mandatory.mode === "specific" ? mandatory.seeds.length : mandatory.count;
  if (count === null) return null;
  if (count === 0) return "Choose at least one mandatory seed, or select None.";
  const minimum = settings.reviveSeedCount ?? settings.reviveSeedRange?.min ?? MANA_SEED_MIN;
  return count > minimum ? `The ${count} mandatory seeds exceed the minimum required total of ${minimum}.` : null;
}

export function allowedMandatoryCounts(world: WorldState): number[] {
  const max = revivalRequiredCount(world) ?? world.settings.reviveSeedRange?.max ?? MANA_SEED_MAX;
  return Array.from({ length: max }, (_, index) => index + 1);
}

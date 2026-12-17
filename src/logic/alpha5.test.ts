import { effectiveStartingLocation } from "./travel";
import { expect, it } from "vitest";
import { createLogicContext, evaluateCheck, evaluateOrbGate } from "./reachability";
import { parseRandomizerSettings, applyRandomizerSettings } from "../adapters/randomizerSettings";
import { emptyWorldState } from "../state/worldState";
import { emptyRamState, emptyManualState } from "../state/trackerState";

it("keeps Random unknown until resolved and then follows each physical starting frontier", () => {
  const parsed = parseRandomizerSettings("opStartingLocation=random opFlammieDrumInLogic=yes cannonTravelRandomization=shuffle");
  expect(parsed.diagnostics).toEqual([]);
  const world = applyRandomizerSettings(emptyWorldState(), parsed);
  const ram = emptyRamState(), manual = emptyManualState();
  const context = () => createLogicContext(ram, new Set(), world);
  expect(effectiveStartingLocation(world.settings)).toBeNull();
  expect(evaluateCheck("potos-chest", context(), manual).access).toBe("unknown");
  for (const [start, region] of [["default", "potos"], ["kakkara", "kakkara"], ["iceCountry", "iceCountry"], ["southtown", "empire"]] as const) {
    world.settings.resolvedStartingLocation = start;
    expect(context().travel?.[region]).toBe("reachable");
    expect(Object.values(context().travel ?? {}).filter(value => value === "reachable")).toHaveLength(1);
  }
  world.settings.drumLogic = "normal";
  expect(effectiveStartingLocation(world.settings)).toBe("default");
});

it("recruitment changes spell access using the acquired slot's assigned role", () => {
  const world = emptyWorldState(), ram = emptyRamState();
  world.settings.roleModeBySlot.girl = "random";
  world.orbs.uf_orb = {kind: "element", element: "undine"};
  ram.inventory["element-undine"] = true;
  ram.inventory.girl = false;
  const gate = () => evaluateOrbGate(createLogicContext(ram, new Set(), world), "uf_orb");
  expect(gate()).toBe("blocked");
  ram.inventory.girl = true;
  expect(gate()).toBe("unknown");
  world.roles.girl = "sprite";
  expect(gate()).toBe("passable");
  ram.inventory.girl = false;
  expect(gate()).toBe("blocked");
});

it("imports full Orb Shuffle without assigning rewards and keeps Weapon Master Fortress prizes accessible", () => {
  const parsed = parseRandomizerSettings("opGoal=weaponMaster opWeaponOrbShuffle=full");
  expect(parsed.diagnostics).toEqual([]);
  expect(parsed.settings?.weaponOrbShuffle).toBe("full");
  const world = applyRandomizerSettings(emptyWorldState(), parsed), ram = emptyRamState();
  const context = createLogicContext(ram, new Set(["flammie-drum", "weapon-whip", "weapon-sword"]), world);
  expect(evaluateCheck("mana-fortress-boss-2-dread-slime", context, emptyManualState())).toMatchObject({visible: true, access: "reachable", complete: false});
});

// @vitest-environment jsdom
import { act, cleanup, fireEvent, render, screen, within } from "@testing-library/react";
import { afterEach, beforeEach, expect, it, vi } from "vitest";
import type { AutotrackerSnapshot } from "./autotracking/Autotracker";
import { emptyRamState, MANUAL_STORAGE_KEY, saveManualState } from "./state/trackerState";
import { emptyWorldState, loadWorldState, saveWorldState, WORLD_STORAGE_KEY } from "./state/worldState";
import { loadUiPreferences, saveUiPreferences, loadPopoutInventoryMode } from "./state/uiPreferences";
import { applyRandomizerSettings, parseRandomizerSettings } from "./adapters/randomizerSettings";
import { LIVE_SETTINGS } from "./testFixtures/liveSettings";
import App from "./App";
import { scopedStorage, trackingScope } from "./state/trackingScope";

const feed = vi.hoisted(() => ({ snapshot: null as AutotrackerSnapshot | null, listener: null as ((state: AutotrackerSnapshot) => void) | null }));
vi.mock("./autotracking/Autotracker", () => ({ Autotracker: class {
  getSnapshot() { return feed.snapshot!; }
  subscribe(listener: (snapshot: AutotrackerSnapshot) => void) { feed.listener = listener; return () => { feed.listener = null; }; }
  start() {} stop() {} selectDevice = vi.fn();
} }));
beforeEach(() => {
  window.localStorage.clear(); window.history.replaceState(null, "", "/SoM-Web-Tracker/");
  vi.stubGlobal("BroadcastChannel", undefined);
  vi.stubGlobal("ResizeObserver", class {
    constructor(private callback: ResizeObserverCallback) {}
    observe() { this.callback([{ contentRect: { width: 900, height: 700 } } as ResizeObserverEntry], this as unknown as ResizeObserver); }
    disconnect() {}
  });
  const ram = emptyRamState(); ram.inventory.girl = true; ram.inventory["weapon-orbs-spear"] = 3;
  feed.snapshot = { sni: { phase: "attached", endpoint: "ws://localhost:23074", devices: ["mock"], attachedDevice: "mock", serverInfo: [], error: null },
    gameDetected: true, game: { detected: true, currentMap: 1, nmiFirstByte: 0, characterFlags: [0,0,0], partyMask: 2 }, ram,
    locations: {}, inventory: {}, orbs: {}, subsystemErrors: { locations: null, inventory: null, orbs: null }, error: null, lastPollAt: null };
  saveWorldState(window.localStorage, applyRandomizerSettings(emptyWorldState(), parseRandomizerSettings(LIVE_SETTINGS)));
});
afterEach(() => { cleanup(); vi.unstubAllGlobals(); vi.restoreAllMocks(); window.history.replaceState(null, "", "/"); });
const url = (view: string) => window.history.replaceState(null, "", `/SoM-Web-Tracker/?view=${view}`);
const broadcast = () => screen.getByRole("button", { name: "Broadcast presentation" });
it("manual selector exposes all four starts and immediately recalculates the effective start", () => {
  render(<App />); fireEvent.click(screen.getByRole("button",{name:"Settings"}));
  fireEvent.change(screen.getByLabelText("Flammie Drum"),{target:{value:"random"}});
  for(const [value,label] of [["default","Default"],["kakkara","Kakkara"],["iceCountry","Ice Country"],["southtown","Southtown"]]) {
    fireEvent.change(screen.getByLabelText("Starting Location"),{target:{value}});
    expect(loadWorldState(localStorage).settings.startingLocation).toBe(value);
    expect(screen.getByText(new RegExp(`Effective start: ${label}`))).toBeDefined();
  }
  fireEvent.change(screen.getByLabelText("Flammie Drum"),{target:{value:"normal"}});
  expect(screen.getByText(/Effective start: Default/)).toBeDefined();
});

const apProfile = (seed = "AP seed", player = "Player") => ({kind:"ap" as const,seed,player,identity:JSON.stringify(["Secret of Mana",seed,player])});
it.each(["normal","broadcast","inventory-popout"])("AP local tracking preserves %s view, N/C/S, status and independent inventory interactions", view => {
  if(view!=="normal") url(view);
  feed.snapshot!.romProfile=apProfile(); feed.snapshot!.ram.logicProfile="ap-local";
  render(<App />);
  expect(screen.getByText(/AP ROM detected/).textContent).toContain("local tracking");
  expect(!!screen.queryByRole("region",{name:"World map"})).toBe(view!=="inventory-popout");
  for(const name of ["Compact","Square","Normal"]) fireEvent.click(screen.getByRole("button",{name:`${name} inventory`}));
  fireEvent.click(screen.getByRole("button",{name:"Undine: Grand Palace hint unknown"}));
  expect(loadWorldState(scopedStorage(localStorage,trackingScope(feed.snapshot!.romProfile))).gpHints["element-undine"]).toBe("required");
  expect(loadWorldState(localStorage).gpHints["element-undine"]).toBeUndefined();
});
it("switching AP seed/player identities isolates edits and restores the original profile on return/reload", () => {
  const original=apProfile(); feed.snapshot!.romProfile=original;
  const first=render(<App />);
  fireEvent.click(screen.getByRole("button",{name:"Undine: Grand Palace hint unknown"}));
  for(const profile of [apProfile("different seed"),apProfile("AP seed","Other Player")]) {
    act(()=>feed.listener?.({...feed.snapshot!,romProfile:profile}));
    expect(screen.getByRole("button",{name:"Undine: Grand Palace hint unknown"})).toBeDefined();
  }
  act(()=>feed.listener?.({...feed.snapshot!,romProfile:original}));
  expect(screen.getByRole("button",{name:"Undine: required for Grand Palace"})).toBeDefined();
  first.unmount(); render(<App />);
  expect(screen.getByRole("button",{name:"Undine: required for Grand Palace"})).toBeDefined();
});
it.each(["Reset Crystal Orbs","Reset Manual Tracking","New Seed Reset"])("AP %s affects only its own seed/player profile", name => {
  feed.snapshot!.romProfile=apProfile(); feed.snapshot!.ram.logicProfile="ap-local";
  const soloBefore=localStorage.getItem(WORLD_STORAGE_KEY);
  const storage=scopedStorage(localStorage,trackingScope(feed.snapshot!.romProfile));
  const world=emptyWorldState(); world.gpHints["element-undine"]="required"; world.manualReviveSeedCount=5;
  saveWorldState(storage,world); saveManualState(storage,{version:1,manualCompletedChecks:["potos-chest"]});
  render(<App />);
  fireEvent.click(screen.getByRole("button",{name:"Settings"}));
  fireEvent.click(screen.getByRole("button",{name}));
  fireEvent.click(within(screen.getByRole("alertdialog")).getByRole("button",{name:"Confirm reset"}));
  expect(localStorage.getItem(WORLD_STORAGE_KEY)).toBe(soloBefore);
  const after=loadWorldState(storage);
  expect(after.gpHints).toEqual(name==="Reset Manual Tracking" ? world.gpHints : {});
  expect(after.manualReviveSeedCount).toBe(name==="New Seed Reset" ? null : 5);
  if(name==="New Seed Reset") expect(after.settings.reviveSeedCount).toBeNull();
});
it("uses matching AP identities for manual-session channels while preserving the standalone channel", () => {
  const names:string[]=[];
  vi.stubGlobal("BroadcastChannel",class { onmessage=null; constructor(name:string){names.push(name);} postMessage(){} close(){} });
  const mounted=render(<App />);
  act(()=>feed.listener?.({...feed.snapshot!,romProfile:apProfile()}));
  act(()=>feed.listener?.({...feed.snapshot!,romProfile:apProfile("other")}));
  expect(names[0]).toBe("som-web-tracker:manual-inventory:v1");
  expect(names[1]).toBe(`som-web-tracker:manual-inventory:v1:${trackingScope(apProfile())}`);
  expect(new Set(names).size).toBe(3);
  mounted.unmount();
});

it("normal full application retains map, inventory, checks, help, settings, GP and MTR controls", () => {
  render(<App />);
  expect(screen.getByRole("banner")).toBeDefined(); expect(screen.getByRole("region", { name: "World map" })).toBeDefined();
  expect(document.querySelectorAll(".item-card")).toHaveLength(32);
  expect(screen.getByRole("combobox", { name: "Required Mana Seeds" })).toBeDefined();
  expect(screen.getByLabelText("Map help").closest("details")?.hasAttribute("open")).toBe(false);
  expect(screen.getByRole("button", { name: "Open Inventory Window" })).toBeDefined();
  expect(broadcast().getAttribute("aria-pressed")).toBe("false");
  expect(screen.queryByRole("button", { name: "Broadcast inventory" })).toBeNull();
});
it("broadcast URL keeps the entire tracker and existing inventory layout", () => {
  saveUiPreferences(window.localStorage, { version: 1, inventoryMode: "square", dungeonMode: "hidden" });
  url("broadcast"); render(<App />);
  expect(document.querySelector(".presentation-broadcast.inventory-square")).not.toBeNull();
  expect(screen.getByRole("banner")).toBeDefined(); expect(screen.getByRole("contentinfo")).toBeDefined();
  expect(screen.getByRole("region", { name: "World map" })).toBeDefined();
  expect(screen.getByRole("button", { name: /^Moon Palace Orb:/ })).toBeDefined();
  expect(screen.getByRole("button", { name: "Settings" })).toBeDefined();
  expect(screen.getByRole("button", { name: "Dryad: Grand Palace hint unknown" })).toBeDefined();
});
it("N/C/S switching in Broadcast changes only inventory, and Escape preserves the chosen layout", () => {
  url("broadcast"); render(<App />);
  for (const [label, mode] of [["Compact", "compact"], ["Normal", "normal"], ["Square", "square"]]) {
    fireEvent.click(screen.getByRole("button", { name: `${label} inventory` }));
    expect(loadUiPreferences(window.localStorage)).toMatchObject({ inventoryMode: mode, presentation: "broadcast" });
    expect(window.location.search).toBe("?view=broadcast");
    expect(screen.getByRole("region", { name: "World map" })).toBeDefined();
  }
  fireEvent.keyDown(window, { key: "Escape" });
  expect(loadUiPreferences(window.localStorage)).toMatchObject({ inventoryMode: "square", presentation: "normal" });
  expect(window.location.search).toBe("");
});
it("retains settings interactions in Broadcast and does not exit it when Escape closes a panel", () => {
  render(<App />); fireEvent.click(broadcast()); fireEvent.click(screen.getByRole("button", { name: "Settings" }));
  fireEvent.keyDown(window, { key: "Escape" });
  expect(screen.queryByRole("dialog", { name: "Settings" })).toBeNull();
  expect(broadcast().getAttribute("aria-pressed")).toBe("true");
  fireEvent.click(broadcast()); expect(broadcast().getAttribute("aria-pressed")).toBe("false");
});
it("persists presentation independently through reload and keeps role overlays", () => {
  const world = loadWorldState(window.localStorage); world.settings.roleModeBySlot.girl = "random"; saveWorldState(window.localStorage, world);
  const first = render(<App />); fireEvent.click(screen.getByRole("button", { name: "Square inventory" })); fireEvent.click(broadcast()); first.unmount();
  render(<App />); expect(document.querySelector(".presentation-broadcast.inventory-square")).not.toBeNull();
  expect(screen.getByRole("button", { name: /Girl slot: present/ }).querySelector('[data-role="unknown"]')).not.toBeNull();
});
it("opens a dedicated same-origin window from Broadcast without changing its presentation or layout", () => {
  const open = vi.spyOn(window, "open").mockReturnValue({} as Window);
  url("broadcast"); render(<App />); fireEvent.click(screen.getByRole("button", { name: "Compact inventory" }));
  fireEvent.click(screen.getByRole("button", { name: "Open Inventory Window" }));
  const opened = new URL(open.mock.calls[0][0] as string);
  expect(opened.pathname).toBe("/SoM-Web-Tracker/"); expect(opened.searchParams.get("view")).toBe("inventory-popout");
  expect(opened.searchParams.get("layout")).toBe("compact"); expect(open.mock.calls[0][2]).toContain("popup,width=");
  expect(broadcast().getAttribute("aria-pressed")).toBe("true");
});
it("provides a direct link if the browser blocks window.open", () => {
  vi.spyOn(window, "open").mockReturnValue(null); render(<App />);
  fireEvent.click(screen.getByRole("button", { name: "Open Inventory Window" }));
  expect(screen.getByRole("link", { name: "Open Inventory Window" }).getAttribute("href")).toContain("view=inventory-popout");
});
it("direct pop-out reuses inventory, GP and MTR without app header, map, settings or Broadcast controls", () => {
  url("inventory-popout"); render(<App />);
  expect(document.querySelector(".inventory-popout")).not.toBeNull();
  expect(screen.queryByRole("banner")).toBeNull(); expect(screen.queryByRole("region", { name: "World map" })).toBeNull();
  expect(screen.queryByRole("button", { name: "Settings" })).toBeNull(); expect(screen.queryByRole("button", { name: "Broadcast presentation" })).toBeNull();
  expect(screen.getByRole("button", { name: "Close inventory window" })).toBeDefined();
  expect(screen.getByRole("combobox", { name: "Required Mana Seeds" })).toBeDefined();
  expect(document.querySelectorAll(".item-card")).toHaveLength(32);
  expect(screen.getByText("SNI Connected · Game Detected")).toBeDefined();
});
it("switches and reloads pop-out N/C/S without changing the main window's preferences", () => {
  const main = { version: 1 as const, inventoryMode: "square" as const, dungeonMode: "hidden" as const, presentation: "broadcast" as const };
  saveUiPreferences(window.localStorage, main); url("inventory-popout"); const first = render(<App />);
  for (const mode of ["Normal", "Square", "Compact"]) fireEvent.click(screen.getByRole("button", { name: `${mode} inventory` }));
  expect(loadPopoutInventoryMode(window.localStorage)).toBe("compact"); expect(loadUiPreferences(window.localStorage)).toEqual(main);
  first.unmount(); render(<App />); expect(document.querySelector(".inventory-popout.inventory-compact")).not.toBeNull();
});
it("closes script-opened pop-outs and explains the browser restriction for direct tabs", () => {
  const close = vi.spyOn(window, "close").mockImplementation(() => {}); url("inventory-popout"); render(<App />);
  fireEvent.click(screen.getByRole("button", { name: "Close inventory window" })); expect(close).toHaveBeenCalled();
  expect(screen.getByText(/If this tab was opened directly/)).toBeDefined();
});
it("updates live SNI inventory in the pop-out and keeps manual ownership separate from RAM", () => {
  url("inventory-popout"); render(<App />);
  act(() => { feed.snapshot = { ...feed.snapshot!, ram: { ...feed.snapshot!.ram, inventory: { ...feed.snapshot!.ram.inventory, "weapon-spear": true } } }; feed.listener!(feed.snapshot); });
  expect(screen.getByRole("button", { name: /Spear: acquired; Auto/ }).querySelector(".weapon-stage")?.textContent).toBe("3");
  fireEvent.click(screen.getByRole("button", { name: /Axe: not acquired/ }));
  expect(screen.getByRole("button", { name: /Axe: acquired; Manual/ })).toBeDefined();
  expect(feed.snapshot!.ram.inventory["weapon-axe"]).toBeNull();
  act(() => { feed.snapshot = { ...feed.snapshot!, ram: { ...feed.snapshot!.ram, inventory: { ...feed.snapshot!.ram.inventory, "weapon-spear": false } } }; feed.listener!(feed.snapshot); });
  expect(screen.getByRole("button", { name: /Spear: not acquired/ })).toBeDefined();
});
it("receives saved GP/MTR knowledge and manual checks through storage events using existing validators", () => {
  url("inventory-popout"); render(<App />);
  const world = loadWorldState(window.localStorage); world.gpHints["element-undine"] = "not-required"; world.manualReviveSeedCount = 6;
  saveWorldState(window.localStorage, world); fireEvent(window, new StorageEvent("storage", { key: WORLD_STORAGE_KEY, storageArea: window.localStorage }));
  expect(screen.getByRole("button", { name: "Undine: not required for Grand Palace" })).toBeDefined();
  expect(screen.getByRole("status", { name: "Seeds required: 0 / 6" })).toBeDefined();
  saveManualState(window.localStorage, { version: 1, manualCompletedChecks: ["potos-chest"] });
  fireEvent(window, new StorageEvent("storage", { key: MANUAL_STORAGE_KEY, storageArea: window.localStorage }));
  expect(feed.snapshot!.ram.checks["potos-chest"]).toBeNull();
});
it("uses canonical inventory ordering without changing native RAM bindings", () => {
  render(<App />);
  const names = (region: string) => [...screen.getByRole("region", { name: region }).querySelectorAll('.item-card')].map(e => e.getAttribute('aria-label')?.split(':')[0]);
  expect(names("Elements")).toEqual(["Undine","Gnome","Sylphid","Salamando","Shade","Lumina","Luna","Dryad"]);
  expect(names("Weapons")).toEqual(["Sword","Spear","Gloves","Boomerang","Bow","Axe","Whip","Javelin"]);
});
it("restores the Pandora Girl row from RAM after reload without completing its seven siblings", () => {
  feed.snapshot!.ram.checks["pandora-castle-girl"] = true;
  for (let reload = 0; reload < 2; reload++) {
    const app = render(<App />); fireEvent.click(screen.getByRole("button", { name: /^Pandora:/ }));
    expect(screen.getByRole("button", { name: "Pandora Castle Girl" }).classList.contains("complete")).toBe(true);
    expect(screen.getByRole("button", { name: /^Pandora:/ }).getAttribute("aria-label")).toContain("1 of 8 complete"); app.unmount();
  }
});
it("keeps the MTR range dropdown, acquired seed count and three scoped resets", () => {
  render(<App />); const select = screen.getByRole("combobox", { name: "Required Mana Seeds" }) as HTMLSelectElement;
  expect([...select.options].map(o => o.value)).toEqual(["", "5", "6", "7"]);
  for (const name of ["Water Seed", "Earth Seed", "Wind Seed"]) fireEvent.click(screen.getByRole("button", { name: new RegExp(`^${name}: not acquired`) }));
  expect(screen.getByRole("status", { name: "Seeds required: 3 / 5–7" })).toBeDefined();
  fireEvent.change(select, { target: { value: "6" } }); expect(screen.getByRole("status", { name: "Seeds required: 3 / 6" })).toBeDefined();
  fireEvent.change(select, { target: { value: "" } }); expect(screen.getByRole("status", { name: "Seeds required: 3 / 5–7" })).toBeDefined();
  fireEvent.click(screen.getByRole("button", { name: "Settings" }));
  for (const name of ["Reset Crystal Orbs","Reset Manual Tracking","New Seed Reset"]) expect(within(screen.getByRole("region", { name: "Reset tracking" })).getByRole("button", { name })).toBeDefined();
});

function alphaSettings(raw: string) {
  const parsed = parseRandomizerSettings(raw);
  expect(parsed.diagnostics).toEqual([]);
  saveWorldState(localStorage, applyRandomizerSettings(emptyWorldState(), parsed));
}
it("resolves a Random starting location in Settings and restores the chosen town after reload", () => {
  const open = () => fireEvent.click(screen.getByRole("button", { name: "Settings" }));
  const app = render(<App />); open();
  fireEvent.change(screen.getByLabelText("Randomizer Settings String"), {target: {value: "opStartingLocation=random opFlammieDrumInLogic=yes"}});
  fireEvent.click(screen.getByRole("button", {name: "Import / Apply"}));
  expect(screen.getByText(/Effective start: Unknown/)).toBeDefined();
  fireEvent.change(screen.getByLabelText("Actual Starting Location"), {target: {value: "southtown"}});
  app.unmount(); render(<App />); open();
  expect(screen.getByText(/Effective start: Southtown/)).toBeDefined();
});

it.each(["normal", "broadcast"])("Weapon Master and GP markers coexist in %s with independent ownership and forge progress", view => {
  if (view === "broadcast") url(view);
  alphaSettings("opGoal=weaponMaster opWeaponMasterMode=random crystalOrbWeaponBreaking=on");
  feed.snapshot!.ram.inventory["weapon-spear"] = true;
  feed.snapshot!.ram.inventory["weapon-rank-spear"] = 7;
  feed.snapshot!.ram.inventory["weapon-orbs-spear"] = 8;
  const app = render(<App />);
  const button = (name: string) => screen.getByRole("button", { name });
  expect(screen.getByText(/Target unknown/)).toBeDefined();
  fireEvent.click(button("Spear: Weapon Master target unmarked"));
  fireEvent.click(button("Spear: Grand Palace hint unknown"));
  expect(screen.getByText(/Watts rank 7\/8/)).toBeDefined();
  expect(button("Spear: Weapon Master target").getAttribute("aria-pressed")).toBe("true");
  expect(button("Spear: required for Grand Palace").getAttribute("aria-pressed")).toBe("true");
  expect(screen.getByRole("button", { name: /^Spear: acquired; Auto/ }).getAttribute("aria-pressed")).toBe("false");
  app.unmount(); render(<App />);
  fireEvent.click(button("Spear: Weapon Master target"));
  expect(screen.getByText(/Target unknown/)).toBeDefined();
  expect(button("Spear: required for Grand Palace")).toBeDefined();
});

it("marks the configured Weapon Master target and leaves Any Weapon without a target picker", () => {
  alphaSettings("opGoal=weaponMaster opWeaponMasterMode=specific opWeaponMasterWeapon=3");
  const app = render(<App />);
  const spear = screen.getByRole("button", {name: "Spear: Weapon Master target"});
  expect(spear.getAttribute("aria-disabled")).toBe("true");
  fireEvent.click(spear);
  expect(spear.getAttribute("aria-pressed")).toBe("true");
  app.unmount(); alphaSettings("opGoal=weaponMaster opWeaponMasterMode=any"); render(<App />);
  expect(screen.getByText(/Any weapon/)).toBeDefined();
  expect(screen.queryByRole("button", {name: /Weapon Master target/})).toBeNull();
});

it("tracks multiple Random mandatory seeds and a learned count independently from ownership", () => {
  alphaSettings("opGoal=mtr opNumSeeds=2 opMtrMandatoryMode=random opMtrMandatoryCount=random");
  const app = render(<App />);
  expect(screen.getByRole("status", {name: "Seeds mandatory: ? / ?"})).toBeDefined();
  fireEvent.change(screen.getByLabelText("Required Mandatory Mana Seeds"), {target:{value:"2"}});
  for (const seed of ["Water", "Tree"]) fireEvent.click(screen.getByRole("button",{name:`${seed} Seed: Mana Tree Revival mandatory unmarked`}));
  const progress = () => screen.getByRole("status", {name: /Seeds mandatory/});
  expect(progress().getAttribute("title")).toContain("Missing known seeds: water, tree");
  expect(progress().getAttribute("aria-label")).toBe("Seeds mandatory: 0 / 2");
  app.unmount(); render(<App />);
  expect(progress().getAttribute("title")).toContain("Discovered 2 of 2");
  for (const seed of ["Water", "Tree"]) fireEvent.click(screen.getByRole("button",{name:new RegExp(`^${seed} Seed: not acquired`)}));
  expect(progress().getAttribute("aria-label")).toBe("Seeds mandatory: 2 / 2");
  expect(screen.getByRole("status", {name: "Seeds required: 2 / 2"}).getAttribute("title")).toContain("Collection requirements met");
  fireEvent.click(screen.getByRole("button",{name:"Settings"}));
  fireEvent.click(screen.getByRole("button",{name:"New Seed Reset"}));
  fireEvent.click(within(screen.getByRole("alertdialog")).getByRole("button",{name:"Confirm reset"}));
  expect(loadWorldState(localStorage).manualMandatorySeeds).toBeUndefined();
});

it("locks Specific mandatory seeds, and older MTR strings have no mandatory markers", () => {
  alphaSettings("opGoal=mtr opNumSeeds=3 opMtrMandatoryMode=specific opMtrRequireDryad=yes");
  const app = render(<App />);
  expect(screen.getByRole("button", {name:"Tree Seed: Mana Tree Revival mandatory"}).getAttribute("aria-disabled")).toBe("true");
  app.unmount(); alphaSettings("opGoal=mtr opNumSeeds=3"); render(<App />);
  expect(screen.queryByRole("button",{name:/Mana Tree Revival mandatory/})).toBeNull();
});

it.each(["normal", "broadcast"])("places compact required and mandatory counters after all eight seed icons in %s", view => {
  if (view === "broadcast") url(view);
  alphaSettings("opGoal=mtr opNumSeeds=6 opMtrMandatoryMode=random opMtrMandatoryCount=4");
  feed.snapshot!.ram.inventory["seed-water"] = true;
  render(<App />);
  const section = screen.getByRole("region", {name: "Mana seeds"});
  const water = within(section).getByRole("button", {name: "Water Seed: Mana Tree Revival mandatory unmarked"});
  const required = within(section).getByRole("status", {name: "Seeds required: 1 / 6"});
  expect(section.querySelectorAll(".item-card")).toHaveLength(8);
  expect(section.querySelector(".item-grid")?.previousElementSibling?.tagName).toBe("H3");
  expect(water.compareDocumentPosition(required) & Node.DOCUMENT_POSITION_FOLLOWING).toBeTruthy();
  expect(within(section).getByRole("status", {name: "Seeds mandatory: ? / 4"})).toBeDefined();
  fireEvent.click(water);
  expect(within(section).getByRole("status", {name: "Seeds mandatory: 1+ / 4"})).toBeDefined();
  expect(within(section).queryByRole("combobox", {name: "Required Mandatory Mana Seeds"})).toBeNull();
});

it("updates Revival settings immediately and preserves selections during invalid edits", () => {
  alphaSettings("opGoal=mtr");
  const app = render(<App />);
  fireEvent.click(screen.getByRole("button", {name: "Settings"}));
  const controls = within(screen.getByRole("region", {name: "Mana Tree Revival settings"}));
  const select = (label: string, value: string) => fireEvent.change(controls.getByLabelText(label), {target: {value}});
  const saved = () => loadWorldState(localStorage).settings;
  expect(controls.queryByRole("button", {name: /Apply/})).toBeNull();

  select("Required seed total", "random");
  select("Minimum seed total", "3");
  select("Maximum seed total", "6");
  select("Mandatory Mana Seeds", "random");
  expect(controls.getByRole("option", {name: "Random Count"})).toBeDefined();
  expect(screen.getByRole("status", {name: "Seeds mandatory: ? / ?"})).toBeDefined();
  select("Mandatory Count", "4");
  expect(saved().mandatorySeeds?.count).toBe(4);
  expect(controls.getByRole("alert").textContent).toContain("minimum required total of 3");
  select("Minimum seed total", "4");
  expect(controls.queryByRole("alert")).toBeNull();
  expect((controls.getByLabelText("Mandatory Count") as HTMLSelectElement).value).toBe("4");

  select("Mandatory Mana Seeds", "specific");
  expect(controls.queryByRole("alert")).toBeNull();
  expect(saved().mandatorySeeds).toMatchObject({mode: "specific", seeds: []});
  fireEvent.click(controls.getByRole("checkbox", {name: /water/i}));
  expect(screen.getByRole("button", {name: "Water Seed: Mana Tree Revival mandatory"})).toBeDefined();
  fireEvent.click(controls.getByRole("checkbox", {name: "Dryad"}));
  select("Minimum seed total", "1");
  expect(controls.getByRole("alert").textContent).toContain("minimum required total of 1");
  expect(saved().mandatorySeeds?.seeds).toEqual(["water", "tree"]);
  select("Minimum seed total", "3");
  const equivalent = parseRandomizerSettings("opGoal=mtr opNumSeeds=random opMinSeeds=3 opMaxSeeds=6 opMtrMandatoryMode=specific opMtrRequireWater=yes opMtrRequireDryad=yes");
  expect(saved().reviveSeedRange).toEqual(equivalent.settings?.reviveSeedRange);
  expect(saved().mandatorySeeds?.seeds).toEqual(equivalent.settings?.mandatorySeeds?.seeds);
  expect(controls.queryByRole("alert")).toBeNull();

  app.unmount(); render(<App />);
  expect(screen.getByRole("button", {name: "Tree Seed: Mana Tree Revival mandatory"}).getAttribute("aria-disabled")).toBe("true");
  fireEvent.click(screen.getByRole("button", {name: "Settings"}));
  fireEvent.change(screen.getByLabelText("Mandatory Mana Seeds"), {target: {value: "none"}});
  expect(screen.queryByRole("status", {name: /Seeds mandatory/})).toBeNull();
  fireEvent.change(screen.getByLabelText("Mandatory Mana Seeds"), {target: {value: "specific"}});
  expect(screen.getByRole("button", {name: "Tree Seed: Mana Tree Revival mandatory"})).toBeDefined();
});

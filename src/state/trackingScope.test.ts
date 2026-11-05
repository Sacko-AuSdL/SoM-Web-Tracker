// @vitest-environment jsdom
import { beforeEach, expect, it } from "vitest";
import { scopedStorage, trackingScope, loadProfileWorldState } from "./trackingScope";
import { emptyWorldState, loadWorldState, saveWorldState } from "./worldState";
import { emptyManualState, loadManualState, saveManualState } from "./trackerState";
import { createLogicContext, evaluateCheck, evaluateOrbGate } from "../logic/reachability";
import { emptyRamState } from "./trackerState";
import { countTrackerProgress } from "../logic/progress";
import { characterPresent } from "../domain/characters";

beforeEach(()=>localStorage.clear());
const scope = (seed: string, player: string) => trackingScope({ kind:"ap",seed,player,identity:JSON.stringify(["Secret of Mana",seed,player]) });
it("isolates AP seed/player configuration and progress, including legacy migration fallbacks", () => {
  const solo=emptyWorldState(); solo.gpHints["element-undine"]="required"; saveWorldState(localStorage,solo);
  saveManualState(localStorage,{version:1,manualCompletedChecks:["potos-chest"]});
  const a=scopedStorage(localStorage,scope("seed-a","player-a"));
  const initial=loadProfileWorldState(a,scope("seed-a","player-a"));
  expect(initial.settings.startingCharacter).toBe("unresolved");
  expect(initial.settings.reviveSeedCount).toBeNull();
  expect(loadWorldState(a).gpHints).toEqual({}); expect(loadManualState(a)).toEqual(emptyManualState());
  const world=emptyWorldState(); world.gpHints["element-gnome"]="not-required"; world.manualReviveSeedCount=5;
  saveWorldState(a,world); saveManualState(a,{version:1,manualCompletedChecks:["mantis-ant"]});
  for(const other of [scope("seed-b","player-a"),scope("seed-a","player-b"),"unverified"]) {
    expect(loadWorldState(scopedStorage(localStorage,other)).gpHints).toEqual({});
    expect(loadManualState(scopedStorage(localStorage,other))).toEqual(emptyManualState());
  }
  expect(loadWorldState(scopedStorage(localStorage,scope("seed-a","player-a")))).toEqual(world);
  expect(loadManualState(a).manualCompletedChecks).toEqual(["mantis-ant"]);
  expect(loadManualState(scopedStorage(localStorage,"standalone")).manualCompletedChecks).toEqual(["potos-chest"]);
});
it("never applies standalone reachability in AP/unverified profiles or claims the AP active reward total", () => {
  const ram=emptyRamState(); ram.logicProfile="ap-local"; ram.sandship.supported=false;
  const world=emptyWorldState(); world.orbs.mp_orb={kind:"element",element:"luna"};
  const context=createLogicContext(ram,new Set(),world);
  expect(characterPresent(world,ram,new Set(),"boy")).toBe(false);
  expect(evaluateCheck("potos-chest",context,emptyManualState())).toEqual({visible:true,complete:false,access:"unknown"});
  expect(evaluateCheck("sandship-captain",context,emptyManualState()).visible).toBe(false);
  expect(evaluateOrbGate(context,"mp_orb")).toBe("unknown");
  expect(countTrackerProgress(context,emptyManualState())).toMatchObject({total:76,available:0});
  ram.checks["potos-chest"]=true;
  expect(evaluateCheck("potos-chest",context,emptyManualState()).complete).toBe(true);
  ram.logicProfile="unverified";
  expect(evaluateCheck("mantis-ant",context,emptyManualState()).access).toBe("unknown");
});

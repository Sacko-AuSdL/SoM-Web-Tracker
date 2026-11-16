import { expect, it } from "vitest";
import { type StartingLocation, type CannonTravelMode } from "../domain/cannons";
import { parseRandomizerSettings, applyRandomizerSettings } from "../adapters/randomizerSettings";
import { emptyWorldState, addCannonConnection, setCannonOfficeClosed, saveWorldState, loadWorldState } from "../state/worldState";
import { emptyRamState, emptyManualState } from "../state/trackerState";
import { initialRegions, reachableRegions, usesRegionTravel, effectiveStartingLocation } from "./travel";
import { createLogicContext, evaluateCheck } from "./reachability";

const starts = ["default","kakkara","iceCountry","southtown"] as const;
const regions = {default:"potos",kakkara:"kakkara",iceCountry:"iceCountry",southtown:"empire"} as const;
const modes = ["vanilla","open","shuffle","chaos"] as const;
function world(start: StartingLocation, mode: CannonTravelMode) {
  return applyRandomizerSettings(emptyWorldState(),parseRandomizerSettings(`mode=open opStartingLocation=${start} opFlammieDrumInLogic=yes cannonTravelRandomization=${mode==="vanilla"?"off":mode}`));
}
for (const start of starts) for (const mode of modes) {
  it(`${start}/${mode} imports, seeds only its own frontier and obeys Drum/Cannon access`,()=>{
    const w=world(start,mode);
    expect(w.settings.startingLocation).toBe(start);
    expect(initialRegions(w.settings)).toEqual([regions[start]]);
    expect(usesRegionTravel(w.settings)).toBe(mode!=="vanilla" || start!=="default");
    const without=reachableRegions(w,false,"unreachable");
    expect(without[regions[start]]).toBe("reachable");
    expect(without.flammieOnly).toBe("unreachable");
    if(mode==="shuffle" || mode==="chaos") expect(Object.values(without).filter(v=>v==="reachable")).toHaveLength(1);
    if(mode==="open") expect(Object.values(without).filter(v=>v==="reachable")).toHaveLength(6);
    expect(Object.values(reachableRegions(w,true,"unreachable")).every(v=>v==="reachable")).toBe(true);
    expect(createLogicContext(emptyRamState(),new Set(["flammie-drum"]),w).travel?.flammieOnly ?? "reachable").toBe("reachable");
    w.settings.drumLogic="normal";
    expect(effectiveStartingLocation(w.settings)).toBe("default");
    expect(initialRegions(w.settings)).toEqual(["potos"]);
  });
}
it.each(["iceCountry","southtown"] as const)("%s vanilla routes retain the UF boundary and Flammie-only restrictions",start=>{
 const w=world(start,"vanilla");
 expect(reachableRegions(w,false,"unreachable")).toMatchObject({iceCountry:"reachable",empire:"reachable",kakkara:"reachable",matango:"reachable",upperLand:"unreachable",potos:"unreachable",flammieOnly:"unreachable"});
 expect(reachableRegions(w,false,"unknown").potos).toBe("unknown");
 expect(reachableRegions(w,false,"reachable").potos).toBe("reachable");
});
it.each(["shuffle","chaos"] as const)("new starts honor directed %s routes and Chaos closure",mode=>{
 let w=world("iceCountry",mode);
 w=addCannonConnection(w,{from:"southtown",to:"potos"});
 expect(reachableRegions(w,false,"unreachable").potos).toBe("unreachable");
 w=addCannonConnection(w,{from:"iceCountry",to:"southtown"});
 expect(reachableRegions(w,false,"unreachable").potos).toBe("reachable");
 w=setCannonOfficeClosed(w,"iceCountry",true);
 expect(reachableRegions(w,false,"unreachable").potos).toBe(mode==="chaos"?"unreachable":"reachable");
 w.settings.startingLocation="southtown";
 expect(reachableRegions(w,false,"unreachable").iceCountry).toBe("unreachable");
});
it("retains local Whip/boss challenge gates and recalculates after start/import changes",()=>{
 const ram=emptyRamState(), manual=emptyManualState(); let w=world("iceCountry","shuffle");
 const access=(id:Parameters<typeof evaluateCheck>[0])=>evaluateCheck(id,createLogicContext(ram,new Set(),w),manual).access;
 expect(access("santas-house-chest")).toBe("reachable");
 expect(access("ice-castle-boss-2-frost-gigas")).toBe("unreachable");
 ram.inventory["weapon-whip"]=true;
 expect(access("ice-castle-boss-2-frost-gigas")).toBe("reachable");
 expect(access("south-town-mara")).toBe("unreachable");
 w=applyRandomizerSettings(w,parseRandomizerSettings("opStartingLocation=southtown opFlammieDrumInLogic=yes cannonTravelRandomization=shuffle"));
 expect(access("south-town-mara")).toBe("reachable");
 expect(access("ice-castle-boss-2-frost-gigas")).toBe("unreachable");
 w.settings.startingLocation="iceCountry";
 expect(access("ice-castle-boss-2-frost-gigas")).toBe("reachable");
 ram.inventory["weapon-whip"]=false;
 expect(access("ice-castle-boss-2-frost-gigas")).toBe("unreachable");
});
it.each(starts)("%s persists without falling back to Default",start=>{
 const data=new Map<string,string>();
 const storage: Storage={getItem:k=>data.get(k)??null,setItem:(k,v)=>{data.set(k,v);},
   get length(){return data.size;},clear:()=>data.clear(),key:i=>[...data.keys()][i]??null,removeItem:k=>{data.delete(k);}};
 saveWorldState(storage,world(start,"shuffle"));
 expect(loadWorldState(storage).settings.startingLocation).toBe(start);
 const parsed=parseRandomizerSettings(`opStartingLocation=${start} opFlammieDrumInLogic=no`);
 expect(parsed.settings?.startingLocation).toBe(start);
 expect(parsed.diagnostics.some(d=>d.message.includes("inactive"))).toBe(start!=="default");
});

import { describe, expect, it } from "vitest";
import { AP_REWARDS } from "../data/apLocations";
import { LOCATION_DEFINITIONS } from "../data/locationDefinitions";
import { ApLocationAutotracker, aggregateApRewards } from "./ApLocationAutotracker";

describe("audited AP fixed location flags", () => {
  it("covers exactly 85 reward IDs / 76 existing checks; paired slots stay one map check", () => {
    expect(AP_REWARDS.map(r => r.id)).toEqual(Array.from({length:85},(_,i)=>i+4));
    for (const location of LOCATION_DEFINITIONS) {
      const rewards = AP_REWARDS.filter(r => location.events.some(e => e.eventNumber === r.event));
      expect(rewards.length > 0).toBe(location.id !== "sandship-captain");
    }
    expect(new Set(AP_REWARDS.map(r => r.event)).size).toBe(76);
    expect(AP_REWARDS.filter(r=>r.event===0x581).map(r=>r.id)).toEqual([62,63]);
    expect(AP_REWARDS.find(r=>r.id===75)).toEqual({id:75,event:0x112,flag:0x10,threshold:12});
    expect(AP_REWARDS.find(r=>r.id===53)).toEqual({id:53,event:0x680,flag:0x6d,threshold:1});
    expect(AP_REWARDS.find(r=>r.id===72)).toEqual({id:72,event:0x188,flag:0xd7,threshold:1});
  });
  it.each(AP_REWARDS)("reward $id follows its exact threshold and RAM rollback", async reward => {
    const flags = new Uint8Array(256);
    const tracker = new ApLocationAutotracker({ readMemory: async (a,n) => {
      expect([a,n]).toEqual([0xf5cf00,256]); return flags;
    } });
    const location = LOCATION_DEFINITIONS.find(l=>l.events.some(e=>e.eventNumber===reward.event))!;
    flags[reward.flag] = reward.threshold-1;
    expect((await tracker.poll()).checks[location.id]).toBe(false);
    flags[reward.flag] = reward.threshold;
    const collected = await tracker.poll();
    expect(collected.checks[location.id]).toBe(true);
    expect(collected.diagnostics[location.id].apRewardIds).toContain(reward.id);
    flags[reward.flag] = 0;
    expect((await tracker.poll()).checks[location.id]).toBe(false);
  });
  it("aggregates every child, preserving unknown and partial reward state", () => {
    expect(aggregateApRewards([62,63],{62:true,63:false})).toBe(false);
    expect(aggregateApRewards([62,63],{62:true,63:null})).toBeNull();
    expect(aggregateApRewards([62,63],{62:true,63:true})).toBe(true);
    expect(aggregateApRewards([],{ })).toBeNull();
  });
  it("reports failures as unavailable instead of retaining previous completion", async () => {
    let fail = false;
    const tracker = new ApLocationAutotracker({readMemory: async () => { if(fail) throw new Error("flag read failed"); return new Uint8Array(256).fill(15); }});
    expect((await tracker.poll()).checks["potos-chest"]).toBe(true);
    fail=true;
    const result=await tracker.poll();
    expect(result.checks["potos-chest"]).toBeNull();
    expect(result.diagnostics["potos-chest"].error).toBe("flag read failed");
  });
});

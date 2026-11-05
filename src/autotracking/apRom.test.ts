import { describe, expect, it, vi } from "vitest";
import { detectRomProfile } from "./apRom";
import { apRomMemory, memoryReader } from "../testFixtures/apRom";

describe("source-backed AP 1.48.0a3 ROM profile", () => {
  it("detects metadata plus the complete relocated delivery hook", async () => {
    expect(await detectRomProfile({ readMemory: memoryReader(apRomMemory()) })).toEqual({
      kind: "ap", seed: "AP-test-seed", player: "Player One",
      identity: JSON.stringify(["Secret of Mana","AP-test-seed","Player One"]),
    });
  });
  it("preserves standalone with no AP metadata or hook", async () => {
    expect(await detectRomProfile({ readMemory: memoryReader(new Map()) })).toEqual({ kind: "standalone" });
  });
  it("supports full-length UTF-8 player names and stable, distinct identities", async () => {
    const read = (seed: string, player: string) => detectRomProfile({ readMemory: memoryReader(apRomMemory(seed, player)) });
    const a = await read("1".repeat(32),"é".repeat(16));
    expect(a).toMatchObject({ kind: "ap", player: "é".repeat(16) });
    expect(a).not.toEqual(await read("another-seed","é".repeat(16)));
    expect(a).not.toEqual(await read("1".repeat(32),"another-player"));
  });
  it.each(["hook", "relocation", "header", "metadata", "jump", "missing-names"])("rejects unsupported AP %s without standalone fallback", async kind => {
    const memory = apRomMemory();
    if (kind === "hook") memory.get(0x228100)![74] = 0x89; // wrong receive index
    if (kind === "relocation") memory.get(0x228100)![65]++;
    if (kind === "header") memory.get(0xffc0)![0] = 0;
    if (kind === "metadata") memory.get(0x3d0040)![32] = 0xff;
    if (kind === "jump") memory.get(0xc0a8)![0] = 0xea;
    if (kind === "missing-names") memory.get(0x3d0040)!.fill(0);
    expect(await detectRomProfile({ readMemory: memoryReader(memory) })).toMatchObject({ kind: "unverified" });
  });
  it("isolates read errors and retries rather than guessing", async () => {
    const readMemory = vi.fn().mockRejectedValue(new Error("ROM unavailable"));
    expect(await detectRomProfile({ readMemory })).toMatchObject({ kind: "unverified", error: expect.stringContaining("ROM unavailable") });
    expect(await detectRomProfile({ readMemory: async () => new Uint8Array() })).toMatchObject({ kind: "unverified" });
  });
});

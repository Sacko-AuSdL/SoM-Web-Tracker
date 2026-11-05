import type { SniClient } from "./SniClient";
import { readU24LittleEndian } from "./addressing";

export type RomProfile =
  | { kind: "standalone" }
  | { kind: "ap"; seed: string; player: string; identity: string }
  | { kind: "unverified"; error: string; identity?: string };

// Protocol bytes from the pinned SoM client / MultiWorld.cs, not a ROM image.
// Relocation operands are validated against the adjacent 67-entry item table.
export const AP_HEADER = Uint8Array.from([..."Secret of MANA       "].map(c => c.charCodeAt(0)).concat([0x21,0x02,0x0b,0x03,0x01,0xc3,0x00]));
export const AP_NMI_TEMPLATE = [
  0xc2,0x30,0x48,0xda,0x5a,0x0b,0x8b,0xe2,0x20,
  0xaf,0xd0,0x00,0x7e,0xf0,0x06,0xc2,0x30,0x5c,0xaf,0xc0,0x00,
  0xaf,0x5c,0x00,0x7e,0x10,0x06,0xc2,0x30,0x5c,0xaf,0xc0,0x00,
  0xaf,0x43,0x04,0x7e,0xd0,0x06,0xc2,0x30,0x5c,0xaf,0xc0,0x00,
  0xa9,0x7e,0x48,0xab,0xc2,0x30,0xad,0x41,0x04,0xc9,0x43,0x00,
  0x10,0xee,0x0a,0x6d,0x41,0x04,0xaa,0xbf,-1,-1,-1,
  0x8d,0xd1,0x00,0xe2,0x20,0xee,0x88,0xcf,0xd0,0x03,0xee,0x8a,0xcf,
  0xbf,-1,-1,-1,0x8d,0xd3,0x00,0xa9,0x01,0x8d,0xd0,0x00,0x9c,0x43,0x04,
  0xc2,0x30,0x5c,0xaf,0xc0,0x00,
] as const;

function name(bytes: Uint8Array): string | null {
  const end = bytes.indexOf(0);
  const textBytes = end < 0 ? bytes : bytes.slice(0, end);
  if (!textBytes.length || textBytes.some(b => b < 0x20 || b === 0x7f)) return null;
  if (end >= 0 && bytes.slice(end).some(b => b !== 0)) return null;
  try { return new TextDecoder("utf-8", { fatal: true }).decode(textBytes); } catch { return null; }
}
function exact(bytes: Uint8Array, size: number): Uint8Array {
  if (bytes.length !== size) throw new Error("Incomplete ROM profile read");
  return bytes;
}

export async function detectRomProfile(client: Pick<SniClient, "readMemory">): Promise<RomProfile> {
  try {
    const [header, metadata, patch] = await Promise.all([
      client.readMemory(0xffc0, 28).then(b => exact(b, 28)),
      client.readMemory(0x3d0040, 64).then(b => exact(b, 64)),
      client.readMemory(0xc0a8, 7).then(b => exact(b, 7)),
    ]);
    const seed = name(metadata.slice(0,32)), player = name(metadata.slice(32));
    const target = readU24LittleEndian(patch.slice(1,4));
    const jump = patch[0] === 0x5c && target >= 0xc00000 && target <= 0xffffff;
    const hook = jump ? exact(await client.readMemory(target - 0xc00000, AP_NMI_TEMPLATE.length), AP_NMI_TEMPLATE.length) : null;
    const looksAp = hook !== null && AP_NMI_TEMPLATE.slice(0,21).every((b,i) => hook[i] === b);
    if (!seed && !player && !looksAp) return { kind: "standalone" };
    const table = target - 67 * 3;
    const validHook = hook !== null && AP_NMI_TEMPLATE.every((b,i) => b < 0 || hook[i] === b)
      && readU24LittleEndian(hook.slice(65,68)) === table
      && readU24LittleEndian(hook.slice(82,85)) === table + 2
      && (table >> 16) === ((target + AP_NMI_TEMPLATE.length - 1) >> 16);
    if (!seed || !player || !AP_HEADER.every((b,i) => header[i] === b)
      || !patch.slice(4).every(b => b === 0xea) || !validHook) {
      return { kind: "unverified", ...(seed && player ? { identity: JSON.stringify(["Secret of Mana",seed,player]) } : {}),
        error: "Unsupported AP ROM format: metadata or delivery-patch signature is not verified. Local AP mappings are disabled." };
    }
    return { kind: "ap", seed, player, identity: JSON.stringify(["Secret of Mana", seed, player]) };
  } catch (error) {
    return { kind: "unverified", error: `ROM profile unavailable: ${error instanceof Error ? error.message : String(error)}. Tracking mappings are disabled; retrying.` };
  }
}

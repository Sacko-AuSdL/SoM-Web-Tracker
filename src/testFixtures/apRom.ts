// Synthetic protocol fixture, assembled from MultiWorld.cs c97aaedf (102-byte
// NMI routine). No game ROM/artwork. Hook relocated to $E28100, table $E28037.
export const AP_HOOK_FIXTURE = Uint8Array.from((
  "c2 30 48 da 5a 0b 8b e2 20 af d0 00 7e f0 06 c2 30 5c af c0 00 " +
  "af 5c 00 7e 10 06 c2 30 5c af c0 00 af 43 04 7e d0 06 c2 30 5c af c0 00 " +
  "a9 7e 48 ab c2 30 ad 41 04 c9 43 00 10 ee 0a 6d 41 04 aa bf 37 80 e2 " +
  "8d d1 00 e2 20 ee 88 cf d0 03 ee 8a cf bf 39 80 e2 8d d3 00 a9 01 " +
  "8d d0 00 9c 43 04 c2 30 5c af c0 00"
).split(" ").map(hex => Number.parseInt(hex,16)));

export function apRomMemory(seed = "AP-test-seed", player = "Player One"): Map<number, Uint8Array> {
  const metadata = new Uint8Array(64);
  metadata.set(new TextEncoder().encode(seed).slice(0,32));
  metadata.set(new TextEncoder().encode(player).slice(0,32),32);
  return new Map([
    [0xffc0, Uint8Array.from([..."Secret of MANA       "].map(c => c.charCodeAt(0)).concat([0x21,2,11,3,1,0xc3,0]))],
    [0x3d0040, metadata], [0xc0a8, new Uint8Array([0x5c,0x00,0x81,0xe2,0xea,0xea,0xea])],
    [0x228100, AP_HOOK_FIXTURE.slice()],
  ]);
}

export function memoryReader(memory: Map<number, Uint8Array>) {
  return async (address: number, length: number): Promise<Uint8Array> => {
    const result = new Uint8Array(length);
    for (const [start, bytes] of memory) {
      const from = Math.max(address,start), to = Math.min(address+length,start+bytes.length);
      if (from < to) result.set(bytes.subarray(from-start,to-start),from-address);
    }
    return result;
  };
}

# Archipelago: automatic local tracking (stage one)

Start your usual SoM Archipelago client, SNI and emulator, then open this tracker.
The existing `ws://localhost:23074` connection automatically identifies the
supported AP ROM format. No AP server port, password or manual mode is required.
The status is **AP ROM detected – local tracking**, never “AP server connected”.
The tracker only reads memory. Keep the real AP client running: it delivers
items, reports checks and handles the AP session. No ROM/RAM data is sent to a
remote service by this tracker, and it never writes emulator memory.

## Supported format and boundaries

The supported protocol is the `pysomr 1.48.0a3` generation path in the pinned
[SoM APWorld](https://github.com/black-sliver/som-apworld/blob/c2688baeb63af7bbc0c6a5c9a57ce4583209f2b0/__init__.py).
Detection validates the SoM header, UTF-8 seed/player fields at ROM offsets
`3D0040`/`3D0060`, the JML/NOP patch at `00C0A8`, and the complete 102-byte
delivery hook, including its relocated 67-entry item-table operands.
This identifies the audited ABI, not a universal future AP version number.

AP-like metadata or a recognizable AP hook with an incompatible signature is
reported as **ROM format unverified**. The detailed reason appears in Debug
and the main status tooltip. Read failures retry; they never enable standalone
location rules as a fallback. Shared game/map/NMI diagnostics remain independent.
A wholly different future format with no recognizable metadata or hook cannot
be guaranteed detectable; it needs an additional audited profile.

## Checks, inventory and Orbs

The AP fixed flag/threshold table replaces standalone event scanning only for
verified AP ROMs. IDs 4–88 map to the existing 76 physical checks. Nine checks
have two AP reward IDs; all mapped children must be complete. Undine Cave stays
one Biting Lizard check (event `581`, AP rewards 62/63). Debug lists child IDs,
raw flag values and thresholds. No extra map check is invented.

The displayed total of 76 is **tracker physical checks**, not the AP room's
active reward count. Goal-dependent exclusions cannot be established from this
metadata. Synthetic character starter-weapon locations 268–270 are not physical
map checks. Client-only IDs 89–96 are not supported by the inspected APWorld.
Sandship is absent from this AP profile and remains unchanged in standalone.

Inventory continues to read actual RAM, including physical party membership.
A queued/received Spear is not owned until the game applies it to `$7ECFCB`.
Save-state rollback reverts RAM inventory and checks. Manual check completion
remains a separate override; it never grants inventory or clears an Orb.
Orb completion uses the audited persistent Orb signals independently of item
ownership. For example Moon Orb open (`CF3B >= 2`) does not imply its reward
(`CF3B >= 3`) is collected.

AP reachability is deliberately **unknown** in this stage. No standalone logic,
starting party or resolved role assumptions are applied. The APWorld does not
publish resolved tracker settings through `slot_data`; UI settings are manual
configuration, not an automatic AP import. Initial roles/start/MTR count are
unresolved. Known Orb identities and GP hint knowledge remain manual and do not
infer cleared state. Existing standalone reachability is unchanged.

## Persistence, layouts and windows

AP manual checks, Orb/GP/MTR knowledge and configuration are namespaced by
game + exact embedded AP seed + player connection name. They never migrate
standalone marks. Returning to that identity restores saved configuration.
Transient ROM read failures retain the last identified scope while disabling
unverified readings. RAM itself is not made permanent.

The three reset actions affect the current identity only. New Seed Reset clears
that profile's knowledge; it does not change the ROM's embedded identity or
erase other profiles. Standalone keys/migrations remain intact. N/C/S and
Broadcast preferences remain separate from AP identity.

Inventory Pop-out uses its own SNI reader, the same rendering, and an
identity-specific manual-session channel. Same-origin/profile windows share
configuration only for the same identity. OBS has separate storage/permissions;
it must access SNI independently. HTTPS loopback permissions remain browser
dependent; see [deployment diagnostics](deployment.md).

## Optional AP connection later

Stage one has **no AP server client**. It cannot confirm server acceptance,
show pending item identities, resolve the room's active location set, or report
other players/hints/network status. These require a future optional Tracker-tag
observer or a cooperative read-only interface in the existing AP client.
The ROM does not contain server address/password. Adding a server connection
alone would not supply missing resolved settings from this APWorld.

## Source audit and attribution

Protocol facts and synthetic fixtures are documented from these fixed revisions;
no game ROM is bundled and no Randomizer/APWorld modification is required:

- [ap-soeclient `som.hpp`](https://github.com/black-sliver/ap-soeclient/blob/5e167044d80338a149d0cb53adfdfa0932171443/src/games/som/som.hpp): metadata, delivery indices and actual item application flow.
- [Client location table](https://github.com/black-sliver/ap-soeclient/blob/5e167044d80338a149d0cb53adfdfa0932171443/src/games/som/locations.inc): fixed flags/thresholds, MIT, black-sliver and contributors.
- [Randomizer `MultiWorld.cs`](https://github.com/black-sliver/SecretOfManaRandomizer/blob/c97aaedf8ecf1bed31ce7c09ec023eb55cd579a0/SoMRandomizer/processing/hacks/openworld/MultiWorld.cs): patch signature and inventory delivery, LGPL-2.1.
- [Randomizer locations](https://github.com/black-sliver/SecretOfManaRandomizer/blob/c97aaedf8ecf1bed31ce7c09ec023eb55cd579a0/SoMRandomizer/processing/openworld/randomization/OpenWorldLocations.cs) and [numeric IDs](https://github.com/black-sliver/SecretOfManaRandomizer/blob/c97aaedf8ecf1bed31ce7c09ec023eb55cd579a0/SoMRandomizer/processing/openworld/randomization/LocationId.cs): event-to-reward translation.
- [APWorld generated definitions](https://github.com/black-sliver/som-apworld/blob/c2688baeb63af7bbc0c6a5c9a57ce4583209f2b0/gen.py): authoritative published item/location IDs, EPL-2.0.

These references do not grant rights to Secret of Mana artwork. Existing license
and asset provenance notices remain applicable.

## Verification and real-session checklist

Automated tests use a synthetic relocated hook plus an actual mock usb2snes
WebSocket. They cover detection, altered signatures, fixed thresholds, paired
rewards, inventory/Orb independence, polling isolation, rollback, ROM swaps,
per-identity persistence and layout/reset behavior. This is not a real AP run.

Before claiming live support verified:

1. Load an AP-generated ROM, start its normal AP client and SNI, then run
   `npm run dev` and open the printed URL. Confirm the AP local-tracking status
   and correct seed/player in Debug, without entering AP credentials here.
2. Collect Potos and a paired reward; compare the raw flags with the AP client's
   reported checks. Verify local inventory only changes after actual delivery.
3. Open a Crystal Orb without collecting its reward; verify independent states.
4. Load an earlier save: RAM state should revert while explicit manual marks
   stay separate. The AP server may retain checks; this tracker does not claim
   otherwise or replay items.
5. Reload, switch AP seed/player, return, and test all three resets. Verify
   standalone configuration remains intact.
6. Exercise N/C/S, Broadcast and Pop-out together with the AP client. Repeat on
   HTTPS and in OBS with each context's own loopback access permission.

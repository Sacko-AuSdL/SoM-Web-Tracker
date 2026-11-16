# Open Mode starting locations

The Settings String importer and manual selector accept `opStartingLocation`:

| Value | Display | Initial map / position | Logical starting region |
| --- | --- | --- | --- |
| `default` | Default | Existing sword-pedestal sequence | Potos area |
| `kakkara` | Kakkara | Kakkara / (29, 36) | Kakkara |
| `iceCountry` | Ice Country | Todo, map 228 (`0xE4`) / (33, 41) | Ice Country |
| `southtown` | Southtown | Map 114 (`0x72`) / (39, 30) | Southtown/Empire |

Alternate starts require `opFlammieDrumInLogic=yes` (manual: In logic).
Without that setting, the selected option persists but the effective start is
Default. Owning the Drum subsequently enables flight; selecting an alternate
start never grants ownership. The Randomizer's Christmas goals have a dedicated
Ice Country start and override this selector; those goals remain outside the
existing importer support, rather than being silently mapped to another goal.

Ice Country initially provides the region containing Todo, the stove reward,
Santa's house and Ice Castle approaches. Local reward requirements remain:
Frost Gigas/Santa's reward requires Whip, for example. Southtown starts in the
connected Empire region containing Mara and North Town's checks. Starting there
only replaces the continent travel prerequisite; existing local item, Orb and
progression gates remain in force. Boss encounters are ordinary gameplay
challenges, not a requirement to have already completed their own rewards.

Travel follows the existing source-backed directed graph:

- Vanilla: Ice Country has exits to Matango and Kakkara; Southtown to Kakkara.
  Kakkara connects to Matango, Ice Country and Southtown. The Matango/Upper Land
  walking connection still needs its Orb gate; reaching Potos through Upper Land
  therefore remains blocked/unknown until that gate is satisfied/known.
- Open: all source-defined office destinations are available; this does not
  unlock Flammie-only regions or bypass a check's local prerequisites.
- Shuffle/Chaos: only recorded directed routes are followed. Chaos closed offices
  stay closed. No reverse route is inferred.
- Actual Drum ownership enables all travel regions, preserving local check gates.

Changing starts, Drum logic or imported settings recalculates the graph from
scratch. Default and Kakkara retain their existing behavior. AP stage-one
reachability remains unknown; this change does not infer AP configuration.

## Read-only source audit

Inspected the local `../SecretOfManaRandomizer` checkout (HEAD `7710d8a`), including
its current working-tree files, without modifying it:

- `SoMRandomizer/config/settings/OpenWorldSettings.cs`: exact serialized values.
- `processing/openworld/OpenWorldStartingLocation.cs`: map, position, region,
  Drum-in-logic activation and Christmas exceptions.
- `processing/common/SomVanillaValues.cs`: Todo 228 and Southtown 114 constants.
- `processing/openworld/cannon/CannonTravelRegions.cs`: location ownership,
  starting frontier, walking connection and flight behavior.
- `processing/openworld/cannon/CannonTravelModel.cs`: directed office routes.
- `processing/openworld/randomization/OpenWorldLocations.cs`: local prerequisites.

Regression coverage includes the four starts across all four Cannon modes,
Drum logic/ownership, directed routes and closures, UF gate uncertainty, Whip
requirements and rollback, importing/switching, persistence, and the manual UI.
This is source-backed automated verification, not a new emulator live test.

# Third-party and game-asset notices

Original project code is released under the [MIT license](LICENSE),
Copyright (c) 2026 Sacko. This does not replace third-party licenses or cover
Secret of Mana game-derived assets.

## Earlier tracker and dependencies

This browser tracker uses/adapts data, logic, and structure derived from or
informed by **SoM-Open_Mode-Tracker**, by Cyb3R and contributors. Its MIT
copyright and permission notice is preserved in
[public/POPTRACKER_LICENSE.txt](public/POPTRACKER_LICENSE.txt).
Source snapshots live in `source/poptracker`; generated browser data and
accepted map/item images are identified in `source/provenance.json`.
The tracker package's notice does not license underlying game artwork.

Secret of Mana Randomizer 1.49, by Moppleton and contributors, informed settings,
event, and travel mappings. Its local repository `LICENSE` contains GNU LGPL
version 2.1. This project's MIT notice does not relicense Randomizer material.
No Randomizer executable/library is bundled or linked; its source is not a
runtime dependency and was not modified for this project.
The local Open World Sandship extension also informed optional location/event
identities and minimal compatibility signatures; the inspected files and
flag/prize model are recorded in `docs/sandship-source-and-verification.md`
and `source/provenance.json`. No wholesale Randomizer source was copied.
Dependency packages retain their respective licenses supplied with those
packages. `package-lock.json` records their versions.

## Archipelago protocol mappings

The AP-specific fixed location table is informed by black-sliver and contributors'
MIT-licensed ap-soeclient. Its notice is retained in
[public/AP_CLIENT_LICENSE.txt](public/AP_CLIENT_LICENSE.txt). The AP Randomizer
fork and APWorld provide protocol/event identities; pinned sources, licenses and
synthetic signature-fixture provenance are listed in
[docs/archipelago.md](docs/archipelago.md). Neither upstream project is bundled
as a runtime dependency or modified here.

## Manaspace

**Manaspace**, by codeman38 / zone38, is bundled as `public/fonts/manaspc.ttf`.
Its original notice and redistribution terms are preserved unchanged in
[public/fonts/license.txt](public/fonts/license.txt); it is not relicensed MIT.

## Secret of Mana artwork

Secret of Mana artwork, sprites, map imagery, and other game-derived assets
are **not covered by this repository's MIT code license**. Secret of Mana and
related game material remain the property of their respective rights holders.
Accepted images were copied unchanged from the earlier tracker; see provenance.
Cannon Offices use an original inline vector cannon symbol. No Canoni/Cannon
NPC sprite or other new game imagery was downloaded or extracted.

This project is unofficial and is not affiliated with or endorsed by
Square Enix. These credits and notices are not a grant of redistribution
rights for game-derived material.

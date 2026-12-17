# Alpha Update 5 compatibility

The Settings String importer recognizes `opStartingLocation=random` (Default,
Kakkara, Ice Country or Southtown), `opGoal=weaponMaster`,
`opWeaponMasterMode=any|random|specific`, and `opWeaponMasterWeapon=0..7`
(Glove, Sword, Axe, Spear, Whip, Bow, Boomerang, Javelin).
With Flammie Drum in logic, use **Actual Starting Location** to record the
result. An unresolved start makes travel from the possible starts uncertain.
The source keeps the resolved value in generator working data and logs it.
The current map is unsuitable as a start identifier after the player moves.

Weapon Master uses the crown on the upper left of each targetable weapon.
Grand Palace stays on the upper right, with Orb stages at the bottom right.
Random targets can be selected and cleared after discovery. A configured
Specific target is locked on the inventory. Permanent ranks are read from
`$7ECC54–$7ECC5B` masked with `$3F`, separately from collected Orbs.
Rank progress does not confirm the credits event. The Randomizer allows
a repeatable return to the Fortress exterior after Thanatos and makes the
Mana Beast arena inaccessible under Weapon Master. The tracker keeps the
Buffy, Dread Slime and Pure Land Mana Tree reward checks, including Weapon
Master's fast Fortress access rules.

For Mana Tree Revival, `opMtrMandatoryMode=none|random|specific` defaults to
None. `opMtrMandatoryCount=1..8|random` applies to Random mode. The Specific
element booleans are `opMtrRequireWater` through `opMtrRequireDryad` (Water,
Earth, Wind, Fire, Light, Dark, Moon, Dryad). Total/range resolution stays on
the existing seed counter. Record Random identities as you discover them,
and set the mandatory count once known. Collecting all known mandatory seeds
does not satisfy the collection requirement unless the full mandatory list
and total are resolved and met. Activate the Mana Tree in-game to finish.

`opWeaponOrbShuffle=default|full` leaves Orb counters based on actual per-weapon
RAM. The tracker does not predict randomized loot from encounter or boss names.

A New Seed Reset clears discovered requirements, including for a new seed with
the same Settings String. Importing incompatible settings drops contradictory
goal knowledge. Inventory and SNI updates leave manual discoveries intact.

The local Randomizer source was inspected read-only. Source references include
OpenWorldSettings.cs, OpenWorldStartingLocation.cs, WeaponMasterGoal.cs,
WeaponMasterVictory.cs, WeaponMasterFortressReturn.cs, OpenWorldLocations.cs,
ManaTreeSeedRequirements.cs, OpenWorldPrizes.cs, and CharacterClasses.cs.
The character fixtures exercise recruitment flags and party bits independently
of assigned roles. To verify in an emulator, start with a non-Boy character and
randomized roles, recruit Girl or Sprite, inspect the physical slot and awarded
weapon in Debug, set the observed role, and check matching spell accessibility.
Reload the pre-recruitment save and reconnect to check that ownership follows RAM.

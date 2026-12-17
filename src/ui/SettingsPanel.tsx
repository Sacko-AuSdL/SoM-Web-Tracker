import { FORGE_WEAPONS } from "../domain/goalRequirements";
import { START_LABELS } from "../domain/cannons";
import type { SniStatus } from "../autotracking/SniClient";
import type { CrystalOrbMode } from "../domain/orbs";
import type { Character, WorldSettings, WorldState } from "../state/worldState";
import type { DungeonMode, InventoryMode } from "../state/uiPreferences";
import { useState } from "react";
import { parseRandomizerSettings, type ParsedRandomizerSettings, type SettingsDiagnostic } from "../adapters/randomizerSettings";
import { CHARACTERS, isRoleRandomized } from "../state/worldState";
import { effectiveStartingLocation } from "../logic/travel";
import { PARTY_MODES, needsAdditionalIdentity, resolvedStart, type PartyMode } from "../domain/characters";
import type { ResetScope } from "../state/resetTracking";

interface SettingsPanelProps {
  onReset?: (scope: ResetScope) => void;
  sni: SniStatus;
  onSelectDevice: (device: string) => void;
  world: WorldState;
  onUpdateSetting: <K extends keyof WorldSettings>(key: K, value: WorldSettings[K]) => void;
  onSetOrbMode: (mode: CrystalOrbMode) => void;
  onToggleDisabledCharacter: (character: Character) => void;
  dungeonMode: DungeonMode;
  onSetDungeonMode: (mode: DungeonMode) => void;
  onClose: () => void;
  onImportSettings: (parsed: ParsedRandomizerSettings) => void;
  onClearCannonNetwork?: () => void;
  inventoryMode?: InventoryMode;
  onSetInventoryMode?: (mode: InventoryMode) => void;
}

export function SettingsPanel({ sni, onSelectDevice, world, onUpdateSetting, onSetOrbMode, onToggleDisabledCharacter,
  dungeonMode, onSetDungeonMode, onClose, onImportSettings, onClearCannonNetwork, inventoryMode, onSetInventoryMode, onReset }: SettingsPanelProps) {
  const [raw, setRaw] = useState("");
  const [diagnostics, setDiagnostics] = useState<SettingsDiagnostic[]>([]);
  const [imported, setImported] = useState(false);
  const [pendingReset, setPendingReset] = useState<ResetScope | null>(null);
  const resetLabels: Record<ResetScope, string> = { orbs: "Reset Crystal Orbs", manual: "Reset Manual Tracking", seed: "New Seed Reset" };
  const start = resolvedStart(world);
  const effectiveStart = effectiveStartingLocation(world.settings);
  return (
    <div className="modal-layer">
      <button type="button" className="modal-scrim" aria-label="Close settings" onClick={onClose} />
      <section className="settings-dialog" role="dialog" aria-modal="true" aria-labelledby="settings-title">
        <div className="drawer-heading"><div><span className="eyebrow">TRACKER</span><h2 id="settings-title">Settings</h2></div>
          <button type="button" onClick={onClose} aria-label="Close settings">✕</button></div>
        <div className="settings-body">
          <section className="settings-import" aria-label="Settings String import">
            <label htmlFor="randomizer-settings">Randomizer Settings String</label>
            <textarea id="randomizer-settings" value={raw} onChange={(event) => setRaw(event.target.value)}
              placeholder="Paste the Randomizer's version=… mode=open … options string" />
            <button type="button" onClick={() => {
              const parsed = parseRandomizerSettings(raw);
              setDiagnostics(parsed.diagnostics);
              setImported(parsed.settings !== null);
              if (parsed.settings) onImportSettings(parsed);
            }}>Import / Apply</button>
            {imported && <p className="import-success" role="status">Settings imported successfully.</p>}
            {diagnostics.some((d) => d.level === "error") && <ul role="alert">{diagnostics.filter((d) => d.level === "error").map((d, index) => <li className="import-error" key={index}>{d.message}</li>)}</ul>}
            {diagnostics.some((d) => d.level === "warning") && <details><summary>Parser diagnostics</summary>
              <ul>{diagnostics.filter((d) => d.level === "warning").map((d, index) => <li key={index}>{d.message}</li>)}</ul></details>}
          </section>
          <div className="settings-grid">
            {onSetInventoryMode && <label>Inventory Layout<select value={inventoryMode ?? "normal"}
              onChange={(event) => onSetInventoryMode(event.target.value as InventoryMode)}>
              <option value="normal">Normal</option><option value="compact">Compact</option><option value="square">Square</option>
            </select></label>}
            <label>Logic<select value={world.settings.logic} onChange={(event) => onUpdateSetting("logic", event.target.value as WorldSettings["logic"])}>
              <option value="basic">Basic</option><option value="restrictive">Restrictive</option>
            </select></label>
            <label>Flammie Drum<select value={world.settings.drumLogic} onChange={(event) => onUpdateSetting("drumLogic", event.target.value as WorldSettings["drumLogic"])}>
              <option value="normal">Out of logic (default)</option><option value="random">In logic (find Drum)</option>
            </select></label>
            <label>Roles<select value={world.settings.roleMode} onChange={(event) => onUpdateSetting("roleMode", event.target.value as WorldSettings["roleMode"])}>
              <option value="normal">Normal</option><option value="random">Random</option>
            </select></label>
            <label>Crystal Orbs<select value={world.settings.orbMode} onChange={(event) => onSetOrbMode(event.target.value as CrystalOrbMode)}>
              <option value="magic-only">Magic Only</option><option value="mixed">Mixed</option><option value="weapon-only">Weapon Only</option>
            </select></label>
            <label>Cannon Travel<select value={world.settings.cannonMode} onChange={(event) => onUpdateSetting("cannonMode", event.target.value as WorldSettings["cannonMode"])}>
              <option value="vanilla">Vanilla</option><option value="open">Open</option><option value="shuffle">Shuffle</option><option value="chaos">Chaos</option>
            </select></label>
            <label>Starting Location<select value={world.settings.startingLocation} onChange={(event) => onUpdateSetting("startingLocation", event.target.value as WorldSettings["startingLocation"])}>
              {Object.entries(START_LABELS).map(([value,label]) => <option key={value} value={value}>{label}</option>)}
            </select></label>
            {world.settings.startingLocation === "random" && world.settings.drumLogic === "random" && <label>Actual Starting Location
              <select value={world.settings.resolvedStartingLocation ?? ""} onChange={event => onUpdateSetting("resolvedStartingLocation", (event.target.value || null) as WorldSettings["resolvedStartingLocation"])}>
                <option value="">Unknown</option>
                {Object.entries(START_LABELS).filter(([id]) => id !== "random").map(([id, label]) => <option key={id} value={id}>{label}</option>)}
              </select></label>}
            <label>Starting Character<select value={world.settings.startingCharacter} onChange={(event) => onUpdateSetting("startingCharacter", event.target.value as WorldSettings["startingCharacter"])}>
              {CHARACTERS.map((slot) => <option key={slot} value={slot}>{slot}</option>)}<option value="unresolved">Random · seed identity unresolved</option>
            </select></label>
            <label>Additional Characters<select value={world.settings.partyMode} onChange={(event) => onUpdateSetting("partyMode", event.target.value as PartyMode)}>
              {Object.entries(PARTY_MODES).map(([value, label]) => <option key={value} value={value}>{label}</option>)}
            </select></label>
            {world.settings.startingCharacter === "unresolved" && <label>Identify starting slot<select value={world.settings.resolvedStartingCharacter ?? ""}
              onChange={(event) => onUpdateSetting("resolvedStartingCharacter", event.target.value as Character || null)}>
              <option value="">Unresolved</option>{CHARACTERS.map((slot) => <option key={slot} value={slot}>{slot}</option>)}
            </select></label>}
            {needsAdditionalIdentity(world.settings.partyMode) && <label>Identify {world.settings.partyMode.startsWith("start-") ? "additional starting" : "findable"} slot<select
              disabled={!start} value={world.settings.additionalCharacter ?? ""} onChange={(event) => onUpdateSetting("additionalCharacter", event.target.value as Character || null)}>
              <option value="">Seed identity unresolved</option>{CHARACTERS.filter((slot) => slot !== start).map((slot) => <option key={slot} value={slot}>{slot}</option>)}
            </select></label>}
            <label>Dungeon Map<select value={dungeonMode} onChange={(event) => onSetDungeonMode(event.target.value as DungeonMode)}>
              <option value="auto">Auto (verified maps only)</option><option value="hidden">Hidden</option>
            </select></label>
            <label>Goal<select value={world.settings.goal} onChange={(event) => onUpdateSetting("goal", event.target.value as WorldSettings["goal"])}>
              <option value="weaponMaster">Weapon Master</option><option value="short">Short</option><option value="long">Long</option><option value="revive">Mana Tree Revival (MTR)</option>
            </select></label>
          </div>
          {world.settings.goal === "weaponMaster" && <div className="slot-role-settings">
            <label>Weapon Master mode<select value={world.settings.weaponMaster?.mode ?? "any"}
              onChange={event => onUpdateSetting("weaponMaster", { weapon: world.settings.weaponMaster?.weapon ?? "gloves", mode: event.target.value as "any" | "random" | "specific" })}>
              <option value="any">Any Weapon</option><option value="random">Random Weapon</option><option value="specific">Specific Weapon</option>
            </select></label>
            {world.settings.weaponMaster?.mode === "specific" && <label>Configured target<select value={world.settings.weaponMaster.weapon}
              onChange={event => onUpdateSetting("weaponMaster", { mode: "specific", weapon: event.target.value as typeof FORGE_WEAPONS[number] })}>
              {FORGE_WEAPONS.map(weapon => <option key={weapon} value={weapon}>{weapon}</option>)}
            </select></label>}
          </div>}
          {world.settings.goal === "revive" && <p className="settings-hint">Resolve the required Mana Seed count directly at the Inventory counter. Unknown / Reset restores the imported requirement.</p>}
          {world.settings.spellShuffle !== "off" && <p className="settings-hint">Spell Shuffle: {world.settings.spellShuffle}. Seed-specific Orb-compatible spell assignments are not encoded in the Settings String; uncleared magic gates may remain unknown.</p>}
          <p className="settings-hint">Effective start: {effectiveStart ? START_LABELS[effectiveStart] : "Unknown"}.
            Alternate starts require Flammie Drum in logic. Open: deterministic routes; Shuffle/Chaos: enter known routes on the map.</p>
          <div className="slot-role-settings">{CHARACTERS.map((slot) => <label key={slot}>{slot} role
            <select value={isRoleRandomized(world, slot) ? "random" : `OG${world.settings.fixedRoles[slot] ?? slot}`}
              onChange={(event) => {
                const random = event.target.value === "random";
                onUpdateSetting("roleModeBySlot", { ...world.settings.roleModeBySlot, [slot]: random ? "random" : "normal" });
                if (!random) onUpdateSetting("fixedRoles", { ...world.settings.fixedRoles, [slot]: event.target.value.slice(2) as Character });
              }}><option value="random">Randomized (?)</option><option value="OGboy">Boy</option>
              <option value="OGgirl">Girl</option><option value="OGsprite">Sprite</option></select>
          </label>)}</div>
          <fieldset className="character-settings"><legend>Disabled characters (if configured by seed)</legend>
            {(["boy", "girl", "sprite"] as const).map((character) => <label key={character}><input type="checkbox"
              checked={world.disabledCharacters.includes(character)} onChange={() => onToggleDisabledCharacter(character)} />{character}</label>)}
          </fieldset>
          <p className="settings-hint">Changing Crystal Orb mode clears requirements that are invalid in the new mode. Check/orb settings persist locally; inventory manual marks remain session-only.</p>
          <section className="reset-settings" aria-label="Reset tracking">
            <h3>Reset tracking</h3>
            <div className="reset-actions">{(["orbs", "manual", "seed"] as const).map((scope) =>
              <button type="button" key={scope} onClick={() => setPendingReset(scope)}>{resetLabels[scope]}</button>)}</div>
            <p className="settings-hint">All resets keep live SNI/RAM, connection settings, and inventory/map layout preferences.</p>
            {pendingReset && <div className="reset-confirmation" role="alertdialog" aria-modal="true" aria-labelledby="reset-title">
              <h4 id="reset-title">{resetLabels[pendingReset]}?</h4>
              <p>{pendingReset === "orbs" ? "Clear all 14 Orb requirements, manual Orb completion, and GP selections. Keep location/Hint/item marks, imported settings, routes and role identities." :
                pendingReset === "manual" ? "Clear manual location overrides, Orb completion, Hint read marks, and session item/character presence. Keep imported settings, Orb identities, GP selections, Cannon routes and character configuration." :
                  "Clear all manual progress and seed configuration: Orb requirements, GP selections, Cannon routes/closed offices, roles and character identities. Imported Options String settings are RESET to tracker defaults, including Revival and character availability settings."}</p>
              <p>Emulator memory is never changed. Cancel changes nothing.</p>
              <button type="button" onClick={() => { onReset?.(pendingReset); if (pendingReset === "seed") { setRaw(""); setDiagnostics([]); setImported(false); } setPendingReset(null); }}>Confirm reset</button>
              <button type="button" onClick={() => setPendingReset(null)}>Cancel</button>
            </div>}
          </section>
          {onClearCannonNetwork && (world.settings.cannonMode === "shuffle" || world.settings.cannonMode === "chaos") &&
            <details className="cannon-network-settings"><summary>Cannon network fallback</summary>
              <p className="settings-hint">Clear entered routes for a new seed. Closed office marks are retained; manage those at each office.</p>
              <button type="button" disabled={!world.cannonConnections.length} onClick={onClearCannonNetwork}>Clear seed network</button>
            </details>}
          <details className="marker-legend"><summary>Map marker legend</summary>
            <ul><li>Green square: reachable / available</li><li>Dark red square: blocked / unreachable</li>
              <li>Grey square: completed</li><li>Amber square: unknown / partial access</li></ul>
          </details>
          <label className="field-label" htmlFor="sni-device">SNI device</label>
          <select id="sni-device" value={sni.attachedDevice ?? ""} disabled={sni.devices.length === 0}
            onChange={(event) => onSelectDevice(event.target.value)}>
            {sni.devices.length === 0 && <option value="">No device found</option>}
            {sni.devices.map((device) => <option key={device} value={device}>{device}</option>)}
          </select>
          <p className="settings-hint">Endpoint: <code>{sni.endpoint}</code></p>
          <p className="settings-hint">To change the endpoint, set <code>VITE_SNI_ENDPOINT</code> before starting the tracker.</p>
        </div>
      </section>
    </div>
  );
}

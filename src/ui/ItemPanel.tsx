import { useState, type MouseEvent } from "react";
import { createPortal } from "react-dom";
import { INVENTORY_DEFINITIONS, type InventoryId } from "../data/inventoryDefinitions";
import type { RamState } from "../state/trackerState";
import { CHARACTERS, ROLE_LABELS, effectiveRole, gpHintState, isRoleRandomized, type Character, type Role, type WorldState } from "../state/worldState";
import type { InventoryMode } from "../state/uiPreferences";
import { characterRoleOverlay, inventoryImage } from "./assets";
import { availabilityLabel, characterAvailability, characterPresent } from "../domain/characters";
import { ELEMENTS, WEAPON_FAMILIES, type GpRequirementId } from "../domain/orbs";
import { FORGE_WEAPONS, mandatoryProgress, weaponTarget, type ForgeWeapon, type MandatorySeed } from "../domain/goalRequirements";
import { allowedRevivalCounts, revivalRequiredCount, revivalRequirementLabel } from "../domain/revival";

const categories = [
  { id: "character", title: "Characters" }, { id: "element", title: "Elements" },
  { id: "weapon", title: "Weapons" }, { id: "key-item", title: "Key items" },
  { id: "seed", title: "Mana seeds" },
] as const;
const orbStageId: Partial<Record<InventoryId, InventoryId>> = {
  "weapon-gloves": "weapon-orbs-gloves", "weapon-sword": "weapon-orbs-sword",
  "weapon-axe": "weapon-orbs-axe", "weapon-spear": "weapon-orbs-spear",
  "weapon-whip": "weapon-orbs-whip", "weapon-bow": "weapon-orbs-bow",
  "weapon-boomerang": "weapon-orbs-boomerang", "weapon-javelin": "weapon-orbs-javelin",
};
const presentationIds: readonly string[] = [...ELEMENTS.map((id) => `element-${id}`), ...WEAPON_FAMILIES.map((id) => `weapon-${id}`)];
const displayDefinitions = [...INVENTORY_DEFINITIONS].sort((a, b) => presentationIds.indexOf(a.id) - presentationIds.indexOf(b.id));
interface ItemPanelProps {
  ram: RamState; manualItems: ReadonlySet<InventoryId>; world: WorldState;
  mode: InventoryMode;
  onSetMode: (mode: InventoryMode) => void;
  onToggleManualItem: (id: InventoryId) => void;
  onSetRole: (character: Character, role: Role) => void;
  onToggleGp?: (id: GpRequirementId) => void;
  onResolveRevival?: (count: number | null) => void;
  onWeaponTarget?: (weapon: ForgeWeapon) => void;
  onMandatorySeed?: (seed: MandatorySeed) => void;
  onMandatoryCount?: (count: number | null) => void;
  onOpenInventoryWindow?: () => void;
  onCloseInventoryWindow?: () => void;
}
export function ItemPanel({ ram, manualItems, world, mode, onSetMode, onToggleManualItem, onSetRole, onToggleGp, onResolveRevival, onWeaponTarget, onMandatorySeed, onMandatoryCount, onOpenInventoryWindow, onCloseInventoryWindow }: ItemPanelProps) {
  const neededSeeds = revivalRequiredCount(world);
  const neededLabel = revivalRequirementLabel(world);
  const mtr = mandatoryProgress(world, ram, manualItems);
  const target = weaponTarget(world);
  const weaponMode = world.settings.weaponMaster?.mode ?? "any";
  const eligible = target ? [target] : weaponMode === "any" ? FORGE_WEAPONS : [];
  const ranks = eligible.filter(weapon => ram.inventory[`weapon-${weapon}`] === true)
    .map(weapon => ram.inventory[`weapon-rank-${weapon}`]).filter((rank): rank is number => typeof rank === "number" && rank <= 8);
  const forgeProgress = ranks.length ? Math.max(...ranks) : null;
  const [rolePicker, setRolePicker] = useState<{ slot: Character; left: number; top: number } | null>(null);
  const openRolePicker = (event: MouseEvent<HTMLButtonElement>, slot: Character) => {
    const rect = event.currentTarget.getBoundingClientRect();
    setRolePicker((current) => current?.slot === slot ? null : {
      slot, left: Math.max(8, Math.min(rect.right + 8, window.innerWidth - 196)),
      top: Math.max(8, Math.min(rect.top, window.innerHeight - 240)),
    });
  };
  return <aside className="item-panel" data-layout={mode} aria-label="Inventory">
    <div className="panel-heading"><div><span className="eyebrow">YOUR PARTY</span><h2>Inventory</h2></div>
      <div className="inventory-mode-toggle" aria-label="Inventory layout">
        <button type="button" aria-label="Normal inventory" title="Normal" aria-pressed={mode === "normal"}
          onClick={() => onSetMode("normal")}>N</button>
        <button type="button" aria-label="Compact inventory" title="Compact" aria-pressed={mode === "compact"}
          onClick={() => onSetMode("compact")}>C</button>
        <button type="button" aria-label="Square inventory" title="Square" aria-pressed={mode === "square"}
          onClick={() => onSetMode("square")}>S</button>
        {onOpenInventoryWindow && <button type="button" aria-label="Open Inventory Window" title="Open Inventory Window" onClick={onOpenInventoryWindow}>↗</button>}
        {onCloseInventoryWindow && <button type="button" aria-label="Close inventory window" title="Close inventory window" onClick={onCloseInventoryWindow}>x</button>}
      </div>
    </div>
    <div className="item-scroll">
      {world.settings.goal === "weaponMaster" && <p className="seed-progress">
        Weapon Master · {target ? target : weaponMode === "any" ? "Any weapon" : "Target unknown"} · Watts rank {forgeProgress ?? "?"}/8
      </p>}
      {categories.map((category) => <section className="item-category" data-category={category.id} key={category.id} aria-label={category.title}>
        <h3>{category.title}</h3>
        {category.id === "seed" && world.settings.goal === "revive" &&
          <p className="revival-count" role="status" aria-label={`Mana Seeds: ${mtr.collected} / ${neededLabel}`}>
            Mana Seeds: {mtr.collected} / <span className="revival-required" title={`Mana Tree Revival (MTR). Required: ${neededLabel}${world.manualReviveSeedCount !== null ? " (manual resolution)" : " (imported/configured)"}. Click to choose. Unknown / Reset removes only the manual resolution.`}>
              <span aria-hidden="true">{neededLabel}</span>
              <select aria-label="Required Mana Seeds" value={neededSeeds ?? ""}
                onChange={(event) => onResolveRevival?.(event.target.value === "" ? null : Number(event.target.value))}>
                <option value="">Unknown / Reset</option>
                {allowedRevivalCounts(world.settings).map((count) => <option key={count} value={count}>{count}</option>)}
              </select>
            </span>
          </p>}
        {category.id === "seed" && world.settings.goal === "revive" && <div className="goal-progress">
          {world.settings.mandatorySeeds?.mode && world.settings.mandatorySeeds.mode !== "none" && <>
            <span>Mandatory collected {mtr.seeds.length - mtr.missing.length}/{mtr.count ?? "?"} · discovered {mtr.seeds.length}/{mtr.count ?? "?"}</span>
            {world.settings.mandatorySeeds.mode === "random" && world.settings.mandatorySeeds.count === null &&
              <label>Mandatory count <select value={world.manualMandatoryCount ?? ""} onChange={event => onMandatoryCount?.(event.target.value ? Number(event.target.value) : null)}>
                <option value="">Unknown</option>
                {Array.from({ length: neededSeeds ?? world.settings.reviveSeedRange?.max ?? 8 }, (_, index) => index + 1).map(count => <option key={count}>{count}</option>)}
              </select></label>}
            {!!mtr.missing.length && <span>Missing mandatory seeds · {mtr.missing.join(", ")}</span>}
            {!mtr.resolved && <span>Mandatory requirements unresolved</span>}
          </>}
          {mtr.satisfied ? <span>Collection requirements met · return to the Mana Tree</span>
            : mtr.resolved && !mtr.missing.length && !!mtr.count && neededSeeds !== null && mtr.collected < neededSeeds && <span>Any remaining seeds qualify</span>}
        </div>}
        <div className="item-grid">{displayDefinitions.filter((item) => item.category === category.id).map((definition) => {
          const id = definition.id;
          const ramValue = ram.inventory[id];
          const manual = manualItems.has(id);
          const character = category.id === "character" ? id as Character : null;
          const availability = character ? characterAvailability(world, character) : null;
          const acquired = character ? characterPresent(world, ram, manualItems, character) : ramValue === true || manual;
          const src = inventoryImage(id);
          const stageId = orbStageId[id];
          const stage = stageId ? ram.inventory[stageId] : null;
          const gpId = ((category.id === "element" && world.settings.orbMode !== "weapon-only") ||
            (category.id === "weapon" && world.settings.orbMode !== "magic-only")) ? id as GpRequirementId : null;
          const weapon = category.id === "weapon" ? id.slice(7) as ForgeWeapon : null;
          const seed = category.id === "seed" ? id.slice(5) as MandatorySeed : null;
          const forgeMarker = world.settings.goal === "weaponMaster" && weapon && (weaponMode === "random" || weapon === target);
          const mandatoryMode = world.settings.mandatorySeeds?.mode;
          const seedMarker = world.settings.goal === "revive" && seed && (mandatoryMode === "random" || mtr.seeds.includes(seed));
          const gpHint = gpId ? gpHintState(world, gpId) : "unknown";
          const gpLabel = gpHint === "unknown" ? "Grand Palace hint unknown" : `${gpHint === "required" ? "required" : "not required"} for Grand Palace`;
          const nextGpLabel = gpHint === "unknown" ? "required" : gpHint === "required" ? "not required" : "unknown";
          const randomized = character !== null && isRoleRandomized(world, character);
          const assignedRole = character ? effectiveRole(world, character) : "unknown";
          const showRole = randomized || (character !== null && assignedRole !== character);
          const status = ramValue === true ? "Auto" : ramValue === false && character ? "Missing (RAM)" : manual ? "Manual" :
            acquired && character ? "Configured" : ramValue === null ? "Unknown" : "Missing";
          return <div key={id} className={`inventory-slot ${acquired ? "acquired" : "unowned"}`}>
            <button type="button" className="item-card" onClick={(event) => randomized && character ? openRolePicker(event, character) : onToggleManualItem(id)}
              aria-label={character ? `${definition.name} slot: ${acquired ? "present" : "not present"}; ${status}. ${randomized ?
                `Randomized role: ${ROLE_LABELS[assignedRole]}. Choose role` : `${showRole ? `Fixed role: ${ROLE_LABELS[assignedRole]}. ` : ""}${manual ? "Clear" : "Add"} manual mark`}` :
                `${definition.name}: ${acquired ? "acquired" : "not acquired"}; ${status}. ${manual ? "Clear" : "Add"} manual mark`}
              aria-pressed={randomized ? rolePicker?.slot === character : manual}
              title={`${definition.name}${character ? " slot" : ""} · ${status}${availability ? ` · ${availabilityLabel(availability)}` : ""}${randomized ? ` · randomized role: ${ROLE_LABELS[assignedRole]}. Click to choose.` :
                `. Click to ${manual ? "clear" : "add"} session mark.`}`}>
              {src && <img src={src} alt="" className="item-icon" />}
              {availability && <span className={`availability-badge ${availability.disposition}`} data-availability={availability.disposition}
                aria-label={availabilityLabel(availability)} title={availabilityLabel(availability)}>
                {availability.disposition === "starting" ? "S" : availability.disposition === "findable" ? "F" : availability.disposition === "absent" ? "×" : "…"}
              </span>}
              {showRole && <img src={characterRoleOverlay(assignedRole)} alt="" className="role-overlay"
                data-role={assignedRole} aria-hidden="true" />}
              {stageId && <span className="weapon-stage" title={`${definition.name} orb stage: ${stage ?? "unknown"}`}>{stage ?? "–"}</span>}
              {manual && <span className="manual-indicator" aria-hidden="true">M</span>}
            </button>
            {gpId && <button type="button" className={`gp-badge ${gpHint}`} data-gp-state={gpHint}
              aria-label={`${definition.name}: ${gpLabel}`} aria-pressed={gpHint === "unknown" ? "mixed" : gpHint === "required"}
              title={`${definition.name}: ${gpLabel}. Click to mark ${nextGpLabel}; ownership is unchanged.`}
              onClick={(event) => { event.stopPropagation(); onToggleGp?.(gpId); }}>{gpHint === "unknown" ? "·" : "GP"}</button>}
            {forgeMarker && <RequirementMarker active={weapon === target} symbol="♛"
              label={`${definition.name}: Weapon Master ${weapon === target ? "target" : "target unmarked"}`}
              locked={weaponMode === "specific"} onClick={() => onWeaponTarget?.(weapon)} />}
            {seedMarker && <RequirementMarker active={mtr.seeds.includes(seed)} symbol="M"
              label={`${definition.name}: Mana Tree Revival ${mtr.seeds.includes(seed) ? "mandatory" : "mandatory unmarked"}`}
              locked={mandatoryMode === "specific"} onClick={() => onMandatorySeed?.(seed)} />}
            {mode === "square" && character && <span className="square-character-label">{definition.name}</span>}
          </div>;
        })}</div>
      </section>)}
    </div>
    {!onCloseInventoryWindow && <p className="panel-note">Click items for session marks; randomized characters open a role picker. Weapon numbers show orb stages.</p>}
    {rolePicker && isRoleRandomized(world, rolePicker.slot) && createPortal(<div className="role-picker"
      role="dialog" aria-label={`${rolePicker.slot} randomized role`} style={{ left: rolePicker.left, top: rolePicker.top }}>
      <div className="role-picker-heading"><strong>{rolePicker.slot} slot · role</strong>
        <button type="button" aria-label="Close role picker" onClick={() => setRolePicker(null)}>×</button></div>
      <div className="role-picker-options">{(["unknown", ...CHARACTERS] as Role[]).map((role) =>
        <button type="button" key={role} aria-pressed={world.roles[rolePicker.slot] === role}
          onClick={() => { onSetRole(rolePicker.slot, role); setRolePicker(null); }}>
          <img src={characterRoleOverlay(role)} alt="" />{role === "unknown" ? "Unknown (?)" : ROLE_LABELS[role]}
        </button>)}</div>
      <button type="button" className="role-manual" onClick={() => onToggleManualItem(rolePicker.slot)}>
        {manualItems.has(rolePicker.slot) ? "Clear session presence mark" : "Mark slot present for session"}
      </button>
    </div>, document.body)}
  </aside>;
}

function RequirementMarker({ active, symbol, label, locked, onClick }: {
  active: boolean; symbol: string; label: string; locked: boolean; onClick: () => void;
}) {
  return <button type="button" className={`gp-badge goal-badge ${active ? "required" : "unknown"}`}
    aria-label={label} aria-pressed={active} aria-disabled={locked} title={locked ? `${label} · configured` : label}
    onClick={event => { event.stopPropagation(); if (!locked) onClick(); }}>{active ? symbol : "·"}</button>;
}

import { getLoadoutOption } from './characterConfig';
import { getLoadoutFromLoot } from './dungeonMap';
import type { LoadoutId, LootItemKind, PlayerBuffs } from './types';

export interface ZoneState {
  radius: number;
  maxRadius: number;
  phaseLabel: string;
  isShrinking: boolean;
  secondsToNext: number;
}

const DEFAULT_ZONE_MAX_RADIUS = 21.5;

const ZONE_STAGES: Array<{
  duration: number;
  startFrac: number;
  endFrac: number;
  shrinking: boolean;
  label: string;
}> = [
  { duration: 16, startFrac: 1.0, endFrac: 1.0, shrinking: false, label: 'Ring 1 Hold' },
  { duration: 24, startFrac: 1.0, endFrac: 0.65, shrinking: true, label: 'Mist Closing' },
  { duration: 12, startFrac: 0.65, endFrac: 0.65, shrinking: false, label: 'Ring 2 Hold' },
  { duration: 24, startFrac: 0.65, endFrac: 0.38, shrinking: true, label: 'Mist Closing' },
  { duration: 10, startFrac: 0.38, endFrac: 0.38, shrinking: false, label: 'Ring 3 Hold' },
  { duration: 22, startFrac: 0.38, endFrac: 0.16, shrinking: true, label: 'Final Close' },
];

export function computeShrinkingZoneState(
  elapsedSec: number,
  maxRadius = DEFAULT_ZONE_MAX_RADIUS
): ZoneState {
  let remaining = Math.max(0, elapsedSec);
  const finalRadius = Number(Math.max(4.0, maxRadius * 0.16).toFixed(2));

  for (const stage of ZONE_STAGES) {
    if (remaining <= stage.duration) {
      const t = stage.duration > 0 ? remaining / stage.duration : 1;
      const startR = stage.startFrac === 0.16 ? finalRadius : maxRadius * stage.startFrac;
      const endR = stage.endFrac === 0.16 ? finalRadius : maxRadius * stage.endFrac;
      const radius = startR + (endR - startR) * t;
      return {
        radius: Number(radius.toFixed(2)),
        maxRadius,
        phaseLabel: stage.shrinking
          ? `${stage.label} (${Math.ceil(stage.duration - remaining)}s)`
          : `${stage.label} · ${Math.ceil(stage.duration - remaining)}s`,
        isShrinking: stage.shrinking,
        secondsToNext: Math.ceil(stage.duration - remaining),
      };
    }
    remaining -= stage.duration;
  }

  return {
    radius: finalRadius,
    maxRadius,
    phaseLabel: 'Sanctum Showdown',
    isShrinking: false,
    secondsToNext: 0,
  };
}

export function isInsideSafeZone(
  wx: number,
  wy: number,
  centerX: number,
  centerY: number,
  radius: number
): boolean {
  const dx = wx - centerX;
  const dy = wy - centerY;
  return dx * dx + dy * dy <= radius * radius;
}

export interface LootEffectResult {
  nextBuffs: PlayerBuffs;
  hpHeal: number;
  manaRestore: number;
  staminaRestore: number;
  invisibilitySeconds: number;
  hasteSeconds: number;
  wardSeconds: number;
  swapLoadout?: LoadoutId;
  feedbackText: string;
  feedbackColor: string;
}

export function applyLootToBuffs(
  kind: LootItemKind,
  buffs: PlayerBuffs,
  hasMana: boolean
): LootEffectResult {
  const nextBuffs: PlayerBuffs = {
    ...buffs,
    itemsCollected: buffs.itemsCollected + 1,
  };

  if (kind === 'effect_healing') {
    return {
      nextBuffs,
      hpHeal: 48,
      manaRestore: hasMana ? 40 : 0,
      staminaRestore: hasMana ? 25 : 50,
      invisibilitySeconds: 0,
      hasteSeconds: 0,
      wardSeconds: 0,
      feedbackText: '+48 HP Mending!',
      feedbackColor: '#4e7342',
    };
  }

  if (kind === 'effect_invisibility') {
    return {
      nextBuffs,
      hpHeal: 0,
      manaRestore: 0,
      staminaRestore: 20,
      invisibilitySeconds: 7.5,
      hasteSeconds: 0,
      wardSeconds: 0,
      feedbackText: 'Invisible 7.5s!',
      feedbackColor: '#4d5d75',
    };
  }

  if (kind === 'effect_haste') {
    return {
      nextBuffs,
      hpHeal: 0,
      manaRestore: 0,
      staminaRestore: 35,
      invisibilitySeconds: 0,
      hasteSeconds: 8.5,
      wardSeconds: 0,
      feedbackText: 'Haste 8.5s!',
      feedbackColor: '#3f7a5a',
    };
  }

  if (kind === 'effect_ward') {
    nextBuffs.maxHpBonus += 15;
    return {
      nextBuffs,
      hpHeal: 15,
      manaRestore: 0,
      staminaRestore: 0,
      invisibilitySeconds: 0,
      hasteSeconds: 0,
      wardSeconds: 9.0,
      feedbackText: 'Iron Ward 9s!',
      feedbackColor: '#b36b22',
    };
  }

  const swapLoadout = getLoadoutFromLoot(kind);
  if (swapLoadout) {
    nextBuffs.weaponSwaps += 1;
    nextBuffs.damageBonusPct += 8;
    const classGuess =
      swapLoadout === 'sword_shield' ||
      swapLoadout === 'greataxe' ||
      swapLoadout === 'halberd'
        ? 'fighter'
        : swapLoadout === 'longbow' ||
          swapLoadout === 'crossbow' ||
          swapLoadout === 'javelin'
        ? 'ranger'
        : 'wizard';
    const opt = getLoadoutOption(classGuess, swapLoadout);
    return {
      nextBuffs,
      hpHeal: 0,
      manaRestore: 30,
      staminaRestore: 25,
      invisibilitySeconds: 0,
      hasteSeconds: 0,
      wardSeconds: 0,
      swapLoadout,
      feedbackText: `Equipped: ${opt.label}!`,
      feedbackColor: '#a83c2b',
    };
  }

  return {
    nextBuffs,
    hpHeal: 25,
    manaRestore: 0,
    staminaRestore: 0,
    invisibilitySeconds: 0,
    hasteSeconds: 0,
    wardSeconds: 0,
    feedbackText: '+25 HP',
    feedbackColor: '#4e7342',
  };
}

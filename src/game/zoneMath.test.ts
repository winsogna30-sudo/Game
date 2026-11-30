import test from 'node:test';
import assert from 'node:assert/strict';
import {
  applyLootToBuffs,
  computeShrinkingZoneState,
  isInsideSafeZone,
} from './zoneMath';

test('computeShrinkingZoneState stays full during initial hold then shrinks monotonically', () => {
  const t0 = computeShrinkingZoneState(0, 30.0);
  const t10 = computeShrinkingZoneState(10, 30.0);
  const t24 = computeShrinkingZoneState(24, 30.0);
  const t60 = computeShrinkingZoneState(60, 30.0);
  const t150 = computeShrinkingZoneState(150, 30.0);

  assert.equal(t0.radius, 30.0);
  assert.equal(t0.radius, t10.radius);
  assert.equal(t0.isShrinking, false);
  assert.equal(t24.isShrinking, true);
  assert.ok(t24.radius < t10.radius);
  assert.ok(t60.radius < t24.radius);
  assert.equal(t150.radius, 4.8);
});

test('isInsideSafeZone accurately detects points inside and outside the ring', () => {
  assert.equal(isInsideSafeZone(22, 22, 22, 22, 5), true);
  assert.equal(isInsideSafeZone(26, 22, 22, 22, 5), true);
  assert.equal(isInsideSafeZone(28, 22, 22, 22, 5), false);
});

test('applyLootToBuffs applies healing, invisibility, haste, ward, and weapon swaps', () => {
  const base = {
    damageBonusPct: 0,
    speedBonus: 0,
    maxHpBonus: 0,
    itemsCollected: 0,
    weaponSwaps: 0,
  };

  const rHeal = applyLootToBuffs('effect_healing', base, false);
  assert.equal(rHeal.hpHeal, 48);
  assert.equal(rHeal.manaRestore, 0);
  assert.ok(rHeal.staminaRestore >= 50);

  const rInvis = applyLootToBuffs('effect_invisibility', rHeal.nextBuffs, true);
  assert.ok(rInvis.invisibilitySeconds >= 7);

  const rHaste = applyLootToBuffs('effect_haste', rInvis.nextBuffs, true);
  assert.ok(rHaste.hasteSeconds >= 8);

  const rWard = applyLootToBuffs('effect_ward', rHaste.nextBuffs, true);
  assert.ok(rWard.wardSeconds >= 8);
  assert.equal(rWard.nextBuffs.maxHpBonus, 15);

  const rSwap = applyLootToBuffs('weapon_frostweave', rWard.nextBuffs, true);
  assert.equal(rSwap.swapLoadout, 'frostweave');
  assert.equal(rSwap.nextBuffs.weaponSwaps, 1);
  assert.equal(rSwap.nextBuffs.damageBonusPct, 8);
});

import test from 'node:test';
import assert from 'node:assert/strict';
import {
  circleIntersectsCircle,
  computeKnockbackVector,
  isPointInAttackCone,
} from './combatMath';

test('isPointInAttackCone hits targets inside range and arc and rejects behind targets', () => {
  // Aiming +X, target straight ahead at (3, 0) within range 2.0 + 0.4
  assert.equal(
    isPointInAttackCone(1, 0, 1, 0, 3, 0, 0.4, 2.0, Math.PI / 3),
    true
  );

  // Target directly behind (-2, 0)
  assert.equal(
    isPointInAttackCone(1, 0, 1, 0, -2, 0, 0.4, 2.0, Math.PI / 3),
    false
  );

  // Full 360 nova hits behind too
  assert.equal(
    isPointInAttackCone(1, 0, 1, 0, -0.5, 0, 0.4, 2.0, Math.PI),
    true
  );
});

test('circleIntersectsCircle detects overlapping and separated circles', () => {
  assert.equal(circleIntersectsCircle(0, 0, 0.5, 0.8, 0, 0.5), true);
  assert.equal(circleIntersectsCircle(0, 0, 0.4, 1.2, 0, 0.4), false);
});

test('computeKnockbackVector points away from attacker with target strength', () => {
  const kb = computeKnockbackVector(2, 2, 5, 6, 5);
  assert.ok(Math.abs(Math.hypot(kb.kx, kb.ky) - 5) < 1e-6);
  assert.ok(kb.kx > 0 && kb.ky > 0);
});

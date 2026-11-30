/**
 * Pure combat geometry and angle helpers decoupled from Canvas/DOM.
 */

export function normalizeAngle(rad: number): number {
  let a = rad;
  while (a > Math.PI) a -= Math.PI * 2;
  while (a < -Math.PI) a += Math.PI * 2;
  return a;
}

export function isPointInAttackCone(
  originX: number,
  originY: number,
  aimX: number,
  aimY: number,
  targetX: number,
  targetY: number,
  targetRadius: number,
  maxRange: number,
  halfAngleRad: number
): boolean {
  const dx = targetX - originX;
  const dy = targetY - originY;
  const dist = Math.hypot(dx, dy);
  if (dist > maxRange + targetRadius) return false;
  if (dist < 1e-4) return true;

  // Full 360 check if halfAngle >= PI
  if (halfAngleRad >= Math.PI - 0.01) return true;

  const aimAngle = Math.atan2(aimY, aimX);
  const targetAngle = Math.atan2(dy, dx);
  const delta = Math.abs(normalizeAngle(targetAngle - aimAngle));

  // Add slight angular forgiveness proportional to target radius at close distance
  const radiusAngle = Math.asin(Math.min(1, targetRadius / Math.max(dist, targetRadius)));
  return delta <= halfAngleRad + radiusAngle;
}

export function circleIntersectsCircle(
  ax: number,
  ay: number,
  ar: number,
  bx: number,
  by: number,
  br: number
): boolean {
  const dx = ax - bx;
  const dy = ay - by;
  const sum = ar + br;
  return dx * dx + dy * dy <= sum * sum;
}

export function computeKnockbackVector(
  fromX: number,
  fromY: number,
  toX: number,
  toY: number,
  strength: number
): { kx: number; ky: number } {
  const dx = toX - fromX;
  const dy = toY - fromY;
  const len = Math.hypot(dx, dy);
  if (len < 1e-5) {
    return { kx: strength, ky: 0 };
  }
  return {
    kx: (dx / len) * strength,
    ky: (dy / len) * strength,
  };
}

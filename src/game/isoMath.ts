import type { ArenaProp, ArenaTile } from './types';

export const TILE_WIDTH = 96;
export const TILE_HEIGHT = 48;

export interface ScreenPoint {
  x: number;
  y: number;
}

export interface WorldPoint {
  wx: number;
  wy: number;
}

export function worldToScreen(
  wx: number,
  wy: number,
  wz: number,
  cameraWx: number,
  cameraWy: number,
  viewportWidth: number,
  viewportHeight: number
): ScreenPoint {
  const relX = wx - cameraWx;
  const relY = wy - cameraWy;
  const halfW = TILE_WIDTH * 0.5;
  const halfH = TILE_HEIGHT * 0.5;

  const isoX = (relX - relY) * halfW;
  const isoY = (relX + relY) * halfH - wz * TILE_HEIGHT;

  return {
    x: viewportWidth * 0.5 + isoX,
    y: viewportHeight * 0.5 + isoY,
  };
}

export function screenToWorld(
  sx: number,
  sy: number,
  cameraWx: number,
  cameraWy: number,
  viewportWidth: number,
  viewportHeight: number
): WorldPoint {
  const isoX = sx - viewportWidth * 0.5;
  const isoY = sy - viewportHeight * 0.5;
  const halfW = TILE_WIDTH * 0.5;
  const halfH = TILE_HEIGHT * 0.5;

  const relX = (isoX / halfW + isoY / halfH) * 0.5;
  const relY = (isoY / halfH - isoX / halfW) * 0.5;

  return {
    wx: relX + cameraWx,
    wy: relY + cameraWy,
  };
}

/**
 * Converts screen-space input (ix: -1..1 right, iy: -1..1 down)
 * into normalized isometric world-space velocity.
 */
export function screenInputToWorldVelocity(
  ix: number,
  iy: number,
  speed: number
): { vx: number; vy: number } {
  if (ix === 0 && iy === 0) {
    return { vx: 0, vy: 0 };
  }
  // Map screen axes to iso world axes:
  // Screen Up (iy = -1) -> (-1, -1)
  // Screen Right (ix = +1) -> (+1, -1)
  const rawX = iy + ix;
  const rawY = iy - ix;
  const len = Math.hypot(rawX, rawY);
  if (len < 1e-6) {
    return { vx: 0, vy: 0 };
  }
  return {
    vx: (rawX / len) * speed,
    vy: (rawY / len) * speed,
  };
}

/**
 * Computes a normalized world-space unit direction vector from an entity
 * toward a cursor target in world coordinates, returning null inside deadzone.
 */
export function computeCursorDirection(
  fromWx: number,
  fromWy: number,
  targetWx: number,
  targetWy: number,
  deadzone = 0.25
): { dx: number; dy: number } | null {
  const rx = targetWx - fromWx;
  const ry = targetWy - fromWy;
  const dist = Math.hypot(rx, ry);
  if (dist <= deadzone || dist < 1e-6) {
    return null;
  }
  return {
    dx: rx / dist,
    dy: ry / dist,
  };
}

/**
 * Resolves circle collision against solid grid tiles and solid circular props
 * so movement slides smoothly along edges instead of snagging.
 */
export function resolveArenaCollision(
  nextWx: number,
  nextWy: number,
  radius: number,
  gridSize: number,
  tiles: ArenaTile[][],
  props: ArenaProp[]
): WorldPoint {
  let x = nextWx;
  let y = nextWy;

  // Clamp loosely inside outer bounds
  const minBound = 0.5 + radius;
  const maxBound = gridSize - 0.5 - radius;
  x = Math.max(minBound, Math.min(maxBound, x));
  y = Math.max(minBound, Math.min(maxBound, y));

  const centerGx = Math.floor(x);
  const centerGy = Math.floor(y);

  // Check surrounding 3x3 tiles (each tile occupies [gx, gx+1] x [gy, gy+1])
  for (let gy = centerGy - 1; gy <= centerGy + 1; gy++) {
    for (let gx = centerGx - 1; gx <= centerGx + 1; gx++) {
      const tile = tiles[gy]?.[gx];
      const isSolid = !tile || tile.solid;
      if (!isSolid) continue;

      const closestX = Math.max(gx, Math.min(x, gx + 1));
      const closestY = Math.max(gy, Math.min(y, gy + 1));
      const dx = x - closestX;
      const dy = y - closestY;
      const distSq = dx * dx + dy * dy;

      if (distSq < radius * radius) {
        const dist = Math.sqrt(distSq);
        if (dist > 1e-6) {
          const push = radius - dist;
          x += (dx / dist) * push;
          y += (dy / dist) * push;
        } else {
          // Fallback push out from tile center
          const cx = gx + 0.5;
          const cy = gy + 0.5;
          const ox = x - cx;
          const oy = y - cy;
          if (Math.abs(ox) > Math.abs(oy)) {
            x = ox >= 0 ? gx + 1 + radius : gx - radius;
          } else {
            y = oy >= 0 ? gy + 1 + radius : gy - radius;
          }
        }
      }
    }
  }

  // Check solid circular props (pillars, braziers, crates, dummy)
  for (let i = 0; i < props.length; i++) {
    const prop = props[i];
    if (!prop.solid) continue;
    const dx = x - prop.wx;
    const dy = y - prop.wy;
    const minDist = radius + prop.radius;
    const distSq = dx * dx + dy * dy;
    if (distSq < minDist * minDist) {
      const dist = Math.sqrt(distSq);
      if (dist > 1e-6) {
        const push = minDist - dist;
        x += (dx / dist) * push;
        y += (dy / dist) * push;
      } else {
        x += minDist;
      }
    }
  }

  return { wx: x, wy: y };
}

/**
 * Exponential frame-rate independent damping for smooth camera follow.
 */
export function dampCamera(
  currentX: number,
  currentY: number,
  targetX: number,
  targetY: number,
  lambda: number,
  dt: number
): { x: number; y: number } {
  const factor = 1 - Math.exp(-lambda * Math.max(0, dt));
  return {
    x: currentX + (targetX - currentX) * factor,
    y: currentY + (targetY - currentY) * factor,
  };
}

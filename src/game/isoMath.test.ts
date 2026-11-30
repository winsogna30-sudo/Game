import test from 'node:test';
import assert from 'node:assert/strict';
import { createSimplifiedArenaMap } from './arenaMap';
import {
  computeCursorDirection,
  dampCamera,
  resolveArenaCollision,
  screenInputToWorldVelocity,
  screenToWorld,
  worldToScreen,
} from './isoMath';

test('worldToScreen and screenToWorld round-trip accurately at ground elevation', () => {
  const camX = 8.0;
  const camY = 8.0;
  const vw = 1440;
  const vh = 900;

  const screen = worldToScreen(5.8, 8.2, 0, camX, camY, vw, vh);
  const back = screenToWorld(screen.x, screen.y, camX, camY, vw, vh);

  assert.ok(Math.abs(back.wx - 5.8) < 1e-6);
  assert.ok(Math.abs(back.wy - 8.2) < 1e-6);
});

test('screenInputToWorldVelocity maps screen directions to intuitive isometric movement', () => {
  const speed = 4.0;

  // Screen Up (iy = -1) moves pure negative screen Y
  const up = screenInputToWorldVelocity(0, -1, speed);
  const upScreen = worldToScreen(up.vx, up.vy, 0, 0, 0, 1000, 1000);
  assert.ok(Math.abs(upScreen.x - 500) < 1e-6);
  assert.ok(upScreen.y < 500);

  // Screen Right (ix = +1) moves pure positive screen X
  const right = screenInputToWorldVelocity(1, 0, speed);
  const rightScreen = worldToScreen(right.vx, right.vy, 0, 0, 0, 1000, 1000);
  assert.ok(rightScreen.x > 500);
  assert.ok(Math.abs(rightScreen.y - 500) < 1e-6);

  // Magnitude is normalized to speed in all directions
  const diag = screenInputToWorldVelocity(1, -1, speed);
  assert.ok(Math.abs(Math.hypot(up.vx, up.vy) - speed) < 1e-6);
  assert.ok(Math.abs(Math.hypot(right.vx, right.vy) - speed) < 1e-6);
  assert.ok(Math.abs(Math.hypot(diag.vx, diag.vy) - speed) < 1e-6);
});

test('computeCursorDirection normalizes cursor vector and returns null inside deadzone', () => {
  assert.equal(computeCursorDirection(10, 10, 10.1, 10.1, 0.25), null);
  assert.equal(computeCursorDirection(10, 10, 10, 10, 0.25), null);

  const dir = computeCursorDirection(10, 10, 13, 14, 0.25);
  assert.ok(dir !== null);
  assert.ok(Math.abs(dir.dx - 0.6) < 1e-6);
  assert.ok(Math.abs(dir.dy - 0.8) < 1e-6);
  assert.ok(Math.abs(Math.hypot(dir.dx, dir.dy) - 1) < 1e-6);
});

test('resolveArenaCollision prevents walking through perimeter walls and pillars', () => {
  const map = createSimplifiedArenaMap();

  // Attempt to walk deep into west wall tile (gx = 0, gy = 5)
  const clampedWall = resolveArenaCollision(0.4, 5.5, 0.28, map.size, map.tiles, map.props);
  assert.ok(clampedWall.wx >= 1.27, `Expected wx >= 1.27, got ${clampedWall.wx}`);

  // Attempt to walk inside NW pillar at (4.5, 4.5) with radius 0.42
  const pushedPillar = resolveArenaCollision(4.55, 4.52, 0.28, map.size, map.tiles, map.props);
  const distFromPillar = Math.hypot(pushedPillar.wx - 4.5, pushedPillar.wy - 4.5);
  assert.ok(distFromPillar >= 0.42 + 0.28 - 1e-5);
});

test('dampCamera converges monotonically toward target position', () => {
  let cx = 2;
  let cy = 3;
  const tx = 8;
  const ty = 8;

  const prevDist = Math.hypot(tx - cx, ty - cy);
  const next = dampCamera(cx, cy, tx, ty, 8, 0.016);
  const nextDist = Math.hypot(tx - next.x, ty - next.y);

  assert.ok(nextDist < prevDist);
  assert.ok(nextDist > 0);
});

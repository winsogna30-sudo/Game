import test from 'node:test';
import assert from 'node:assert/strict';
import {
  createDungeonMap,
  DUNGEON_GRID_SIZE,
  findRoomAtPoint,
  pickRandomPlayerSpawns,
  revealExploredTiles,
} from './dungeonMap';

test('createDungeonMap generates connected 44x44 9-room dungeon with scarce loot across seeds', () => {
  for (const seed of [1, 7, 42, 99]) {
    const map = createDungeonMap(seed, 4);
    assert.equal(map.size, DUNGEON_GRID_SIZE);
    assert.equal(map.size, 44);
    assert.equal(map.rooms.length, 9);
    assert.equal(map.chests.length, 2);
    assert.equal(map.initialLoot.length, 1);
    assert.equal(map.enemySpawns.length, 4);

    // Spawn tile must be walkable floor
    const sx = Math.floor(map.spawnPoint.wx);
    const sy = Math.floor(map.spawnPoint.wy);
    assert.equal(map.tiles[sy][sx].solid, false);

    // BFS from spawnPoint must reach every room center
    const visited = new Set<string>();
    const queue: Array<[number, number]> = [[sx, sy]];
    visited.add(`${sx},${sy}`);

    while (queue.length > 0) {
      const [cx, cy] = queue.shift()!;
      for (const [dx, dy] of [
        [1, 0],
        [-1, 0],
        [0, 1],
        [0, -1],
      ]) {
        const nx = cx + dx;
        const ny = cy + dy;
        if (
          nx >= 0 &&
          nx < map.size &&
          ny >= 0 &&
          ny < map.size &&
          !map.tiles[ny][nx].solid
        ) {
          const key = `${nx},${ny}`;
          if (!visited.has(key)) {
            visited.add(key);
            queue.push([nx, ny]);
          }
        }
      }
    }

    for (const room of map.rooms) {
      const rx = Math.floor(room.cx);
      const ry = Math.floor(room.cy);
      assert.ok(
        visited.has(`${rx},${ry}`),
        `Room ${room.id} center (${rx},${ry}) should be reachable on seed ${seed}`
      );
    }
  }
});

test('pickRandomPlayerSpawns assigns distinct outer rooms across players', () => {
  const map = createDungeonMap(42, 0);
  assert.equal(map.enemySpawns.length, 0);

  const spawns = pickRandomPlayerSpawns(map, ['p1', 'p2', 'p3', 'p4'], 42);
  const roomIds = new Set(Object.values(spawns).map((s) => s.roomId));
  assert.equal(roomIds.size, 4);
  for (const s of Object.values(spawns)) {
    assert.notEqual(s.roomId, 'sanctum');
    assert.equal(map.tiles[Math.floor(s.wy)][Math.floor(s.wx)].solid, false);
  }
});

test('findRoomAtPoint and revealExploredTiles track room entry and fog reveal', () => {
  const map = createDungeonMap(12);
  const startRoom = findRoomAtPoint(map.rooms, map.spawnPoint.wx, map.spawnPoint.wy);
  assert.ok(startRoom !== null);
  assert.equal(startRoom.id, map.startRoomId);

  const explored = Array.from({ length: map.size }, () =>
    Array.from({ length: map.size }, () => false)
  );
  revealExploredTiles(explored, map.tiles, map.spawnPoint.wx, map.spawnPoint.wy, 4.5);
  assert.equal(
    explored[Math.floor(map.spawnPoint.wy)][Math.floor(map.spawnPoint.wx)],
    true
  );
});

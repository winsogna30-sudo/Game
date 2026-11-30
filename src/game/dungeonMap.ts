import type { ArenaMapData } from './arenaMap';
import type {
  ArenaProp,
  ArenaTile,
  ChestEntity,
  DungeonRoom,
  EnemyArchetype,
  LoadoutId,
  LootDrop,
  LootItemKind,
  TileKind,
} from './types';

export const DUNGEON_GRID_SIZE = 44;
export const DUNGEON_ZONE_MAX_RADIUS = 30.0;

export interface DungeonEnemySpawn {
  archetype: EnemyArchetype;
  wx: number;
  wy: number;
  roomId: string;
}

export interface DungeonMapData extends ArenaMapData {
  seed: number;
  rooms: DungeonRoom[];
  startRoomId: string;
  zoneCenter: { wx: number; wy: number };
  chests: ChestEntity[];
  initialLoot: LootDrop[];
  enemySpawns: DungeonEnemySpawn[];
}

function createRng(seed: number): () => number {
  let state = (seed >>> 0) || 1337;
  return () => {
    state = (state * 1664525 + 1013904223) >>> 0;
    return state / 4294967296;
  };
}

function hash2D(x: number, y: number, seed: number): number {
  const n = Math.sin(x * 127.1 + y * 311.7 + seed * 19.3) * 43758.5453123;
  return n - Math.floor(n);
}

const LOOT_LABELS: Record<LootItemKind, string> = {
  effect_healing: 'Elixir of Mending',
  effect_invisibility: 'Shadowveil Cloak',
  effect_haste: 'Quicksilver Vial',
  effect_ward: 'Iron Aegis Scroll',
  weapon_sword_shield: 'Vanguard Blade',
  weapon_greataxe: 'Iron Greataxe',
  weapon_halberd: 'Steel Halberd',
  weapon_longbow: 'Ashwood Longbow',
  weapon_crossbow: 'Heavy Crossbow',
  weapon_javelin: 'War Javelin',
  weapon_pyromancy: 'Ember Tome',
  weapon_frostweave: 'Rime Grimoire',
  weapon_stormcaller: 'Storm Codex',
};

const WEAPON_LOOT_MAP: Partial<Record<LootItemKind, LoadoutId>> = {
  weapon_sword_shield: 'sword_shield',
  weapon_greataxe: 'greataxe',
  weapon_halberd: 'halberd',
  weapon_longbow: 'longbow',
  weapon_crossbow: 'crossbow',
  weapon_javelin: 'javelin',
  weapon_pyromancy: 'pyromancy',
  weapon_frostweave: 'frostweave',
  weapon_stormcaller: 'stormcaller',
};

export const RARE_LOOT_POOL: LootItemKind[] = [
  'effect_healing',
  'effect_invisibility',
  'weapon_frostweave',
  'effect_haste',
  'weapon_greataxe',
  'effect_ward',
  'weapon_crossbow',
  'weapon_stormcaller',
  'effect_invisibility',
  'weapon_halberd',
  'effect_healing',
  'weapon_javelin',
  'weapon_pyromancy',
];

export function getLootLabel(kind: LootItemKind): string {
  return LOOT_LABELS[kind];
}

export function getLoadoutFromLoot(kind: LootItemKind): LoadoutId | null {
  return WEAPON_LOOT_MAP[kind] ?? null;
}

export function createDungeonMap(seed = 1, monsterCount = 4): DungeonMapData {
  const rng = createRng(seed);
  const size = DUNGEON_GRID_SIZE;
  const mid = size / 2; // 22

  // Start filled with solid stone walls
  const tiles: ArenaTile[][] = [];
  for (let gy = 0; gy < size; gy++) {
    const row: ArenaTile[] = [];
    for (let gx = 0; gx < size; gx++) {
      row.push({
        gx,
        gy,
        kind: 'wall',
        elevation: 0.72,
        seed: hash2D(gx, gy, seed),
        solid: true,
      });
    }
    tiles.push(row);
  }

  const carveRect = (
    rx: number,
    ry: number,
    rw: number,
    rh: number,
    floorKind: TileKind = 'flagstone',
    elevation = 0
  ) => {
    for (let gy = ry; gy < ry + rh; gy++) {
      for (let gx = rx; gx < rx + rw; gx++) {
        if (gx <= 0 || gy <= 0 || gx >= size - 1 || gy >= size - 1) continue;
        const tile = tiles[gy][gx];
        tile.solid = false;
        tile.elevation = elevation;
        tile.kind =
          floorKind === 'flagstone' && tile.seed > 0.8
            ? 'mossStone'
            : floorKind;
      }
    }
  };

  // Spacious 3-tile-wide corridor carver (Manhattan L-bend)
  const carveCorridor = (x0: number, y0: number, x1: number, y1: number) => {
    const stepX = x1 >= x0 ? 1 : -1;
    let cx = x0;
    while (cx !== x1) {
      carveRect(cx, y0, 3, 3, 'flagstone', 0);
      cx += stepX;
    }
    carveRect(x1, y0, 3, 3, 'flagstone', 0);

    const stepY = y1 >= y0 ? 1 : -1;
    let cy = y0;
    while (cy !== y1) {
      carveRect(x1, cy, 3, 3, 'flagstone', 0);
      cy += stepY;
    }
    carveRect(x1, y1, 3, 3, 'flagstone', 0);
  };

  // 9 spacious rooms across 44x44 tiles (Grand Sanctum + 8 outer chambers)
  const rooms: DungeonRoom[] = [
    {
      id: 'sanctum',
      name: 'Grand Sanctum',
      gx: 16,
      gy: 16,
      w: 12,
      h: 12,
      cx: 22,
      cy: 22,
      isCenter: true,
      discovered: false,
    },
    {
      id: 'north-armory',
      name: 'North Armory',
      gx: 17,
      gy: 2,
      w: 10,
      h: 8,
      cx: 22,
      cy: 6,
      isCenter: false,
      discovered: false,
    },
    {
      id: 'ne-archive',
      name: 'Northeast Archive',
      gx: 33,
      gy: 3,
      w: 8,
      h: 8,
      cx: 37,
      cy: 7,
      isCenter: false,
      discovered: false,
    },
    {
      id: 'east-vault',
      name: 'East Vault',
      gx: 34,
      gy: 18,
      w: 8,
      h: 8,
      cx: 38,
      cy: 22,
      isCenter: false,
      discovered: false,
    },
    {
      id: 'se-guardhall',
      name: 'Southeast Guardhall',
      gx: 33,
      gy: 33,
      w: 8,
      h: 8,
      cx: 37,
      cy: 37,
      isCenter: false,
      discovered: false,
    },
    {
      id: 'south-crypt',
      name: 'Sunken Crypt',
      gx: 17,
      gy: 34,
      w: 10,
      h: 8,
      cx: 22,
      cy: 38,
      isCenter: false,
      discovered: false,
    },
    {
      id: 'sw-shrine',
      name: 'Moss Shrine',
      gx: 3,
      gy: 33,
      w: 8,
      h: 8,
      cx: 7,
      cy: 37,
      isCenter: false,
      discovered: false,
    },
    {
      id: 'west-barracks',
      name: 'West Barracks',
      gx: 2,
      gy: 18,
      w: 8,
      h: 8,
      cx: 6,
      cy: 22,
      isCenter: false,
      discovered: false,
    },
    {
      id: 'nw-library',
      name: 'Northwest Library',
      gx: 3,
      gy: 3,
      w: 8,
      h: 8,
      cx: 7,
      cy: 7,
      isCenter: false,
      discovered: false,
    },
  ];

  // Carve rooms
  for (const r of rooms) {
    carveRect(
      r.gx,
      r.gy,
      r.w,
      r.h,
      r.id === 'sw-shrine' ? 'mossStone' : 'flagstone',
      0
    );
  }

  // Carve raised central dais in Grand Sanctum
  carveRect(20, 20, 4, 4, 'dais', 0.08);

  // Carve outer ring corridors connecting all 8 perimeter rooms
  const outerRooms = rooms.filter((r) => !r.isCenter);
  for (let i = 0; i < outerRooms.length; i++) {
    const a = outerRooms[i];
    const b = outerRooms[(i + 1) % outerRooms.length];
    carveCorridor(
      Math.floor(a.cx) - 1,
      Math.floor(a.cy) - 1,
      Math.floor(b.cx) - 1,
      Math.floor(b.cy) - 1
    );
  }

  // 4 cardinal spokes into the Grand Sanctum
  carveCorridor(21, 9, 21, 16);
  carveCorridor(21, 28, 21, 34);
  carveCorridor(10, 21, 16, 21);
  carveCorridor(28, 21, 34, 21);

  // Diagonal inner connectors so corner chambers also have shorter routes toward the core
  carveCorridor(10, 10, 16, 17);
  carveCorridor(33, 10, 27, 17);
  carveCorridor(10, 33, 16, 26);
  carveCorridor(33, 33, 27, 26);

  // Pick a random starting outer room per seed (ArenaCanvas marks actual spawn room discovered)
  const startIdx = Math.floor(rng() * outerRooms.length);
  const startRoom = outerRooms[startIdx];

  const spawnPoint = {
    wx: startRoom.cx - 0.5,
    wy: startRoom.cy - 0.5,
  };

  // Props in Grand Sanctum and side chambers
  const props: ArenaProp[] = [
    {
      id: 'sanctum-brazier',
      kind: 'brazier',
      wx: mid,
      wy: mid,
      radius: 0.48,
      height: 0.95,
      seed: 0.14,
      solid: true,
    },
    { id: 'sanctum-pillar-nw', kind: 'pillar', wx: 18.0, wy: 18.0, radius: 0.4, height: 1.55, seed: 0.21, solid: true },
    { id: 'sanctum-pillar-ne', kind: 'pillar', wx: 26.0, wy: 18.0, radius: 0.4, height: 1.55, seed: 0.42, solid: true },
    { id: 'sanctum-pillar-sw', kind: 'pillar', wx: 18.0, wy: 26.0, radius: 0.4, height: 1.55, seed: 0.63, solid: true },
    { id: 'sanctum-pillar-se', kind: 'pillar', wx: 26.0, wy: 26.0, radius: 0.4, height: 1.55, seed: 0.84, solid: true },
    { id: 'sanctum-banner-n', kind: 'banner', wx: 20.0, wy: 16.4, radius: 0.24, height: 1.6, seed: 0.35, solid: true },
    { id: 'sanctum-banner-s', kind: 'banner', wx: 24.0, wy: 16.4, radius: 0.24, height: 1.6, seed: 0.72, solid: true },
  ];

  // Add sparse decorative crates / dummies along corners of outer chambers
  outerRooms.forEach((r, idx) => {
    if (idx % 2 === 0) {
      props.push({
        id: `crate-${r.id}`,
        kind: 'crate',
        wx: r.gx + r.w - 1.5,
        wy: r.gy + 1.5,
        radius: 0.36,
        height: 0.6,
        seed: 0.3 + idx * 0.13,
        solid: true,
      });
    } else {
      props.push({
        id: `dummy-${r.id}`,
        kind: 'dummy',
        wx: r.gx + 1.5,
        wy: r.gy + r.h - 1.5,
        radius: 0.36,
        height: 1.25,
        seed: 0.5 + idx * 0.09,
        solid: true,
      });
    }
  });

  // Scarce loot chests: only 2 chests across the entire 44x44 dungeon
  const nonStartRooms = outerRooms.filter((r) => r.id !== startRoom.id);
  const chestRooms = [nonStartRooms[1], nonStartRooms[4]].filter(Boolean);
  const chests: ChestEntity[] = chestRooms.map((r, idx) => ({
    id: `chest-${r.id}`,
    wx: r.cx + (idx % 2 === 0 ? 1.5 : -1.5),
    wy: r.cy + (idx % 2 === 0 ? -1.2 : 1.2),
    opened: false,
    seed: (rng() * 0.8 + 0.1 + idx * 0.33) % 1,
  }));

  // Single rare initial relic near the Grand Sanctum approach (invisibility / healing / weapon)
  const starterPool: LootItemKind[] = [
    'effect_invisibility',
    'effect_healing',
    'weapon_frostweave',
    'weapon_greataxe',
  ];
  const initialKind = starterPool[Math.floor(rng() * starterPool.length)];
  const initialLoot: LootDrop[] = [
    {
      id: 'loot-sanctum-approach',
      kind: initialKind,
      label: getLootLabel(initialKind),
      wx: 22.0,
      wy: 18.2,
      bobSeed: 0.65,
      collected: false,
    },
  ];

  // Distribute configurable dungeon monsters across distant rooms and Grand Sanctum
  const clampedMonsters = Math.max(0, Math.min(6, monsterCount));
  const archetypeCycle: EnemyArchetype[] = [
    'warden',
    'bowyer',
    'cultist',
    'warden',
    'bowyer',
    'cultist',
  ];
  const enemySpawns: DungeonEnemySpawn[] = [];
  for (let idx = 0; idx < clampedMonsters; idx++) {
    const archetype = archetypeCycle[idx % archetypeCycle.length];
    if (idx === 3) {
      enemySpawns.push({
        archetype,
        wx: mid + 2.4,
        wy: mid + 2.0,
        roomId: 'sanctum',
      });
    } else {
      const r = nonStartRooms[(idx * 2) % nonStartRooms.length];
      enemySpawns.push({
        archetype,
        wx: r.cx + (idx % 2 === 0 ? -0.8 : 0.8),
        wy: r.cy + (idx % 2 === 0 ? 0.7 : -0.7),
        roomId: r.id,
      });
    }
  }

  return {
    size,
    tiles,
    props,
    spawnPoint,
    seed,
    rooms,
    startRoomId: startRoom.id,
    zoneCenter: { wx: mid, wy: mid },
    chests,
    initialLoot,
    enemySpawns,
  };
}

/**
 * Assigns each multiplayer participant a distinct random outer chamber
 * so everyone starts spread across the dungeon.
 */
export function pickRandomPlayerSpawns(
  map: DungeonMapData,
  peerIds: string[],
  seed: number
): Record<string, { wx: number; wy: number; roomId: string }> {
  const rng = createRng(seed + 7919);
  const outer = map.rooms.filter((r) => !r.isCenter);
  const shuffled = [...outer];
  for (let i = shuffled.length - 1; i > 0; i--) {
    const j = Math.floor(rng() * (i + 1));
    [shuffled[i], shuffled[j]] = [shuffled[j], shuffled[i]];
  }

  const spawns: Record<string, { wx: number; wy: number; roomId: string }> = {};
  peerIds.forEach((pid, idx) => {
    const room = shuffled[idx % shuffled.length];
    spawns[pid] = {
      wx: room.cx - 0.5,
      wy: room.cy - 0.5,
      roomId: room.id,
    };
  });
  return spawns;
}

export function findRoomAtPoint(
  rooms: DungeonRoom[],
  wx: number,
  wy: number
): DungeonRoom | null {
  for (const r of rooms) {
    if (wx >= r.gx && wx <= r.gx + r.w && wy >= r.gy && wy <= r.gy + r.h) {
      return r;
    }
  }
  return null;
}

export function revealExploredTiles(
  explored: boolean[][],
  tiles: ArenaTile[][],
  wx: number,
  wy: number,
  radius = 6.0
): void {
  const size = tiles.length;
  const r2 = radius * radius;
  const minGx = Math.max(0, Math.floor(wx - radius));
  const maxGx = Math.min(size - 1, Math.ceil(wx + radius));
  const minGy = Math.max(0, Math.floor(wy - radius));
  const maxGy = Math.min(size - 1, Math.ceil(wy + radius));

  for (let gy = minGy; gy <= maxGy; gy++) {
    for (let gx = minGx; gx <= maxGx; gx++) {
      const dx = gx + 0.5 - wx;
      const dy = gy + 0.5 - wy;
      if (dx * dx + dy * dy <= r2) {
        explored[gy][gx] = true;
      }
    }
  }
}

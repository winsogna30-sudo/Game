import type { ArenaProp, ArenaTile, TileKind } from './types';

export const ARENA_GRID_SIZE = 16;

export interface ArenaMapData {
  size: number;
  tiles: ArenaTile[][];
  props: ArenaProp[];
  spawnPoint: { wx: number; wy: number };
}

function hash2D(x: number, y: number): number {
  let n = Math.sin(x * 127.1 + y * 311.7) * 43758.5453123;
  return n - Math.floor(n);
}

export function createSimplifiedArenaMap(): ArenaMapData {
  const size = ARENA_GRID_SIZE;
  const tiles: ArenaTile[][] = [];

  for (let gy = 0; gy < size; gy++) {
    const row: ArenaTile[] = [];
    for (let gx = 0; gx < size; gx++) {
      const seed = hash2D(gx, gy);
      const isBorder = gx === 0 || gy === 0 || gx === size - 1 || gy === size - 1;
      const isGateGap =
        (gy === 0 && (gx === 7 || gx === 8)) ||
        (gy === size - 1 && (gx === 7 || gx === 8));

      let kind: TileKind = 'flagstone';
      let elevation = 0;
      let solid = false;

      if (isBorder && !isGateGap) {
        kind = 'wall';
        elevation = 0.72;
        solid = true;
      } else if (isBorder && isGateGap) {
        kind = 'flagstone';
        elevation = 0;
        solid = false;
      } else {
        const distCenter = Math.hypot(gx - 7.5, gy - 7.5);
        if (distCenter < 2.2) {
          kind = 'dais';
          elevation = 0.08;
        } else if (
          gx === 1 ||
          gy === 1 ||
          gx === size - 2 ||
          gy === size - 2
        ) {
          kind = seed > 0.45 ? 'mossStone' : 'grass';
        } else if (seed > 0.78) {
          kind = 'mossStone';
        } else {
          kind = 'flagstone';
        }
      }

      row.push({
        gx,
        gy,
        kind,
        elevation,
        seed,
        solid,
      });
    }
    tiles.push(row);
  }

  // Simplified, readable tactical props with wide >= 2-tile walkways everywhere
  const props: ArenaProp[] = [
    {
      id: 'center-brazier',
      kind: 'brazier',
      wx: 8.0,
      wy: 8.0,
      radius: 0.48,
      height: 0.95,
      seed: 0.14,
      solid: true,
    },
    {
      id: 'pillar-nw',
      kind: 'pillar',
      wx: 4.5,
      wy: 4.5,
      radius: 0.42,
      height: 1.55,
      seed: 0.31,
      solid: true,
    },
    {
      id: 'pillar-ne',
      kind: 'pillar',
      wx: 11.5,
      wy: 4.5,
      radius: 0.42,
      height: 1.55,
      seed: 0.52,
      solid: true,
    },
    {
      id: 'pillar-sw',
      kind: 'pillar',
      wx: 4.5,
      wy: 11.5,
      radius: 0.42,
      height: 1.55,
      seed: 0.73,
      solid: true,
    },
    {
      id: 'pillar-se',
      kind: 'pillar',
      wx: 11.5,
      wy: 11.5,
      radius: 0.42,
      height: 1.55,
      seed: 0.89,
      solid: true,
    },
    {
      id: 'sparring-dummy',
      kind: 'dummy',
      wx: 10.6,
      wy: 7.4,
      radius: 0.38,
      height: 1.25,
      seed: 0.41,
      solid: true,
    },
    {
      id: 'supply-crate-1',
      kind: 'crate',
      wx: 2.8,
      wy: 9.2,
      radius: 0.38,
      height: 0.65,
      seed: 0.63,
      solid: true,
    },
    {
      id: 'supply-crate-2',
      kind: 'crate',
      wx: 2.8,
      wy: 10.2,
      radius: 0.36,
      height: 0.55,
      seed: 0.27,
      solid: true,
    },
    {
      id: 'banner-north-l',
      kind: 'banner',
      wx: 6.4,
      wy: 1.45,
      radius: 0.25,
      height: 1.6,
      seed: 0.19,
      solid: true,
    },
    {
      id: 'banner-north-r',
      kind: 'banner',
      wx: 9.6,
      wy: 1.45,
      radius: 0.25,
      height: 1.6,
      seed: 0.84,
      solid: true,
    },
  ];

  // Spawn player on an open flagstone path facing the central brazier
  const spawnPoint = { wx: 5.8, wy: 8.2 };

  return {
    size,
    tiles,
    props,
    spawnPoint,
  };
}

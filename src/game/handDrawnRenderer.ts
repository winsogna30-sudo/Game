import type { ArenaMapData } from './arenaMap';
import { getClassOption, getRaceOption } from './characterConfig';
import { TILE_HEIGHT, TILE_WIDTH, worldToScreen } from './isoMath';
import type {
  ArenaProp,
  ArenaTile,
  ChestEntity,
  EnemyEntity,
  FloatingText,
  LootDrop,
  PlayerState,
  ProjectileEntity,
  RemotePlayerState,
  SlashEffect,
} from './types';

export interface Particle {
  active: boolean;
  wx: number;
  wy: number;
  wz: number;
  vx: number;
  vy: number;
  vz: number;
  life: number;
  maxLife: number;
  size: number;
  color: string;
  outline: string;
}

const PARTICLE_POOL_SIZE = 120;

export class ParticlePool {
  public readonly items: Particle[];
  private cursor = 0;

  constructor() {
    this.items = Array.from({ length: PARTICLE_POOL_SIZE }, () => ({
      active: false,
      wx: 0,
      wy: 0,
      wz: 0,
      vx: 0,
      vy: 0,
      vz: 0,
      life: 0,
      maxLife: 1,
      size: 3,
      color: '#d8cbb3',
      outline: '#3c3026',
    }));
  }

  public spawn(
    wx: number,
    wy: number,
    wz: number,
    vx: number,
    vy: number,
    vz: number,
    maxLife: number,
    size: number,
    color: string,
    outline: string
  ): void {
    const p = this.items[this.cursor];
    this.cursor = (this.cursor + 1) % PARTICLE_POOL_SIZE;
    p.active = true;
    p.wx = wx;
    p.wy = wy;
    p.wz = wz;
    p.vx = vx;
    p.vy = vy;
    p.vz = vz;
    p.life = maxLife;
    p.maxLife = maxLife;
    p.size = size;
    p.color = color;
    p.outline = outline;
  }

  public update(dt: number): void {
    for (let i = 0; i < PARTICLE_POOL_SIZE; i++) {
      const p = this.items[i];
      if (!p.active) continue;
      p.life -= dt;
      if (p.life <= 0) {
        p.active = false;
        continue;
      }
      p.wx += p.vx * dt;
      p.wy += p.vy * dt;
      p.wz += p.vz * dt;
      p.vx *= 0.94;
      p.vy *= 0.94;
    }
  }

  public clear(): void {
    for (let i = 0; i < PARTICLE_POOL_SIZE; i++) {
      this.items[i].active = false;
    }
  }
}

export class HandDrawnIsoRenderer {
  private paperPattern: CanvasPattern | null = null;
  private floorCache: HTMLCanvasElement | null = null;
  private cachedMap: ArenaMapData | null = null;
  private floorOriginX = 864;
  private readonly floorOriginY = 64;
  private bgCache: HTMLCanvasElement | null = null;
  private bgW = 0;
  private bgH = 0;
  private wallSprites: HTMLCanvasElement[] | null = null;

  private ensureBackgroundCache(
    ctx: CanvasRenderingContext2D,
    vw: number,
    vh: number
  ): HTMLCanvasElement | null {
    if (this.bgCache && this.bgW === vw && this.bgH === vh) {
      return this.bgCache;
    }
    if (typeof document === 'undefined') return null;

    const c = document.createElement('canvas');
    c.width = Math.max(1, vw);
    c.height = Math.max(1, vh);
    const bctx = c.getContext('2d');
    if (!bctx) return null;

    const pattern = this.ensurePaperTexture(ctx);
    if (pattern) {
      bctx.fillStyle = pattern;
      bctx.fillRect(0, 0, vw, vh);
    } else {
      bctx.fillStyle = '#efe5d0';
      bctx.fillRect(0, 0, vw, vh);
    }

    const grad = bctx.createRadialGradient(
      vw * 0.5,
      vh * 0.5,
      Math.min(vw, vh) * 0.34,
      vw * 0.5,
      vh * 0.5,
      Math.max(vw, vh) * 0.72
    );
    grad.addColorStop(0, 'rgba(239, 229, 208, 0)');
    grad.addColorStop(1, 'rgba(130, 108, 82, 0.18)');
    bctx.fillStyle = grad;
    bctx.fillRect(0, 0, vw, vh);

    this.bgCache = c;
    this.bgW = vw;
    this.bgH = vh;
    return c;
  }

  private ensureFloorCache(map: ArenaMapData): HTMLCanvasElement | null {
    if (this.floorCache && this.cachedMap === map) return this.floorCache;
    if (typeof document === 'undefined') return null;

    this.floorOriginX = map.size * (TILE_WIDTH * 0.5) + 96;
    const cacheW = map.size * TILE_WIDTH + 192;
    const cacheH = map.size * TILE_HEIGHT + 160;
    const c = document.createElement('canvas');
    c.width = cacheW;
    c.height = cacheH;
    const fctx = c.getContext('2d');
    if (!fctx) return null;

    const virtualW = this.floorOriginX * 2;
    const virtualH = this.floorOriginY * 2;
    for (let sum = 0; sum <= (map.size - 1) * 2; sum++) {
      for (let gx = 0; gx < map.size; gx++) {
        const gy = sum - gx;
        if (gy < 0 || gy >= map.size) continue;
        const tile = map.tiles[gy][gx];
        if (!tile.solid) {
          this.drawFloorTile(fctx, tile, 0, 0, virtualW, virtualH, true);
        }
      }
    }

    // Hand-inked central dueling ring on the sanctum dais
    const mid = map.size * 0.5;
    const center = worldToScreen(mid, mid, 0.08, 0, 0, virtualW, virtualH);
    fctx.strokeStyle = 'rgba(168, 60, 43, 0.42)';
    fctx.lineWidth = 2;
    fctx.beginPath();
    fctx.ellipse(center.x, center.y, 134, 67, 0, 0, Math.PI * 2);
    fctx.stroke();

    fctx.strokeStyle = 'rgba(44, 34, 26, 0.35)';
    fctx.lineWidth = 1.2;
    fctx.beginPath();
    fctx.ellipse(center.x, center.y, 126, 63, 0, 0, Math.PI * 2);
    fctx.stroke();

    this.cachedMap = map;
    this.floorCache = c;
    return c;
  }

  private ensurePaperTexture(ctx: CanvasRenderingContext2D): CanvasPattern | null {
    if (this.paperPattern) return this.paperPattern;
    if (typeof document === 'undefined') return null;

    const tile = document.createElement('canvas');
    tile.width = 180;
    tile.height = 180;
    const tctx = tile.getContext('2d');
    if (!tctx) return null;

    tctx.fillStyle = '#efe5d0';
    tctx.fillRect(0, 0, 180, 180);

    for (let i = 0; i < 420; i++) {
      const x = ((i * 73) % 180) + ((i * 19) % 7) * 0.2;
      const y = ((i * 137) % 180) + ((i * 31) % 5) * 0.2;
      tctx.fillStyle = i % 3 === 0 ? 'rgba(92, 74, 54, 0.045)' : 'rgba(255, 250, 240, 0.12)';
      tctx.fillRect(x, y, 2, 1.5);
    }

    tctx.strokeStyle = 'rgba(110, 88, 66, 0.04)';
    tctx.lineWidth = 0.8;
    for (let i = 0; i < 28; i++) {
      const x = (i * 53) % 180;
      const y = (i * 97) % 180;
      tctx.beginPath();
      tctx.moveTo(x, y);
      tctx.quadraticCurveTo(x + 7, y + ((i % 3) - 1) * 4, x + 13, y + ((i % 2) - 0.5) * 3);
      tctx.stroke();
    }

    this.paperPattern = ctx.createPattern(tile, 'repeat');
    return this.paperPattern;
  }

  private sketchLine(
    ctx: CanvasRenderingContext2D,
    x1: number,
    y1: number,
    x2: number,
    y2: number,
    seed: number,
    wobble = 1.15
  ): void {
    const mx = (x1 + x2) * 0.5 + (Math.sin(seed * 41.3) * 0.8) * wobble;
    const my = (y1 + y2) * 0.5 + (Math.cos(seed * 29.7) * 0.8) * wobble;
    ctx.beginPath();
    ctx.moveTo(x1, y1);
    ctx.quadraticCurveTo(mx, my, x2, y2);
    ctx.stroke();
  }

  private sketchPolygon(
    ctx: CanvasRenderingContext2D,
    points: Array<[number, number]>,
    seed: number,
    fillStyle: string | null,
    strokeStyle: string | null,
    lineWidth = 1.5,
    wobble = 1.0
  ): void {
    if (points.length < 3) return;
    ctx.beginPath();
    ctx.moveTo(points[0][0], points[0][1]);
    for (let i = 0; i < points.length; i++) {
      const [ax, ay] = points[i];
      const [bx, by] = points[(i + 1) % points.length];
      const mx = (ax + bx) * 0.5 + Math.sin(seed * 17.3 + i * 5.1) * wobble;
      const my = (ay + by) * 0.5 + Math.cos(seed * 23.9 + i * 7.3) * wobble;
      ctx.quadraticCurveTo(mx, my, bx, by);
    }
    ctx.closePath();

    if (fillStyle) {
      ctx.fillStyle = fillStyle;
      ctx.fill();
    }
    if (strokeStyle) {
      ctx.strokeStyle = strokeStyle;
      ctx.lineWidth = lineWidth;
      ctx.lineCap = 'round';
      ctx.lineJoin = 'round';
      ctx.stroke();
    }
  }

  private drawHatching(
    ctx: CanvasRenderingContext2D,
    x0: number,
    y0: number,
    x1: number,
    y1: number,
    heightPx: number,
    count: number,
    color = 'rgba(42, 31, 22, 0.28)'
  ): void {
    ctx.strokeStyle = color;
    ctx.lineWidth = 1;
    ctx.beginPath();
    for (let i = 1; i <= count; i++) {
      const t = i / (count + 1);
      const sx = x0 + (x1 - x0) * t;
      const sy = y0 + (y1 - y0) * t;
      ctx.moveTo(sx, sy + 2);
      ctx.lineTo(sx - 3, sy + heightPx - 3);
    }
    ctx.stroke();
  }

  private drawFloorTile(
    ctx: CanvasRenderingContext2D,
    tile: ArenaTile,
    camWx: number,
    camWy: number,
    vw: number,
    vh: number,
    skipCull = false
  ): void {
    const pTop = worldToScreen(tile.gx, tile.gy, tile.elevation, camWx, camWy, vw, vh);
    const pRight = worldToScreen(tile.gx + 1, tile.gy, tile.elevation, camWx, camWy, vw, vh);
    const pBottom = worldToScreen(tile.gx + 1, tile.gy + 1, tile.elevation, camWx, camWy, vw, vh);
    const pLeft = worldToScreen(tile.gx, tile.gy + 1, tile.elevation, camWx, camWy, vw, vh);

    if (
      !skipCull &&
      (pRight.x < -TILE_WIDTH ||
        pLeft.x > vw + TILE_WIDTH ||
        pBottom.y < -TILE_HEIGHT * 2 ||
        pTop.y > vh + TILE_HEIGHT * 2)
    ) {
      return;
    }

    let fill = '#e8dcc3';
    if (tile.kind === 'flagstone') {
      fill = tile.seed > 0.55 ? '#e7dbc2' : tile.seed > 0.25 ? '#dfd1b6' : '#d8c9ac';
    } else if (tile.kind === 'mossStone') {
      fill = tile.seed > 0.5 ? '#d4d5b6' : '#c9ceaa';
    } else if (tile.kind === 'grass') {
      fill = tile.seed > 0.5 ? '#c4cfa6' : '#b9c698';
    } else if (tile.kind === 'dais') {
      fill = '#eadfc9';
    }

    // Draw side bevel if elevated (e.g. dais)
    if (tile.elevation > 0 && tile.kind === 'dais') {
      const drop = tile.elevation * TILE_HEIGHT;
      this.sketchPolygon(
        ctx,
        [
          [pLeft.x, pLeft.y],
          [pBottom.x, pBottom.y],
          [pBottom.x, pBottom.y + drop],
          [pLeft.x, pLeft.y + drop],
        ],
        tile.seed + 1.1,
        '#c7b89c',
        '#382c22',
        1.2,
        0.5
      );
      this.sketchPolygon(
        ctx,
        [
          [pBottom.x, pBottom.y],
          [pRight.x, pRight.y],
          [pRight.x, pRight.y + drop],
          [pBottom.x, pBottom.y + drop],
        ],
        tile.seed + 2.2,
        '#b5a589',
        '#382c22',
        1.2,
        0.5
      );
    }

    this.sketchPolygon(
      ctx,
      [
        [pTop.x, pTop.y],
        [pRight.x, pRight.y],
        [pBottom.x, pBottom.y],
        [pLeft.x, pLeft.y],
      ],
      tile.seed,
      fill,
      'rgba(60, 47, 36, 0.36)',
      1.1,
      0.85
    );

    // Hand-drawn flagstone cracks / tufts
    const cx = (pTop.x + pBottom.x) * 0.5;
    const cy = (pTop.y + pBottom.y) * 0.5;
    if (tile.kind === 'flagstone' && tile.seed > 0.62) {
      ctx.strokeStyle = 'rgba(65, 51, 39, 0.35)';
      ctx.lineWidth = 1;
      this.sketchLine(ctx, cx - 12, cy - 3, cx + 8, cy + 4, tile.seed * 7, 1.4);
      if (tile.seed > 0.82) {
        this.sketchLine(ctx, cx + 1, cy + 1, cx + 7, cy - 5, tile.seed * 11, 1.0);
      }
    } else if ((tile.kind === 'grass' || tile.kind === 'mossStone') && tile.seed > 0.4) {
      ctx.strokeStyle = '#5f6f44';
      ctx.lineWidth = 1.15;
      this.sketchLine(ctx, cx - 6, cy + 3, cx - 8, cy - 5, tile.seed * 3, 0.7);
      this.sketchLine(ctx, cx - 2, cy + 4, cx, cy - 6, tile.seed * 5, 0.7);
      this.sketchLine(ctx, cx + 3, cy + 3, cx + 6, cy - 4, tile.seed * 9, 0.7);
    }
  }

  private ensureWallSprites(elevation: number): HTMLCanvasElement[] | null {
    if (this.wallSprites) return this.wallSprites;
    if (typeof document === 'undefined') return null;

    const h = elevation * TILE_HEIGHT;
    const padX = 4;
    const padY = 4;
    const w = TILE_WIDTH + padX * 2;
    const totalH = Math.ceil(TILE_HEIGHT + h + padY * 2);
    const originX = w * 0.5;
    const originY = padY + h;

    const sprites: HTMLCanvasElement[] = [];
    for (let v = 0; v < 4; v++) {
      const seed = 0.17 + v * 0.23;
      const c = document.createElement('canvas');
      c.width = w;
      c.height = totalH;
      const sctx = c.getContext('2d');
      if (!sctx) return null;

      const baseTop = { x: originX, y: originY };
      const baseRight = { x: originX + TILE_WIDTH * 0.5, y: originY + TILE_HEIGHT * 0.5 };
      const baseBottom = { x: originX, y: originY + TILE_HEIGHT };
      const baseLeft = { x: originX - TILE_WIDTH * 0.5, y: originY + TILE_HEIGHT * 0.5 };

      this.sketchPolygon(
        sctx,
        [
          [baseLeft.x, baseLeft.y - h],
          [baseBottom.x, baseBottom.y - h],
          [baseBottom.x, baseBottom.y],
          [baseLeft.x, baseLeft.y],
        ],
        seed + 0.3,
        '#cfc1a6',
        '#2c221a',
        1.6,
        0.8
      );
      this.sketchPolygon(
        sctx,
        [
          [baseBottom.x, baseBottom.y - h],
          [baseRight.x, baseRight.y - h],
          [baseRight.x, baseRight.y],
          [baseBottom.x, baseBottom.y],
        ],
        seed + 0.7,
        '#b2a286',
        '#2c221a',
        1.6,
        0.8
      );
      this.drawHatching(
        sctx,
        baseBottom.x,
        baseBottom.y - h,
        baseRight.x,
        baseRight.y - h,
        h,
        5
      );
      this.sketchPolygon(
        sctx,
        [
          [baseTop.x, baseTop.y - h],
          [baseRight.x, baseRight.y - h],
          [baseBottom.x, baseBottom.y - h],
          [baseLeft.x, baseLeft.y - h],
        ],
        seed + 0.9,
        '#e4d8bf',
        '#2c221a',
        1.7,
        0.9
      );
      sctx.strokeStyle = 'rgba(44, 34, 26, 0.4)';
      sctx.lineWidth = 1;
      this.sketchLine(
        sctx,
        baseLeft.x + 5,
        baseLeft.y - h * 0.5,
        baseBottom.x - 4,
        baseBottom.y - h * 0.5,
        seed * 13,
        0.9
      );
      sprites.push(c);
    }

    this.wallSprites = sprites;
    return sprites;
  }

  private drawWallBlock(
    ctx: CanvasRenderingContext2D,
    tile: ArenaTile,
    camWx: number,
    camWy: number,
    vw: number,
    vh: number
  ): void {
    const h = tile.elevation * TILE_HEIGHT;
    const baseTop = worldToScreen(tile.gx, tile.gy, 0, camWx, camWy, vw, vh);
    const halfW = TILE_WIDTH * 0.5;

    if (
      baseTop.x + halfW < -TILE_WIDTH ||
      baseTop.x - halfW > vw + TILE_WIDTH ||
      baseTop.y + TILE_HEIGHT < -TILE_HEIGHT * 2 ||
      baseTop.y - h > vh + TILE_HEIGHT * 2
    ) {
      return;
    }

    const sprites = this.ensureWallSprites(tile.elevation);
    if (sprites) {
      const idx = Math.floor(tile.seed * 4) % sprites.length;
      const sprite = sprites[idx];
      ctx.drawImage(
        sprite,
        baseTop.x - sprite.width * 0.5,
        baseTop.y - h - 4
      );
      return;
    }

    // Fallback direct draw if offscreen unavailable
    const baseRight = worldToScreen(tile.gx + 1, tile.gy, 0, camWx, camWy, vw, vh);
    const baseBottom = worldToScreen(tile.gx + 1, tile.gy + 1, 0, camWx, camWy, vw, vh);
    const baseLeft = worldToScreen(tile.gx, tile.gy + 1, 0, camWx, camWy, vw, vh);
    this.sketchPolygon(
      ctx,
      [
        [baseLeft.x, baseLeft.y - h],
        [baseBottom.x, baseBottom.y - h],
        [baseBottom.x, baseBottom.y],
        [baseLeft.x, baseLeft.y],
      ],
      tile.seed + 0.3,
      '#cfc1a6',
      '#2c221a',
      1.6,
      0.8
    );
    this.sketchPolygon(
      ctx,
      [
        [baseBottom.x, baseBottom.y - h],
        [baseRight.x, baseRight.y - h],
        [baseRight.x, baseRight.y],
        [baseBottom.x, baseBottom.y],
      ],
      tile.seed + 0.7,
      '#b2a286',
      '#2c221a',
      1.6,
      0.8
    );
    this.sketchPolygon(
      ctx,
      [
        [baseTop.x, baseTop.y - h],
        [baseRight.x, baseRight.y - h],
        [baseBottom.x, baseBottom.y - h],
        [baseLeft.x, baseLeft.y - h],
      ],
      tile.seed + 0.9,
      '#e4d8bf',
      '#2c221a',
      1.7,
      0.9
    );
  }

  private drawProp(
    ctx: CanvasRenderingContext2D,
    prop: ArenaProp,
    camWx: number,
    camWy: number,
    vw: number,
    vh: number,
    timeSec: number
  ): void {
    const base = worldToScreen(prop.wx, prop.wy, 0, camWx, camWy, vw, vh);
    if (
      base.x < -120 ||
      base.x > vw + 120 ||
      base.y < -140 ||
      base.y > vh + 140
    ) {
      return;
    }

    // Soft ink wash shadow
    ctx.fillStyle = 'rgba(44, 33, 24, 0.22)';
    ctx.beginPath();
    ctx.ellipse(base.x + 4, base.y + 3, prop.radius * 46, prop.radius * 22, 0, 0, Math.PI * 2);
    ctx.fill();

    if (prop.kind === 'pillar') {
      const w = 22;
      const h = 68;
      // Column shaft
      this.sketchPolygon(
        ctx,
        [
          [base.x - w, base.y - h],
          [base.x, base.y - h + 10],
          [base.x, base.y + 6],
          [base.x - w, base.y - 3],
        ],
        prop.seed,
        '#d7cab1',
        '#291f17',
        1.7,
        0.9
      );
      this.sketchPolygon(
        ctx,
        [
          [base.x, base.y - h + 10],
          [base.x + w, base.y - h],
          [base.x + w, base.y - 3],
          [base.x, base.y + 6],
        ],
        prop.seed + 0.4,
        '#b6a78b',
        '#291f17',
        1.7,
        0.9
      );
      this.drawHatching(ctx, base.x, base.y - h + 10, base.x + w, base.y - h, h - 6, 4);
      // Capital top
      this.sketchPolygon(
        ctx,
        [
          [base.x, base.y - h - 10],
          [base.x + w + 4, base.y - h],
          [base.x, base.y - h + 11],
          [base.x - w - 4, base.y - h],
        ],
        prop.seed + 0.8,
        '#eae0ca',
        '#291f17',
        1.8,
        0.8
      );
    } else if (prop.kind === 'brazier') {
      // Iron tripod & stone bowl
      const flicker = Math.sin(timeSec * 9.5 + prop.seed * 10) * 3;
      this.sketchPolygon(
        ctx,
        [
          [base.x - 16, base.y - 20],
          [base.x + 16, base.y - 20],
          [base.x + 11, base.y + 2],
          [base.x - 11, base.y + 2],
        ],
        prop.seed,
        '#5b534b',
        '#241c16',
        1.8,
        0.7
      );
      // Bowl rim
      ctx.fillStyle = '#3a332e';
      ctx.strokeStyle = '#241c16';
      ctx.lineWidth = 1.8;
      ctx.beginPath();
      ctx.ellipse(base.x, base.y - 22, 20, 10, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();

      // Hand-drawn flickering flame tongues
      this.sketchPolygon(
        ctx,
        [
          [base.x - 12, base.y - 23],
          [base.x - 5, base.y - 42 - flicker * 0.6],
          [base.x + 1, base.y - 31],
          [base.x + 6, base.y - 48 + flicker],
          [base.x + 12, base.y - 23],
        ],
        prop.seed + 0.2,
        '#d96b27',
        '#3a2214',
        1.4,
        1.1
      );
      this.sketchPolygon(
        ctx,
        [
          [base.x - 6, base.y - 24],
          [base.x, base.y - 38 - flicker * 0.5],
          [base.x + 6, base.y - 24],
        ],
        prop.seed + 0.5,
        '#f2b646',
        null,
        1,
        0.5
      );
    } else if (prop.kind === 'crate') {
      const w = 18;
      const h = 24;
      this.sketchPolygon(
        ctx,
        [
          [base.x - w, base.y - h],
          [base.x, base.y - h + 9],
          [base.x, base.y + 6],
          [base.x - w, base.y - 3],
        ],
        prop.seed,
        '#b98b5a',
        '#2b2017',
        1.6,
        0.8
      );
      this.sketchPolygon(
        ctx,
        [
          [base.x, base.y - h + 9],
          [base.x + w, base.y - h],
          [base.x + w, base.y - 3],
          [base.x, base.y + 6],
        ],
        prop.seed + 0.3,
        '#966d43',
        '#2b2017',
        1.6,
        0.8
      );
      this.sketchPolygon(
        ctx,
        [
          [base.x, base.y - h - 9],
          [base.x + w, base.y - h],
          [base.x, base.y - h + 9],
          [base.x - w, base.y - h],
        ],
        prop.seed + 0.6,
        '#cfa373',
        '#2b2017',
        1.6,
        0.8
      );
      // Cross-brace plank
      ctx.strokeStyle = '#3b2b1d';
      ctx.lineWidth = 1.3;
      this.sketchLine(ctx, base.x - w + 3, base.y - h + 3, base.x - 3, base.y + 2, prop.seed * 7, 0.8);
    } else if (prop.kind === 'dummy') {
      // Wooden post
      ctx.strokeStyle = '#291f17';
      ctx.fillStyle = '#8b6239';
      ctx.lineWidth = 1.7;
      this.sketchPolygon(
        ctx,
        [
          [base.x - 4, base.y - 52],
          [base.x + 4, base.y - 52],
          [base.x + 5, base.y + 2],
          [base.x - 5, base.y + 2],
        ],
        prop.seed,
        '#8b6239',
        '#291f17',
        1.6,
        0.5
      );
      // Crossbar arms
      this.sketchPolygon(
        ctx,
        [
          [base.x - 19, base.y - 40],
          [base.x + 19, base.y - 40],
          [base.x + 19, base.y - 34],
          [base.x - 19, base.y - 34],
        ],
        prop.seed + 0.2,
        '#a17548',
        '#291f17',
        1.5,
        0.6
      );
      // Straw torso sack
      this.sketchPolygon(
        ctx,
        [
          [base.x - 11, base.y - 43],
          [base.x + 11, base.y - 43],
          [base.x + 9, base.y - 18],
          [base.x - 9, base.y - 18],
        ],
        prop.seed + 0.5,
        '#d7be83',
        '#291f17',
        1.6,
        0.9
      );
      // Burlap head
      ctx.fillStyle = '#dec68f';
      ctx.strokeStyle = '#291f17';
      ctx.lineWidth = 1.7;
      ctx.beginPath();
      ctx.arc(base.x, base.y - 53, 8.5, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
    } else if (prop.kind === 'banner') {
      const sway = Math.sin(timeSec * 2.5 + prop.seed * 8) * 3.5;
      // Pole
      ctx.strokeStyle = '#2b2017';
      ctx.lineWidth = 3;
      this.sketchLine(ctx, base.x, base.y + 2, base.x, base.y - 74, prop.seed, 0.5);
      // Pennant cloth
      this.sketchPolygon(
        ctx,
        [
          [base.x + 1, base.y - 70],
          [base.x + 26 + sway, base.y - 62],
          [base.x + 18 + sway * 0.7, base.y - 54],
          [base.x + 25 + sway, base.y - 46],
          [base.x + 1, base.y - 42],
        ],
        prop.seed + 0.4,
        '#a83c2b',
        '#241c16',
        1.5,
        0.8
      );
    }
  }

  public drawHeroAtScreen(
    ctx: CanvasRenderingContext2D,
    screenX: number,
    screenY: number,
    player: Pick<
      PlayerState,
      | 'race'
      | 'characterClass'
      | 'vx'
      | 'vy'
      | 'facingX'
      | 'facingY'
      | 'walkDistance'
      | 'squashX'
      | 'squashY'
    > & { loadoutId?: PlayerState['loadoutId'] },
    timeSec: number,
    scale = 1
  ): void {
    const raceOpt = getRaceOption(player.race);
    const classOpt = getClassOption(player.characterClass);
    const speed = Math.hypot(player.vx, player.vy);
    const isMoving = speed > 0.15;

    const stridePhase = player.walkDistance * 5.6;
    const bob = isMoving ? Math.abs(Math.sin(stridePhase)) * 4.5 : Math.sin(timeSec * 2.2) * 1.1;
    const leftFootOffset = isMoving ? Math.sin(stridePhase) * 5.5 : 0;
    const rightFootOffset = isMoving ? -Math.sin(stridePhase) * 5.5 : 0;

    const faceScreenX = player.facingX - player.facingY;
    const faceScreenY = (player.facingX + player.facingY) * 0.5;
    const fLen = Math.hypot(faceScreenX, faceScreenY) || 1;
    const dirX = faceScreenX / fLen;
    const dirY = faceScreenY / fLen;
    const facingBack = dirY < -0.25;

    // Race stature adjustments
    const raceScaleX =
      player.race === 'dwarf' ? 1.16 : player.race === 'elf' ? 0.93 : 1.0;
    const raceScaleY =
      player.race === 'dwarf' ? 0.87 : player.race === 'elf' ? 1.05 : 1.0;

    // Ground ink wash shadow
    ctx.fillStyle = 'rgba(38, 28, 20, 0.28)';
    ctx.beginPath();
    ctx.ellipse(
      screenX,
      screenY + 3 * scale,
      17 * scale * raceScaleX,
      8.5 * scale,
      0,
      0,
      Math.PI * 2
    );
    ctx.fill();

    ctx.save();
    ctx.translate(screenX, screenY);
    ctx.scale(player.squashX * scale * raceScaleX, player.squashY * scale * raceScaleY);

    // Tiefling tail behind legs
    if (player.race === 'tiefling') {
      const tailWag = Math.sin(timeSec * 4.2) * 3.5;
      ctx.strokeStyle = '#241c16';
      ctx.lineWidth = 3.2;
      ctx.beginPath();
      ctx.moveTo(-2, -14 - bob * 0.5);
      ctx.quadraticCurveTo(-18, -10, -21 + tailWag, -22 - bob * 0.4);
      ctx.stroke();
      ctx.strokeStyle = raceOpt.skinColor;
      ctx.lineWidth = 1.6;
      ctx.stroke();
    }

    // Boots
    ctx.fillStyle = '#4a3525';
    ctx.strokeStyle = '#221a14';
    ctx.lineWidth = 1.7;
    ctx.beginPath();
    ctx.ellipse(-5.5, -2 + leftFootOffset * 0.45, 4.5, 3, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();

    ctx.beginPath();
    ctx.ellipse(5.5, -2 + rightFootOffset * 0.45, 4.5, 3, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();

    // Flowing ink-drawn cloak
    const cloakLagX = -dirX * (isMoving ? 8 : 3) + Math.sin(timeSec * 4) * 1.4;
    const drawCloak = () => {
      this.sketchPolygon(
        ctx,
        [
          [-10, -34 - bob],
          [10, -34 - bob],
          [13 + cloakLagX, -10 - bob * 0.4],
          [-13 + cloakLagX, -10 - bob * 0.4],
        ],
        0.42,
        classOpt.cloakColor,
        '#241c16',
        1.8,
        0.7
      );
    };

    if (!facingBack) {
      drawCloak();
    }

    // Ranger quiver behind shoulder
    if (player.characterClass === 'ranger') {
      ctx.fillStyle = '#754e2b';
      ctx.strokeStyle = '#241c16';
      ctx.lineWidth = 1.5;
      ctx.beginPath();
      ctx.rect(5, -42 - bob, 5, 13);
      ctx.fill();
      ctx.stroke();
      // Arrow fletchings
      ctx.strokeStyle = '#d9ccb4';
      ctx.lineWidth = 1.4;
      this.sketchLine(ctx, 6.5, -42 - bob, 5.5, -46 - bob, 0.3, 0.3);
      this.sketchLine(ctx, 8.5, -42 - bob, 9.5, -46 - bob, 0.6, 0.3);
    }

    // Tunic / Robe torso
    const torsoBottomY = player.characterClass === 'wizard' ? -9 - bob : -13 - bob;
    const torsoBottomW = player.characterClass === 'wizard' ? 13 : 11;
    this.sketchPolygon(
      ctx,
      [
        [-10, -35 - bob],
        [10, -35 - bob],
        [torsoBottomW, torsoBottomY],
        [-torsoBottomW, torsoBottomY],
      ],
      0.77,
      classOpt.tunicColor,
      '#241c16',
      1.9,
      0.6
    );

    // Belt / Sash
    ctx.fillStyle = player.characterClass === 'wizard' ? '#b88635' : '#5c3f28';
    ctx.strokeStyle = '#241c16';
    ctx.lineWidth = 1.4;
    ctx.fillRect(-10.5, -20 - bob, 21, 4);
    ctx.strokeRect(-10.5, -20 - bob, 21, 4);

    // Class Weapons & Offhand (9 Loadout Silhouettes - driven by equipped loadoutId)
    const weaponSide = dirX >= 0 ? 1 : -1;
    const shieldSide = -weaponSide;
    const loadout = player.loadoutId;

    if (
      loadout === 'greataxe' ||
      loadout === 'halberd' ||
      loadout === 'sword_shield' ||
      (!loadout && player.characterClass === 'fighter')
    ) {
      if (loadout === 'greataxe') {
        // Two-handed Iron Greataxe
        const hx = weaponSide * 11;
        const hy = -16 - bob;
        const tipX = hx + dirX * 14 + weaponSide * 8;
        const tipY = hy + dirY * 6 - 24;
        ctx.strokeStyle = '#241c16';
        ctx.lineWidth = 4.2;
        this.sketchLine(ctx, hx - weaponSide * 4, hy + 10, tipX, tipY, 0.25, 0.4);
        ctx.strokeStyle = '#6f4c2f';
        ctx.lineWidth = 2.2;
        this.sketchLine(ctx, hx - weaponSide * 4, hy + 10, tipX, tipY, 0.25, 0.4);
        this.sketchPolygon(
          ctx,
          [
            [tipX - 6, tipY - 6],
            [tipX + 9, tipY - 3],
            [tipX + 7, tipY + 9],
            [tipX - 5, tipY + 5],
          ],
          0.44,
          '#ced4d9',
          '#241c16',
          1.7,
          0.4
        );
      } else if (loadout === 'halberd') {
        // Tall Steel Halberd
        const sx = weaponSide * 13;
        const syBot = -2 - bob * 0.2;
        const syTop = -58 - bob;
        ctx.strokeStyle = '#241c16';
        ctx.lineWidth = 3.6;
        this.sketchLine(ctx, sx, syBot, sx + dirX * 6, syTop, 0.37, 0.4);
        ctx.strokeStyle = '#735133';
        ctx.lineWidth = 1.9;
        this.sketchLine(ctx, sx, syBot, sx + dirX * 6, syTop, 0.37, 0.4);
        const hx = sx + dirX * 6;
        this.sketchPolygon(
          ctx,
          [
            [hx, syTop - 10],
            [hx + weaponSide * 8, syTop + 2],
            [hx, syTop + 8],
            [hx - weaponSide * 3, syTop + 2],
          ],
          0.52,
          '#dfe3e6',
          '#241c16',
          1.6,
          0.3
        );
      } else {
        // Broadsword & Buckler
        const hiltX = weaponSide * 12;
        const hiltY = -24 - bob;
        const tipX = hiltX + dirX * 14 + weaponSide * 6;
        const tipY = hiltY + dirY * 8 - 14;
        ctx.strokeStyle = '#241c16';
        ctx.lineWidth = 4.2;
        this.sketchLine(ctx, hiltX, hiltY, tipX, tipY, 0.19, 0.4);
        ctx.strokeStyle = '#dfe3e6';
        ctx.lineWidth = 2.1;
        this.sketchLine(ctx, hiltX, hiltY, tipX, tipY, 0.19, 0.4);
        ctx.strokeStyle = '#c89b44';
        ctx.lineWidth = 2.6;
        this.sketchLine(ctx, hiltX - 3, hiltY - 2, hiltX + 3, hiltY + 2, 0.21, 0.2);

        ctx.fillStyle = '#9c6e3f';
        ctx.strokeStyle = '#241c16';
        ctx.lineWidth = 1.8;
        ctx.beginPath();
        ctx.ellipse(shieldSide * 11, -24 - bob, 6.5, 8.5, 0, 0, Math.PI * 2);
        ctx.fill();
        ctx.stroke();
        ctx.fillStyle = '#c7c9cc';
        ctx.beginPath();
        ctx.arc(shieldSide * 11, -24 - bob, 2.3, 0, Math.PI * 2);
        ctx.fill();
      }
    } else if (
      loadout === 'crossbow' ||
      loadout === 'javelin' ||
      loadout === 'longbow' ||
      (!loadout && player.characterClass === 'ranger')
    ) {
      if (loadout === 'crossbow') {
        const cx = weaponSide * 12;
        const cy = -25 - bob;
        ctx.strokeStyle = '#241c16';
        ctx.lineWidth = 3.8;
        this.sketchLine(ctx, cx - weaponSide * 5, cy + 2, cx + dirX * 13, cy + dirY * 5 - 3, 0.15, 0.3);
        ctx.strokeStyle = '#7a4d28';
        ctx.lineWidth = 2.1;
        this.sketchLine(ctx, cx - weaponSide * 5, cy + 2, cx + dirX * 13, cy + dirY * 5 - 3, 0.15, 0.3);
        ctx.strokeStyle = '#4a5259';
        ctx.lineWidth = 2.5;
        this.sketchLine(ctx, cx + dirX * 8 - 6, cy + dirY * 4 - 8, cx + dirX * 8 + 6, cy + dirY * 4 + 5, 0.28, 0.3);
      } else if (loadout === 'javelin') {
        const jx = weaponSide * 12;
        const jy = -26 - bob;
        const tx = jx + dirX * 15 + weaponSide * 5;
        const ty = jy + dirY * 6 - 16;
        const bx = jx - dirX * 8 - weaponSide * 4;
        const by = jy - dirY * 4 + 12;
        ctx.strokeStyle = '#241c16';
        ctx.lineWidth = 3.2;
        this.sketchLine(ctx, bx, by, tx, ty, 0.21, 0.3);
        ctx.strokeStyle = '#9e6b3a';
        ctx.lineWidth = 1.8;
        this.sketchLine(ctx, bx, by, tx, ty, 0.21, 0.3);
        ctx.fillStyle = '#dfe3e6';
        ctx.strokeStyle = '#241c16';
        ctx.lineWidth = 1.3;
        ctx.beginPath();
        ctx.arc(tx, ty, 3, 0, Math.PI * 2);
        ctx.fill();
        ctx.stroke();
      } else {
        const bx = weaponSide * 12;
        const by = -25 - bob;
        ctx.strokeStyle = '#241c16';
        ctx.lineWidth = 3.2;
        ctx.beginPath();
        ctx.arc(bx - weaponSide * 4, by, 13, weaponSide > 0 ? -1.1 : Math.PI - 1.1, weaponSide > 0 ? 1.1 : Math.PI + 1.1);
        ctx.stroke();
        ctx.strokeStyle = '#8b5d33';
        ctx.lineWidth = 1.7;
        ctx.stroke();

        ctx.strokeStyle = '#d8cbb3';
        ctx.lineWidth = 1;
        ctx.beginPath();
        ctx.moveTo(bx + weaponSide * 1.5, by - 11.5);
        ctx.lineTo(bx + weaponSide * 1.5, by + 11.5);
        ctx.stroke();
      }
    } else {
      // Arcane Staff colored by Spellbook Focus
      const sx = weaponSide * 13;
      const syTop = -52 - bob;
      const syBot = -4 - bob * 0.2;
      ctx.strokeStyle = '#241c16';
      ctx.lineWidth = 3.8;
      this.sketchLine(ctx, sx, syBot, sx + weaponSide * 2, syTop, 0.31, 0.5);
      ctx.strokeStyle = loadout === 'frostweave' ? '#586d7d' : loadout === 'stormcaller' ? '#544a6b' : '#755030';
      ctx.lineWidth = 2;
      this.sketchLine(ctx, sx, syBot, sx + weaponSide * 2, syTop, 0.31, 0.5);

      const pulse = 3.6 + Math.sin(timeSec * 5.2) * 0.6;
      const orbColor =
        loadout === 'frostweave'
          ? '#6bb3e0'
          : loadout === 'stormcaller'
          ? '#f2cb46'
          : '#e58a33';
      ctx.fillStyle = orbColor;
      ctx.strokeStyle = '#241c16';
      ctx.lineWidth = 1.4;
      ctx.beginPath();
      ctx.arc(sx + weaponSide * 2, syTop - 2, pulse, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
    }

    if (facingBack) {
      drawCloak();
    }

    // Elf pointed ears behind hair/head
    if (player.race === 'elf') {
      ctx.fillStyle = raceOpt.skinColor;
      ctx.strokeStyle = '#241c16';
      ctx.lineWidth = 1.5;
      this.sketchPolygon(
        ctx,
        [
          [-8, -45 - bob],
          [-15, -49 - bob],
          [-8, -41 - bob],
        ],
        0.11,
        raceOpt.skinColor,
        '#241c16',
        1.4,
        0.3
      );
      this.sketchPolygon(
        ctx,
        [
          [8, -45 - bob],
          [15, -49 - bob],
          [8, -41 - bob],
        ],
        0.22,
        raceOpt.skinColor,
        '#241c16',
        1.4,
        0.3
      );
    }

    // Head
    ctx.fillStyle = raceOpt.skinColor;
    ctx.strokeStyle = '#241c16';
    ctx.lineWidth = 1.9;
    ctx.beginPath();
    ctx.arc(0, -44 - bob, 9.5, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();

    // Hand-inked hair cap
    ctx.fillStyle = raceOpt.accentColor;
    ctx.beginPath();
    if (facingBack) {
      ctx.arc(0, -44 - bob, 9.6, 0, Math.PI * 2);
    } else {
      ctx.arc(0, -45.5 - bob, 9.6, Math.PI * 0.95, Math.PI * 2.05);
    }
    ctx.fill();
    ctx.stroke();

    // Dwarf braided beard
    if (player.race === 'dwarf' && !facingBack) {
      this.sketchPolygon(
        ctx,
        [
          [-7.5, -40 - bob],
          [7.5, -40 - bob],
          [5.5, -28 - bob],
          [0, -25 - bob],
          [-5.5, -28 - bob],
        ],
        0.55,
        raceOpt.accentColor,
        '#241c16',
        1.5,
        0.4
      );
    }

    // Tiefling curved horns
    if (player.race === 'tiefling') {
      ctx.fillStyle = '#2d1f23';
      ctx.strokeStyle = '#241c16';
      ctx.lineWidth = 1.4;
      this.sketchPolygon(
        ctx,
        [
          [-5, -51 - bob],
          [-11, -61 - bob],
          [-2, -53 - bob],
        ],
        0.66,
        '#2d1f23',
        '#241c16',
        1.4,
        0.3
      );
      this.sketchPolygon(
        ctx,
        [
          [5, -51 - bob],
          [11, -61 - bob],
          [2, -53 - bob],
        ],
        0.77,
        '#2d1f23',
        '#241c16',
        1.4,
        0.3
      );
    }

    // Wizard pointed hat or Ranger hood trim
    if (player.characterClass === 'wizard') {
      // Hat brim
      ctx.fillStyle = '#3b4a66';
      ctx.strokeStyle = '#241c16';
      ctx.lineWidth = 1.7;
      ctx.beginPath();
      ctx.ellipse(0, -51 - bob, 14, 4.2, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
      // Hat cone
      this.sketchPolygon(
        ctx,
        [
          [-9, -51 - bob],
          [9, -51 - bob],
          [2, -68 - bob],
        ],
        0.91,
        '#3b4a66',
        '#241c16',
        1.7,
        0.5
      );
    } else if (player.characterClass === 'ranger') {
      // Woodland hood peak
      this.sketchPolygon(
        ctx,
        [
          [-9.5, -45 - bob],
          [0, -56 - bob],
          [9.5, -45 - bob],
          [7, -51 - bob],
          [-7, -51 - bob],
        ],
        0.83,
        classOpt.cloakColor,
        '#241c16',
        1.5,
        0.4
      );
    }

    // Eyes when facing generally toward camera
    if (!facingBack) {
      const lookShift = Math.max(-2.5, Math.min(2.5, dirX * 2.5));
      ctx.fillStyle = player.race === 'tiefling' ? '#f0b859' : '#241c16';
      ctx.beginPath();
      ctx.arc(-2.6 + lookShift, -43 - bob, 1.35, 0, Math.PI * 2);
      ctx.arc(2.6 + lookShift, -43 - bob, 1.35, 0, Math.PI * 2);
      ctx.fill();
    }

    ctx.restore();
  }

  private drawHero(
    ctx: CanvasRenderingContext2D,
    player: PlayerState,
    camWx: number,
    camWy: number,
    vw: number,
    vh: number,
    timeSec: number
  ): void {
    const pos = worldToScreen(player.wx, player.wy, 0, camWx, camWy, vw, vh);
    const isInvis = player.invisibleTimer > 0;
    const isHasted = player.hasteTimer > 0;
    const isWarded = player.wardTimer > 0;

    ctx.save();
    if (isInvis) {
      ctx.globalAlpha = 0.36;
    }

    if (isWarded) {
      ctx.strokeStyle = 'rgba(229, 184, 75, 0.85)';
      ctx.lineWidth = 2.4;
      ctx.beginPath();
      ctx.ellipse(pos.x, pos.y - 2, 22, 11, 0, 0, Math.PI * 2);
      ctx.stroke();
    }

    if (isHasted) {
      ctx.strokeStyle = 'rgba(63, 122, 90, 0.72)';
      ctx.lineWidth = 2;
      ctx.setLineDash([6, 4]);
      ctx.beginPath();
      ctx.ellipse(pos.x, pos.y + 1, 25, 12.5, 0, 0, Math.PI * 2);
      ctx.stroke();
      ctx.setLineDash([]);
    }

    if (player.hitFlashTimer > 0) {
      ctx.globalAlpha = isInvis ? 0.45 : 0.82;
      this.drawHeroAtScreen(ctx, pos.x, pos.y, player, timeSec, 1);
      ctx.fillStyle = 'rgba(255, 248, 232, 0.72)';
      ctx.beginPath();
      ctx.ellipse(pos.x, pos.y - 24, 15, 22, 0, 0, Math.PI * 2);
      ctx.fill();
    } else {
      this.drawHeroAtScreen(ctx, pos.x, pos.y, player, timeSec, 1);
    }

    if (isInvis) {
      ctx.globalAlpha = 0.65;
      ctx.strokeStyle = '#5c6e8a';
      ctx.lineWidth = 1.4;
      ctx.setLineDash([4, 4]);
      ctx.beginPath();
      ctx.ellipse(pos.x, pos.y + 1, 18, 9, 0, 0, Math.PI * 2);
      ctx.stroke();
      ctx.setLineDash([]);
    }

    ctx.restore();
  }

  private drawRemotePlayer(
    ctx: CanvasRenderingContext2D,
    remote: RemotePlayerState,
    localPlayer: PlayerState,
    camWx: number,
    camWy: number,
    vw: number,
    vh: number,
    timeSec: number
  ): void {
    if (!remote.alive) return;
    const pos = worldToScreen(remote.wx, remote.wy, 0, camWx, camWy, vw, vh);
    if (pos.x < -80 || pos.x > vw + 80 || pos.y < -90 || pos.y > vh + 90) {
      return;
    }

    const dist = Math.hypot(remote.wx - localPlayer.wx, remote.wy - localPlayer.wy);
    if (remote.invisibleTimer > 0) {
      // Invisible rivals stay hidden; only show a subtle shimmer ripple if right next to you
      if (dist <= 1.7) {
        ctx.save();
        ctx.globalAlpha = 0.16;
        ctx.strokeStyle = '#5c6e8a';
        ctx.lineWidth = 1.5;
        ctx.setLineDash([4, 4]);
        ctx.beginPath();
        ctx.ellipse(pos.x, pos.y + 1, 14, 7, 0, 0, Math.PI * 2);
        ctx.stroke();
        ctx.restore();
      }
      return;
    }

    ctx.save();
    if (remote.wardTimer > 0) {
      ctx.strokeStyle = 'rgba(229, 184, 75, 0.8)';
      ctx.lineWidth = 2.2;
      ctx.beginPath();
      ctx.ellipse(pos.x, pos.y - 2, 22, 11, 0, 0, Math.PI * 2);
      ctx.stroke();
    }

    this.drawHeroAtScreen(ctx, pos.x, pos.y, remote, timeSec, 1);

    if (remote.hitFlashTimer > 0) {
      ctx.fillStyle = 'rgba(255, 248, 232, 0.65)';
      ctx.beginPath();
      ctx.ellipse(pos.x, pos.y - 24, 15, 22, 0, 0, Math.PI * 2);
      ctx.fill();
    }

    // Rival Name & HP Bar above head
    const barW = 38;
    const barH = 5;
    const bx = pos.x - barW * 0.5;
    const by = pos.y - 72;

    ctx.font = '700 11px "Plus Jakarta Sans", sans-serif';
    ctx.textAlign = 'center';
    ctx.lineWidth = 3;
    ctx.strokeStyle = '#fbf6eb';
    ctx.strokeText(remote.name, pos.x, by - 5);
    ctx.fillStyle = '#241c16';
    ctx.fillText(remote.name, pos.x, by - 5);

    ctx.fillStyle = '#efe5d0';
    ctx.fillRect(bx, by, barW, barH);
    ctx.fillStyle = '#a83c2b';
    ctx.fillRect(bx, by, barW * Math.max(0, remote.hp / Math.max(1, remote.maxHp)), barH);
    ctx.strokeStyle = '#241c16';
    ctx.lineWidth = 1.2;
    ctx.strokeRect(bx, by, barW, barH);

    ctx.restore();
  }

  private drawEnemyTelegraph(
    ctx: CanvasRenderingContext2D,
    enemy: EnemyEntity,
    camWx: number,
    camWy: number,
    vw: number,
    vh: number
  ): void {
    if (enemy.aiState !== 'telegraph') return;
    const progress = Math.max(
      0,
      Math.min(1, 1 - enemy.stateTimer / Math.max(0.1, enemy.telegraphDuration))
    );
    const origin = worldToScreen(enemy.wx, enemy.wy, 0.02, camWx, camWy, vw, vh);

    if (enemy.archetype === 'warden') {
      // Heavy melee cleave ring around target spot
      const tx = enemy.wx + enemy.facingX * 0.9;
      const ty = enemy.wy + enemy.facingY * 0.9;
      const target = worldToScreen(tx, ty, 0.02, camWx, camWy, vw, vh);
      ctx.save();
      ctx.fillStyle = `rgba(168, 60, 43, ${0.14 + progress * 0.24})`;
      ctx.strokeStyle = '#a83c2b';
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.ellipse(target.x, target.y, 64, 32, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
      ctx.restore();
    } else if (enemy.archetype === 'bowyer') {
      // Aimed red sightline
      const target = worldToScreen(
        enemy.telegraphTargetX,
        enemy.telegraphTargetY,
        0.35,
        camWx,
        camWy,
        vw,
        vh
      );
      ctx.save();
      ctx.strokeStyle = `rgba(168, 60, 43, ${0.45 + progress * 0.5})`;
      ctx.lineWidth = 1.8;
      ctx.setLineDash([6, 5]);
      ctx.beginPath();
      ctx.moveTo(origin.x, origin.y - 24);
      ctx.lineTo(target.x, target.y);
      ctx.stroke();
      ctx.restore();
    } else if (enemy.archetype === 'cultist') {
      // Ground ember eruption ring at target position
      const target = worldToScreen(
        enemy.telegraphTargetX,
        enemy.telegraphTargetY,
        0.02,
        camWx,
        camWy,
        vw,
        vh
      );
      ctx.save();
      ctx.fillStyle = `rgba(217, 107, 39, ${0.12 + progress * 0.28})`;
      ctx.strokeStyle = '#a83c2b';
      ctx.lineWidth = 2.2;
      ctx.beginPath();
      ctx.ellipse(target.x, target.y, 58, 29, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
      ctx.beginPath();
      ctx.ellipse(
        target.x,
        target.y,
        58 * progress,
        29 * progress,
        0,
        0,
        Math.PI * 2
      );
      ctx.stroke();
      ctx.restore();
    }
  }

  private drawEnemy(
    ctx: CanvasRenderingContext2D,
    enemy: EnemyEntity,
    camWx: number,
    camWy: number,
    vw: number,
    vh: number,
    timeSec: number
  ): void {
    const pos = worldToScreen(enemy.wx, enemy.wy, 0, camWx, camWy, vw, vh);
    const isKo = enemy.aiState === 'ko';
    const koProgress = isKo ? Math.max(0, Math.min(1, 1 - enemy.koTimer / 0.35)) : 0;

    const speed = Math.hypot(enemy.vx, enemy.vy);
    const isMoving = speed > 0.15 && !isKo;
    const stridePhase = enemy.walkDistance * 5.2;
    const bob = isMoving ? Math.abs(Math.sin(stridePhase)) * 3.8 : Math.sin(timeSec * 2 + enemy.wx) * 0.9;

    ctx.save();
    if (isKo) {
      ctx.globalAlpha = Math.max(0, 1 - koProgress);
    }

    // Ground shadow
    ctx.fillStyle = 'rgba(38, 28, 20, 0.25)';
    ctx.beginPath();
    ctx.ellipse(pos.x, pos.y + 3, 18, 9, 0, 0, Math.PI * 2);
    ctx.fill();

    ctx.translate(pos.x, pos.y);
    if (isKo) {
      ctx.rotate(koProgress * 1.15);
    }
    ctx.scale(enemy.squashX, enemy.squashY);

    const flash = enemy.hitFlashTimer > 0;
    const isWinding = enemy.aiState === 'telegraph';

    if (enemy.archetype === 'warden') {
      // Heavy Iron Warden: dark slate plate, horned helm, heavy sword
      this.sketchPolygon(
        ctx,
        [
          [-13, -38 - bob],
          [13, -38 - bob],
          [14, -10 - bob],
          [-14, -10 - bob],
        ],
        0.33,
        flash ? '#fbf6eb' : '#4a4f57',
        '#241c16',
        2,
        0.6
      );
      // Heavy iron shield
      ctx.fillStyle = flash ? '#fbf6eb' : '#655c54';
      ctx.strokeStyle = '#241c16';
      ctx.lineWidth = 1.9;
      ctx.fillRect(-17, -33 - bob, 8, 19);
      ctx.strokeRect(-17, -33 - bob, 8, 19);
      // Raised greatsword during windup
      ctx.strokeStyle = isWinding ? '#a83c2b' : '#241c16';
      ctx.lineWidth = 4.2;
      this.sketchLine(ctx, 13, -24 - bob, isWinding ? 18 : 19, isWinding ? -52 - bob : -41 - bob, 0.2, 0.4);
      // Horned helm
      ctx.fillStyle = flash ? '#fbf6eb' : '#5f656e';
      ctx.strokeStyle = '#241c16';
      ctx.lineWidth = 1.9;
      ctx.beginPath();
      ctx.arc(0, -47 - bob, 10, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
      // Visor slit
      ctx.strokeStyle = isWinding ? '#e85d3f' : '#241c16';
      ctx.lineWidth = 2.2;
      this.sketchLine(ctx, -5, -47 - bob, 5, -47 - bob, 0.4, 0.2);
    } else if (enemy.archetype === 'bowyer') {
      // Ash Bowyer: hooded olive/charcoal archer with recurve bow
      this.sketchPolygon(
        ctx,
        [
          [-9, -34 - bob],
          [9, -34 - bob],
          [11, -11 - bob],
          [-11, -11 - bob],
        ],
        0.61,
        flash ? '#fbf6eb' : '#665341',
        '#241c16',
        1.8,
        0.6
      );
      // Bow
      ctx.strokeStyle = isWinding ? '#a83c2b' : '#241c16';
      ctx.lineWidth = 2.6;
      ctx.beginPath();
      ctx.arc(10, -24 - bob, 12, -1.1, 1.1);
      ctx.stroke();
      // Hooded head
      ctx.fillStyle = flash ? '#fbf6eb' : '#4a3d31';
      ctx.strokeStyle = '#241c16';
      ctx.lineWidth = 1.8;
      ctx.beginPath();
      ctx.arc(0, -43 - bob, 9, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
      ctx.fillStyle = '#e85d3f';
      ctx.beginPath();
      ctx.arc(-2, -43 - bob, 1.3, 0, Math.PI * 2);
      ctx.arc(3, -43 - bob, 1.3, 0, Math.PI * 2);
      ctx.fill();
    } else {
      // Cinder Cultist: crimson-plum robes & brazier staff
      this.sketchPolygon(
        ctx,
        [
          [-10, -35 - bob],
          [10, -35 - bob],
          [14, -7 - bob],
          [-14, -7 - bob],
        ],
        0.88,
        flash ? '#fbf6eb' : '#7b3332',
        '#241c16',
        1.8,
        0.7
      );
      // Rod
      ctx.strokeStyle = '#241c16';
      ctx.lineWidth = 2.8;
      this.sketchLine(ctx, -12, -6 - bob * 0.2, -14, -50 - bob, 0.5, 0.4);
      ctx.fillStyle = isWinding ? '#f2b646' : '#d96b27';
      ctx.beginPath();
      ctx.arc(-14, -52 - bob, isWinding ? 5.2 : 3.6, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
      // Bone mask head
      ctx.fillStyle = flash ? '#fbf6eb' : '#e4d6bd';
      ctx.strokeStyle = '#241c16';
      ctx.lineWidth = 1.8;
      ctx.beginPath();
      ctx.arc(0, -44 - bob, 9, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
      ctx.fillStyle = '#241c16';
      ctx.beginPath();
      ctx.arc(-2.5, -44 - bob, 1.5, 0, Math.PI * 2);
      ctx.arc(2.5, -44 - bob, 1.5, 0, Math.PI * 2);
      ctx.fill();
    }

    // Slowed briar cue ring
    if (enemy.slowTimer > 0 && !isKo) {
      ctx.strokeStyle = '#4e7a46';
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.ellipse(0, -4, 15, 7.5, 0, 0, Math.PI * 2);
      ctx.stroke();
    }

    ctx.restore();

    // Compact enemy HP bar above head when active
    if (!isKo && enemy.hp < enemy.maxHp) {
      const barW = 34;
      const barH = 5;
      const bx = pos.x - barW * 0.5;
      const by = pos.y - 66 - bob;
      ctx.fillStyle = '#efe5d0';
      ctx.fillRect(bx, by, barW, barH);
      ctx.fillStyle = '#a83c2b';
      ctx.fillRect(bx, by, barW * Math.max(0, enemy.hp / enemy.maxHp), barH);
      ctx.strokeStyle = '#241c16';
      ctx.lineWidth = 1.2;
      ctx.strokeRect(bx, by, barW, barH);
    }
  }

  private drawSlashes(
    ctx: CanvasRenderingContext2D,
    slashes: SlashEffect[],
    camWx: number,
    camWy: number,
    vw: number,
    vh: number
  ): void {
    for (let i = 0; i < slashes.length; i++) {
      const s = slashes[i];
      if (!s.active) continue;
      const t = 1 - s.life / s.maxLife;
      const alpha = Math.max(0, 1 - t);
      const center = worldToScreen(s.wx, s.wy, 0.3, camWx, camWy, vw, vh);

      ctx.save();
      ctx.globalAlpha = alpha;
      if (
        s.kind === 'whirlwind' ||
        s.kind === 'emberRing' ||
        s.kind === 'frostNova' ||
        s.kind === 'stormNova' ||
        s.kind === 'briarRing'
      ) {
        const rx = s.radius * 46 * (0.65 + t * 0.45);
        const ry = s.radius * 23 * (0.65 + t * 0.45);
        ctx.strokeStyle = '#241c16';
        ctx.lineWidth = 5;
        ctx.beginPath();
        ctx.ellipse(center.x, center.y, rx, ry, 0, 0, Math.PI * 2);
        ctx.stroke();
        ctx.strokeStyle = s.color;
        ctx.lineWidth = 2.6;
        ctx.stroke();
      } else {
        // Directional crescent slash projected in screen space
        const rx = s.radius * 44;
        const ry = s.radius * 22;
        const aimWx = Math.cos(s.angleRad);
        const aimWy = Math.sin(s.angleRad);
        const sx = aimWx - aimWy;
        const sy = (aimWx + aimWy) * 0.5;
        const screenAngle = Math.atan2(sy, sx);

        ctx.strokeStyle = '#241c16';
        ctx.lineWidth = 6.5;
        ctx.lineCap = 'round';
        ctx.beginPath();
        ctx.ellipse(
          center.x,
          center.y,
          rx,
          ry,
          0,
          screenAngle - s.arcSpread * 0.5,
          screenAngle + s.arcSpread * 0.5
        );
        ctx.stroke();

        ctx.strokeStyle = s.color;
        ctx.lineWidth = 3.2;
        ctx.stroke();
      }
      ctx.restore();
    }
  }

  private drawProjectiles(
    ctx: CanvasRenderingContext2D,
    projectiles: ProjectileEntity[],
    camWx: number,
    camWy: number,
    vw: number,
    vh: number
  ): void {
    for (let i = 0; i < projectiles.length; i++) {
      const p = projectiles[i];
      if (!p.active) continue;
      const pos = worldToScreen(p.wx, p.wy, 0.4, camWx, camWy, vw, vh);
      const sx = p.vx - p.vy;
      const sy = (p.vx + p.vy) * 0.5;
      const ang = Math.atan2(sy, sx);

      ctx.save();
      ctx.translate(pos.x, pos.y);
      ctx.rotate(ang);

      if (p.style === 'arrow' || p.style === 'enemyArrow' || p.style === 'quarrel') {
        ctx.strokeStyle = '#241c16';
        ctx.lineWidth = p.style === 'quarrel' ? 3.8 : 3.2;
        ctx.beginPath();
        ctx.moveTo(-10, 0);
        ctx.lineTo(10, 0);
        ctx.stroke();
        ctx.strokeStyle =
          p.style === 'enemyArrow'
            ? '#a83c2b'
            : p.style === 'quarrel'
            ? '#707b82'
            : '#b8864c';
        ctx.lineWidth = 1.6;
        ctx.stroke();
        ctx.fillStyle = p.style === 'enemyArrow' ? '#a83c2b' : '#dfe3e6';
        ctx.beginPath();
        ctx.moveTo(12, 0);
        ctx.lineTo(6, -3.5);
        ctx.lineTo(6, 3.5);
        ctx.closePath();
        ctx.fill();
        ctx.stroke();
      } else if (p.style === 'javelin') {
        ctx.strokeStyle = '#241c16';
        ctx.lineWidth = 4.2;
        ctx.beginPath();
        ctx.moveTo(-16, 0);
        ctx.lineTo(13, 0);
        ctx.stroke();
        ctx.strokeStyle = '#9e6b3a';
        ctx.lineWidth = 2.1;
        ctx.stroke();
        ctx.fillStyle = '#dfe3e6';
        ctx.beginPath();
        ctx.moveTo(17, 0);
        ctx.lineTo(9, -4);
        ctx.lineTo(9, 4);
        ctx.closePath();
        ctx.fill();
        ctx.stroke();
      } else if (p.style === 'lance') {
        ctx.strokeStyle = '#241c16';
        ctx.lineWidth = 5.5;
        ctx.beginPath();
        ctx.moveTo(-18, 0);
        ctx.lineTo(18, 0);
        ctx.stroke();
        ctx.strokeStyle = '#f2b646';
        ctx.lineWidth = 3;
        ctx.stroke();
      } else if (p.style === 'lightning') {
        ctx.strokeStyle = '#241c16';
        ctx.lineWidth = 4.2;
        ctx.beginPath();
        ctx.moveTo(-12, 0);
        ctx.lineTo(-4, -4);
        ctx.lineTo(3, 4);
        ctx.lineTo(12, 0);
        ctx.stroke();
        ctx.strokeStyle = '#f2cb46';
        ctx.lineWidth = 2.2;
        ctx.stroke();
      } else if (p.style === 'frost') {
        ctx.fillStyle = '#73bce8';
        ctx.strokeStyle = '#241c16';
        ctx.lineWidth = 1.6;
        ctx.beginPath();
        ctx.moveTo(11, 0);
        ctx.lineTo(0, -4.5);
        ctx.lineTo(-9, 0);
        ctx.lineTo(0, 4.5);
        ctx.closePath();
        ctx.fill();
        ctx.stroke();
      } else {
        const fill =
          p.style === 'briar'
            ? '#4f8545'
            : p.style === 'enemyEmber'
            ? '#d96b27'
            : '#49689c';
        ctx.fillStyle = fill;
        ctx.strokeStyle = '#241c16';
        ctx.lineWidth = 1.6;
        ctx.beginPath();
        ctx.arc(0, 0, 5.5, 0, Math.PI * 2);
        ctx.fill();
        ctx.stroke();
      }

      ctx.restore();
    }
  }

  private drawFloatingTexts(
    ctx: CanvasRenderingContext2D,
    texts: FloatingText[],
    camWx: number,
    camWy: number,
    vw: number,
    vh: number
  ): void {
    ctx.font = '700 14px "Plus Jakarta Sans", sans-serif';
    ctx.textAlign = 'center';
    for (let i = 0; i < texts.length; i++) {
      const ft = texts[i];
      if (!ft.active) continue;
      const alpha = Math.max(0, Math.min(1, ft.life / ft.maxLife));
      const pos = worldToScreen(ft.wx, ft.wy, ft.wz, camWx, camWy, vw, vh);
      ctx.save();
      ctx.globalAlpha = alpha;
      ctx.lineWidth = 3;
      ctx.strokeStyle = '#fbf6eb';
      ctx.strokeText(ft.text, pos.x, pos.y);
      ctx.fillStyle = ft.color;
      ctx.fillText(ft.text, pos.x, pos.y);
      ctx.restore();
    }
  }

  private drawCursorAimReticle(
    ctx: CanvasRenderingContext2D,
    player: PlayerState,
    cursorWx: number | undefined,
    cursorWy: number | undefined,
    camWx: number,
    camWy: number,
    vw: number,
    vh: number
  ): void {
    if (typeof cursorWx === 'number' && typeof cursorWy === 'number') {
      const heroPos = worldToScreen(player.wx, player.wy, 0.03, camWx, camWy, vw, vh);
      const aimPos = worldToScreen(cursorWx, cursorWy, 0.03, camWx, camWy, vw, vh);

      ctx.save();
      ctx.strokeStyle = 'rgba(168, 60, 43, 0.34)';
      ctx.lineWidth = 1.4;
      ctx.setLineDash([5, 6]);
      ctx.beginPath();
      ctx.moveTo(heroPos.x, heroPos.y);
      ctx.lineTo(aimPos.x, aimPos.y);
      ctx.stroke();

      ctx.setLineDash([]);
      ctx.strokeStyle = '#241c16';
      ctx.lineWidth = 1.6;
      ctx.beginPath();
      ctx.ellipse(aimPos.x, aimPos.y, 13, 6.5, 0, 0, Math.PI * 2);
      ctx.stroke();

      ctx.fillStyle = '#a83c2b';
      ctx.beginPath();
      ctx.arc(aimPos.x, aimPos.y, 2.5, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();
      return;
    }

    // Fallback directional chevron before mouse moves onto canvas
    const fLen = Math.hypot(player.facingX, player.facingY) || 1;
    const dx = player.facingX / fLen;
    const dy = player.facingY / fLen;
    const tip = worldToScreen(
      player.wx + dx * 0.95,
      player.wy + dy * 0.95,
      0.02,
      camWx,
      camWy,
      vw,
      vh
    );
    const sx = dx - dy;
    const sy = (dx + dy) * 0.5;
    const ang = Math.atan2(sy, sx);

    ctx.save();
    ctx.translate(tip.x, tip.y);
    ctx.rotate(ang);
    ctx.fillStyle = 'rgba(168, 60, 43, 0.72)';
    ctx.strokeStyle = '#241c16';
    ctx.lineWidth = 1.3;
    ctx.beginPath();
    ctx.moveTo(9, 0);
    ctx.lineTo(-3, -5);
    ctx.lineTo(0, 0);
    ctx.lineTo(-3, 5);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
    ctx.restore();
  }

  private drawChest(
    ctx: CanvasRenderingContext2D,
    chest: ChestEntity,
    camWx: number,
    camWy: number,
    vw: number,
    vh: number
  ): void {
    const base = worldToScreen(chest.wx, chest.wy, 0, camWx, camWy, vw, vh);
    if (base.x < -80 || base.x > vw + 80 || base.y < -80 || base.y > vh + 80) {
      return;
    }

    ctx.save();
    ctx.fillStyle = 'rgba(44, 33, 24, 0.25)';
    ctx.beginPath();
    ctx.ellipse(base.x + 2, base.y + 3, 18, 9, 0, 0, Math.PI * 2);
    ctx.fill();

    // Chest base box
    this.sketchPolygon(
      ctx,
      [
        [base.x - 14, base.y - 16],
        [base.x, base.y - 10],
        [base.x, base.y + 4],
        [base.x - 14, base.y - 2],
      ],
      chest.seed,
      '#8f5f35',
      '#241c16',
      1.6,
      0.5
    );
    this.sketchPolygon(
      ctx,
      [
        [base.x, base.y - 10],
        [base.x + 14, base.y - 16],
        [base.x + 14, base.y - 2],
        [base.x, base.y + 4],
      ],
      chest.seed + 0.3,
      '#754b27',
      '#241c16',
      1.6,
      0.5
    );

    if (!chest.opened) {
      // Closed arched lid with brass clasp
      this.sketchPolygon(
        ctx,
        [
          [base.x, base.y - 24],
          [base.x + 14, base.y - 17],
          [base.x, base.y - 10],
          [base.x - 14, base.y - 17],
        ],
        chest.seed + 0.6,
        '#b47c47',
        '#241c16',
        1.7,
        0.6
      );
      ctx.fillStyle = '#e5b84b';
      ctx.strokeStyle = '#241c16';
      ctx.lineWidth = 1.2;
      ctx.fillRect(base.x - 2.5, base.y - 12, 5, 6);
      ctx.strokeRect(base.x - 2.5, base.y - 12, 5, 6);
    } else {
      // Open dark interior + tilted lid behind
      this.sketchPolygon(
        ctx,
        [
          [base.x, base.y - 20],
          [base.x + 13, base.y - 15],
          [base.x, base.y - 10],
          [base.x - 13, base.y - 15],
        ],
        chest.seed + 0.6,
        '#2d2118',
        '#241c16',
        1.5,
        0.4
      );
      this.sketchPolygon(
        ctx,
        [
          [base.x - 13, base.y - 28],
          [base.x + 12, base.y - 23],
          [base.x + 13, base.y - 15],
          [base.x - 13, base.y - 19],
        ],
        chest.seed + 0.9,
        '#9f6b3a',
        '#241c16',
        1.5,
        0.5
      );
    }
    ctx.restore();
  }

  private drawLootDrop(
    ctx: CanvasRenderingContext2D,
    drop: LootDrop,
    camWx: number,
    camWy: number,
    vw: number,
    vh: number,
    timeSec: number
  ): void {
    if (drop.collected) return;
    const bob = Math.sin(timeSec * 4.2 + drop.bobSeed * 12) * 3.5;
    const base = worldToScreen(drop.wx, drop.wy, 0, camWx, camWy, vw, vh);
    if (base.x < -60 || base.x > vw + 60 || base.y < -60 || base.y > vh + 60) {
      return;
    }

    const isWeapon = drop.kind.startsWith('weapon_');
    const ringColor =
      drop.kind === 'effect_healing'
        ? '#4e7342'
        : drop.kind === 'effect_invisibility'
        ? '#4d5d75'
        : drop.kind === 'effect_haste'
        ? '#3f7a5a'
        : drop.kind === 'effect_ward'
        ? '#b36b22'
        : '#a83c2b';

    ctx.save();
    ctx.strokeStyle = ringColor;
    ctx.fillStyle = 'rgba(251, 246, 235, 0.55)';
    ctx.lineWidth = 1.6;
    ctx.beginPath();
    ctx.ellipse(base.x, base.y + 1, 14, 7, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();

    const iy = base.y - 14 + bob;
    ctx.strokeStyle = '#241c16';
    ctx.lineWidth = 1.7;

    if (drop.kind === 'effect_healing') {
      // Emerald-crimson mending elixir
      ctx.fillStyle = '#5a8f49';
      ctx.beginPath();
      ctx.arc(base.x, iy + 2, 7.5, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
      ctx.fillStyle = '#fbf6eb';
      ctx.fillRect(base.x - 1.5, iy - 1.5, 3, 7);
      ctx.fillRect(base.x - 3.5, iy + 0.5, 7, 3);
      ctx.fillStyle = '#d9cbb1';
      ctx.fillRect(base.x - 2.5, iy - 9, 5, 4);
      ctx.strokeRect(base.x - 2.5, iy - 9, 5, 4);
    } else if (drop.kind === 'effect_invisibility') {
      // Shadowveil hooded cloak icon
      ctx.fillStyle = '#556782';
      ctx.beginPath();
      ctx.moveTo(base.x, iy - 9);
      ctx.lineTo(base.x + 8, iy + 5);
      ctx.lineTo(base.x + 2, iy + 8);
      ctx.lineTo(base.x - 2, iy + 8);
      ctx.lineTo(base.x - 8, iy + 5);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();
    } else if (drop.kind === 'effect_haste') {
      // Quicksilver winged vial
      ctx.fillStyle = '#479173';
      ctx.beginPath();
      ctx.moveTo(base.x - 5, iy - 7);
      ctx.lineTo(base.x + 2, iy - 7);
      ctx.lineTo(base.x + 2, iy + 2);
      ctx.lineTo(base.x + 8, iy + 2);
      ctx.lineTo(base.x + 8, iy + 6);
      ctx.lineTo(base.x - 5, iy + 6);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();
    } else if (drop.kind === 'effect_ward') {
      // Golden iron aegis shield
      ctx.fillStyle = '#d99a4e';
      ctx.beginPath();
      ctx.moveTo(base.x, iy - 8);
      ctx.lineTo(base.x + 7, iy - 4);
      ctx.lineTo(base.x + 5, iy + 5);
      ctx.lineTo(base.x, iy + 9);
      ctx.lineTo(base.x - 5, iy + 5);
      ctx.lineTo(base.x - 7, iy - 4);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();
    } else if (isWeapon) {
      // Weapon / Spellbook swap relic
      const isTome =
        drop.kind === 'weapon_pyromancy' ||
        drop.kind === 'weapon_frostweave' ||
        drop.kind === 'weapon_stormcaller';
      if (isTome) {
        ctx.fillStyle =
          drop.kind === 'weapon_frostweave'
            ? '#6bb3e0'
            : drop.kind === 'weapon_stormcaller'
            ? '#f2cb46'
            : '#d96b27';
        ctx.fillRect(base.x - 7, iy - 7, 14, 15);
        ctx.strokeRect(base.x - 7, iy - 7, 14, 15);
        ctx.strokeStyle = '#fbf6eb';
        ctx.beginPath();
        ctx.moveTo(base.x - 3, iy);
        ctx.lineTo(base.x + 3, iy);
        ctx.stroke();
      } else {
        ctx.fillStyle = '#dfe3e6';
        ctx.beginPath();
        ctx.moveTo(base.x + 8, iy - 8);
        ctx.lineTo(base.x + 2, iy + 2);
        ctx.lineTo(base.x - 6, iy + 6);
        ctx.lineTo(base.x - 2, iy - 2);
        ctx.closePath();
        ctx.fill();
        ctx.stroke();
      }
    }
    ctx.restore();
  }

  private drawShrinkingZone(
    ctx: CanvasRenderingContext2D,
    centerX: number,
    centerY: number,
    radius: number,
    camWx: number,
    camWy: number,
    vw: number,
    vh: number
  ): void {
    const segments = 56;
    const pts: Array<{ x: number; y: number }> = [];
    let anyNearViewport = false;
    for (let i = 0; i < segments; i++) {
      const ang = (i / segments) * Math.PI * 2;
      const wx = centerX + Math.cos(ang) * radius;
      const wy = centerY + Math.sin(ang) * radius;
      const pt = worldToScreen(wx, wy, 0.03, camWx, camWy, vw, vh);
      pts.push(pt);
      if (pt.x >= -140 && pt.x <= vw + 140 && pt.y >= -140 && pt.y <= vh + 140) {
        anyNearViewport = true;
      }
    }

    if (!anyNearViewport) return;

    const isVisibleSeg = (a: { x: number; y: number }, b: { x: number; y: number }) =>
      !(
        (a.x < -140 && b.x < -140) ||
        (a.x > vw + 140 && b.x > vw + 140) ||
        (a.y < -140 && b.y < -140) ||
        (a.y > vh + 140 && b.y > vh + 140)
      );

    ctx.save();
    // Soft outer ink-mist halo along visible segments only
    ctx.strokeStyle = 'rgba(130, 38, 30, 0.16)';
    ctx.lineWidth = 8;
    ctx.beginPath();
    for (let i = 0; i < segments; i++) {
      const a = pts[i];
      const b = pts[(i + 1) % segments];
      if (!isVisibleSeg(a, b)) continue;
      ctx.moveTo(a.x, a.y);
      ctx.lineTo(b.x, b.y);
    }
    ctx.stroke();

    // Hand-inked dashed crimson boundary line
    ctx.strokeStyle = '#a83c2b';
    ctx.lineWidth = 2.6;
    ctx.setLineDash([12, 8]);
    ctx.beginPath();
    for (let i = 0; i < segments; i++) {
      const a = pts[i];
      const b = pts[(i + 1) % segments];
      if (!isVisibleSeg(a, b)) continue;
      ctx.moveTo(a.x, a.y);
      ctx.lineTo(b.x, b.y);
    }
    ctx.stroke();

    // Cartographer's outer danger ticks every 4th segment
    ctx.setLineDash([]);
    ctx.lineWidth = 1.6;
    ctx.strokeStyle = 'rgba(168, 60, 43, 0.72)';
    const centerScreen = worldToScreen(centerX, centerY, 0.03, camWx, camWy, vw, vh);
    ctx.beginPath();
    for (let i = 0; i < segments; i += 4) {
      const p = pts[i];
      if (p.x < -80 || p.x > vw + 80 || p.y < -80 || p.y > vh + 80) continue;
      const ox = p.x - centerScreen.x;
      const oy = p.y - centerScreen.y;
      const len = Math.hypot(ox, oy) || 1;
      ctx.moveTo(p.x, p.y);
      ctx.lineTo(p.x + (ox / len) * 9, p.y + (oy / len) * 9);
    }
    ctx.stroke();
    ctx.restore();
  }

  private drawParticles(
    ctx: CanvasRenderingContext2D,
    particles: ParticlePool,
    camWx: number,
    camWy: number,
    vw: number,
    vh: number
  ): void {
    for (let i = 0; i < particles.items.length; i++) {
      const p = particles.items[i];
      if (!p.active) continue;
      const alpha = Math.max(0, Math.min(1, p.life / p.maxLife));
      const pos = worldToScreen(p.wx, p.wy, p.wz, camWx, camWy, vw, vh);
      if (pos.x < -30 || pos.x > vw + 30 || pos.y < -30 || pos.y > vh + 30) continue;
      ctx.save();
      ctx.globalAlpha = alpha;
      ctx.fillStyle = p.color;
      ctx.strokeStyle = p.outline;
      ctx.lineWidth = 1.1;
      ctx.beginPath();
      ctx.arc(pos.x, pos.y, p.size * (0.5 + alpha * 0.5), 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
      ctx.restore();
    }
  }

  public render(
    ctx: CanvasRenderingContext2D,
    vw: number,
    vh: number,
    map: ArenaMapData,
    player: PlayerState,
    camWx: number,
    camWy: number,
    particles: ParticlePool,
    timeSec: number,
    showHero: boolean,
    combat?: {
      enemies: EnemyEntity[];
      remotePlayers?: RemotePlayerState[];
      projectiles: ProjectileEntity[];
      slashes: SlashEffect[];
      floatingTexts: FloatingText[];
      chests?: ChestEntity[];
      lootDrops?: LootDrop[];
      zoneCenterX?: number;
      zoneCenterY?: number;
      zoneRadius?: number;
      cursorWx?: number;
      cursorWy?: number;
      shakeX: number;
      shakeY: number;
    }
  ): void {
    ctx.save();
    if (combat && (combat.shakeX !== 0 || combat.shakeY !== 0)) {
      ctx.translate(combat.shakeX, combat.shakeY);
    }

    // 1. Warm cold-press paper background + sketchbook vignette (single cached drawImage)
    const bg = this.ensureBackgroundCache(ctx, vw, vh);
    if (bg) {
      ctx.drawImage(bg, 0, 0);
    } else {
      ctx.fillStyle = '#efe5d0';
      ctx.fillRect(0, 0, vw, vh);
    }

    // 2. Blit only the visible viewport slice of the pre-baked isometric floor cache
    const floor = this.ensureFloorCache(map);
    if (floor) {
      const originScreen = worldToScreen(0, 0, 0, camWx, camWy, vw, vh);
      const destLeft = originScreen.x - this.floorOriginX;
      const destTop = originScreen.y - this.floorOriginY;
      const sx = Math.max(0, Math.floor(-destLeft));
      const sy = Math.max(0, Math.floor(-destTop));
      const dx = Math.max(0, destLeft);
      const dy = Math.max(0, destTop);
      const sw = Math.min(floor.width - sx, Math.ceil(vw - dx + 2));
      const sh = Math.min(floor.height - sy, Math.ceil(vh - dy + 2));
      if (sw > 0 && sh > 0) {
        ctx.drawImage(floor, sx, sy, sw, sh, dx, dy, sw, sh);
      }
    }

    // Ground telegraphs & cursor aim reticle before vertical entities
    if (combat) {
      for (let i = 0; i < combat.enemies.length; i++) {
        this.drawEnemyTelegraph(ctx, combat.enemies[i], camWx, camWy, vw, vh);
      }
      if (showHero) {
        this.drawCursorAimReticle(
          ctx,
          player,
          combat.cursorWx,
          combat.cursorWy,
          camWx,
          camWy,
          vw,
          vh
        );
      }
      if (combat.lootDrops) {
        for (let i = 0; i < combat.lootDrops.length; i++) {
          this.drawLootDrop(ctx, combat.lootDrops[i], camWx, camWy, vw, vh, timeSec);
        }
      }
    }

    // 3. Depth-sorted drawables: visible wall blocks, props, chests, enemies, remote players, and hero
    type Drawable =
      | { depth: number; kind: 'wall'; tile: ArenaTile }
      | { depth: number; kind: 'prop'; prop: ArenaProp }
      | { depth: number; kind: 'chest'; chest: ChestEntity }
      | { depth: number; kind: 'enemy'; enemy: EnemyEntity }
      | { depth: number; kind: 'remote'; remote: RemotePlayerState }
      | { depth: number; kind: 'hero' };

    const drawables: Drawable[] = [];
    const minGx = Math.max(0, Math.floor(camWx - 16));
    const maxGx = Math.min(map.size - 1, Math.ceil(camWx + 16));
    const minGy = Math.max(0, Math.floor(camWy - 16));
    const maxGy = Math.min(map.size - 1, Math.ceil(camWy + 16));

    const isNearViewport = (wx: number, wy: number) => {
      const dx = wx - camWx;
      const dy = wy - camWy;
      return Math.abs(dx - dy) <= 13.5 && Math.abs(dx + dy) <= 16.5;
    };

    for (let gy = minGy; gy <= maxGy; gy++) {
      for (let gx = minGx; gx <= maxGx; gx++) {
        const dx = gx - camWx;
        const dy = gy - camWy;
        if (Math.abs(dx - dy) > 13 || Math.abs(dx + dy) > 16) continue;
        const tile = map.tiles[gy][gx];
        if (tile.solid) {
          drawables.push({ depth: gx + 0.5 + gy + 0.5, kind: 'wall', tile });
        }
      }
    }

    for (let i = 0; i < map.props.length; i++) {
      const prop = map.props[i];
      if (!isNearViewport(prop.wx, prop.wy)) continue;
      drawables.push({ depth: prop.wx + prop.wy, kind: 'prop', prop });
    }

    if (combat?.chests) {
      for (let i = 0; i < combat.chests.length; i++) {
        const chest = combat.chests[i];
        if (!isNearViewport(chest.wx, chest.wy)) continue;
        drawables.push({ depth: chest.wx + chest.wy, kind: 'chest', chest });
      }
    }

    if (combat) {
      for (let i = 0; i < combat.enemies.length; i++) {
        const enemy = combat.enemies[i];
        if (!isNearViewport(enemy.wx, enemy.wy)) continue;
        drawables.push({ depth: enemy.wx + enemy.wy, kind: 'enemy', enemy });
      }
      if (combat.remotePlayers) {
        for (let i = 0; i < combat.remotePlayers.length; i++) {
          const remote = combat.remotePlayers[i];
          if (!remote.alive || !isNearViewport(remote.wx, remote.wy)) continue;
          drawables.push({ depth: remote.wx + remote.wy + 0.04, kind: 'remote', remote });
        }
      }
    }

    if (showHero) {
      drawables.push({ depth: player.wx + player.wy + 0.05, kind: 'hero' });
    }

    drawables.sort((a, b) => a.depth - b.depth);

    for (let i = 0; i < drawables.length; i++) {
      const item = drawables[i];
      if (item.kind === 'wall') {
        this.drawWallBlock(ctx, item.tile, camWx, camWy, vw, vh);
      } else if (item.kind === 'prop') {
        this.drawProp(ctx, item.prop, camWx, camWy, vw, vh, timeSec);
      } else if (item.kind === 'chest') {
        this.drawChest(ctx, item.chest, camWx, camWy, vw, vh);
      } else if (item.kind === 'enemy') {
        this.drawEnemy(ctx, item.enemy, camWx, camWy, vw, vh, timeSec);
      } else if (item.kind === 'remote') {
        this.drawRemotePlayer(ctx, item.remote, player, camWx, camWy, vw, vh, timeSec);
      } else {
        this.drawHero(ctx, player, camWx, camWy, vw, vh, timeSec);
      }
    }

    // 4. Combat slashes, projectiles, particles, shrinking zone mist, and floating numbers
    if (combat) {
      this.drawSlashes(ctx, combat.slashes, camWx, camWy, vw, vh);
      this.drawProjectiles(ctx, combat.projectiles, camWx, camWy, vw, vh);
      this.drawParticles(ctx, particles, camWx, camWy, vw, vh);
      if (
        typeof combat.zoneCenterX === 'number' &&
        typeof combat.zoneCenterY === 'number' &&
        typeof combat.zoneRadius === 'number'
      ) {
        this.drawShrinkingZone(
          ctx,
          combat.zoneCenterX,
          combat.zoneCenterY,
          combat.zoneRadius,
          camWx,
          camWy,
          vw,
          vh
        );
      }
      this.drawFloatingTexts(ctx, combat.floatingTexts, camWx, camWy, vw, vh);
    } else {
      this.drawParticles(ctx, particles, camWx, camWy, vw, vh);
    }

    ctx.restore();
  }
}

export type GamePhase = 'title' | 'playing' | 'paused' | 'gameover';

export type TileKind = 'void' | 'grass' | 'flagstone' | 'mossStone' | 'dais' | 'wall';

export interface ArenaTile {
  gx: number;
  gy: number;
  kind: TileKind;
  elevation: number;
  seed: number;
  solid: boolean;
}

export type PropKind = 'pillar' | 'brazier' | 'crate' | 'dummy' | 'banner';

export interface ArenaProp {
  id: string;
  kind: PropKind;
  wx: number;
  wy: number;
  radius: number;
  height: number;
  seed: number;
  solid: boolean;
}

export interface DungeonRoom {
  id: string;
  name: string;
  gx: number;
  gy: number;
  w: number;
  h: number;
  cx: number;
  cy: number;
  isCenter: boolean;
  discovered: boolean;
}

export type LootItemKind =
  | 'effect_healing'
  | 'effect_invisibility'
  | 'effect_haste'
  | 'effect_ward'
  | 'weapon_sword_shield'
  | 'weapon_greataxe'
  | 'weapon_halberd'
  | 'weapon_longbow'
  | 'weapon_crossbow'
  | 'weapon_javelin'
  | 'weapon_pyromancy'
  | 'weapon_frostweave'
  | 'weapon_stormcaller';

export interface LootDrop {
  id: string;
  kind: LootItemKind;
  label: string;
  wx: number;
  wy: number;
  bobSeed: number;
  collected: boolean;
}

export interface ChestEntity {
  id: string;
  wx: number;
  wy: number;
  opened: boolean;
  seed: number;
}

export interface PlayerBuffs {
  damageBonusPct: number;
  speedBonus: number;
  maxHpBonus: number;
  itemsCollected: number;
  weaponSwaps: number;
}

export type RaceId = 'human' | 'elf' | 'dwarf' | 'tiefling';

export type ClassId = 'fighter' | 'ranger' | 'wizard';

export type LoadoutId =
  | 'sword_shield'
  | 'greataxe'
  | 'halberd'
  | 'longbow'
  | 'crossbow'
  | 'javelin'
  | 'pyromancy'
  | 'frostweave'
  | 'stormcaller';

export interface CharacterProfile {
  name: string;
  race: RaceId;
  characterClass: ClassId;
  loadoutId?: LoadoutId;
}

export interface AbilityDefinition {
  slot: 1 | 2 | 3;
  id: string;
  name: string;
  kind: 'martial' | 'spell';
  roleClue: string;
  manaCost: number;
  staminaCost: number;
  cooldown: number;
  damage: number;
  range: number;
}

export interface CharacterStats {
  maxHp: number;
  maxStamina: number;
  maxMana: number;
  moveSpeed: number;
  dashSpeed: number;
  dashCooldown: number;
  staminaRegen: number;
  manaRegen: number;
}

export interface PlayerState {
  name: string;
  race: RaceId;
  characterClass: ClassId;
  loadoutId: LoadoutId;
  wx: number;
  wy: number;
  vx: number;
  vy: number;
  facingX: number;
  facingY: number;
  hp: number;
  maxHp: number;
  stamina: number;
  maxStamina: number;
  mana: number;
  maxMana: number;
  moveSpeed: number;
  dashSpeed: number;
  dashCooldownDuration: number;
  staminaRegen: number;
  manaRegen: number;
  walkDistance: number;
  dashTimer: number;
  dashCooldown: number;
  dashDirX: number;
  dashDirY: number;
  abilityCooldowns: [number, number, number];
  attackAnimTimer: number;
  attackAnimDuration: number;
  lastAbilitySlot: 1 | 2 | 3;
  hitFlashTimer: number;
  invulnTimer: number;
  invisibleTimer: number;
  hasteTimer: number;
  wardTimer: number;
  squashX: number;
  squashY: number;
  stepAccumulator: number;
}

export interface RemotePlayerState {
  peerId: string;
  name: string;
  race: RaceId;
  characterClass: ClassId;
  loadoutId: LoadoutId;
  wx: number;
  wy: number;
  vx: number;
  vy: number;
  facingX: number;
  facingY: number;
  hp: number;
  maxHp: number;
  walkDistance: number;
  dashTimer: number;
  attackAnimTimer: number;
  hitFlashTimer: number;
  invisibleTimer: number;
  hasteTimer: number;
  wardTimer: number;
  squashX: number;
  squashY: number;
  alive: boolean;
  lastSeenAt: number;
}

export interface LobbyMember {
  peerId: string;
  name: string;
  race: RaceId;
  characterClass: ClassId;
  loadoutId: LoadoutId;
  isHost: boolean;
  ready: boolean;
}

export interface ActiveMatchConfig {
  mode: 'solo' | 'multiplayer';
  roomCode?: string;
  isHost?: boolean;
  localPeerId?: string;
  seed: number;
  monsterCount: number;
  spawnPoint?: { wx: number; wy: number };
  players?: LobbyMember[];
}

export type EnemyArchetype = 'warden' | 'bowyer' | 'cultist';

export type EnemyAiState = 'seek' | 'telegraph' | 'recover' | 'ko';

export interface EnemyEntity {
  id: string;
  name: string;
  archetype: EnemyArchetype;
  wx: number;
  wy: number;
  vx: number;
  vy: number;
  facingX: number;
  facingY: number;
  hp: number;
  maxHp: number;
  radius: number;
  moveSpeed: number;
  aiState: EnemyAiState;
  stateTimer: number;
  attackCooldown: number;
  telegraphDuration: number;
  telegraphTargetX: number;
  telegraphTargetY: number;
  hitFlashTimer: number;
  slowTimer: number;
  koTimer: number;
  walkDistance: number;
  squashX: number;
  squashY: number;
}

export interface ProjectileEntity {
  active: boolean;
  fromPlayer: boolean;
  ownerPeerId?: string;
  style:
    | 'arrow'
    | 'quarrel'
    | 'javelin'
    | 'briar'
    | 'inkbolt'
    | 'lance'
    | 'frost'
    | 'lightning'
    | 'enemyArrow'
    | 'enemyEmber';
  wx: number;
  wy: number;
  vx: number;
  vy: number;
  radius: number;
  damage: number;
  knockback: number;
  slowSeconds: number;
  piercing: boolean;
  life: number;
  maxLife: number;
  hitIds: Set<string>;
}

export interface SlashEffect {
  active: boolean;
  wx: number;
  wy: number;
  angleRad: number;
  arcSpread: number;
  radius: number;
  kind:
    | 'cleave'
    | 'bash'
    | 'whirlwind'
    | 'emberRing'
    | 'frostNova'
    | 'stormNova'
    | 'briarRing';
  color: string;
  life: number;
  maxLife: number;
}

export interface FloatingText {
  active: boolean;
  wx: number;
  wy: number;
  wz: number;
  text: string;
  color: string;
  life: number;
  maxLife: number;
}

export interface MinimapSnapshot {
  mapSize: number;
  walkableCells: boolean[][];
  exploredCells: boolean[][];
  chests: Array<{ wx: number; wy: number; opened: boolean }>;
  loot: Array<{ wx: number; wy: number }>;
  enemies: Array<{ wx: number; wy: number }>;
  rivals: Array<{ wx: number; wy: number }>;
  zoneCenterX: number;
  zoneCenterY: number;
  zoneRadius: number;
}

export interface HudSnapshot {
  name: string;
  race: string;
  characterClass: string;
  loadoutLabel: string;
  hp: number;
  maxHp: number;
  stamina: number;
  maxStamina: number;
  mana: number;
  maxMana: number;
  tileX: number;
  tileY: number;
  facingX: number;
  facingY: number;
  dashReady: boolean;
  isMoving: boolean;
  abilityCooldowns: [number, number, number];
  abilities: AbilityDefinition[];
  currentRoomName: string;
  roomsDiscovered: number;
  totalRooms: number;
  enemiesRemaining: number;
  totalEnemies: number;
  alivePlayers: number;
  totalPlayers: number;
  isMultiplayer: boolean;
  roomCode?: string;
  kills: number;
  itemsCollected: number;
  damageBonusPct: number;
  speedBonus: number;
  maxHpBonus: number;
  invisibilityTimer: number;
  hasteTimer: number;
  wardTimer: number;
  damageDealt: number;
  elapsedSeconds: number;
  zoneRadius: number;
  zonePhaseLabel: string;
  inHazardZone: boolean;
  minimap: MinimapSnapshot | null;
  outcome: 'victory' | 'defeat' | null;
}

export interface RoadmapBatch {
  batchNumber: number;
  title: string;
  status: 'completed' | 'in_progress' | 'planned';
  summary: string;
  deliverables: string[];
}

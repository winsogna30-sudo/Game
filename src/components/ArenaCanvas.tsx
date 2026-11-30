import { useEffect, useRef } from 'react';
import type { MutableRefObject } from 'react';
import { arenaAudio } from '../game/audio';
import {
  computeCharacterStats,
  getClassAbilities,
  getClassOption,
  getDefaultLoadoutForClass,
  getLoadoutOption,
  getRaceOption,
} from '../game/characterConfig';
import {
  circleIntersectsCircle,
  computeKnockbackVector,
  isPointInAttackCone,
} from '../game/combatMath';
import {
  createDungeonMap,
  DUNGEON_ZONE_MAX_RADIUS,
  findRoomAtPoint,
  getLootLabel,
  RARE_LOOT_POOL,
  revealExploredTiles,
  type DungeonMapData,
} from '../game/dungeonMap';
import { HandDrawnIsoRenderer, ParticlePool } from '../game/handDrawnRenderer';
import {
  computeCursorDirection,
  dampCamera,
  resolveArenaCollision,
  screenInputToWorldVelocity,
  screenToWorld,
} from '../game/isoMath';
import type { NetMessage, StaticMultiplayerClient } from '../game/multiplayer';
import type {
  ActiveMatchConfig,
  CharacterProfile,
  ChestEntity,
  EnemyArchetype,
  EnemyEntity,
  FloatingText,
  GamePhase,
  HudSnapshot,
  LootDrop,
  LootItemKind,
  PlayerBuffs,
  PlayerState,
  ProjectileEntity,
  RemotePlayerState,
  SlashEffect,
} from '../game/types';
import {
  applyLootToBuffs,
  computeShrinkingZoneState,
  isInsideSafeZone,
} from '../game/zoneMath';
import type { RunOutcome } from './OutcomeModal';

interface ArenaCanvasProps {
  phase: GamePhase;
  suspended?: boolean;
  character: CharacterProfile;
  resetToken: number;
  matchConfig?: ActiveMatchConfig;
  multiplayerClient?: StaticMultiplayerClient | null;
  netQueueRef?: MutableRefObject<NetMessage[]>;
  onHudUpdate: (snapshot: HudSnapshot) => void;
  onGameOver: (result: RunOutcome) => void;
  abilityTriggerRef?: MutableRefObject<((slot: 1 | 2 | 3) => void) | null>;
  dashTriggerRef?: MutableRefObject<(() => void) | null>;
}

const DASH_DURATION = 0.16;
const DASH_STAMINA_COST = 28;
const PLAYER_RADIUS = 0.28;

function createPlayerFromProfile(
  profile: CharacterProfile,
  wx: number,
  wy: number,
  facingX: number,
  facingY: number
): PlayerState {
  const stats = computeCharacterStats(profile.race, profile.characterClass);
  return {
    name: profile.name,
    race: profile.race,
    characterClass: profile.characterClass,
    loadoutId: profile.loadoutId ?? getDefaultLoadoutForClass(profile.characterClass),
    wx,
    wy,
    vx: 0,
    vy: 0,
    facingX,
    facingY,
    hp: stats.maxHp,
    maxHp: stats.maxHp,
    stamina: stats.maxStamina,
    maxStamina: stats.maxStamina,
    mana: stats.maxMana,
    maxMana: stats.maxMana,
    moveSpeed: stats.moveSpeed,
    dashSpeed: stats.dashSpeed,
    dashCooldownDuration: stats.dashCooldown,
    staminaRegen: stats.staminaRegen,
    manaRegen: stats.manaRegen,
    walkDistance: 0,
    dashTimer: 0,
    dashCooldown: 0,
    dashDirX: facingX,
    dashDirY: facingY,
    abilityCooldowns: [0, 0, 0],
    attackAnimTimer: 0,
    attackAnimDuration: 0.22,
    lastAbilitySlot: 1,
    hitFlashTimer: 0,
    invulnTimer: 0,
    invisibleTimer: 0,
    hasteTimer: 0,
    wardTimer: 0,
    squashX: 1,
    squashY: 1,
    stepAccumulator: 0,
  };
}

function createEnemy(
  id: string,
  archetype: EnemyArchetype,
  wx: number,
  wy: number
): EnemyEntity {
  if (archetype === 'warden') {
    return {
      id,
      name: 'Iron Warden',
      archetype,
      wx,
      wy,
      vx: 0,
      vy: 0,
      facingX: -1,
      facingY: 0,
      hp: 82,
      maxHp: 82,
      radius: 0.34,
      moveSpeed: 2.55,
      aiState: 'seek',
      stateTimer: 0,
      attackCooldown: 0.9,
      telegraphDuration: 0.52,
      telegraphTargetX: wx,
      telegraphTargetY: wy,
      hitFlashTimer: 0,
      slowTimer: 0,
      koTimer: 0.35,
      walkDistance: 0,
      squashX: 1,
      squashY: 1,
    };
  }
  if (archetype === 'bowyer') {
    return {
      id,
      name: 'Ash Bowyer',
      archetype,
      wx,
      wy,
      vx: 0,
      vy: 0,
      facingX: -1,
      facingY: 0,
      hp: 56,
      maxHp: 56,
      radius: 0.29,
      moveSpeed: 2.8,
      aiState: 'seek',
      stateTimer: 0,
      attackCooldown: 1.15,
      telegraphDuration: 0.56,
      telegraphTargetX: wx,
      telegraphTargetY: wy,
      hitFlashTimer: 0,
      slowTimer: 0,
      koTimer: 0.35,
      walkDistance: 0,
      squashX: 1,
      squashY: 1,
    };
  }
  return {
    id,
    name: 'Cinder Cultist',
    archetype: 'cultist',
    wx,
    wy,
    vx: 0,
    vy: 0,
    facingX: -1,
    facingY: 0,
    hp: 62,
    maxHp: 62,
    radius: 0.3,
    moveSpeed: 2.35,
    aiState: 'seek',
    stateTimer: 0,
    attackCooldown: 1.35,
    telegraphDuration: 0.65,
    telegraphTargetX: wx,
    telegraphTargetY: wy,
    hitFlashTimer: 0,
    slowTimer: 0,
    koTimer: 0.35,
    walkDistance: 0,
    squashX: 1,
    squashY: 1,
  };
}

export function ArenaCanvas({
  phase,
  suspended = false,
  character,
  resetToken,
  matchConfig,
  multiplayerClient,
  netQueueRef,
  onHudUpdate,
  onGameOver,
  abilityTriggerRef,
  dashTriggerRef,
}: ArenaCanvasProps) {
  const containerRef = useRef<HTMLDivElement | null>(null);
  const canvasRef = useRef<HTMLCanvasElement | null>(null);

  const phaseRef = useRef<GamePhase>(phase);
  phaseRef.current = phase;

  const suspendedRef = useRef<boolean>(suspended);
  suspendedRef.current = suspended;

  const characterRef = useRef<CharacterProfile>(character);
  characterRef.current = character;

  const matchConfigRef = useRef<ActiveMatchConfig | undefined>(matchConfig);
  matchConfigRef.current = matchConfig;

  const mpClientRef = useRef<StaticMultiplayerClient | null | undefined>(multiplayerClient);
  mpClientRef.current = multiplayerClient;

  const netQueueRefRef = useRef<MutableRefObject<NetMessage[]> | undefined>(netQueueRef);
  netQueueRefRef.current = netQueueRef;

  const onHudUpdateRef = useRef(onHudUpdate);
  onHudUpdateRef.current = onHudUpdate;

  const onGameOverRef = useRef(onGameOver);
  onGameOverRef.current = onGameOver;

  const mapRef = useRef<DungeonMapData>(createDungeonMap(1, 4));
  const playerRef = useRef<PlayerState | null>(null);
  const cameraRef = useRef({ wx: 22.0, wy: 22.0 });
  const encounterResetNonceRef = useRef(0);

  // Regenerate seeded dungeon and player when character, matchConfig, or resetToken changes
  useEffect(() => {
    const cfg = matchConfigRef.current;
    const seed =
      cfg?.seed ??
      100 + resetToken * 37 + character.characterClass.length * 13;
    const monsterCount = cfg ? cfg.monsterCount : 4;
    const nextMap = createDungeonMap(seed, monsterCount);
    mapRef.current = nextMap;

    const spawn = cfg?.spawnPoint ?? nextMap.spawnPoint;
    const toCenterX = nextMap.zoneCenter.wx - spawn.wx;
    const toCenterY = nextMap.zoneCenter.wy - spawn.wy;
    const len = Math.hypot(toCenterX, toCenterY) || 1;

    const nextPlayer = createPlayerFromProfile(
      character,
      spawn.wx,
      spawn.wy,
      toCenterX / len,
      toCenterY / len
    );
    playerRef.current = nextPlayer;
    cameraRef.current = {
      wx: spawn.wx,
      wy: spawn.wy,
    };
    encounterResetNonceRef.current += 1;

    const startRoom = findRoomAtPoint(
      nextMap.rooms,
      nextPlayer.wx,
      nextPlayer.wy
    );
    if (startRoom) {
      startRoom.discovered = true;
    }

    const totalPlayers = cfg?.mode === 'multiplayer' ? Math.max(1, cfg.players?.length ?? 1) : 1;

    const activeLoadout = getLoadoutOption(nextPlayer.characterClass, nextPlayer.loadoutId);

    onHudUpdateRef.current({
      name: nextPlayer.name,
      race: getRaceOption(nextPlayer.race).label,
      characterClass: getClassOption(nextPlayer.characterClass).label,
      loadoutLabel: activeLoadout.shortLabel,
      hp: nextPlayer.hp,
      maxHp: nextPlayer.maxHp,
      stamina: nextPlayer.stamina,
      maxStamina: nextPlayer.maxStamina,
      mana: nextPlayer.mana,
      maxMana: nextPlayer.maxMana,
      tileX: Number(nextPlayer.wx.toFixed(1)),
      tileY: Number(nextPlayer.wy.toFixed(1)),
      facingX: nextPlayer.facingX,
      facingY: nextPlayer.facingY,
      dashReady: true,
      isMoving: false,
      abilityCooldowns: [0, 0, 0],
      abilities: getClassAbilities(nextPlayer.characterClass, nextPlayer.loadoutId),
      currentRoomName: startRoom?.name ?? 'Dungeon Corridor',
      roomsDiscovered: nextMap.rooms.filter((r) => r.discovered).length,
      totalRooms: nextMap.rooms.length,
      enemiesRemaining: nextMap.enemySpawns.length,
      totalEnemies: nextMap.enemySpawns.length,
      alivePlayers: totalPlayers,
      totalPlayers,
      isMultiplayer: cfg?.mode === 'multiplayer',
      roomCode: cfg?.roomCode,
      kills: 0,
      itemsCollected: 0,
      damageBonusPct: 0,
      speedBonus: 0,
      maxHpBonus: 0,
      invisibilityTimer: 0,
      hasteTimer: 0,
      wardTimer: 0,
      damageDealt: 0,
      elapsedSeconds: 0,
      zoneRadius: DUNGEON_ZONE_MAX_RADIUS,
      zonePhaseLabel: 'Ring 1 Hold · 16s',
      inHazardZone: false,
      minimap: null,
      outcome: null,
    });
  }, [character, resetToken, matchConfig]);

  useEffect(() => {
    const container = containerRef.current;
    const canvas = canvasRef.current;
    if (!container || !canvas) return;

    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    const renderer = new HandDrawnIsoRenderer();
    const particles = new ParticlePool();

    if (!playerRef.current) {
      const m = mapRef.current;
      playerRef.current = createPlayerFromProfile(
        characterRef.current,
        m.spawnPoint.wx,
        m.spawnPoint.wy,
        1,
        0
      );
    }

    const keysHeld = new Set<string>();
    let dashBufferedTimer = 0;
    let bufferedAbilitySlot: 1 | 2 | 3 | null = null;
    let bufferedAbilityTimer = 0;
    let pointerClientX = 0;
    let pointerClientY = 0;
    let hasPointer = false;
    let mouseMoveHeld = false;

    let viewportWidth = container.clientWidth || 1280;
    let viewportHeight = container.clientHeight || 720;

    // Dungeon encounter simulation state
    let currentMap = mapRef.current;
    let walkableCells: boolean[][] = [];
    let exploredCells: boolean[][] = [];
    let chests: ChestEntity[] = [];
    let lootDrops: LootDrop[] = [];
    let enemies: EnemyEntity[] = [];
    let projectiles: ProjectileEntity[] = [];
    let slashes: SlashEffect[] = [];
    let floatingTexts: FloatingText[] = [];
    let buffs: PlayerBuffs = {
      damageBonusPct: 0,
      speedBonus: 0,
      maxHpBonus: 0,
      itemsCollected: 0,
      weaponSwaps: 0,
    };

    const remotePlayers = new Map<string, RemotePlayerState>();
    const seenNetEvents = new Set<string>();
    let netSyncTimer = 0;

    let kills = 0;
    let totalEnemies = 0;
    let damageDealt = 0;
    let combatElapsed = 0;
    let hitstopTimer = 0;
    let shakeTrauma = 0;
    let mistTickTimer = 0;
    let outcomeTriggered = false;
    let lootIdSeq = 0;
    let netEventSeq = 0;
    let lowNoticeCooldown = 0;
    let lastRoomId = '';
    let seenResetNonce = -1;

    const spawnFloatingText = (
      wx: number,
      wy: number,
      wz: number,
      text: string,
      color: string,
      maxLife = 0.78
    ) => {
      floatingTexts.push({
        active: true,
        wx,
        wy,
        wz,
        text,
        color,
        life: maxLife,
        maxLife,
      });
    };

    const spawnLootItem = (
      kind: LootItemKind,
      wx: number,
      wy: number,
      explicitId?: string
    ): LootDrop => {
      const m = mapRef.current;
      const clamped = resolveArenaCollision(wx, wy, 0.25, m.size, m.tiles, m.props);
      lootIdSeq += 1;
      const drop: LootDrop = {
        id: explicitId ?? `drop-${matchConfigRef.current?.localPeerId ?? 'solo'}-${lootIdSeq}`,
        kind,
        label: getLootLabel(kind),
        wx: clamped.wx,
        wy: clamped.wy,
        bobSeed: (lootIdSeq * 0.37) % 1,
        collected: false,
      };
      lootDrops.push(drop);
      return drop;
    };

    const resetSimulation = () => {
      seenResetNonce = encounterResetNonceRef.current;
      currentMap = mapRef.current;
      walkableCells = currentMap.tiles.map((row) => row.map((t) => !t.solid));
      exploredCells = currentMap.tiles.map((row) => row.map(() => false));
      chests = currentMap.chests.map((c) => ({ ...c }));
      lootDrops = currentMap.initialLoot.map((l) => ({ ...l }));
      enemies = currentMap.enemySpawns.map((sp, idx) =>
        createEnemy(`foe-${idx + 1}`, sp.archetype, sp.wx, sp.wy)
      );
      totalEnemies = enemies.length;
      projectiles = [];
      slashes = [];
      floatingTexts = [];
      particles.clear();
      remotePlayers.clear();
      seenNetEvents.clear();
      if (netQueueRefRef.current) {
        netQueueRefRef.current.current.length = 0;
      }

      const cfg = matchConfigRef.current;
      if (cfg?.mode === 'multiplayer' && cfg.players) {
        for (const member of cfg.players) {
          if (member.peerId === cfg.localPeerId) continue;
          const stats = computeCharacterStats(member.race, member.characterClass);
          remotePlayers.set(member.peerId, {
            peerId: member.peerId,
            name: member.name,
            race: member.race,
            characterClass: member.characterClass,
            loadoutId: member.loadoutId,
            wx: currentMap.zoneCenter.wx,
            wy: currentMap.zoneCenter.wy,
            vx: 0,
            vy: 0,
            facingX: 1,
            facingY: 0,
            hp: stats.maxHp,
            maxHp: stats.maxHp,
            walkDistance: 0,
            dashTimer: 0,
            attackAnimTimer: 0,
            hitFlashTimer: 0,
            invisibleTimer: 0,
            hasteTimer: 0,
            wardTimer: 0,
            squashX: 1,
            squashY: 1,
            alive: true,
            lastSeenAt: performance.now(),
          });
        }
      }

      buffs = {
        damageBonusPct: 0,
        speedBonus: 0,
        maxHpBonus: 0,
        itemsCollected: 0,
        weaponSwaps: 0,
      };
      kills = 0;
      damageDealt = 0;
      combatElapsed = 0;
      hitstopTimer = 0;
      shakeTrauma = 0;
      mistTickTimer = 0;
      outcomeTriggered = false;
      lowNoticeCooldown = 0;
      bufferedAbilitySlot = null;
      bufferedAbilityTimer = 0;
      dashBufferedTimer = 0;

      const p = playerRef.current;
      if (p) {
        revealExploredTiles(exploredCells, currentMap.tiles, p.wx, p.wy, 6.0);
        const startRoom = findRoomAtPoint(currentMap.rooms, p.wx, p.wy);
        if (startRoom) startRoom.discovered = true;
        lastRoomId = startRoom?.id ?? '';
        spawnFloatingText(
          p.wx,
          p.wy,
          1.1,
          startRoom ? startRoom.name : 'Dungeon Start',
          '#241c16',
          1.15
        );
      }
    };

    const syncCanvasSize = () => {
      const rect = container.getBoundingClientRect();
      viewportWidth = Math.max(1, Math.floor(rect.width));
      viewportHeight = Math.max(1, Math.floor(rect.height));
      const dpr = Math.min(window.devicePixelRatio || 1, 2);
      canvas.width = Math.floor(viewportWidth * dpr);
      canvas.height = Math.floor(viewportHeight * dpr);
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    };

    syncCanvasSize();
    const resizeObserver = new ResizeObserver(syncCanvasSize);
    resizeObserver.observe(container);

    // Compute live cursor world coordinates relative to canvas bounds
    const getCursorWorld = (): { wx: number; wy: number } | null => {
      if (!hasPointer) return null;
      const rect = canvas.getBoundingClientRect();
      const sx = pointerClientX - rect.left;
      const sy = pointerClientY - rect.top;
      return screenToWorld(
        sx,
        sy,
        cameraRef.current.wx,
        cameraRef.current.wy,
        rect.width || viewportWidth,
        rect.height || viewportHeight
      );
    };

    // Aim along cursor vector when available, falling back to facing vector
    const getCursorAim = (player: PlayerState): { dx: number; dy: number } => {
      const cursor = getCursorWorld();
      if (cursor) {
        const dir = computeCursorDirection(player.wx, player.wy, cursor.wx, cursor.wy, 0.05);
        if (dir) return dir;
      }
      const fLen = Math.hypot(player.facingX, player.facingY) || 1;
      return { dx: player.facingX / fLen, dy: player.facingY / fLen };
    };

    const damageEnemy = (
      enemy: EnemyEntity,
      rawAmount: number,
      fromX: number,
      fromY: number,
      knockbackStrength: number,
      slowSeconds = 0
    ) => {
      if (enemy.aiState === 'ko') return;
      const amount = Math.round(rawAmount * (1 + buffs.damageBonusPct / 100));
      enemy.hp = Math.max(0, enemy.hp - amount);
      damageDealt += amount;
      enemy.hitFlashTimer = 0.11;
      enemy.squashX = 1.18;
      enemy.squashY = 0.84;

      if (slowSeconds > 0) {
        enemy.slowTimer = Math.max(enemy.slowTimer, slowSeconds);
        spawnFloatingText(enemy.wx, enemy.wy, 1.05, 'Slowed!', '#3e6f38', 0.65);
      }

      const kb = computeKnockbackVector(fromX, fromY, enemy.wx, enemy.wy, knockbackStrength);
      const slid = resolveArenaCollision(
        enemy.wx + kb.kx * 0.12,
        enemy.wy + kb.ky * 0.12,
        enemy.radius,
        currentMap.size,
        currentMap.tiles,
        currentMap.props
      );
      enemy.wx = slid.wx;
      enemy.wy = slid.wy;

      spawnFloatingText(enemy.wx, enemy.wy, 0.9, `-${amount}`, '#a83c2b', 0.62);

      for (let i = 0; i < 6; i++) {
        particles.spawn(
          enemy.wx,
          enemy.wy,
          0.35,
          (Math.random() - 0.5) * 3.0,
          (Math.random() - 0.5) * 3.0,
          0.8 + Math.random() * 0.8,
          0.34,
          3.1,
          '#e36b4b',
          '#241c16'
        );
      }

      if (enemy.hp <= 0) {
        enemy.aiState = 'ko';
        enemy.koTimer = 0.35;
        kills += 1;
        hitstopTimer = Math.max(hitstopTimer, 0.055);
        shakeTrauma = Math.min(1, shakeTrauma + 0.42);
        arenaAudio.playHitImpact(true);
        spawnFloatingText(enemy.wx, enemy.wy, 1.1, 'KO!', '#241c16', 0.8);

        // Scarce loot drop cadence: only every 3rd defeated enemy drops a rare item
        if (kills % 3 === 0) {
          const dropKind = RARE_LOOT_POOL[(kills + lootIdSeq) % RARE_LOOT_POOL.length];
          const drop = spawnLootItem(dropKind, enemy.wx, enemy.wy);
          if (matchConfigRef.current?.mode === 'multiplayer') {
            mpClientRef.current?.send({
              type: 'world:loot_spawn',
              lootDrop: drop,
            });
          }
        }
      } else {
        hitstopTimer = Math.max(hitstopTimer, 0.032);
        shakeTrauma = Math.min(1, shakeTrauma + 0.2);
        arenaAudio.playHitImpact(amount >= 30);
      }
    };

    const damagePlayer = (
      player: PlayerState,
      rawAmount: number,
      fromX: number,
      fromY: number,
      applyInvuln = true,
      killerName?: string
    ) => {
      if (outcomeTriggered) return;
      if (applyInvuln && (player.invulnTimer > 0 || player.dashTimer > 0)) return;

      const amount =
        applyInvuln && player.wardTimer > 0
          ? Math.max(1, Math.round(rawAmount * 0.65))
          : rawAmount;

      player.hp = Math.max(0, player.hp - amount);
      player.hitFlashTimer = 0.14;
      if (applyInvuln) {
        player.invulnTimer = 0.45;
        player.squashX = 1.18;
        player.squashY = 0.82;
        const kb = computeKnockbackVector(fromX, fromY, player.wx, player.wy, 2.6);
        const slid = resolveArenaCollision(
          player.wx + kb.kx * 0.1,
          player.wy + kb.ky * 0.1,
          PLAYER_RADIUS,
          currentMap.size,
          currentMap.tiles,
          currentMap.props
        );
        player.wx = slid.wx;
        player.wy = slid.wy;
        hitstopTimer = Math.max(hitstopTimer, 0.04);
        shakeTrauma = Math.min(1, shakeTrauma + 0.42);
        arenaAudio.playHitImpact(true);
      }

      spawnFloatingText(player.wx, player.wy, 1.0, `-${Math.round(amount)}`, '#a83c2b', 0.72);

      if (player.hp <= 0) {
        outcomeTriggered = true;
        arenaAudio.playOutcome(false);
        const cfg = matchConfigRef.current;
        const isMultiplayer = cfg?.mode === 'multiplayer';
        if (isMultiplayer && cfg?.localPeerId) {
          mpClientRef.current?.send({
            type: 'player:eliminated',
            victimId: cfg.localPeerId,
            killerId: killerName ?? 'hazard',
            killerName: killerName ?? 'Ink Mist',
          });
        }
        const totalPlayers = isMultiplayer ? Math.max(1, cfg?.players?.length ?? 1) : 1;
        const alivePlayers = Array.from(remotePlayers.values()).filter((r) => r.alive).length;
        const zone = computeShrinkingZoneState(combatElapsed, DUNGEON_ZONE_MAX_RADIUS);
        const room = findRoomAtPoint(currentMap.rooms, player.wx, player.wy);
        const activeLoadout = getLoadoutOption(player.characterClass, player.loadoutId);

        onHudUpdateRef.current({
          name: player.name,
          race: getRaceOption(player.race).label,
          characterClass: getClassOption(player.characterClass).label,
          loadoutLabel: activeLoadout.shortLabel,
          hp: 0,
          maxHp: player.maxHp,
          stamina: Math.round(player.stamina),
          maxStamina: player.maxStamina,
          mana: Math.round(player.mana),
          maxMana: player.maxMana,
          tileX: Number(player.wx.toFixed(1)),
          tileY: Number(player.wy.toFixed(1)),
          facingX: player.facingX,
          facingY: player.facingY,
          dashReady: false,
          isMoving: false,
          abilityCooldowns: [...player.abilityCooldowns],
          abilities: activeLoadout.abilities,
          currentRoomName: room?.name ?? 'Dungeon Corridor',
          roomsDiscovered: currentMap.rooms.filter((r) => r.discovered).length,
          totalRooms: currentMap.rooms.length,
          enemiesRemaining: enemies.filter((e) => e.aiState !== 'ko').length,
          totalEnemies,
          alivePlayers,
          totalPlayers,
          isMultiplayer,
          roomCode: cfg?.roomCode,
          kills,
          itemsCollected: buffs.itemsCollected,
          damageBonusPct: buffs.damageBonusPct,
          speedBonus: buffs.speedBonus,
          maxHpBonus: buffs.maxHpBonus,
          invisibilityTimer: 0,
          hasteTimer: 0,
          wardTimer: 0,
          damageDealt: Math.round(damageDealt),
          elapsedSeconds: combatElapsed,
          zoneRadius: zone.radius,
          zonePhaseLabel: zone.phaseLabel,
          inHazardZone: !isInsideSafeZone(
            player.wx,
            player.wy,
            currentMap.zoneCenter.wx,
            currentMap.zoneCenter.wy,
            zone.radius
          ),
          minimap: null,
          outcome: 'defeat',
        });
        onGameOverRef.current({
          outcome: 'defeat',
          roomsDiscovered: currentMap.rooms.filter((r) => r.discovered).length,
          totalRooms: currentMap.rooms.length,
          itemsCollected: buffs.itemsCollected,
          kills,
          totalEnemies,
          damageDealt: Math.round(damageDealt),
          elapsedSeconds: combatElapsed,
          isMultiplayer,
          killedBy: killerName,
        });
      }
    };

    const hitRemotePlayersInArc = (
      originX: number,
      originY: number,
      dx: number,
      dy: number,
      range: number,
      coneHalfAngle: number,
      baseDamage: number,
      bonusPct: number,
      knockback: number,
      slowSec: number
    ) => {
      const cfg = matchConfigRef.current;
      if (cfg?.mode !== 'multiplayer' || !cfg.localPeerId) return;
      const casterName = playerRef.current?.name ?? 'Rival';
      for (const rival of remotePlayers.values()) {
        if (!rival.alive) continue;
        if (
          isPointInAttackCone(
            originX,
            originY,
            dx,
            dy,
            rival.wx,
            rival.wy,
            PLAYER_RADIUS + 0.1,
            range,
            coneHalfAngle
          )
        ) {
          const dealt = Math.round(baseDamage * (1 + bonusPct / 100));
          damageDealt += dealt;
          rival.hp = Math.max(0, rival.hp - dealt);
          rival.hitFlashTimer = 0.14;
          spawnFloatingText(rival.wx, rival.wy, 1.0, `-${dealt}`, '#a83c2b', 0.68);
          hitstopTimer = Math.max(hitstopTimer, 0.032);
          shakeTrauma = Math.min(1, shakeTrauma + 0.22);
          arenaAudio.playHitImpact(dealt >= 30);
          netEventSeq += 1;
          mpClientRef.current?.send({
            type: 'combat:hit',
            eventId: `hit-${cfg.localPeerId}-${netEventSeq}`,
            targetId: rival.peerId,
            attackerId: cfg.localPeerId,
            attackerName: casterName,
            damage: dealt,
            fromX: originX,
            fromY: originY,
            knockback,
            slowSeconds: slowSec,
          });
        }
      }
    };

    const dispatchAbilityPattern = (
      originX: number,
      originY: number,
      aimDx: number,
      aimDy: number,
      slot: 1 | 2 | 3,
      loadoutId: PlayerState['loadoutId'],
      isLocalCaster: boolean,
      casterPeerId: string,
      bonusPct: number
    ) => {
      const abilities = getLoadoutOption('fighter', loadoutId).abilities;
      const ab = abilities[slot - 1];
      if (!ab) return;

      const aimAngle = Math.atan2(aimDy, aimDx);
      const localPlayer = playerRef.current;
      const audible =
        isLocalCaster ||
        (localPlayer ? Math.hypot(localPlayer.wx - originX, localPlayer.wy - originY) <= 13 : false);

      const triggerConeMelee = (
        kind: SlashEffect['kind'],
        color: string,
        arcSpread: number,
        coneHalfAngle: number,
        knockback: number,
        slowSec = 0,
        life = 0.17
      ) => {
        if (audible) arenaAudio.playSwordSlash();
        slashes.push({
          active: true,
          wx: originX,
          wy: originY,
          angleRad: aimAngle,
          arcSpread,
          radius: ab.range,
          kind,
          color,
          life,
          maxLife: life,
        });
        if (!isLocalCaster) return;
        for (const e of enemies) {
          if (
            e.aiState !== 'ko' &&
            isPointInAttackCone(
              originX,
              originY,
              aimDx,
              aimDy,
              e.wx,
              e.wy,
              e.radius,
              ab.range,
              coneHalfAngle
            )
          ) {
            const extraScaled = Math.round(ab.damage * (1 + (bonusPct - buffs.damageBonusPct) / 100));
            damageEnemy(e, extraScaled, originX, originY, knockback, slowSec);
          }
        }
        hitRemotePlayersInArc(
          originX,
          originY,
          aimDx,
          aimDy,
          ab.range,
          coneHalfAngle,
          ab.damage,
          bonusPct,
          knockback,
          slowSec
        );
      };

      const triggerNova = (
        kind: SlashEffect['kind'],
        color: string,
        particleFill: string,
        particleStroke: string,
        knockback: number,
        slowSec = 0,
        isSpell = true
      ) => {
        if (audible) {
          if (isSpell) arenaAudio.playSpellCast();
          else arenaAudio.playSwordSlash();
        }
        slashes.push({
          active: true,
          wx: originX,
          wy: originY,
          angleRad: 0,
          arcSpread: Math.PI * 2,
          radius: ab.range,
          kind,
          color,
          life: 0.25,
          maxLife: 0.25,
        });
        for (let i = 0; i < 10; i++) {
          const a = (i / 10) * Math.PI * 2;
          particles.spawn(
            originX + Math.cos(a) * 0.4,
            originY + Math.sin(a) * 0.4,
            0.25,
            Math.cos(a) * 3.2,
            Math.sin(a) * 3.2,
            0.7,
            0.36,
            3.3,
            particleFill,
            particleStroke
          );
        }
        if (!isLocalCaster) return;
        for (const e of enemies) {
          if (
            e.aiState !== 'ko' &&
            isPointInAttackCone(
              originX,
              originY,
              aimDx,
              aimDy,
              e.wx,
              e.wy,
              e.radius,
              ab.range,
              Math.PI
            )
          ) {
            const extraScaled = Math.round(ab.damage * (1 + (bonusPct - buffs.damageBonusPct) / 100));
            damageEnemy(e, extraScaled, originX, originY, knockback, slowSec);
          }
        }
        hitRemotePlayersInArc(
          originX,
          originY,
          aimDx,
          aimDy,
          ab.range,
          Math.PI,
          ab.damage,
          bonusPct,
          knockback,
          slowSec
        );
      };

      const spawnVolley = (
        style: ProjectileEntity['style'],
        offsets: number[],
        speed: number,
        radius: number,
        knockback: number,
        slowSec: number,
        piercing: boolean,
        life: number,
        isSpell: boolean
      ) => {
        if (audible) {
          if (isSpell) arenaAudio.playSpellCast();
          else arenaAudio.playBowShot();
        }
        const scaledDmg = Math.round(ab.damage * (1 + (bonusPct - buffs.damageBonusPct) / 100));
        for (const offset of offsets) {
          const ang = aimAngle + offset;
          const dx = Math.cos(ang);
          const dy = Math.sin(ang);
          projectiles.push({
            active: true,
            fromPlayer: isLocalCaster,
            ownerPeerId: casterPeerId,
            style,
            wx: originX + dx * 0.35,
            wy: originY + dy * 0.35,
            vx: dx * speed,
            vy: dy * speed,
            radius,
            damage: isLocalCaster ? scaledDmg : ab.damage,
            knockback,
            slowSeconds: slowSec,
            piercing,
            life,
            maxLife: life,
            hitIds: new Set(),
          });
        }
      };

      // Fighter Martial Abilities
      if (ab.id === 'cleave') {
        triggerConeMelee('cleave', '#f2e4c9', Math.PI * 0.72, Math.PI * 0.42, 2.8);
      } else if (ab.id === 'shield_bash') {
        triggerConeMelee('bash', '#d99a4e', Math.PI * 0.5, Math.PI * 0.36, 5.6, 0.9, 0.18);
      } else if (ab.id === 'whirlwind') {
        triggerNova('whirlwind', '#d8cbb3', '#e5d7be', '#3d3126', 4.2, 0, false);
      } else if (ab.id === 'heavy_chop') {
        triggerConeMelee('cleave', '#f2d9b8', Math.PI * 0.58, Math.PI * 0.34, 3.6, 0, 0.19);
      } else if (ab.id === 'rend_sweep') {
        triggerConeMelee('bash', '#c45b47', Math.PI * 0.8, Math.PI * 0.46, 2.5, 1.8, 0.19);
      } else if (ab.id === 'executioner_spin') {
        triggerNova('whirlwind', '#e5b84b', '#e36b4b', '#241c16', 5.0, 0, false);
      } else if (ab.id === 'long_thrust') {
        triggerConeMelee('cleave', '#e4ecf0', Math.PI * 0.28, Math.PI * 0.2, 2.5, 0, 0.15);
      } else if (ab.id === 'pole_sweep') {
        triggerConeMelee('bash', '#d8cbb3', Math.PI * 0.85, Math.PI * 0.48, 5.2, 0, 0.18);
      } else if (ab.id === 'impale_lunge') {
        triggerConeMelee('cleave', '#e5b84b', Math.PI * 0.32, Math.PI * 0.24, 4.5, 1.1, 0.2);

      // Ranger Hybrid Weapons & Spells
      } else if (ab.id === 'oak_arrow') {
        spawnVolley('arrow', [0], 13.5, 0.22, 1.6, 0, false, 0.85, false);
      } else if (ab.id === 'briar_snare') {
        spawnVolley('briar', [0], 11.5, 0.28, 2.0, 2.5, false, 0.95, true);
      } else if (ab.id === 'arrow_volley') {
        spawnVolley('arrow', [-0.22, 0, 0.22], 13.0, 0.22, 1.7, 0, false, 0.82, false);
      } else if (ab.id === 'iron_bolt') {
        spawnVolley('quarrel', [0], 16.5, 0.24, 2.4, 0, true, 0.85, false);
      } else if (ab.id === 'snare_rune') {
        triggerNova('briarRing', '#5b8a4f', '#6ca35d', '#241c16', 2.4, 3.0, true);
      } else if (ab.id === 'twin_quarrels') {
        spawnVolley('quarrel', [-0.11, 0.11], 15.0, 0.24, 3.4, 0, false, 0.8, false);
      } else if (ab.id === 'hurl_javelin') {
        spawnVolley('javelin', [0], 14.5, 0.26, 2.8, 0, true, 0.82, false);
      } else if (ab.id === 'tempest_gust') {
        triggerNova('stormNova', '#b7d4c8', '#d9e8e2', '#241c16', 6.0, 0, true);
      } else if (ab.id === 'piercing_skewer') {
        spawnVolley('javelin', [-0.18, 0, 0.18], 14.0, 0.25, 2.2, 0, true, 0.78, false);

      // Wizard Pure Mana Spells
      } else if (ab.id === 'inkbolt') {
        spawnVolley('inkbolt', [0], 12.2, 0.27, 1.9, 0, false, 0.95, true);
      } else if (ab.id === 'ember_ring') {
        triggerNova('emberRing', '#e67e30', '#f2b646', '#a83c2b', 5.2, 0, true);
      } else if (ab.id === 'arcane_lance') {
        spawnVolley('lance', [0], 17.5, 0.34, 3.0, 0, true, 0.72, true);
      } else if (ab.id === 'frost_shard') {
        spawnVolley('frost', [0], 13.0, 0.26, 1.6, 2.0, false, 0.92, true);
      } else if (ab.id === 'glacial_nova') {
        triggerNova('frostNova', '#73bce8', '#a6d7f5', '#2c4e80', 3.6, 3.4, true);
      } else if (ab.id === 'ice_spear') {
        spawnVolley('frost', [0], 16.5, 0.32, 2.8, 2.5, true, 0.78, true);
      } else if (ab.id === 'spark_arc') {
        spawnVolley('lightning', [0], 17.5, 0.25, 1.4, 0, false, 0.76, true);
      } else if (ab.id === 'thunderclap') {
        triggerNova('stormNova', '#f2cb46', '#f7df81', '#241c16', 6.4, 0, true);
      } else if (ab.id === 'storm_barrage') {
        spawnVolley('lightning', [-0.2, 0, 0.2], 15.5, 0.25, 1.8, 0, false, 0.78, true);
      }
    };

    const executeAbility = (slot: 1 | 2 | 3) => {
      const player = playerRef.current;
      if (!player || outcomeTriggered || phaseRef.current !== 'playing' || suspendedRef.current) {
        return;
      }

      const abilities = getClassAbilities(player.characterClass, player.loadoutId);
      const ab = abilities[slot - 1];
      if (!ab) return;

      if (player.abilityCooldowns[slot - 1] > 0.02) return;

      if (player.mana < ab.manaCost) {
        if (lowNoticeCooldown <= 0) {
          lowNoticeCooldown = 0.5;
          spawnFloatingText(player.wx, player.wy, 1.05, 'Low Mana', '#3e6396', 0.65);
        }
        return;
      }
      if (player.stamina < ab.staminaCost) {
        if (lowNoticeCooldown <= 0) {
          lowNoticeCooldown = 0.5;
          spawnFloatingText(player.wx, player.wy, 1.05, 'Low Stamina', '#4e7342', 0.65);
        }
        return;
      }

      // Breaking Shadowveil Invisibility grants a +25% Ambush strike
      let ambushBonusPct = 0;
      if (player.invisibleTimer > 0) {
        player.invisibleTimer = 0;
        ambushBonusPct = 25;
        spawnFloatingText(player.wx, player.wy, 1.15, 'Ambush! +25%', '#4d5d75', 0.75);
      }

      // Aim toward live cursor position (fallback to character facing before first mouse move)
      const aim = getCursorAim(player);
      player.facingX = aim.dx;
      player.facingY = aim.dy;
      player.mana = Math.max(0, player.mana - ab.manaCost);
      player.stamina = Math.max(0, player.stamina - ab.staminaCost);
      player.abilityCooldowns[slot - 1] = ab.cooldown;
      player.attackAnimTimer = 0.22;
      player.lastAbilitySlot = slot;
      player.squashX = 1.15;
      player.squashY = 0.88;

      const cfg = matchConfigRef.current;
      const localPeerId = cfg?.localPeerId ?? 'solo';

      if (cfg?.mode === 'multiplayer' && cfg.localPeerId) {
        netEventSeq += 1;
        mpClientRef.current?.send({
          type: 'combat:attack',
          eventId: `atk-${cfg.localPeerId}-${netEventSeq}`,
          attackerId: cfg.localPeerId,
          slot,
          loadoutId: player.loadoutId,
          wx: player.wx,
          wy: player.wy,
          dx: aim.dx,
          dy: aim.dy,
          damageBonusPct: buffs.damageBonusPct + ambushBonusPct,
        });
      }

      dispatchAbilityPattern(
        player.wx,
        player.wy,
        aim.dx,
        aim.dy,
        slot,
        player.loadoutId,
        true,
        localPeerId,
        buffs.damageBonusPct + ambushBonusPct
      );
    };

    if (abilityTriggerRef) {
      abilityTriggerRef.current = (slot: 1 | 2 | 3) => {
        bufferedAbilitySlot = slot;
        bufferedAbilityTimer = 0.12;
      };
    }
    if (dashTriggerRef) {
      dashTriggerRef.current = () => {
        dashBufferedTimer = 0.14;
      };
    }

    const clearInputs = () => {
      keysHeld.clear();
      mouseMoveHeld = false;
      dashBufferedTimer = 0;
      bufferedAbilitySlot = null;
      bufferedAbilityTimer = 0;
    };

    const handleKeyDown = (e: KeyboardEvent) => {
      if (phaseRef.current !== 'playing' || suspendedRef.current) return;
      const code = e.code;
      if (
        code === 'KeyW' ||
        code === 'KeyA' ||
        code === 'KeyS' ||
        code === 'KeyD' ||
        code === 'ArrowUp' ||
        code === 'ArrowDown' ||
        code === 'ArrowLeft' ||
        code === 'ArrowRight'
      ) {
        e.preventDefault();
        keysHeld.add(code);
      } else if (code === 'Space') {
        e.preventDefault();
        if (!e.repeat) {
          dashBufferedTimer = 0.14;
        }
      } else if (code === 'Digit1' || code === 'Numpad1') {
        e.preventDefault();
        bufferedAbilitySlot = 1;
        bufferedAbilityTimer = 0.14;
      } else if (code === 'Digit2' || code === 'Numpad2') {
        e.preventDefault();
        bufferedAbilitySlot = 2;
        bufferedAbilityTimer = 0.14;
      } else if (code === 'Digit3' || code === 'Numpad3') {
        e.preventDefault();
        bufferedAbilitySlot = 3;
        bufferedAbilityTimer = 0.14;
      }
    };

    const handleKeyUp = (e: KeyboardEvent) => {
      keysHeld.delete(e.code);
    };

    const handlePointerMove = (e: PointerEvent) => {
      pointerClientX = e.clientX;
      pointerClientY = e.clientY;
      hasPointer = true;
    };

    const handlePointerDown = (e: PointerEvent) => {
      if (phaseRef.current !== 'playing' || suspendedRef.current) return;
      if (e.button !== 0 && e.button !== 2) return;
      pointerClientX = e.clientX;
      pointerClientY = e.clientY;
      hasPointer = true;
      mouseMoveHeld = true;
    };

    const handlePointerUp = () => {
      mouseMoveHeld = false;
    };

    const handleContextMenu = (e: MouseEvent) => {
      if (phaseRef.current === 'playing' && !suspendedRef.current) {
        e.preventDefault();
      }
    };

    const handleVisibilityChange = () => {
      if (document.hidden) clearInputs();
    };

    window.addEventListener('keydown', handleKeyDown);
    window.addEventListener('keyup', handleKeyUp);
    window.addEventListener('pointermove', handlePointerMove);
    window.addEventListener('pointerup', handlePointerUp);
    window.addEventListener('pointercancel', handlePointerUp);
    window.addEventListener('blur', clearInputs);
    document.addEventListener('visibilitychange', handleVisibilityChange);
    canvas.addEventListener('pointerdown', handlePointerDown);
    canvas.addEventListener('contextmenu', handleContextMenu);

    let lastTime = performance.now();
    let elapsedSec = 0;
    let hudSyncTimer = 0;
    let emberTimer = 0;
    let needsStaticRender = true;
    let rafId = 0;

    const tick = (now: number) => {
      const rawDt = (now - lastTime) / 1000;
      lastTime = now;
      const dt = Math.min(Math.max(rawDt, 0.001), 0.05);
      const currentPhase = phaseRef.current;
      const isIdleFrozen =
        currentPhase === 'paused' ||
        currentPhase === 'gameover' ||
        suspendedRef.current;
      const player = playerRef.current!;

      if (seenResetNonce !== encounterResetNonceRef.current) {
        resetSimulation();
        needsStaticRender = true;
      }

      if (!isIdleFrozen) {
        needsStaticRender = true;
        elapsedSec += dt;

        // Ambient central Grand Sanctum brazier embers
        emberTimer += dt;
        if (emberTimer >= 0.12) {
          emberTimer = 0;
          particles.spawn(
            currentMap.zoneCenter.wx + (Math.random() - 0.5) * 0.25,
            currentMap.zoneCenter.wy + (Math.random() - 0.5) * 0.25,
            0.75,
            (Math.random() - 0.5) * 0.25,
            (Math.random() - 0.5) * 0.25,
            0.7 + Math.random() * 0.5,
            0.9,
            2.4,
            Math.random() > 0.4 ? '#f2b646' : '#d96b27',
            '#3a2214'
          );
        }
        particles.update(dt);
      }

      if (shakeTrauma > 0) {
        shakeTrauma = Math.max(0, shakeTrauma - dt * 2.8);
      }

      if (!isIdleFrozen && currentPhase === 'title') {
        const tourAngle = elapsedSec * 0.22;
        const targetX = currentMap.zoneCenter.wx + Math.cos(tourAngle) * 2.2;
        const targetY = currentMap.zoneCenter.wy + Math.sin(tourAngle) * 1.6;
        const damped = dampCamera(
          cameraRef.current.wx,
          cameraRef.current.wy,
          targetX,
          targetY,
          3.2,
          dt
        );
        cameraRef.current = { wx: damped.x, wy: damped.y };
      } else if (!isIdleFrozen && currentPhase === 'playing') {
        if (hitstopTimer > 0) {
          hitstopTimer = Math.max(0, hitstopTimer - dt);
        } else if (!outcomeTriggered) {
          combatElapsed += dt;
          if (lowNoticeCooldown > 0) {
            lowNoticeCooldown = Math.max(0, lowNoticeCooldown - dt);
          }

          // Drain incoming multiplayer events
          const cfg = matchConfigRef.current;
          const queue = netQueueRefRef.current?.current;
          if (queue && queue.length > 0 && cfg?.mode === 'multiplayer') {
            const batch = queue.splice(0, queue.length);
            for (const msg of batch) {
              if (msg.type === 'player:state') {
                if (msg.peerId === cfg.localPeerId) continue;
                const existing = remotePlayers.get(msg.peerId);
                if (existing) {
                  const moved = Math.hypot(msg.wx - existing.wx, msg.wy - existing.wy);
                  existing.wx = msg.wx;
                  existing.wy = msg.wy;
                  existing.vx = msg.vx;
                  existing.vy = msg.vy;
                  existing.facingX = msg.facingX;
                  existing.facingY = msg.facingY;
                  existing.hp = msg.hp;
                  existing.maxHp = msg.maxHp;
                  existing.loadoutId = msg.loadoutId;
                  existing.dashTimer = msg.dashTimer;
                  existing.attackAnimTimer = Math.max(existing.attackAnimTimer, msg.attackAnimTimer);
                  existing.invisibleTimer = msg.invisibleTimer;
                  existing.hasteTimer = msg.hasteTimer;
                  existing.wardTimer = msg.wardTimer;
                  existing.alive = msg.alive;
                  existing.walkDistance += moved;
                  existing.lastSeenAt = performance.now();
                } else {
                  remotePlayers.set(msg.peerId, {
                    peerId: msg.peerId,
                    name: msg.name,
                    race: msg.race,
                    characterClass: msg.characterClass,
                    loadoutId: msg.loadoutId,
                    wx: msg.wx,
                    wy: msg.wy,
                    vx: msg.vx,
                    vy: msg.vy,
                    facingX: msg.facingX,
                    facingY: msg.facingY,
                    hp: msg.hp,
                    maxHp: msg.maxHp,
                    walkDistance: 0,
                    dashTimer: msg.dashTimer,
                    attackAnimTimer: msg.attackAnimTimer,
                    hitFlashTimer: 0,
                    invisibleTimer: msg.invisibleTimer,
                    hasteTimer: msg.hasteTimer,
                    wardTimer: msg.wardTimer,
                    squashX: 1,
                    squashY: 1,
                    alive: msg.alive,
                    lastSeenAt: performance.now(),
                  });
                }
              } else if (msg.type === 'combat:attack') {
                if (msg.attackerId === cfg.localPeerId || seenNetEvents.has(msg.eventId)) continue;
                seenNetEvents.add(msg.eventId);
                const rival = remotePlayers.get(msg.attackerId);
                if (rival) {
                  rival.attackAnimTimer = 0.22;
                  rival.facingX = msg.dx;
                  rival.facingY = msg.dy;
                  rival.invisibleTimer = 0;
                }
                dispatchAbilityPattern(
                  msg.wx,
                  msg.wy,
                  msg.dx,
                  msg.dy,
                  msg.slot,
                  msg.loadoutId,
                  false,
                  msg.attackerId,
                  msg.damageBonusPct
                );
              } else if (msg.type === 'combat:hit') {
                if (seenNetEvents.has(msg.eventId)) continue;
                seenNetEvents.add(msg.eventId);
                if (msg.targetId === cfg.localPeerId) {
                  damagePlayer(
                    player,
                    msg.damage,
                    msg.fromX,
                    msg.fromY,
                    true,
                    msg.attackerName
                  );
                }
              } else if (msg.type === 'world:chest_open') {
                const chest = chests.find((c) => c.id === msg.chestId);
                if (chest && !chest.opened) {
                  chest.opened = true;
                  if (msg.lootDrop && !lootDrops.some((l) => l.id === msg.lootDrop!.id)) {
                    lootDrops.push({ ...msg.lootDrop });
                  }
                }
              } else if (msg.type === 'world:loot_spawn') {
                if (!lootDrops.some((l) => l.id === msg.lootDrop.id)) {
                  lootDrops.push({ ...msg.lootDrop });
                }
              } else if (msg.type === 'world:loot_collect') {
                const drop = lootDrops.find((l) => l.id === msg.lootId);
                if (drop) {
                  drop.collected = true;
                }
              } else if (msg.type === 'player:eliminated') {
                const rival = remotePlayers.get(msg.victimId);
                if (rival && rival.alive) {
                  rival.alive = false;
                  rival.hp = 0;
                  spawnFloatingText(
                    rival.wx,
                    rival.wy,
                    1.1,
                    `${rival.name} Eliminated!`,
                    '#a83c2b',
                    1.1
                  );
                }
              }
            }
          }

          // Smooth remote player visual timers
          for (const rival of remotePlayers.values()) {
            if (rival.hitFlashTimer > 0) rival.hitFlashTimer = Math.max(0, rival.hitFlashTimer - dt);
            if (rival.attackAnimTimer > 0) rival.attackAnimTimer = Math.max(0, rival.attackAnimTimer - dt);
            if (rival.dashTimer > 0) rival.dashTimer = Math.max(0, rival.dashTimer - dt);
            if (rival.invisibleTimer > 0) rival.invisibleTimer = Math.max(0, rival.invisibleTimer - dt);
            if (rival.hasteTimer > 0) rival.hasteTimer = Math.max(0, rival.hasteTimer - dt);
            if (rival.wardTimer > 0) rival.wardTimer = Math.max(0, rival.wardTimer - dt);
          }

          // Movement velocity: keyboard directional input OR hold mouse button to move toward cursor
          let ix = 0;
          let iy = 0;
          if (keysHeld.has('KeyA') || keysHeld.has('ArrowLeft')) ix -= 1;
          if (keysHeld.has('KeyD') || keysHeld.has('ArrowRight')) ix += 1;
          if (keysHeld.has('KeyW') || keysHeld.has('ArrowUp')) iy -= 1;
          if (keysHeld.has('KeyS') || keysHeld.has('ArrowDown')) iy += 1;

          const hasteSpeedBoost = player.hasteTimer > 0 ? 1.55 : 0;
          const effectiveSpeed = player.moveSpeed + buffs.speedBonus + hasteSpeedBoost;
          const cursorWorld = getCursorWorld();
          let desiredVx = 0;
          let desiredVy = 0;

          if (ix !== 0 || iy !== 0) {
            const vel = screenInputToWorldVelocity(ix, iy, effectiveSpeed);
            desiredVx = vel.vx;
            desiredVy = vel.vy;
          } else if (mouseMoveHeld && cursorWorld) {
            const moveDir = computeCursorDirection(
              player.wx,
              player.wy,
              cursorWorld.wx,
              cursorWorld.wy,
              0.25
            );
            if (moveDir) {
              desiredVx = moveDir.dx * effectiveSpeed;
              desiredVy = moveDir.dy * effectiveSpeed;
            }
          }

          const desiredSpeed = Math.hypot(desiredVx, desiredVy);

          // Cursor aiming drives character facing direction continuously
          if (cursorWorld) {
            const aimDir = computeCursorDirection(
              player.wx,
              player.wy,
              cursorWorld.wx,
              cursorWorld.wy,
              0.08
            );
            if (aimDir) {
              player.facingX = aimDir.dx;
              player.facingY = aimDir.dy;
            }
          } else if (desiredSpeed > 0.1) {
            player.facingX = desiredVx / desiredSpeed;
            player.facingY = desiredVy / desiredSpeed;
          }

          if (player.dashCooldown > 0) {
            player.dashCooldown = Math.max(0, player.dashCooldown - dt);
          }
          if (dashBufferedTimer > 0) {
            dashBufferedTimer = Math.max(0, dashBufferedTimer - dt);
          }
          if (bufferedAbilityTimer > 0) {
            bufferedAbilityTimer = Math.max(0, bufferedAbilityTimer - dt);
            if (bufferedAbilityTimer === 0) bufferedAbilitySlot = null;
          }
          const cdTickRate = player.hasteTimer > 0 ? 1.45 : 1;
          for (let i = 0; i < 3; i++) {
            if (player.abilityCooldowns[i] > 0) {
              player.abilityCooldowns[i] = Math.max(0, player.abilityCooldowns[i] - dt * cdTickRate);
            }
          }
          if (player.attackAnimTimer > 0) {
            player.attackAnimTimer = Math.max(0, player.attackAnimTimer - dt);
          }
          if (player.hitFlashTimer > 0) {
            player.hitFlashTimer = Math.max(0, player.hitFlashTimer - dt);
          }
          if (player.invulnTimer > 0) {
            player.invulnTimer = Math.max(0, player.invulnTimer - dt);
          }
          if (player.invisibleTimer > 0) {
            player.invisibleTimer = Math.max(0, player.invisibleTimer - dt);
          }
          if (player.hasteTimer > 0) {
            player.hasteTimer = Math.max(0, player.hasteTimer - dt);
          }
          if (player.wardTimer > 0) {
            player.wardTimer = Math.max(0, player.wardTimer - dt);
          }

          // Stamina & Mana regeneration
          if (player.dashTimer <= 0 && player.stamina < player.maxStamina) {
            player.stamina = Math.min(
              player.maxStamina,
              player.stamina + player.staminaRegen * dt
            );
          }
          if (player.maxMana > 0 && player.mana < player.maxMana) {
            player.mana = Math.min(player.maxMana, player.mana + player.manaRegen * dt);
          }

          // Buffered Spacebar Dash (dashes along move vector if moving, else cursor facing)
          if (
            dashBufferedTimer > 0 &&
            player.dashTimer <= 0 &&
            player.dashCooldown <= 0 &&
            player.stamina >= DASH_STAMINA_COST
          ) {
            dashBufferedTimer = 0;
            player.dashTimer = DASH_DURATION;
            player.dashCooldown = player.dashCooldownDuration;
            player.stamina -= DASH_STAMINA_COST;
            if (desiredSpeed > 0.1) {
              player.dashDirX = desiredVx / desiredSpeed;
              player.dashDirY = desiredVy / desiredSpeed;
            } else {
              const dLen = Math.hypot(player.facingX, player.facingY) || 1;
              player.dashDirX = player.facingX / dLen;
              player.dashDirY = player.facingY / dLen;
            }
            player.squashX = 1.24;
            player.squashY = 0.8;
            arenaAudio.playDash();

            for (let i = 0; i < 6; i++) {
              particles.spawn(
                player.wx + (Math.random() - 0.5) * 0.2,
                player.wy + (Math.random() - 0.5) * 0.2,
                0.08,
                -player.dashDirX * (1.2 + Math.random()) + (Math.random() - 0.5) * 0.8,
                -player.dashDirY * (1.2 + Math.random()) + (Math.random() - 0.5) * 0.8,
                0.35 + Math.random() * 0.3,
                0.35,
                3.4,
                '#e5d7be',
                '#3d3126'
              );
            }
          }

          if (bufferedAbilitySlot !== null) {
            const slot = bufferedAbilitySlot;
            bufferedAbilitySlot = null;
            bufferedAbilityTimer = 0;
            executeAbility(slot);
          }

          // Velocity integration
          if (player.dashTimer > 0) {
            player.dashTimer = Math.max(0, player.dashTimer - dt);
            player.vx = player.dashDirX * player.dashSpeed;
            player.vy = player.dashDirY * player.dashSpeed;
          } else {
            const accel = desiredSpeed > 0 ? 18 : 22;
            const blend = 1 - Math.exp(-accel * dt);
            player.vx += (desiredVx - player.vx) * blend;
            player.vy += (desiredVy - player.vy) * blend;
          }

          const squashBlend = 1 - Math.exp(-14 * dt);
          player.squashX += (1 - player.squashX) * squashBlend;
          player.squashY += (1 - player.squashY) * squashBlend;

          const prevWx = player.wx;
          const prevWy = player.wy;
          const nextPos = resolveArenaCollision(
            player.wx + player.vx * dt,
            player.wy + player.vy * dt,
            PLAYER_RADIUS,
            currentMap.size,
            currentMap.tiles,
            currentMap.props
          );
          player.wx = nextPos.wx;
          player.wy = nextPos.wy;

          const movedDist = Math.hypot(player.wx - prevWx, player.wy - prevWy);
          player.walkDistance += movedDist;
          player.stepAccumulator += movedDist;

          if (movedDist > 0.001) {
            revealExploredTiles(exploredCells, currentMap.tiles, player.wx, player.wy, 5.5);
            const room = findRoomAtPoint(currentMap.rooms, player.wx, player.wy);
            if (room && room.id !== lastRoomId) {
              lastRoomId = room.id;
              if (!room.discovered) {
                room.discovered = true;
                spawnFloatingText(
                  player.wx,
                  player.wy,
                  1.15,
                  `Discovered: ${room.name}`,
                  '#2c4e80',
                  1.05
                );
              }
            } else if (!room) {
              lastRoomId = '';
            }
          }

          if (player.stepAccumulator >= 0.72 && player.dashTimer <= 0) {
            player.stepAccumulator = 0;
            arenaAudio.playFootstep();
            particles.spawn(
              player.wx,
              player.wy,
              0.03,
              (Math.random() - 0.5) * 0.5,
              (Math.random() - 0.5) * 0.5,
              0.25,
              0.32,
              2.6,
              '#d9cbb1',
              '#544434'
            );
          }

          // Chest opening on proximity
          for (const chest of chests) {
            if (chest.opened) continue;
            if (Math.hypot(player.wx - chest.wx, player.wy - chest.wy) <= 1.25) {
              chest.opened = true;
              arenaAudio.playChestOpen();
              spawnFloatingText(chest.wx, chest.wy, 0.9, 'Chest Opened!', '#b36b22', 0.8);
              const idx = Math.floor(chest.seed * 100) % RARE_LOOT_POOL.length;
              const primaryKind = RARE_LOOT_POOL[idx];
              const spawnedDrop = spawnLootItem(primaryKind, chest.wx, chest.wy + 0.45);
              if (cfg?.mode === 'multiplayer' && cfg.localPeerId) {
                mpClientRef.current?.send({
                  type: 'world:chest_open',
                  chestId: chest.id,
                  openerId: cfg.localPeerId,
                  lootDrop: spawnedDrop,
                });
              }
              for (let i = 0; i < 8; i++) {
                particles.spawn(
                  chest.wx,
                  chest.wy,
                  0.3,
                  (Math.random() - 0.5) * 2.2,
                  (Math.random() - 0.5) * 2.2,
                  0.9 + Math.random() * 0.6,
                  0.4,
                  3.0,
                  '#f2b646',
                  '#241c16'
                );
              }
            }
          }

          // Loot collection on proximity (swaps weapons or applies healing/invisibility/haste/ward effects)
          for (const drop of lootDrops) {
            if (drop.collected) continue;
            if (Math.hypot(player.wx - drop.wx, player.wy - drop.wy) <= 0.92) {
              drop.collected = true;
              arenaAudio.playLootPickup();
              const res = applyLootToBuffs(drop.kind, buffs, player.maxMana > 0);
              const prevMaxHpBonus = buffs.maxHpBonus;
              buffs = res.nextBuffs;
              if (buffs.maxHpBonus > prevMaxHpBonus) {
                player.maxHp += buffs.maxHpBonus - prevMaxHpBonus;
              }
              if (res.swapLoadout) {
                player.loadoutId = res.swapLoadout;
                const newAbilities = getLoadoutOption(player.characterClass, res.swapLoadout).abilities;
                const needsMana = newAbilities.some((a) => a.manaCost > 0);
                if (needsMana && player.maxMana === 0) {
                  player.maxMana = 75;
                  player.mana = 75;
                  player.manaRegen = 12;
                }
              }
              if (res.hpHeal > 0) {
                player.hp = Math.min(player.maxHp, player.hp + res.hpHeal);
              }
              if (res.manaRestore > 0 && player.maxMana > 0) {
                player.mana = Math.min(player.maxMana, player.mana + res.manaRestore);
              }
              if (res.staminaRestore > 0) {
                player.stamina = Math.min(player.maxStamina, player.stamina + res.staminaRestore);
              }
              if (res.invisibilitySeconds > 0) {
                player.invisibleTimer = Math.max(player.invisibleTimer, res.invisibilitySeconds);
              }
              if (res.hasteSeconds > 0) {
                player.hasteTimer = Math.max(player.hasteTimer, res.hasteSeconds);
              }
              if (res.wardSeconds > 0) {
                player.wardTimer = Math.max(player.wardTimer, res.wardSeconds);
              }
              if (cfg?.mode === 'multiplayer' && cfg.localPeerId) {
                mpClientRef.current?.send({
                  type: 'world:loot_collect',
                  lootId: drop.id,
                  collectorId: cfg.localPeerId,
                });
              }
              spawnFloatingText(
                drop.wx,
                drop.wy,
                0.95,
                `${drop.label} (${res.feedbackText})`,
                res.feedbackColor,
                1.0
              );
            }
          }

          // Shrinking Ink Mist Zone check
          const zone = computeShrinkingZoneState(combatElapsed, DUNGEON_ZONE_MAX_RADIUS);
          const inSafe = isInsideSafeZone(
            player.wx,
            player.wy,
            currentMap.zoneCenter.wx,
            currentMap.zoneCenter.wy,
            zone.radius
          );
          if (!inSafe) {
            mistTickTimer += dt;
            if (mistTickTimer >= 0.6) {
              mistTickTimer = 0;
              damagePlayer(
                player,
                5,
                currentMap.zoneCenter.wx,
                currentMap.zoneCenter.wy,
                false
              );
            }
          } else {
            mistTickTimer = 0;
          }

          // Update slashes & floating texts
          for (const s of slashes) {
            if (!s.active) continue;
            s.life -= dt;
            if (s.life <= 0) s.active = false;
          }
          slashes = slashes.filter((s) => s.active);

          for (const ft of floatingTexts) {
            if (!ft.active) continue;
            ft.life -= dt;
            ft.wz += dt * 0.85;
            if (ft.life <= 0) ft.active = false;
          }
          floatingTexts = floatingTexts.filter((ft) => ft.active);

          // Update projectiles
          for (const p of projectiles) {
            if (!p.active) continue;
            p.life -= dt;
            if (p.life <= 0) {
              p.active = false;
              continue;
            }
            const nextPx = p.wx + p.vx * dt;
            const nextPy = p.wy + p.vy * dt;
            const gx = Math.floor(nextPx);
            const gy = Math.floor(nextPy);
            if (
              gx < 0 ||
              gx >= currentMap.size ||
              gy < 0 ||
              gy >= currentMap.size ||
              currentMap.tiles[gy][gx].solid
            ) {
              p.active = false;
              continue;
            }
            p.wx = nextPx;
            p.wy = nextPy;

            if (p.fromPlayer) {
              let hitTarget = false;
              for (const e of enemies) {
                if (e.aiState === 'ko' || p.hitIds.has(e.id)) continue;
                if (circleIntersectsCircle(p.wx, p.wy, p.radius, e.wx, e.wy, e.radius)) {
                  p.hitIds.add(e.id);
                  damageEnemy(
                    e,
                    p.damage,
                    p.wx - p.vx * 0.1,
                    p.wy - p.vy * 0.1,
                    p.knockback,
                    p.slowSeconds
                  );
                  if (!p.piercing) {
                    p.active = false;
                    hitTarget = true;
                    break;
                  }
                }
              }
              if (!hitTarget && cfg?.mode === 'multiplayer' && cfg.localPeerId) {
                for (const rival of remotePlayers.values()) {
                  if (!rival.alive || p.hitIds.has(rival.peerId)) continue;
                  if (circleIntersectsCircle(p.wx, p.wy, p.radius, rival.wx, rival.wy, PLAYER_RADIUS)) {
                    p.hitIds.add(rival.peerId);
                    const dealt = Math.round(p.damage * (1 + buffs.damageBonusPct / 100));
                    damageDealt += dealt;
                    rival.hp = Math.max(0, rival.hp - dealt);
                    rival.hitFlashTimer = 0.14;
                    spawnFloatingText(rival.wx, rival.wy, 1.0, `-${dealt}`, '#a83c2b', 0.68);
                    arenaAudio.playHitImpact(dealt >= 30);
                    netEventSeq += 1;
                    mpClientRef.current?.send({
                      type: 'combat:hit',
                      eventId: `hit-${cfg.localPeerId}-${netEventSeq}`,
                      targetId: rival.peerId,
                      attackerId: cfg.localPeerId,
                      attackerName: player.name,
                      damage: dealt,
                      fromX: p.wx - p.vx * 0.1,
                      fromY: p.wy - p.vy * 0.1,
                      knockback: p.knockback,
                      slowSeconds: p.slowSeconds,
                    });
                    if (!p.piercing) {
                      p.active = false;
                      break;
                    }
                  }
                }
              }
            } else if (!p.ownerPeerId) {
              if (
                circleIntersectsCircle(
                  p.wx,
                  p.wy,
                  p.radius,
                  player.wx,
                  player.wy,
                  PLAYER_RADIUS
                )
              ) {
                p.active = false;
                damagePlayer(player, p.damage, p.wx, p.wy, true);
              }
            }
          }
          projectiles = projectiles.filter((p) => p.active);

          // Update enemy AI policies (only aggro when within 8.5 units OR pushed inward by shrinking zone)
          let activeTelegraphs = enemies.filter((e) => e.aiState === 'telegraph').length;

          for (const e of enemies) {
            if (e.hitFlashTimer > 0) e.hitFlashTimer = Math.max(0, e.hitFlashTimer - dt);
            if (e.slowTimer > 0) e.slowTimer = Math.max(0, e.slowTimer - dt);
            const eSquash = 1 - Math.exp(-14 * dt);
            e.squashX += (1 - e.squashX) * eSquash;
            e.squashY += (1 - e.squashY) * eSquash;

            if (e.aiState === 'ko') {
              e.koTimer -= dt;
              continue;
            }

            if (e.attackCooldown > 0) {
              e.attackCooldown = Math.max(0, e.attackCooldown - dt);
            }

            const toPlayerX = player.wx - e.wx;
            const toPlayerY = player.wy - e.wy;
            const dist = Math.hypot(toPlayerX, toPlayerY) || 0.001;
            const dirX = toPlayerX / dist;
            const dirY = toPlayerY / dist;
            const slowMult = e.slowTimer > 0 ? 0.45 : 1;

            const distToCenter = Math.hypot(
              e.wx - currentMap.zoneCenter.wx,
              e.wy - currentMap.zoneCenter.wy
            );

            if (e.aiState === 'telegraph') {
              e.vx = 0;
              e.vy = 0;
              e.stateTimer -= dt;
              if (e.stateTimer <= 0) {
                if (e.archetype === 'warden') {
                  const cleaveX = e.wx + e.facingX * 0.9;
                  const cleaveY = e.wy + e.facingY * 0.9;
                  slashes.push({
                    active: true,
                    wx: e.wx,
                    wy: e.wy,
                    angleRad: Math.atan2(e.facingY, e.facingX),
                    arcSpread: Math.PI * 0.78,
                    radius: 1.55,
                    kind: 'cleave',
                    color: '#a83c2b',
                    life: 0.18,
                    maxLife: 0.18,
                  });
                  arenaAudio.playSwordSlash();
                  if (
                    circleIntersectsCircle(
                      player.wx,
                      player.wy,
                      PLAYER_RADIUS,
                      cleaveX,
                      cleaveY,
                      0.95
                    )
                  ) {
                    damagePlayer(player, 18, e.wx, e.wy, true);
                  }
                  e.attackCooldown = 1.35;
                } else if (e.archetype === 'bowyer') {
                  const adx = e.telegraphTargetX - e.wx;
                  const ady = e.telegraphTargetY - e.wy;
                  const aLen = Math.hypot(adx, ady) || 1;
                  arenaAudio.playBowShot();
                  projectiles.push({
                    active: true,
                    fromPlayer: false,
                    style: 'enemyArrow',
                    wx: e.wx + (adx / aLen) * 0.35,
                    wy: e.wy + (ady / aLen) * 0.35,
                    vx: (adx / aLen) * 9.5,
                    vy: (ady / aLen) * 9.5,
                    radius: 0.22,
                    damage: 14,
                    knockback: 1.4,
                    slowSeconds: 0,
                    piercing: false,
                    life: 1.35,
                    maxLife: 1.35,
                    hitIds: new Set(),
                  });
                  e.attackCooldown = 1.65;
                } else {
                  slashes.push({
                    active: true,
                    wx: e.telegraphTargetX,
                    wy: e.telegraphTargetY,
                    angleRad: 0,
                    arcSpread: Math.PI * 2,
                    radius: 1.32,
                    kind: 'emberRing',
                    color: '#d96b27',
                    life: 0.24,
                    maxLife: 0.24,
                  });
                  for (let p = 0; p < 10; p++) {
                    const ang = (p / 10) * Math.PI * 2;
                    particles.spawn(
                      e.telegraphTargetX,
                      e.telegraphTargetY,
                      0.2,
                      Math.cos(ang) * 2.4,
                      Math.sin(ang) * 2.4,
                      0.9,
                      0.38,
                      3.2,
                      '#f2b646',
                      '#a83c2b'
                    );
                  }
                  arenaAudio.playSpellCast();
                  if (
                    circleIntersectsCircle(
                      player.wx,
                      player.wy,
                      PLAYER_RADIUS,
                      e.telegraphTargetX,
                      e.telegraphTargetY,
                      1.22
                    )
                  ) {
                    damagePlayer(player, 22, e.telegraphTargetX, e.telegraphTargetY, true);
                  }
                  e.attackCooldown = 2.05;
                }
                e.aiState = 'recover';
                e.stateTimer = 0.42;
              }
            } else if (e.aiState === 'recover') {
              e.vx = 0;
              e.vy = 0;
              e.stateTimer -= dt;
              if (e.stateTimer <= 0) {
                e.aiState = 'seek';
              }
            } else if (dist > 8.6 || player.invisibleTimer > 0) {
              // Patrol/converge toward safe zone center if outside shrinking ring or hero is invisible
              if (distToCenter > zone.radius - 1.5) {
                const cx = currentMap.zoneCenter.wx - e.wx;
                const cy = currentMap.zoneCenter.wy - e.wy;
                const cLen = Math.hypot(cx, cy) || 1;
                e.facingX = cx / cLen;
                e.facingY = cy / cLen;
                e.vx = e.facingX * e.moveSpeed * 0.85 * slowMult;
                e.vy = e.facingY * e.moveSpeed * 0.85 * slowMult;
              } else {
                e.vx = 0;
                e.vy = 0;
              }
            } else {
              e.facingX = dirX;
              e.facingY = dirY;

              if (e.archetype === 'warden') {
                if (dist <= 1.32 && e.attackCooldown <= 0 && activeTelegraphs < 2) {
                  e.aiState = 'telegraph';
                  e.stateTimer = e.telegraphDuration;
                  activeTelegraphs += 1;
                  arenaAudio.playTelegraphCue();
                } else {
                  e.vx = dirX * e.moveSpeed * slowMult;
                  e.vy = dirY * e.moveSpeed * slowMult;
                }
              } else if (e.archetype === 'bowyer') {
                if (dist >= 3.2 && dist <= 7.2 && e.attackCooldown <= 0 && activeTelegraphs < 2) {
                  e.aiState = 'telegraph';
                  e.stateTimer = e.telegraphDuration;
                  e.telegraphTargetX = player.wx;
                  e.telegraphTargetY = player.wy;
                  activeTelegraphs += 1;
                  arenaAudio.playTelegraphCue();
                } else if (dist < 3.4) {
                  e.vx = -dirX * e.moveSpeed * 0.9 * slowMult;
                  e.vy = -dirY * e.moveSpeed * 0.9 * slowMult;
                } else if (dist > 6.2) {
                  e.vx = dirX * e.moveSpeed * slowMult;
                  e.vy = dirY * e.moveSpeed * slowMult;
                } else {
                  e.vx = -dirY * e.moveSpeed * 0.65 * slowMult;
                  e.vy = dirX * e.moveSpeed * 0.65 * slowMult;
                }
              } else {
                if (dist <= 6.4 && e.attackCooldown <= 0 && activeTelegraphs < 2) {
                  e.aiState = 'telegraph';
                  e.stateTimer = e.telegraphDuration;
                  e.telegraphTargetX = player.wx + player.vx * 0.16;
                  e.telegraphTargetY = player.wy + player.vy * 0.16;
                  activeTelegraphs += 1;
                  arenaAudio.playTelegraphCue();
                } else if (dist < 3.0) {
                  e.vx = -dirX * e.moveSpeed * 0.8 * slowMult;
                  e.vy = -dirY * e.moveSpeed * 0.8 * slowMult;
                } else if (dist > 5.0) {
                  e.vx = dirX * e.moveSpeed * slowMult;
                  e.vy = dirY * e.moveSpeed * slowMult;
                } else {
                  e.vx = dirY * e.moveSpeed * 0.75 * slowMult;
                  e.vy = -dirX * e.moveSpeed * 0.75 * slowMult;
                }
              }
            }

            if (e.aiState === 'seek' && (e.vx !== 0 || e.vy !== 0)) {
              const prevEx = e.wx;
              const prevEy = e.wy;
              const nextE = resolveArenaCollision(
                e.wx + e.vx * dt,
                e.wy + e.vy * dt,
                e.radius,
                currentMap.size,
                currentMap.tiles,
                currentMap.props
              );
              e.wx = nextE.wx;
              e.wy = nextE.wy;
              e.walkDistance += Math.hypot(e.wx - prevEx, e.wy - prevEy);
            }
          }

          // Soft separation between living enemies
          for (let i = 0; i < enemies.length; i++) {
            const a = enemies[i];
            if (a.aiState === 'ko') continue;
            for (let j = i + 1; j < enemies.length; j++) {
              const b = enemies[j];
              if (b.aiState === 'ko') continue;
              const dx = b.wx - a.wx;
              const dy = b.wy - a.wy;
              const dist = Math.hypot(dx, dy);
              const minSep = a.radius + b.radius + 0.08;
              if (dist > 0.001 && dist < minSep) {
                const push = (minSep - dist) * 0.5;
                const nx = dx / dist;
                const ny = dy / dist;
                a.wx -= nx * push;
                a.wy -= ny * push;
                b.wx += nx * push;
                b.wy += ny * push;
              }
            }
          }

          enemies = enemies.filter((e) => e.aiState !== 'ko' || e.koTimer > 0);
          const livingEnemies = enemies.filter((e) => e.aiState !== 'ko').length;

          const isMultiplayer = cfg?.mode === 'multiplayer';
          const totalPlayers = isMultiplayer ? Math.max(1, cfg?.players?.length ?? 1) : 1;
          const aliveRivals = Array.from(remotePlayers.values()).filter((r) => r.alive).length;
          const alivePlayers = (player.hp > 0 ? 1 : 0) + aliveRivals;
          const activeLoadout = getLoadoutOption(player.characterClass, player.loadoutId);

          const isVictory =
            isMultiplayer && totalPlayers >= 2
              ? aliveRivals === 0 && !outcomeTriggered
              : enemies.length === 0 && !outcomeTriggered;

          if (isVictory) {
            outcomeTriggered = true;
            arenaAudio.playOutcome(true);
            const room = findRoomAtPoint(currentMap.rooms, player.wx, player.wy);
            onHudUpdateRef.current({
              name: player.name,
              race: getRaceOption(player.race).label,
              characterClass: getClassOption(player.characterClass).label,
              loadoutLabel: activeLoadout.shortLabel,
              hp: Math.round(player.hp),
              maxHp: player.maxHp,
              stamina: Math.round(player.stamina),
              maxStamina: player.maxStamina,
              mana: Math.round(player.mana),
              maxMana: player.maxMana,
              tileX: Number(player.wx.toFixed(1)),
              tileY: Number(player.wy.toFixed(1)),
              facingX: player.facingX,
              facingY: player.facingY,
              dashReady: player.dashCooldown <= 0 && player.stamina >= DASH_STAMINA_COST,
              isMoving: movedDist > 0.002,
              abilityCooldowns: [...player.abilityCooldowns],
              abilities: activeLoadout.abilities,
              currentRoomName: room?.name ?? 'Dungeon Corridor',
              roomsDiscovered: currentMap.rooms.filter((r) => r.discovered).length,
              totalRooms: currentMap.rooms.length,
              enemiesRemaining: livingEnemies,
              totalEnemies,
              alivePlayers,
              totalPlayers,
              isMultiplayer,
              roomCode: cfg?.roomCode,
              kills,
              itemsCollected: buffs.itemsCollected,
              damageBonusPct: buffs.damageBonusPct,
              speedBonus: buffs.speedBonus,
              maxHpBonus: buffs.maxHpBonus,
              invisibilityTimer: player.invisibleTimer,
              hasteTimer: player.hasteTimer,
              wardTimer: player.wardTimer,
              damageDealt: Math.round(damageDealt),
              elapsedSeconds: combatElapsed,
              zoneRadius: zone.radius,
              zonePhaseLabel: zone.phaseLabel,
              inHazardZone: !inSafe,
              minimap: null,
              outcome: 'victory',
            });
            onGameOverRef.current({
              outcome: 'victory',
              roomsDiscovered: currentMap.rooms.filter((r) => r.discovered).length,
              totalRooms: currentMap.rooms.length,
              itemsCollected: buffs.itemsCollected,
              kills,
              totalEnemies,
              damageDealt: Math.round(damageDealt),
              elapsedSeconds: combatElapsed,
              isMultiplayer,
            });
          }

          // Throttled P2P player state broadcast (~20Hz)
          if (isMultiplayer && cfg?.localPeerId && !outcomeTriggered) {
            netSyncTimer += dt;
            if (netSyncTimer >= 0.05) {
              netSyncTimer = 0;
              mpClientRef.current?.send({
                type: 'player:state',
                peerId: cfg.localPeerId,
                name: player.name,
                race: player.race,
                characterClass: player.characterClass,
                loadoutId: player.loadoutId,
                wx: Number(player.wx.toFixed(3)),
                wy: Number(player.wy.toFixed(3)),
                vx: Number(player.vx.toFixed(2)),
                vy: Number(player.vy.toFixed(2)),
                facingX: Number(player.facingX.toFixed(3)),
                facingY: Number(player.facingY.toFixed(3)),
                hp: Math.round(player.hp),
                maxHp: player.maxHp,
                dashTimer: Number(player.dashTimer.toFixed(3)),
                attackAnimTimer: Number(player.attackAnimTimer.toFixed(3)),
                invisibleTimer: Number(player.invisibleTimer.toFixed(2)),
                hasteTimer: Number(player.hasteTimer.toFixed(2)),
                wardTimer: Number(player.wardTimer.toFixed(2)),
                alive: player.hp > 0,
              });
            }
          }

          // Critically-damped camera follow
          const damped = dampCamera(
            cameraRef.current.wx,
            cameraRef.current.wy,
            player.wx,
            player.wy,
            9.5,
            dt
          );
          cameraRef.current = { wx: damped.x, wy: damped.y };

          // Throttled HUD snapshot update (~8Hz)
          hudSyncTimer += dt;
          if (hudSyncTimer >= 0.12) {
            hudSyncTimer = 0;
            const room = findRoomAtPoint(currentMap.rooms, player.wx, player.wy);
            const isCellExplored = (wx: number, wy: number) => {
              const gx = Math.max(0, Math.min(currentMap.size - 1, Math.floor(wx)));
              const gy = Math.max(0, Math.min(currentMap.size - 1, Math.floor(wy)));
              return exploredCells[gy]?.[gx] ?? false;
            };

            onHudUpdateRef.current({
              name: player.name,
              race: getRaceOption(player.race).label,
              characterClass: getClassOption(player.characterClass).label,
              loadoutLabel: activeLoadout.shortLabel,
              hp: Math.max(0, Math.round(player.hp)),
              maxHp: player.maxHp,
              stamina: Math.round(player.stamina),
              maxStamina: player.maxStamina,
              mana: Math.round(player.mana),
              maxMana: player.maxMana,
              tileX: Number(player.wx.toFixed(1)),
              tileY: Number(player.wy.toFixed(1)),
              facingX: player.facingX,
              facingY: player.facingY,
              dashReady: player.dashCooldown <= 0 && player.stamina >= DASH_STAMINA_COST,
              isMoving: movedDist > 0.002,
              abilityCooldowns: [
                Number(player.abilityCooldowns[0].toFixed(2)),
                Number(player.abilityCooldowns[1].toFixed(2)),
                Number(player.abilityCooldowns[2].toFixed(2)),
              ],
              abilities: activeLoadout.abilities,
              currentRoomName: room?.name ?? 'Dungeon Corridor',
              roomsDiscovered: currentMap.rooms.filter((r) => r.discovered).length,
              totalRooms: currentMap.rooms.length,
              enemiesRemaining: livingEnemies,
              totalEnemies,
              alivePlayers,
              totalPlayers,
              isMultiplayer,
              roomCode: cfg?.roomCode,
              kills,
              itemsCollected: buffs.itemsCollected,
              damageBonusPct: buffs.damageBonusPct,
              speedBonus: buffs.speedBonus,
              maxHpBonus: buffs.maxHpBonus,
              invisibilityTimer: Number(player.invisibleTimer.toFixed(1)),
              hasteTimer: Number(player.hasteTimer.toFixed(1)),
              wardTimer: Number(player.wardTimer.toFixed(1)),
              damageDealt: Math.round(damageDealt),
              elapsedSeconds: combatElapsed,
              zoneRadius: zone.radius,
              zonePhaseLabel: zone.phaseLabel,
              inHazardZone: !inSafe,
              minimap: {
                mapSize: currentMap.size,
                walkableCells,
                exploredCells,
                chests: chests
                  .filter((c) => isCellExplored(c.wx, c.wy))
                  .map((c) => ({ wx: c.wx, wy: c.wy, opened: c.opened })),
                loot: lootDrops
                  .filter((l) => !l.collected && isCellExplored(l.wx, l.wy))
                  .map((l) => ({ wx: l.wx, wy: l.wy })),
                enemies: enemies
                  .filter((e) => e.aiState !== 'ko' && isCellExplored(e.wx, e.wy))
                  .map((e) => ({ wx: e.wx, wy: e.wy })),
                rivals: Array.from(remotePlayers.values())
                  .filter(
                    (r) =>
                      r.alive &&
                      r.invisibleTimer <= 0 &&
                      Math.hypot(r.wx - player.wx, r.wy - player.wy) <= 12
                  )
                  .map((r) => ({ wx: r.wx, wy: r.wy })),
                zoneCenterX: currentMap.zoneCenter.wx,
                zoneCenterY: currentMap.zoneCenter.wy,
                zoneRadius: zone.radius,
              },
              outcome: null,
            });
          }
        }
      }

      if (!isIdleFrozen || needsStaticRender) {
        needsStaticRender = false;
        const shakeMag = shakeTrauma * shakeTrauma * 9;
        const shakeX = shakeMag > 0.1 ? (Math.random() * 2 - 1) * shakeMag : 0;
        const shakeY = shakeMag > 0.1 ? (Math.random() * 2 - 1) * shakeMag : 0;
        const zone = computeShrinkingZoneState(combatElapsed, DUNGEON_ZONE_MAX_RADIUS);

        const cursorWorld = currentPhase === 'playing' ? getCursorWorld() : null;

        renderer.render(
          ctx,
          viewportWidth,
          viewportHeight,
          currentMap,
          player,
          cameraRef.current.wx,
          cameraRef.current.wy,
          particles,
          elapsedSec,
          currentPhase !== 'title',
          currentPhase !== 'title'
            ? {
                enemies,
                remotePlayers: Array.from(remotePlayers.values()),
                projectiles,
                slashes,
                floatingTexts,
                chests,
                lootDrops,
                zoneCenterX: currentMap.zoneCenter.wx,
                zoneCenterY: currentMap.zoneCenter.wy,
                zoneRadius: zone.radius,
                cursorWx: cursorWorld?.wx,
                cursorWy: cursorWorld?.wy,
                shakeX,
                shakeY,
              }
            : undefined
        );
      }

      rafId = requestAnimationFrame(tick);
    };

    rafId = requestAnimationFrame(tick);

    return () => {
      cancelAnimationFrame(rafId);
      resizeObserver.disconnect();
      window.removeEventListener('keydown', handleKeyDown);
      window.removeEventListener('keyup', handleKeyUp);
      window.removeEventListener('pointermove', handlePointerMove);
      window.removeEventListener('pointerup', handlePointerUp);
      window.removeEventListener('pointercancel', handlePointerUp);
      window.removeEventListener('blur', clearInputs);
      document.removeEventListener('visibilitychange', handleVisibilityChange);
      canvas.removeEventListener('pointerdown', handlePointerDown);
      canvas.removeEventListener('contextmenu', handleContextMenu);
    };
  }, [abilityTriggerRef, dashTriggerRef]);

  return (
    <div ref={containerRef} className="fixed inset-0 w-full h-full overflow-hidden">
      <canvas
        ref={canvasRef}
        data-testid="arena-canvas"
        className="block w-full h-full touch-none"
        aria-label="Isometric hand-drawn dungeon arena"
      />
    </div>
  );
}

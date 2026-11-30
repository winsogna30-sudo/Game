import { useCallback, useEffect, useRef, useState } from 'react';
import { ArenaCanvas } from './components/ArenaCanvas';
import { CharacterCreatorModal } from './components/CharacterCreatorModal';
import { GameHud } from './components/GameHud';
import { GamePlanModal } from './components/GamePlanModal';
import { LobbyModal } from './components/LobbyModal';
import { OutcomeModal, type RunOutcome } from './components/OutcomeModal';
import { PauseModal } from './components/PauseModal';
import { TitleScreen } from './components/TitleScreen';
import { arenaAudio } from './game/audio';
import {
  computeCharacterStats,
  formatCharacterSubtitle,
  getClassAbilities,
  getClassOption,
  getLoadoutOption,
  getRaceOption,
  loadSavedCharacter,
  saveCharacter,
} from './game/characterConfig';
import {
  createDungeonMap,
  DUNGEON_ZONE_MAX_RADIUS,
  pickRandomPlayerSpawns,
} from './game/dungeonMap';
import {
  normalizeRoomCode,
  StaticMultiplayerClient,
  type MultiplayerStatus,
  type NetMessage,
} from './game/multiplayer';
import type {
  ActiveMatchConfig,
  CharacterProfile,
  GamePhase,
  HudSnapshot,
  LobbyMember,
} from './game/types';

function createInitialHud(profile: CharacterProfile): HudSnapshot {
  const stats = computeCharacterStats(profile.race, profile.characterClass);
  const loadout = getLoadoutOption(profile.characterClass, profile.loadoutId);
  return {
    name: profile.name,
    race: getRaceOption(profile.race).label,
    characterClass: getClassOption(profile.characterClass).label,
    loadoutLabel: loadout.shortLabel,
    hp: stats.maxHp,
    maxHp: stats.maxHp,
    stamina: stats.maxStamina,
    maxStamina: stats.maxStamina,
    mana: stats.maxMana,
    maxMana: stats.maxMana,
    tileX: 22.0,
    tileY: 22.0,
    facingX: 1,
    facingY: 0,
    dashReady: true,
    isMoving: false,
    abilityCooldowns: [0, 0, 0],
    abilities: loadout.abilities,
    currentRoomName: 'Outer Chamber',
    roomsDiscovered: 1,
    totalRooms: 9,
    enemiesRemaining: 4,
    totalEnemies: 4,
    alivePlayers: 1,
    totalPlayers: 1,
    isMultiplayer: false,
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
  };
}

function getInitialPhase(): GamePhase {
  if (typeof window !== 'undefined') {
    const params = new URLSearchParams(window.location.search);
    if (params.get('autostart') === '1') {
      return 'playing';
    }
  }
  return 'title';
}

function getInviteRoomParam(): string {
  if (typeof window === 'undefined') return '';
  const params = new URLSearchParams(window.location.search);
  return normalizeRoomCode(params.get('room') ?? '');
}

export default function App() {
  const [character, setCharacter] = useState<CharacterProfile>(loadSavedCharacter);
  const [phase, setPhase] = useState<GamePhase>(getInitialPhase);
  const [hud, setHud] = useState<HudSnapshot>(() => createInitialHud(character));
  const [outcomeResult, setOutcomeResult] = useState<RunOutcome | null>(null);
  const [muted, setMuted] = useState(false);
  const [showPlan, setShowPlan] = useState(false);
  const [showCreator, setShowCreator] = useState(false);

  const initialInviteRoom = getInviteRoomParam();
  const [showLobby, setShowLobby] = useState<boolean>(() => Boolean(initialInviteRoom));
  const [resetToken, setResetToken] = useState(0);

  // Multiplayer lobby & match orchestration
  const [mpClient, setMpClient] = useState<StaticMultiplayerClient | null>(null);
  const mpClientRef = useRef<StaticMultiplayerClient | null>(null);
  const netQueueRef = useRef<NetMessage[]>([]);

  const [lobbyRoomCode, setLobbyRoomCode] = useState<string>(initialInviteRoom);
  const [lobbyIsHost, setLobbyIsHost] = useState(false);
  const [lobbyInRoom, setLobbyInRoom] = useState(false);
  const [lobbyStatus, setLobbyStatus] = useState<MultiplayerStatus>('idle');
  const [lobbyStatusDetail, setLobbyStatusDetail] = useState('');
  const [lobbyMembers, setLobbyMembers] = useState<LobbyMember[]>([]);
  const [lobbyMonsterCount, setLobbyMonsterCount] = useState(4);
  const [activeMatchConfig, setActiveMatchConfig] = useState<ActiveMatchConfig | undefined>(
    undefined
  );

  const abilityTriggerRef = useRef<((slot: 1 | 2 | 3) => void) | null>(null);
  const dashTriggerRef = useRef<(() => void) | null>(null);

  const ensureClient = useCallback((): StaticMultiplayerClient => {
    if (mpClientRef.current) return mpClientRef.current;
    const client = new StaticMultiplayerClient(character, {
      onStatusChange: (status, detail) => {
        setLobbyStatus(status);
        setLobbyStatusDetail(detail ?? '');
      },
      onLobbyChange: (members, monsterCount) => {
        setLobbyMembers([...members]);
        setLobbyMonsterCount(monsterCount);
      },
      onMatchStart: (payload) => {
        netQueueRef.current.length = 0;
        const mySpawn = payload.spawns[client.localPeerId];
        setActiveMatchConfig({
          mode: 'multiplayer',
          roomCode: payload.roomCode,
          isHost: client.isHost,
          localPeerId: client.localPeerId,
          seed: payload.seed,
          monsterCount: payload.monsterCount,
          spawnPoint: mySpawn ? { wx: mySpawn.wx, wy: mySpawn.wy } : undefined,
          players: payload.members,
        });
        setShowLobby(false);
        setShowCreator(false);
        setShowPlan(false);
        setOutcomeResult(null);
        setResetToken((prev) => prev + 1);
        setPhase('playing');
      },
      onMessage: (msg) => {
        netQueueRef.current.push(msg);
      },
    });
    mpClientRef.current = client;
    setMpClient(client);
    return client;
  }, [character]);

  // Auto-join when opened via ?room=CODE invite URL
  useEffect(() => {
    if (initialInviteRoom) {
      const client = ensureClient();
      setLobbyRoomCode(initialInviteRoom);
      setLobbyIsHost(false);
      setLobbyInRoom(true);
      client.joinRoom(initialInviteRoom, character);
    }
    return () => {
      mpClientRef.current?.destroy();
      mpClientRef.current = null;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  // Sync game state machine to body attribute for inspection & testing
  useEffect(() => {
    document.body.dataset.state = phase;
  }, [phase]);

  const handleStartSolo = useCallback(() => {
    arenaAudio.playUiClick();
    const soloSeed = Math.floor(Date.now() % 99991) + 17;
    setActiveMatchConfig({
      mode: 'solo',
      seed: soloSeed,
      monsterCount: 4,
    });
    setShowPlan(false);
    setShowCreator(false);
    setShowLobby(false);
    setOutcomeResult(null);
    setResetToken((prev) => prev + 1);
    setPhase('playing');
  }, []);

  const handleSaveCharacter = useCallback(
    (nextProfile: CharacterProfile) => {
      arenaAudio.playUiClick();
      saveCharacter(nextProfile);
      setCharacter(nextProfile);
      setHud(createInitialHud(nextProfile));
      mpClientRef.current?.updateLocalProfile(nextProfile);
      setShowCreator(false);
      setShowPlan(false);
      if (!showLobby) {
        setActiveMatchConfig({
          mode: 'solo',
          seed: Math.floor(Date.now() % 99991) + 23,
          monsterCount: 4,
        });
        setOutcomeResult(null);
        setResetToken((prev) => prev + 1);
        setPhase('playing');
      }
    },
    [showLobby]
  );

  const handleHostRoom = useCallback(
    (rawCode: string) => {
      arenaAudio.playUiClick();
      const client = ensureClient();
      client.hostRoom(rawCode, character);
      setLobbyRoomCode(client.roomCode);
      setLobbyIsHost(true);
      setLobbyInRoom(true);
    },
    [character, ensureClient]
  );

  const handleJoinRoom = useCallback(
    (rawCode: string) => {
      arenaAudio.playUiClick();
      const client = ensureClient();
      client.joinRoom(rawCode, character);
      setLobbyRoomCode(client.roomCode);
      setLobbyIsHost(false);
      setLobbyInRoom(true);
    },
    [character, ensureClient]
  );

  const handleLeaveRoom = useCallback(() => {
    arenaAudio.playUiClick();
    mpClientRef.current?.cleanupConnections();
    setLobbyInRoom(false);
    setLobbyIsHost(false);
    setLobbyMembers([]);
    setLobbyStatus('idle');
    setLobbyStatusDetail('');
  }, []);

  const handleStartMultiplayerMatch = useCallback(() => {
    const client = mpClientRef.current;
    if (!client || !client.isHost) return;
    arenaAudio.playUiClick();
    const seed = Math.floor(Date.now() % 999983) + 101;
    const tempMap = createDungeonMap(seed, client.monsterCount);
    const peerIds = client.members.map((m) => m.peerId);
    const spawns = pickRandomPlayerSpawns(tempMap, peerIds, seed);
    client.broadcastStartMatch(seed, spawns);
  }, []);

  const handleToggleMute = useCallback(() => {
    setMuted((prev) => {
      const next = !prev;
      arenaAudio.setMuted(next);
      return next;
    });
  }, []);

  const handlePause = useCallback(() => {
    arenaAudio.playUiClick();
    setPhase((prev) =>
      prev === 'playing' ? 'paused' : prev === 'paused' ? 'playing' : prev
    );
  }, []);

  const handleRestart = useCallback(() => {
    arenaAudio.playUiClick();
    setOutcomeResult(null);
    setActiveMatchConfig({
      mode: 'solo',
      seed: Math.floor(Date.now() % 99991) + 31,
      monsterCount: 4,
    });
    setResetToken((prev) => prev + 1);
    setHud(createInitialHud(character));
    setPhase('playing');
  }, [character]);

  const handleReturnTitle = useCallback(() => {
    arenaAudio.playUiClick();
    setShowPlan(false);
    setShowCreator(false);
    setShowLobby(false);
    setOutcomeResult(null);
    setActiveMatchConfig(undefined);
    setResetToken((prev) => prev + 1);
    setPhase('title');
  }, []);

  const handleReturnLobby = useCallback(() => {
    arenaAudio.playUiClick();
    setOutcomeResult(null);
    setShowPlan(false);
    setShowCreator(false);
    setPhase('title');
    setShowLobby(true);
  }, []);

  const handleGameOver = useCallback((result: RunOutcome) => {
    setOutcomeResult(result);
    setPhase('gameover');
  }, []);

  // Global keyboard shortcuts (Enter/Space on Title, Esc/P Pause, M Mute)
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (showLobby) {
        if (e.code === 'Escape') {
          e.preventDefault();
          setShowLobby(false);
        }
        return;
      }

      if (showCreator) {
        if (e.code === 'Escape') {
          e.preventDefault();
          setShowCreator(false);
        }
        return;
      }

      if (showPlan) {
        if (e.code === 'Escape') {
          e.preventDefault();
          setShowPlan(false);
        }
        return;
      }

      if (phase === 'title' && (e.code === 'Enter' || e.code === 'Space')) {
        e.preventDefault();
        handleStartSolo();
        return;
      }

      if (e.code === 'Escape' || e.code === 'KeyP') {
        if (phase === 'playing' || phase === 'paused') {
          e.preventDefault();
          handlePause();
        }
        return;
      }

      if (e.code === 'KeyM') {
        e.preventDefault();
        handleToggleMute();
      }
    };

    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [phase, showPlan, showCreator, showLobby, handleStartSolo, handlePause, handleToggleMute]);

  return (
    <main className="relative w-full h-full overflow-hidden">
      <ArenaCanvas
        phase={phase}
        suspended={showCreator || showPlan || showLobby}
        character={character}
        resetToken={resetToken}
        matchConfig={activeMatchConfig}
        multiplayerClient={mpClient}
        netQueueRef={netQueueRef}
        onHudUpdate={setHud}
        onGameOver={handleGameOver}
        abilityTriggerRef={abilityTriggerRef}
        dashTriggerRef={dashTriggerRef}
      />

      {phase === 'title' && !showCreator && !showPlan && !showLobby && (
        <TitleScreen
          character={character}
          onStart={handleStartSolo}
          onOpenLobby={() => {
            arenaAudio.playUiClick();
            setShowLobby(true);
          }}
          onOpenCreator={() => {
            arenaAudio.playUiClick();
            setShowCreator(true);
          }}
          onOpenPlan={() => {
            arenaAudio.playUiClick();
            setShowPlan(true);
          }}
        />
      )}

      {phase !== 'title' && (
        <GameHud
          hud={hud}
          muted={muted}
          onToggleMute={handleToggleMute}
          onOpenPlan={() => {
            arenaAudio.playUiClick();
            setShowPlan(true);
          }}
          onPause={handlePause}
          onTriggerAbility={(slot) => abilityTriggerRef.current?.(slot)}
          onTriggerDash={() => dashTriggerRef.current?.()}
        />
      )}

      {phase === 'paused' && !showPlan && !showCreator && !showLobby && (
        <PauseModal
          hud={hud}
          onResume={() => {
            arenaAudio.playUiClick();
            setPhase('playing');
          }}
          onRestart={handleRestart}
          onOpenCreator={() => {
            arenaAudio.playUiClick();
            setShowCreator(true);
          }}
          onOpenPlan={() => {
            arenaAudio.playUiClick();
            setShowPlan(true);
          }}
          onReturnTitle={handleReturnTitle}
        />
      )}

      {phase === 'gameover' && outcomeResult && !showPlan && !showCreator && !showLobby && (
        <OutcomeModal
          result={outcomeResult}
          characterName={character.name}
          characterSubtitle={formatCharacterSubtitle(character)}
          onPlayAgain={handleRestart}
          onReturnLobby={outcomeResult.isMultiplayer ? handleReturnLobby : undefined}
          onChangeCharacter={() => {
            arenaAudio.playUiClick();
            setShowCreator(true);
          }}
          onReturnTitle={handleReturnTitle}
        />
      )}

      {showLobby && (
        <LobbyModal
          character={character}
          roomCode={lobbyRoomCode}
          isHost={lobbyIsHost}
          inRoom={lobbyInRoom}
          status={lobbyStatus}
          statusDetail={lobbyStatusDetail}
          members={lobbyMembers}
          monsterCount={lobbyMonsterCount}
          localPeerId={mpClient?.localPeerId ?? ''}
          onHostRoom={handleHostRoom}
          onJoinRoom={handleJoinRoom}
          onLeaveRoom={handleLeaveRoom}
          onToggleReady={() => mpClientRef.current?.toggleReady()}
          onSetMonsterCount={(count) => mpClientRef.current?.setMonsterCount(count)}
          onStartMatch={handleStartMultiplayerMatch}
          onEditCharacter={() => {
            arenaAudio.playUiClick();
            setShowCreator(true);
          }}
          onClose={() => setShowLobby(false)}
        />
      )}

      {showCreator && (
        <CharacterCreatorModal
          initialProfile={character}
          onSaveAndEnter={handleSaveCharacter}
          onClose={() => setShowCreator(false)}
        />
      )}

      {showPlan && <GamePlanModal onClose={() => setShowPlan(false)} />}
    </main>
  );
}

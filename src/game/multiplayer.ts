import Peer, { type DataConnection } from 'peerjs';
import type {
  CharacterProfile,
  LoadoutId,
  LootDrop,
  LootItemKind,
  LobbyMember,
} from './types';
import { getDefaultLoadoutForClass } from './characterConfig';

export type NetMessage =
  | { type: 'lobby:join'; member: LobbyMember }
  | { type: 'lobby:ready'; peerId: string; ready: boolean }
  | {
      type: 'lobby:state';
      roomCode: string;
      members: LobbyMember[];
      monsterCount: number;
    }
  | {
      type: 'match:start';
      roomCode: string;
      seed: number;
      monsterCount: number;
      spawns: Record<string, { wx: number; wy: number; roomId: string }>;
      members: LobbyMember[];
    }
  | {
      type: 'player:state';
      peerId: string;
      name: string;
      race: LobbyMember['race'];
      characterClass: LobbyMember['characterClass'];
      loadoutId: LoadoutId;
      wx: number;
      wy: number;
      vx: number;
      vy: number;
      facingX: number;
      facingY: number;
      hp: number;
      maxHp: number;
      dashTimer: number;
      attackAnimTimer: number;
      invisibleTimer: number;
      hasteTimer: number;
      wardTimer: number;
      alive: boolean;
    }
  | {
      type: 'combat:attack';
      eventId: string;
      attackerId: string;
      slot: 1 | 2 | 3;
      loadoutId: LoadoutId;
      wx: number;
      wy: number;
      dx: number;
      dy: number;
      damageBonusPct: number;
    }
  | {
      type: 'combat:hit';
      eventId: string;
      targetId: string;
      attackerId: string;
      attackerName: string;
      damage: number;
      fromX: number;
      fromY: number;
      knockback: number;
      slowSeconds: number;
    }
  | {
      type: 'world:chest_open';
      chestId: string;
      openerId: string;
      lootDrop?: LootDrop;
    }
  | {
      type: 'world:loot_spawn';
      lootDrop: LootDrop;
    }
  | {
      type: 'world:loot_collect';
      lootId: string;
      collectorId: string;
    }
  | {
      type: 'player:eliminated';
      victimId: string;
      killerId: string;
      killerName: string;
    };

export type MultiplayerStatus = 'idle' | 'connecting' | 'connected' | 'error';

export function normalizeRoomCode(raw: string): string {
  return raw
    .toUpperCase()
    .replace(/[^A-Z0-9]/g, '')
    .slice(0, 8);
}

export function generateRoomCode(): string {
  const chars = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
  let suffix = '';
  for (let i = 0; i < 4; i++) {
    suffix += chars[Math.floor(Math.random() * chars.length)];
  }
  return `INK${suffix}`;
}

export function createLocalPeerId(): string {
  return `p-${Math.random().toString(36).slice(2, 8)}-${Date.now().toString(36).slice(-4)}`;
}

export function profileToLobbyMember(
  peerId: string,
  profile: CharacterProfile,
  isHost: boolean,
  ready: boolean
): LobbyMember {
  return {
    peerId,
    name: profile.name || 'Adventurer',
    race: profile.race,
    characterClass: profile.characterClass,
    loadoutId: profile.loadoutId ?? getDefaultLoadoutForClass(profile.characterClass),
    isHost,
    ready,
  };
}

interface BroadcastPacket {
  senderId: string;
  msg: NetMessage;
}

export interface MultiplayerEvents {
  onStatusChange?: (status: MultiplayerStatus, detail?: string) => void;
  onLobbyChange?: (members: LobbyMember[], monsterCount: number) => void;
  onMatchStart?: (payload: Extract<NetMessage, { type: 'match:start' }>) => void;
  onMessage?: (msg: NetMessage) => void;
}

/**
 * Pure-browser P2P Multiplayer Transport for static Netlify hosting.
 * Combines PeerJS WebRTC DataChannels (cross-device friend lobbies) with
 * BroadcastChannel (zero-latency same-browser multi-tab fallback).
 */
export class StaticMultiplayerClient {
  public readonly localPeerId: string;
  public isHost = false;
  public roomCode = '';
  public status: MultiplayerStatus = 'idle';
  public members: LobbyMember[] = [];
  public monsterCount = 4;

  private peer: Peer | null = null;
  private hostConn: DataConnection | null = null;
  private guestConns = new Map<string, DataConnection>();
  private bc: BroadcastChannel | null = null;
  private events: MultiplayerEvents;
  private localMember: LobbyMember;
  private destroyed = false;

  constructor(profile: CharacterProfile, events: MultiplayerEvents) {
    this.localPeerId = createLocalPeerId();
    this.localMember = profileToLobbyMember(this.localPeerId, profile, false, true);
    this.events = events;
  }

  public setEvents(events: MultiplayerEvents): void {
    this.events = events;
  }

  private setStatus(status: MultiplayerStatus, detail?: string): void {
    this.status = status;
    this.events.onStatusChange?.(status, detail);
  }

  private setupBroadcastChannel(code: string): void {
    if (typeof BroadcastChannel === 'undefined') return;
    if (this.bc) {
      this.bc.close();
      this.bc = null;
    }
    this.bc = new BroadcastChannel(`inkbound-arena-room-${code}`);
    this.bc.onmessage = (ev: MessageEvent<BroadcastPacket>) => {
      const pkt = ev.data;
      if (!pkt || pkt.senderId === this.localPeerId || !pkt.msg) return;
      this.handleIncoming(pkt.msg, pkt.senderId);
    };
  }

  public hostRoom(rawCode: string, profile: CharacterProfile): void {
    this.cleanupConnections();
    const code = normalizeRoomCode(rawCode) || generateRoomCode();
    this.roomCode = code;
    this.isHost = true;
    this.localMember = profileToLobbyMember(this.localPeerId, profile, true, true);
    this.members = [this.localMember];
    this.events.onLobbyChange?.(this.members, this.monsterCount);
    this.setupBroadcastChannel(code);
    this.setStatus('connecting', `Opening room ${code}…`);

    const hostPeerId = `inkbound-v1-${code}`;
    try {
      const peer = new Peer(hostPeerId, { debug: 0 });
      this.peer = peer;

      peer.on('open', () => {
        if (this.destroyed) return;
        this.setStatus('connected', `Room ${code} ready for friends`);
      });

      peer.on('connection', (conn) => {
        if (this.destroyed) {
          conn.close();
          return;
        }
        conn.on('open', () => {
          this.guestConns.set(conn.peer, conn);
          this.sendDirect(conn, {
            type: 'lobby:state',
            roomCode: this.roomCode,
            members: this.members,
            monsterCount: this.monsterCount,
          });
        });
        conn.on('data', (raw) => {
          const msg = raw as NetMessage;
          if (!msg || typeof msg !== 'object') return;
          this.handleIncoming(msg, conn.peer);
        });
        conn.on('close', () => {
          this.guestConns.delete(conn.peer);
          this.removeMemberByPeerOrConn(conn.peer);
        });
      });

      peer.on('error', (err) => {
        if (this.destroyed) return;
        // BroadcastChannel still remains live for same-browser tabs even if signaling fails
        this.setStatus(
          'connected',
          `Local room ${code} active (WebRTC signaling notice: ${err.type || 'offline'})`
        );
      });
    } catch {
      this.setStatus('connected', `Local room ${code} active`);
    }
  }

  public joinRoom(rawCode: string, profile: CharacterProfile): void {
    this.cleanupConnections();
    const code = normalizeRoomCode(rawCode);
    if (!code) {
      this.setStatus('error', 'Enter a valid room code');
      return;
    }

    this.roomCode = code;
    this.isHost = false;
    this.localMember = profileToLobbyMember(this.localPeerId, profile, false, true);
    this.members = [this.localMember];
    this.events.onLobbyChange?.(this.members, this.monsterCount);
    this.setupBroadcastChannel(code);
    this.setStatus('connecting', `Joining room ${code}…`);

    // Announce immediately over BroadcastChannel in case host is another tab
    this.bc?.postMessage({
      senderId: this.localPeerId,
      msg: { type: 'lobby:join', member: this.localMember },
    } satisfies BroadcastPacket);

    let joinedViaChannel = false;
    const hostPeerId = `inkbound-v1-${code}`;

    try {
      const peer = new Peer({ debug: 0 });
      this.peer = peer;

      peer.on('open', () => {
        if (this.destroyed) return;
        const conn = peer.connect(hostPeerId, { reliable: true });
        this.hostConn = conn;

        conn.on('open', () => {
          if (this.destroyed) return;
          joinedViaChannel = true;
          this.setStatus('connected', `Connected to room ${code}`);
          this.sendDirect(conn, {
            type: 'lobby:join',
            member: this.localMember,
          });
        });

        conn.on('data', (raw) => {
          const msg = raw as NetMessage;
          if (!msg || typeof msg !== 'object') return;
          this.handleIncoming(msg, hostPeerId);
        });

        conn.on('close', () => {
          if (!this.destroyed && !joinedViaChannel) {
            this.setStatus('error', 'Disconnected from host');
          }
        });

        conn.on('error', () => {
          if (!this.destroyed && this.members.length <= 1) {
            this.setStatus('error', `Could not reach host for ${code}`);
          }
        });
      });

      peer.on('error', () => {
        if (this.destroyed) return;
        if (this.members.length > 1) {
          this.setStatus('connected', `Connected to room ${code}`);
        } else {
          this.setStatus('error', `Room ${code} not found`);
        }
      });
    } catch {
      if (this.members.length <= 1) {
        this.setStatus('connecting', `Searching for room ${code}…`);
      }
    }
  }

  public updateLocalProfile(profile: CharacterProfile): void {
    this.localMember = {
      ...profileToLobbyMember(
        this.localPeerId,
        profile,
        this.isHost,
        this.localMember.ready
      ),
    };
    if (this.isHost) {
      this.upsertMember(this.localMember);
      this.broadcastLobbyState();
    } else {
      this.sendToHostOrBroadcast({
        type: 'lobby:join',
        member: this.localMember,
      });
    }
  }

  public toggleReady(): void {
    if (this.isHost) return;
    this.localMember = {
      ...this.localMember,
      ready: !this.localMember.ready,
    };
    this.upsertMember(this.localMember);
    this.events.onLobbyChange?.(this.members, this.monsterCount);
    this.sendToHostOrBroadcast({
      type: 'lobby:ready',
      peerId: this.localPeerId,
      ready: this.localMember.ready,
    });
  }

  public setMonsterCount(count: number): void {
    if (!this.isHost) return;
    this.monsterCount = count;
    this.broadcastLobbyState();
  }

  public broadcastStartMatch(
    seed: number,
    spawns: Record<string, { wx: number; wy: number; roomId: string }>
  ): void {
    if (!this.isHost) return;
    const payload: Extract<NetMessage, { type: 'match:start' }> = {
      type: 'match:start',
      roomCode: this.roomCode,
      seed,
      monsterCount: this.monsterCount,
      spawns,
      members: this.members,
    };
    this.send(payload);
    this.events.onMatchStart?.(payload);
  }

  public send(msg: NetMessage): void {
    // Always post on BroadcastChannel for local multi-tab sync
    this.bc?.postMessage({
      senderId: this.localPeerId,
      msg,
    } satisfies BroadcastPacket);

    if (this.isHost) {
      for (const conn of this.guestConns.values()) {
        this.sendDirect(conn, msg);
      }
    } else if (this.hostConn && this.hostConn.open) {
      this.sendDirect(this.hostConn, msg);
    }
  }

  private sendToHostOrBroadcast(msg: NetMessage): void {
    this.send(msg);
  }

  private sendDirect(conn: DataConnection, msg: NetMessage): void {
    try {
      if (conn.open) {
        conn.send(msg);
      }
    } catch {
      // Ignore closed channel write races
    }
  }

  private upsertMember(member: LobbyMember): void {
    const idx = this.members.findIndex((m) => m.peerId === member.peerId);
    if (idx >= 0) {
      this.members = this.members.map((m, i) => (i === idx ? member : m));
    } else {
      this.members = [...this.members, member];
    }
  }

  private removeMemberByPeerOrConn(peerId: string): void {
    const before = this.members.length;
    this.members = this.members.filter((m) => m.peerId !== peerId);
    if (this.members.length !== before) {
      this.broadcastLobbyState();
    }
  }

  private broadcastLobbyState(): void {
    this.events.onLobbyChange?.(this.members, this.monsterCount);
    this.send({
      type: 'lobby:state',
      roomCode: this.roomCode,
      members: this.members,
      monsterCount: this.monsterCount,
    });
  }

  private handleIncoming(msg: NetMessage, fromTransportPeerId: string): void {
    if (msg.type === 'lobby:join') {
      if (this.isHost) {
        this.upsertMember(msg.member);
        this.broadcastLobbyState();
      }
      return;
    }

    if (msg.type === 'lobby:ready') {
      if (this.isHost) {
        this.members = this.members.map((m) =>
          m.peerId === msg.peerId ? { ...m, ready: msg.ready } : m
        );
        this.broadcastLobbyState();
      }
      return;
    }

    if (msg.type === 'lobby:state') {
      if (!this.isHost) {
        this.members = msg.members;
        this.monsterCount = msg.monsterCount;
        this.setStatus('connected', `Connected to room ${msg.roomCode}`);
        this.events.onLobbyChange?.(this.members, this.monsterCount);
      }
      return;
    }

    if (msg.type === 'match:start') {
      if (!this.isHost) {
        this.members = msg.members;
        this.monsterCount = msg.monsterCount;
        this.events.onMatchStart?.(msg);
      }
      return;
    }

    // Host relays gameplay messages from any guest to all other guests via PeerJS
    if (this.isHost) {
      for (const [cid, conn] of this.guestConns.entries()) {
        if (cid !== fromTransportPeerId) {
          this.sendDirect(conn, msg);
        }
      }
    }

    this.events.onMessage?.(msg);
  }

  public cleanupConnections(): void {
    for (const conn of this.guestConns.values()) {
      try {
        conn.close();
      } catch {
        // ignore
      }
    }
    this.guestConns.clear();
    if (this.hostConn) {
      try {
        this.hostConn.close();
      } catch {
        // ignore
      }
      this.hostConn = null;
    }
    if (this.peer) {
      try {
        this.peer.destroy();
      } catch {
        // ignore
      }
      this.peer = null;
    }
    if (this.bc) {
      this.bc.close();
      this.bc = null;
    }
  }

  public destroy(): void {
    this.destroyed = true;
    this.cleanupConnections();
  }
}

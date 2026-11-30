import { useState } from 'react';
import { formatCharacterSubtitle } from '../game/characterConfig';
import {
  generateRoomCode,
  normalizeRoomCode,
  type MultiplayerStatus,
} from '../game/multiplayer';
import type { CharacterProfile, LobbyMember } from '../game/types';

interface LobbyModalProps {
  character: CharacterProfile;
  roomCode: string;
  isHost: boolean;
  inRoom: boolean;
  status: MultiplayerStatus;
  statusDetail: string;
  members: LobbyMember[];
  monsterCount: number;
  localPeerId: string;
  onHostRoom: (code: string) => void;
  onJoinRoom: (code: string) => void;
  onLeaveRoom: () => void;
  onToggleReady: () => void;
  onSetMonsterCount: (count: number) => void;
  onStartMatch: () => void;
  onEditCharacter: () => void;
  onClose: () => void;
}

export function LobbyModal({
  character,
  roomCode,
  isHost,
  inRoom,
  status,
  statusDetail,
  members,
  monsterCount,
  localPeerId,
  onHostRoom,
  onJoinRoom,
  onLeaveRoom,
  onToggleReady,
  onSetMonsterCount,
  onStartMatch,
  onEditCharacter,
  onClose,
}: LobbyModalProps) {
  const [hostCodeInput, setHostCodeInput] = useState<string>(() =>
    roomCode ? normalizeRoomCode(roomCode) : generateRoomCode()
  );
  const [joinCodeInput, setJoinCodeInput] = useState<string>(() =>
    roomCode ? normalizeRoomCode(roomCode) : ''
  );
  const [copied, setCopied] = useState(false);

  const localMember = members.find((m) => m.peerId === localPeerId);
  const inviteUrl =
    typeof window !== 'undefined' && roomCode
      ? `${window.location.origin}${window.location.pathname}?room=${encodeURIComponent(roomCode)}`
      : '';

  const handleCopyInvite = async () => {
    if (!inviteUrl || typeof navigator === 'undefined' || !navigator.clipboard) return;
    try {
      await navigator.clipboard.writeText(inviteUrl);
      setCopied(true);
      setTimeout(() => setCopied(false), 1800);
    } catch {
      // Ignore clipboard permission errors
    }
  };

  return (
    <div
      className="fixed inset-0 z-40 flex items-center justify-center p-3 sm:p-5 bg-[#241c16]/55"
      role="dialog"
      aria-modal="true"
      aria-labelledby="lobby-heading"
    >
      <div className="ink-card w-full max-w-2xl max-h-[92vh] flex flex-col overflow-hidden">
        {/* Header */}
        <div className="flex items-center justify-between gap-4 px-5 py-3.5 border-b-2 border-[#2b2119]/20">
          <div>
            <h2
              id="lobby-heading"
              className="font-display text-2xl font-bold text-[#241c16] leading-tight"
            >
              Friend Lobby
            </h2>
            <p className="text-xs text-[#615346] mt-0.5">
              Random-spawn dungeon battle via peer-to-peer WebRTC (works on static Netlify hosting)
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close Friend Lobby"
            className="ink-button-secondary px-3.5 py-1.5 text-xs font-semibold cursor-pointer"
          >
            Close
          </button>
        </div>

        <div className="overflow-y-auto p-5 space-y-4">
          {/* Active Hero Summary */}
          <div className="flex flex-wrap items-center justify-between gap-3 p-3.5 rounded-md border border-[#2b2119]/25 bg-[#f5ecda]">
            <div>
              <div className="text-[11px] font-semibold uppercase tracking-wide text-[#615346]">
                Your Adventurer
              </div>
              <div className="text-sm font-bold text-[#241c16]">
                {character.name} ·{' '}
                <span className="font-medium text-[#4f4237]">
                  {formatCharacterSubtitle(character)}
                </span>
              </div>
            </div>
            <button
              type="button"
              onClick={onEditCharacter}
              className="ink-button-secondary px-3 py-1.5 text-xs font-semibold cursor-pointer"
            >
              Edit Character
            </button>
          </div>

          {!inRoom ? (
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              {/* Host New Room */}
              <div className="p-4 rounded-md border border-[#2b2119]/25 bg-[#f8f2e4] flex flex-col justify-between gap-3">
                <div>
                  <h3 className="font-display text-lg font-bold text-[#241c16] mb-1">
                    Host a Room
                  </h3>
                  <p className="text-xs text-[#4f4237] mb-3">
                    Create a private lobby code and share it with friends so everyone spawns in random chambers.
                  </p>
                  <label
                    htmlFor="host-room-code"
                    className="block text-[11px] font-semibold text-[#4f4237] mb-1"
                  >
                    Room Code
                  </label>
                  <div className="flex gap-2">
                    <input
                      id="host-room-code"
                      type="text"
                      value={hostCodeInput}
                      onChange={(e) => setHostCodeInput(normalizeRoomCode(e.target.value))}
                      maxLength={8}
                      placeholder="INK482"
                      className="w-full px-3 py-1.5 bg-[#fbf6eb] border-2 border-[#2b2119]/45 rounded-sm text-sm font-mono-num font-bold text-[#241c16] focus:outline-none focus:border-[#a83c2b]"
                    />
                    <button
                      type="button"
                      onClick={() => setHostCodeInput(generateRoomCode())}
                      className="ink-button-secondary px-2.5 py-1.5 text-xs font-semibold shrink-0 cursor-pointer"
                    >
                      New
                    </button>
                  </div>
                </div>
                <button
                  type="button"
                  data-testid="host-lobby-btn"
                  onClick={() => onHostRoom(hostCodeInput)}
                  className="ink-button-primary w-full py-2 px-4 text-sm font-semibold cursor-pointer"
                >
                  Host Lobby
                </button>
              </div>

              {/* Join Friend's Room */}
              <div className="p-4 rounded-md border border-[#2b2119]/25 bg-[#f8f2e4] flex flex-col justify-between gap-3">
                <div>
                  <h3 className="font-display text-lg font-bold text-[#241c16] mb-1">
                    Join Friend&apos;s Room
                  </h3>
                  <p className="text-xs text-[#4f4237] mb-3">
                    Enter the room code your friend shared or open their invite URL.
                  </p>
                  <label
                    htmlFor="join-room-code"
                    className="block text-[11px] font-semibold text-[#4f4237] mb-1"
                  >
                    Friend&apos;s Room Code
                  </label>
                  <input
                    id="join-room-code"
                    type="text"
                    value={joinCodeInput}
                    onChange={(e) => setJoinCodeInput(normalizeRoomCode(e.target.value))}
                    maxLength={8}
                    placeholder="e.g. INK7Q2P"
                    className="w-full px-3 py-1.5 bg-[#fbf6eb] border-2 border-[#2b2119]/45 rounded-sm text-sm font-mono-num font-bold text-[#241c16] focus:outline-none focus:border-[#a83c2b]"
                  />
                </div>
                <button
                  type="button"
                  data-testid="join-lobby-btn"
                  disabled={!joinCodeInput.trim()}
                  onClick={() => onJoinRoom(joinCodeInput)}
                  className="ink-button-secondary w-full py-2 px-4 text-sm font-semibold cursor-pointer disabled:opacity-50"
                >
                  Join Lobby
                </button>
              </div>
            </div>
          ) : (
            <div className="space-y-4">
              {/* Room Banner & Invite Copy */}
              <div className="p-4 rounded-md border-2 border-[#2b2119]/30 bg-[#f4e8d1] flex flex-wrap items-center justify-between gap-3">
                <div>
                  <div className="text-[11px] font-semibold uppercase tracking-wide text-[#615346]">
                    Active Room Code
                  </div>
                  <div className="flex items-center gap-2.5 mt-0.5">
                    <span
                      className="font-mono-num text-2xl font-bold tracking-wider text-[#a83c2b]"
                      data-testid="active-room-code"
                    >
                      {roomCode}
                    </span>
                    <span className="text-xs font-medium text-[#4f4237]">
                      · {statusDetail || (status === 'connected' ? 'Connected' : 'Connecting…')}
                    </span>
                  </div>
                </div>
                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    onClick={handleCopyInvite}
                    className="ink-button-secondary px-3 py-1.5 text-xs font-semibold cursor-pointer"
                  >
                    {copied ? 'Link Copied!' : 'Copy Invite Link'}
                  </button>
                  <button
                    type="button"
                    onClick={onLeaveRoom}
                    className="ink-button-secondary px-3 py-1.5 text-xs font-semibold text-[#a83c2b] cursor-pointer"
                  >
                    Leave
                  </button>
                </div>
              </div>

              {/* Connected Adventurers Roster */}
              <div>
                <div className="flex items-center justify-between mb-2">
                  <h3 className="text-xs font-bold uppercase tracking-wider text-[#4f4237]">
                    Adventurers in Lobby ({members.length})
                  </h3>
                  <span className="text-[11px] text-[#615346]">
                    Random room spawns on start
                  </span>
                </div>
                <div className="space-y-2" data-testid="lobby-roster">
                  {members.map((m) => (
                    <div
                      key={m.peerId}
                      className="flex items-center justify-between gap-3 px-3.5 py-2.5 rounded-md border border-[#2b2119]/20 bg-[#f8f2e4]"
                    >
                      <div>
                        <div className="text-sm font-bold text-[#241c16]">
                          {m.name}{' '}
                          {m.peerId === localPeerId && (
                            <span className="text-xs font-semibold text-[#615346]">(You)</span>
                          )}
                        </div>
                        <div className="text-xs text-[#4f4237]">
                          {formatCharacterSubtitle({
                            name: m.name,
                            race: m.race,
                            characterClass: m.characterClass,
                            loadoutId: m.loadoutId,
                          })}
                        </div>
                      </div>
                      <div className="text-xs font-semibold">
                        {m.isHost ? (
                          <span className="text-[#a83c2b]">Host</span>
                        ) : m.ready ? (
                          <span className="text-[#4e7342]">Ready</span>
                        ) : (
                          <span className="text-[#615346]">Waiting</span>
                        )}
                      </div>
                    </div>
                  ))}
                </div>
              </div>

              {/* Host Match Settings */}
              {isHost && (
                <div className="p-3.5 rounded-md border border-[#2b2119]/20 bg-[#f8f2e4] flex flex-wrap items-center justify-between gap-3">
                  <div>
                    <div className="text-xs font-bold text-[#241c16]">
                      Dungeon Monsters
                    </div>
                    <div className="text-[11px] text-[#615346]">
                      Optional monsters roaming alongside player rivals
                    </div>
                  </div>
                  <div className="flex items-center gap-1.5">
                    {[
                      { count: 0, label: '0 (PvP Only)' },
                      { count: 4, label: '4 Roaming' },
                      { count: 6, label: '6 Swarm' },
                    ].map((opt) => (
                      <button
                        key={opt.count}
                        type="button"
                        onClick={() => onSetMonsterCount(opt.count)}
                        className={`px-2.5 py-1 text-xs font-semibold rounded-sm border cursor-pointer ${
                          monsterCount === opt.count
                            ? 'bg-[#241c16] text-[#fbf6eb] border-[#241c16]'
                            : 'bg-[#fbf6eb] text-[#241c16] border-[#2b2119]/30 hover:bg-[#f0e4cd]'
                        }`}
                      >
                        {opt.label}
                      </button>
                    ))}
                  </div>
                </div>
              )}
            </div>
          )}
        </div>

        {/* Footer */}
        <div className="flex items-center justify-between gap-3 px-5 py-3.5 border-t-2 border-[#2b2119]/20 bg-[#f5ecda]">
          <span className="text-xs text-[#615346]">
            {inRoom
              ? isHost
                ? 'Start whenever your friends have joined.'
                : 'Waiting for host to launch the dungeon…'
              : 'Open another tab or share your link to test multiplayer.'}
          </span>
          {inRoom ? (
            isHost ? (
              <button
                type="button"
                data-testid="start-multiplayer-btn"
                onClick={onStartMatch}
                className="ink-button-primary px-5 py-2 text-sm font-semibold cursor-pointer"
              >
                Start Match ({members.length} {members.length === 1 ? 'Player' : 'Players'})
              </button>
            ) : (
              <button
                type="button"
                onClick={onToggleReady}
                className="ink-button-primary px-5 py-2 text-sm font-semibold cursor-pointer"
              >
                {localMember?.ready ? 'Unready' : 'Ready Up'}
              </button>
            )
          ) : (
            <button
              type="button"
              onClick={onClose}
              className="ink-button-secondary px-4 py-2 text-sm font-semibold cursor-pointer"
            >
              Back
            </button>
          )}
        </div>
      </div>
    </div>
  );
}

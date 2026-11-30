import type { GamePhase } from '../game/types';

export interface RunOutcome {
  outcome: 'victory' | 'defeat';
  roomsDiscovered: number;
  totalRooms: number;
  itemsCollected: number;
  kills: number;
  totalEnemies: number;
  damageDealt: number;
  elapsedSeconds: number;
  isMultiplayer?: boolean;
  killedBy?: string;
}

interface OutcomeModalProps {
  result: RunOutcome;
  characterName: string;
  characterSubtitle: string;
  onPlayAgain: () => void;
  onReturnLobby?: () => void;
  onChangeCharacter: () => void;
  onReturnTitle: () => void;
  phase?: GamePhase;
}

function formatDuration(totalSeconds: number): string {
  const secs = Math.max(0, Math.round(totalSeconds));
  const m = Math.floor(secs / 60);
  const s = secs % 60;
  return `${m}:${s.toString().padStart(2, '0')}`;
}

export function OutcomeModal({
  result,
  characterName,
  characterSubtitle,
  onPlayAgain,
  onReturnLobby,
  onChangeCharacter,
  onReturnTitle,
}: OutcomeModalProps) {
  const isVictory = result.outcome === 'victory';

  return (
    <div
      className="fixed inset-0 z-30 flex items-center justify-center p-4 bg-[#241c16]/55"
      role="dialog"
      aria-modal="true"
      aria-labelledby="outcome-title"
    >
      <div className="ink-card w-full max-w-md p-6 sm:p-7">
        <div className="mb-4">
          <div
            className={`text-xs font-bold uppercase tracking-wider mb-1 ${
              isVictory ? 'text-[#4e7342]' : 'text-[#a83c2b]'
            }`}
          >
            {result.isMultiplayer
              ? isVictory
                ? 'Last Adventurer Standing'
                : result.killedBy
                ? `Fallen to ${result.killedBy}`
                : 'Fallen in the Mist'
              : isVictory
              ? 'Dungeon Cleared'
              : 'Fallen in the Mist'}
          </div>
          <h2
            id="outcome-title"
            className="font-display text-3xl font-bold text-[#241c16] leading-tight"
          >
            {result.isMultiplayer && isVictory
              ? 'Arena Champion!'
              : isVictory
              ? 'Dungeon Victory!'
              : 'Defeated'}
          </h2>
          <p className="text-sm text-[#615346] mt-1">
            {characterName} · {characterSubtitle}
          </p>
        </div>

        <div className="border-2 border-[#2b2119]/25 rounded-md bg-[#f5ecda] p-4 grid grid-cols-2 gap-3 mb-6">
          <div>
            <div className="text-[11px] font-semibold text-[#615346]">Rooms Explored</div>
            <div className="font-mono-num text-lg font-bold text-[#241c16]">
              {result.roomsDiscovered} / {result.totalRooms}
            </div>
          </div>
          <div>
            <div className="text-[11px] font-semibold text-[#615346]">Foes Defeated</div>
            <div className="font-mono-num text-lg font-bold text-[#241c16]">
              {result.kills} / {result.totalEnemies}
            </div>
          </div>
          <div>
            <div className="text-[11px] font-semibold text-[#615346]">Items Looted</div>
            <div className="font-mono-num text-lg font-bold text-[#241c16]">
              {result.itemsCollected}
            </div>
          </div>
          <div>
            <div className="text-[11px] font-semibold text-[#615346]">Time · Damage</div>
            <div className="font-mono-num text-base font-bold text-[#241c16]">
              {formatDuration(result.elapsedSeconds)} · {Math.round(result.damageDealt)}
            </div>
          </div>
        </div>

        <div className="flex flex-col gap-2.5">
          {result.isMultiplayer && onReturnLobby ? (
            <button
              type="button"
              data-start="true"
              onClick={(e) => {
                e.currentTarget.blur();
                onReturnLobby();
              }}
              className="ink-button-primary w-full py-2.5 px-4 text-sm font-semibold cursor-pointer"
            >
              Return to Friend Lobby
            </button>
          ) : (
            <button
              type="button"
              data-start="true"
              onClick={(e) => {
                e.currentTarget.blur();
                onPlayAgain();
              }}
              className="ink-button-primary w-full py-2.5 px-4 text-sm font-semibold cursor-pointer"
            >
              Play Again
            </button>
          )}

          <button
            type="button"
            onClick={(e) => {
              e.currentTarget.blur();
              onChangeCharacter();
            }}
            className="ink-button-secondary w-full py-2.5 px-4 text-sm font-semibold cursor-pointer"
          >
            Change Character
          </button>

          <button
            type="button"
            onClick={(e) => {
              e.currentTarget.blur();
              onReturnTitle();
            }}
            className="ink-button-secondary w-full py-2.5 px-4 text-sm font-semibold cursor-pointer"
          >
            Return to Title
          </button>
        </div>
      </div>
    </div>
  );
}

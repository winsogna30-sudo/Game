import type { HudSnapshot } from '../game/types';

interface PauseModalProps {
  hud: HudSnapshot;
  onResume: () => void;
  onRestart: () => void;
  onOpenCreator: () => void;
  onOpenPlan: () => void;
  onReturnTitle: () => void;
}

export function PauseModal({
  hud,
  onResume,
  onRestart,
  onOpenCreator,
  onOpenPlan,
  onReturnTitle,
}: PauseModalProps) {
  return (
    <div
      className="fixed inset-0 z-30 flex items-center justify-center p-4 bg-[#241c16]/45"
      role="dialog"
      aria-modal="true"
      aria-labelledby="pause-title"
    >
      <div className="ink-card w-full max-w-sm p-6 sm:p-7">
        <h2
          id="pause-title"
          className="font-display text-2xl font-bold text-[#241c16] mb-1"
        >
          Dungeon Paused
        </h2>
        <p className="text-sm text-[#615346] mb-5">
          {hud.name} · {hud.race} {hud.characterClass} · {hud.currentRoomName}
        </p>

        <div className="flex flex-col gap-2.5">
          <button
            type="button"
            onClick={(e) => {
              e.currentTarget.blur();
              onResume();
            }}
            className="ink-button-primary w-full py-2.5 px-4 text-sm font-semibold cursor-pointer"
          >
            Resume Dungeon
          </button>

          <button
            type="button"
            onClick={(e) => {
              e.currentTarget.blur();
              onRestart();
            }}
            className="ink-button-secondary w-full py-2.5 px-4 text-sm font-semibold cursor-pointer"
          >
            New Dungeon Run
          </button>

          <button
            type="button"
            onClick={(e) => {
              e.currentTarget.blur();
              onOpenCreator();
            }}
            className="ink-button-secondary w-full py-2.5 px-4 text-sm font-semibold cursor-pointer"
          >
            Change Character
          </button>

          <button
            type="button"
            onClick={(e) => {
              e.currentTarget.blur();
              onOpenPlan();
            }}
            className="ink-button-secondary w-full py-2.5 px-4 text-sm font-semibold cursor-pointer"
          >
            View Game Plan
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

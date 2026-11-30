import { formatCharacterSubtitle } from '../game/characterConfig';
import type { CharacterProfile } from '../game/types';

interface TitleScreenProps {
  character: CharacterProfile;
  onStart: () => void;
  onOpenLobby: () => void;
  onOpenCreator: () => void;
  onOpenPlan: () => void;
}

export function TitleScreen({
  character,
  onStart,
  onOpenLobby,
  onOpenCreator,
  onOpenPlan,
}: TitleScreenProps) {
  return (
    <div className="fixed inset-0 z-20 flex flex-col justify-between p-6 sm:p-10 pointer-events-none">
      {/* Asymmetric left-third editorial lockup leaving the central courtyard tour clear */}
      <div className="my-auto max-w-md pointer-events-auto ink-card p-7 sm:p-8">
        <div className="flex items-center gap-3 mb-4">
          <svg
            viewBox="0 0 48 48"
            className="w-11 h-11 shrink-0"
            aria-hidden="true"
          >
            <path
              d="M24 4 L40 12 L38 29 C37 37 24 44 24 44 C24 44 11 37 10 29 L8 12 Z"
              fill="#e9dcc3"
              stroke="#241c16"
              strokeWidth="2.4"
              strokeLinejoin="round"
            />
            <path
              d="M24 11 L24 35 M18 27 L30 27"
              stroke="#a83c2b"
              strokeWidth="2.8"
              strokeLinecap="round"
            />
            <path
              d="M20 15 L24 10 L28 15"
              fill="none"
              stroke="#241c16"
              strokeWidth="2.2"
              strokeLinecap="round"
              strokeLinejoin="round"
            />
          </svg>
          <div>
            <h1 className="font-display text-3xl sm:text-4xl font-bold tracking-tight text-[#241c16] leading-none">
              Inkbound Arena
            </h1>
          </div>
        </div>

        <p className="text-[15px] leading-relaxed text-[#4f4237] mb-3">
          Spawn in a random chamber across a sprawling 9-room dungeon, claim rare
          weapons or shadowveil relics, and outlast friends in the shrinking mist.
        </p>

        <div className="text-xs font-medium text-[#615346] mb-6">
          Active Hero ·{' '}
          <span className="font-semibold text-[#241c16]">
            {character.name}
          </span>{' '}
          · {formatCharacterSubtitle(character)}
        </div>

        <div className="flex flex-wrap items-center gap-2.5">
          <button
            type="button"
            data-start="true"
            onClick={(e) => {
              e.currentTarget.blur();
              onStart();
            }}
            className="ink-button-primary px-5 py-2.5 text-sm font-semibold whitespace-nowrap shrink-0 cursor-pointer focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#241c16]"
          >
            Enter Solo Arena
          </button>

          <button
            type="button"
            data-testid="open-lobby-btn"
            onClick={(e) => {
              e.currentTarget.blur();
              onOpenLobby();
            }}
            className="ink-button-secondary px-4 py-2.5 text-sm font-semibold whitespace-nowrap shrink-0 cursor-pointer focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#241c16]"
          >
            Multiplayer Lobby
          </button>

          <button
            type="button"
            onClick={(e) => {
              e.currentTarget.blur();
              onOpenCreator();
            }}
            className="ink-button-secondary px-4 py-2.5 text-sm font-semibold whitespace-nowrap shrink-0 cursor-pointer focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#241c16]"
          >
            Create Character
          </button>

          <button
            type="button"
            onClick={(e) => {
              e.currentTarget.blur();
              onOpenPlan();
            }}
            className="ink-button-secondary px-4 py-2.5 text-sm font-semibold whitespace-nowrap shrink-0 cursor-pointer focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#241c16]"
          >
            View Game Plan
          </button>
        </div>
      </div>

      {/* Single flat, borderless control hint in bottom safe margin */}
      <div className="text-center text-xs sm:text-sm font-medium text-[#3b2f24] tracking-wide">
        Hold Click Move · Cursor Aim · 1-3 Attacks &amp; Spells · Space Dash · Esc Pause
      </div>
    </div>
  );
}

import { useEffect, useRef, useState } from 'react';
import {
  CLASS_OPTIONS,
  computeCharacterStats,
  getClassOption,
  getDefaultLoadoutForClass,
  getLoadoutOption,
  getLoadoutsForClass,
  getRaceOption,
  RACE_OPTIONS,
  sanitizeCharacterName,
} from '../game/characterConfig';
import { HandDrawnIsoRenderer } from '../game/handDrawnRenderer';
import type { CharacterProfile, ClassId, LoadoutId, RaceId } from '../game/types';

interface CharacterCreatorModalProps {
  initialProfile: CharacterProfile;
  onSaveAndEnter: (profile: CharacterProfile) => void;
  onClose: () => void;
}

export function CharacterCreatorModal({
  initialProfile,
  onSaveAndEnter,
  onClose,
}: CharacterCreatorModalProps) {
  const [name, setName] = useState(initialProfile.name);
  const [race, setRace] = useState<RaceId>(initialProfile.race);
  const [characterClass, setCharacterClass] = useState<ClassId>(
    initialProfile.characterClass
  );
  const [loadoutId, setLoadoutId] = useState<LoadoutId>(
    initialProfile.loadoutId ?? getDefaultLoadoutForClass(initialProfile.characterClass)
  );
  const [nameError, setNameError] = useState<string | null>(null);
  const previewCanvasRef = useRef<HTMLCanvasElement | null>(null);

  const stats = computeCharacterStats(race, characterClass);
  const raceOption = getRaceOption(race);
  const classOption = getClassOption(characterClass);
  const availableLoadouts = getLoadoutsForClass(characterClass);
  const loadoutOption = getLoadoutOption(characterClass, loadoutId);

  // Hand-drawn isometric preview rendered cleanly on race/class/loadout selection
  useEffect(() => {
    const canvas = previewCanvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    const renderer = new HandDrawnIsoRenderer();
    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    const size = 180;
    if (canvas.width !== size * dpr) {
      canvas.width = size * dpr;
      canvas.height = size * dpr;
    }
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);

    // Warm parchment card backdrop
    ctx.fillStyle = '#efe5d0';
    ctx.fillRect(0, 0, size, size);

    // Hand-inked dais diamond beneath preview hero
    ctx.fillStyle = '#e3d5ba';
    ctx.strokeStyle = '#3b2f24';
    ctx.lineWidth = 1.4;
    ctx.beginPath();
    ctx.moveTo(90, 118);
    ctx.lineTo(154, 144);
    ctx.lineTo(90, 170);
    ctx.lineTo(26, 144);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();

    renderer.drawHeroAtScreen(
      ctx,
      90,
      142,
      {
        race,
        characterClass,
        loadoutId: loadoutOption.id,
        vx: 0,
        vy: 0,
        facingX: 0.9,
        facingY: 0.4,
        walkDistance: 0,
        squashX: 1,
        squashY: 1,
      },
      0.5,
      1.75
    );
  }, [race, characterClass, loadoutOption.id]);

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const cleaned = sanitizeCharacterName(name);
    if (!cleaned) {
      setNameError('Enter a name for your adventurer before entering the arena.');
      return;
    }
    onSaveAndEnter({
      name: cleaned,
      race,
      characterClass,
      loadoutId: loadoutOption.id,
    });
  };

  return (
    <div
      className="fixed inset-0 z-40 flex items-center justify-center p-4 sm:p-6 bg-[#241c16]/55"
      role="dialog"
      aria-modal="true"
      aria-labelledby="creator-heading"
    >
      <form
        onSubmit={handleSubmit}
        className="ink-card w-full max-w-4xl max-h-[92vh] flex flex-col overflow-hidden"
      >
        {/* Header */}
        <div className="flex items-center justify-between gap-4 px-6 py-4 border-b-2 border-[#2b2119]/20">
          <div>
            <h2
              id="creator-heading"
              className="font-display text-2xl font-bold text-[#241c16] leading-tight"
            >
              Character Sheet
            </h2>
            <p className="text-xs sm:text-sm text-[#615346] mt-0.5">
              Choose your race and class before stepping onto the courtyard stones
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Cancel Character Creation"
            className="ink-button-secondary px-4 py-2 text-xs sm:text-sm font-semibold whitespace-nowrap shrink-0 cursor-pointer"
          >
            Cancel
          </button>
        </div>

        {/* Body */}
        <div className="overflow-y-auto p-5 grid grid-cols-1 md:grid-cols-[232px_1fr] gap-5">
          {/* Left Column: Live Sketchbook Portrait, Name & Stats */}
          <div className="flex flex-col gap-3">
            <div className="border-2 border-[#2b2119] rounded-md bg-[#efe5d0] p-2 flex flex-col items-center">
              <canvas
                ref={previewCanvasRef}
                data-testid="creator-preview-canvas"
                className="w-[164px] h-[164px] block"
                aria-label={`${raceOption.label} ${classOption.label} hand-drawn preview`}
              />
              <div className="text-xs font-semibold text-[#4f4237] mt-1 text-center">
                {raceOption.label} · {classOption.label} · {loadoutOption.shortLabel}
              </div>
            </div>

            <div>
              <label
                htmlFor="hero-name-input"
                className="block text-xs font-semibold text-[#241c16] mb-1"
              >
                Adventurer Name
              </label>
              <input
                id="hero-name-input"
                type="text"
                maxLength={18}
                value={name}
                onChange={(e) => {
                  setName(e.target.value);
                  if (nameError) setNameError(null);
                }}
                placeholder="e.g. Vesper"
                className="w-full px-3 py-1.5 text-sm bg-[#fbf6eb] text-[#241c16] border-2 border-[#2b2119] rounded focus:outline-none focus:ring-2 focus:ring-[#a83c2b]"
              />
              {nameError && (
                <p className="mt-1 text-xs font-medium text-[#a83c2b]" role="alert">
                  {nameError}
                </p>
              )}
            </div>

            <div className="border border-[#2b2119]/25 rounded-md bg-[#f5ecda] p-2.5 space-y-1 text-xs">
              <div className="flex items-center justify-between">
                <span className="text-[#615346]">Hit Points</span>
                <span className="font-mono-num font-semibold text-[#241c16]">
                  {stats.maxHp} HP
                </span>
              </div>
              <div className="flex items-center justify-between">
                <span className="text-[#615346]">Stamina</span>
                <span className="font-mono-num font-semibold text-[#241c16]">
                  {stats.maxStamina}
                </span>
              </div>
              <div className="flex items-center justify-between">
                <span className="text-[#615346]">Mana</span>
                <span className="font-mono-num font-semibold text-[#241c16]">
                  {stats.maxMana > 0 ? `${stats.maxMana} MP` : '0 (No Spells)'}
                </span>
              </div>
              <div className="flex items-center justify-between">
                <span className="text-[#615346]">Move Speed</span>
                <span className="font-mono-num font-semibold text-[#241c16]">
                  {stats.moveSpeed.toFixed(2)}
                </span>
              </div>
              <div className="flex items-center justify-between">
                <span className="text-[#615346]">Dash Cooldown</span>
                <span className="font-mono-num font-semibold text-[#241c16]">
                  {stats.dashCooldown.toFixed(2)}s
                </span>
              </div>
            </div>
          </div>

          {/* Right Column: Race, Class & Weapon/Spellbook Pickers */}
          <div className="space-y-3">
            {/* Race Selection */}
            <fieldset>
              <legend className="font-display text-sm sm:text-base font-bold text-[#241c16] mb-1.5">
                1. Race
              </legend>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                {RACE_OPTIONS.map((opt) => {
                  const selected = opt.id === race;
                  return (
                    <button
                      key={opt.id}
                      type="button"
                      aria-pressed={selected}
                      onClick={() => setRace(opt.id)}
                      className={`text-left p-2 rounded-md border-2 transition-colors cursor-pointer ${
                        selected
                          ? 'bg-[#f4e4cb] border-[#a83c2b] shadow-[2px_2px_0px_#a83c2b]'
                          : 'bg-[#f8f2e4] border-[#2b2119]/25 hover:border-[#2b2119]/60'
                      }`}
                    >
                      <div className="flex items-baseline justify-between gap-2 mb-0.5">
                        <span className="font-display font-bold text-sm text-[#241c16]">
                          {opt.label}
                        </span>
                        <span className="text-[11px] font-semibold text-[#a83c2b]">
                          {selected ? 'Selected' : ''}
                        </span>
                      </div>
                      <p className="text-[11px] text-[#4f4237] leading-snug mb-0.5">
                        {opt.tagline}
                      </p>
                      <div className="text-[10px] font-medium text-[#615346]">
                        {opt.bonusSummary}
                      </div>
                    </button>
                  );
                })}
              </div>
            </fieldset>

            {/* Class Selection */}
            <fieldset>
              <legend className="font-display text-sm sm:text-base font-bold text-[#241c16] mb-1.5">
                2. Class
              </legend>
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-2">
                {CLASS_OPTIONS.map((opt) => {
                  const selected = opt.id === characterClass;
                  return (
                    <button
                      key={opt.id}
                      type="button"
                      aria-pressed={selected}
                      onClick={() => {
                        setCharacterClass(opt.id);
                        setLoadoutId(getDefaultLoadoutForClass(opt.id));
                      }}
                      className={`text-left p-2 rounded-md border-2 transition-colors cursor-pointer ${
                        selected
                          ? 'bg-[#f4e4cb] border-[#a83c2b] shadow-[2px_2px_0px_#a83c2b]'
                          : 'bg-[#f8f2e4] border-[#2b2119]/25 hover:border-[#2b2119]/60'
                      }`}
                    >
                      <div className="flex items-baseline justify-between gap-2 mb-0.5">
                        <span className="font-display font-bold text-sm text-[#241c16]">
                          {opt.label}
                        </span>
                        <span className="text-[11px] font-semibold text-[#a83c2b]">
                          {selected ? 'Selected' : ''}
                        </span>
                      </div>
                      <p className="text-[11px] text-[#4f4237] leading-snug mb-0.5">
                        {opt.tagline}
                      </p>
                      <div className="text-[10px] font-semibold text-[#a83c2b]">
                        {opt.spellProfileLabel}
                      </div>
                    </button>
                  );
                })}
              </div>
            </fieldset>

            {/* Weapon / Spellbook Loadout Selection */}
            <fieldset>
              <legend className="font-display text-sm sm:text-base font-bold text-[#241c16] mb-1.5">
                3. {characterClass === 'wizard' ? 'Spellbook' : characterClass === 'fighter' ? 'Weapon' : 'Weapon & Spells'}
              </legend>
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-2" data-testid="loadout-picker">
                {availableLoadouts.map((opt) => {
                  const selected = opt.id === loadoutOption.id;
                  return (
                    <button
                      key={opt.id}
                      type="button"
                      aria-pressed={selected}
                      onClick={() => setLoadoutId(opt.id)}
                      className={`text-left p-2 rounded-md border-2 transition-colors cursor-pointer ${
                        selected
                          ? 'bg-[#f4e4cb] border-[#a83c2b] shadow-[2px_2px_0px_#a83c2b]'
                          : 'bg-[#f8f2e4] border-[#2b2119]/25 hover:border-[#2b2119]/60'
                      }`}
                    >
                      <div className="flex items-baseline justify-between gap-2 mb-0.5">
                        <span className="font-display font-bold text-[13px] text-[#241c16]">
                          {opt.label}
                        </span>
                      </div>
                      <p className="text-[11px] text-[#4f4237] leading-snug mb-1">
                        {opt.summary}
                      </p>
                      <div className="text-[10px] font-medium text-[#615346] leading-snug">
                        {opt.abilities.map((a) => `${a.slot}:${a.name}`).join(' · ')}
                      </div>
                    </button>
                  );
                })}
              </div>
            </fieldset>
          </div>
        </div>

        {/* Footer */}
        <div className="flex items-center justify-end gap-3 px-6 py-3 border-t-2 border-[#2b2119]/20 bg-[#f5ecda]">
          <button
            type="button"
            onClick={onClose}
            className="ink-button-secondary px-5 py-2 text-sm font-semibold whitespace-nowrap shrink-0 cursor-pointer"
          >
            Cancel
          </button>
          <button
            type="submit"
            className="ink-button-primary px-6 py-2 text-sm font-semibold whitespace-nowrap shrink-0 cursor-pointer"
          >
            Save &amp; Enter Arena
          </button>
        </div>
      </form>
    </div>
  );
}

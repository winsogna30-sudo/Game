import { useEffect, useRef } from 'react';
import type { HudSnapshot } from '../game/types';

interface GameHudProps {
  hud: HudSnapshot;
  muted: boolean;
  onToggleMute: () => void;
  onOpenPlan: () => void;
  onPause: () => void;
  onTriggerAbility: (slot: 1 | 2 | 3) => void;
  onTriggerDash: () => void;
}

export function GameHud({
  hud,
  muted,
  onToggleMute,
  onOpenPlan,
  onPause,
  onTriggerAbility,
  onTriggerDash,
}: GameHudProps) {
  const minimapCanvasRef = useRef<HTMLCanvasElement | null>(null);

  const hpPct = Math.max(0, Math.min(100, (hud.hp / Math.max(1, hud.maxHp)) * 100));
  const stamPct = Math.max(
    0,
    Math.min(100, (hud.stamina / Math.max(1, hud.maxStamina)) * 100)
  );
  const manaPct =
    hud.maxMana > 0
      ? Math.max(0, Math.min(100, (hud.mana / hud.maxMana) * 100))
      : 0;

  useEffect(() => {
    const canvas = minimapCanvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    const pxSize = 96;
    const mm = hud.minimap;

    // Parchment fog-of-war backdrop
    ctx.fillStyle = '#d7c6a8';
    ctx.fillRect(0, 0, pxSize, pxSize);

    if (!mm) return;
    const cell = pxSize / mm.mapSize;

    for (let gy = 0; gy < mm.mapSize; gy++) {
      for (let gx = 0; gx < mm.mapSize; gx++) {
        if (!mm.exploredCells[gy]?.[gx]) continue;
        ctx.fillStyle = mm.walkableCells[gy]?.[gx] ? '#f5ecda' : '#6c5c4b';
        ctx.fillRect(gx * cell, gy * cell, Math.ceil(cell), Math.ceil(cell));
      }
    }

    // Chests in explored tiles
    for (const c of mm.chests) {
      ctx.fillStyle = c.opened ? '#8f7d68' : '#d98c2b';
      ctx.fillRect(c.wx * cell - 2, c.wy * cell - 2, 4, 4);
    }

    // Loot pickups in explored tiles
    for (const l of mm.loot) {
      ctx.fillStyle = '#3e6396';
      ctx.beginPath();
      ctx.arc(l.wx * cell, l.wy * cell, 2.2, 0, Math.PI * 2);
      ctx.fill();
    }

    // Discovered enemies
    for (const e of mm.enemies) {
      ctx.fillStyle = '#a83c2b';
      ctx.beginPath();
      ctx.arc(e.wx * cell, e.wy * cell, 2.3, 0, Math.PI * 2);
      ctx.fill();
    }

    // Nearby visible rival players
    if (mm.rivals) {
      for (const r of mm.rivals) {
        ctx.fillStyle = '#f2b646';
        ctx.strokeStyle = '#241c16';
        ctx.lineWidth = 1;
        ctx.beginPath();
        ctx.arc(r.wx * cell, r.wy * cell, 3.0, 0, Math.PI * 2);
        ctx.fill();
        ctx.stroke();
      }
    }

    // Shrinking safe zone ring
    ctx.save();
    ctx.strokeStyle = '#a83c2b';
    ctx.lineWidth = 1.4;
    ctx.setLineDash([3, 2]);
    ctx.beginPath();
    ctx.arc(
      mm.zoneCenterX * cell,
      mm.zoneCenterY * cell,
      mm.zoneRadius * cell,
      0,
      Math.PI * 2
    );
    ctx.stroke();
    ctx.restore();

    // Player marker + facing line
    const px = hud.tileX * cell;
    const py = hud.tileY * cell;
    const fLen = Math.hypot(hud.facingX, hud.facingY) || 1;
    ctx.strokeStyle = '#241c16';
    ctx.lineWidth = 1.8;
    ctx.beginPath();
    ctx.moveTo(px, py);
    ctx.lineTo(px + (hud.facingX / fLen) * 6, py + (hud.facingY / fLen) * 6);
    ctx.stroke();

    ctx.fillStyle = '#a83c2b';
    ctx.strokeStyle = '#241c16';
    ctx.lineWidth = 1.2;
    ctx.beginPath();
    ctx.arc(px, py, 3.2, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
  }, [hud]);

  const activeBuffs: string[] = [];
  if (hud.invisibilityTimer > 0) activeBuffs.push(`Invis ${hud.invisibilityTimer.toFixed(1)}s`);
  if (hud.hasteTimer > 0) activeBuffs.push(`Haste ${hud.hasteTimer.toFixed(1)}s`);
  if (hud.wardTimer > 0) activeBuffs.push(`Ward ${hud.wardTimer.toFixed(1)}s`);
  if (hud.damageBonusPct > 0) activeBuffs.push(`+${hud.damageBonusPct}% Dmg`);

  return (
    <div className="fixed inset-0 z-10 pointer-events-none flex flex-col justify-between p-4 sm:p-5">
      {/* Top Row: Left Hero Plaque, Center Zone Notice (only when outside), Right Utility Icons */}
      <div className="flex items-start justify-between gap-4">
        {/* Top-Left Hero Ink Plaque */}
        <div className="ink-card px-4 py-3 min-w-[254px] pointer-events-auto">
          <div className="flex items-baseline justify-between gap-3 mb-0.5">
            <span className="font-display text-lg font-bold text-[#241c16] leading-none">
              {hud.name}
            </span>
            <span className="text-xs font-medium text-[#615346] whitespace-nowrap">
              {hud.race} · {hud.characterClass}
            </span>
          </div>
          <div
            className="text-[11px] font-semibold text-[#7a5230] mb-2 truncate"
            data-testid="equipped-loadout"
          >
            Weapon: {hud.loadoutLabel}
          </div>

          {/* Health Bar */}
          <div className="mb-1.5">
            <div className="flex items-center justify-between text-[11px] font-semibold text-[#4f4237] mb-0.5">
              <span>HP</span>
              <span className="font-mono-num">
                {hud.hp} / {hud.maxHp}
              </span>
            </div>
            <div className="h-2.5 w-full bg-[#e4d7be] border-[1.5px] border-[#241c16] rounded-sm overflow-hidden">
              <div
                className="h-full bg-[#a83c2b] origin-left"
                style={{ transform: `scaleX(${hpPct / 100})` }}
              />
            </div>
          </div>

          {/* Stamina Bar */}
          <div className="mb-1.5">
            <div className="flex items-center justify-between text-[11px] font-semibold text-[#4f4237] mb-0.5">
              <span>Stamina</span>
              <span className="font-mono-num">
                {hud.stamina} / {hud.maxStamina}
              </span>
            </div>
            <div className="h-2 w-full bg-[#e4d7be] border-[1.5px] border-[#241c16] rounded-sm overflow-hidden">
              <div
                className="h-full bg-[#5a7d4c] origin-left"
                style={{ transform: `scaleX(${stamPct / 100})` }}
              />
            </div>
          </div>

          {/* Mana Bar (or explicit Martial No-Spells indicator for Fighter) */}
          {hud.maxMana > 0 ? (
            <div className="mb-2">
              <div className="flex items-center justify-between text-[11px] font-semibold text-[#4f4237] mb-0.5">
                <span>Mana</span>
                <span className="font-mono-num text-[#2c4e80]">
                  {hud.mana} / {hud.maxMana}
                </span>
              </div>
              <div className="h-2 w-full bg-[#e4d7be] border-[1.5px] border-[#241c16] rounded-sm overflow-hidden">
                <div
                  className="h-full bg-[#3e6396] origin-left"
                  style={{ transform: `scaleX(${manaPct / 100})` }}
                />
              </div>
            </div>
          ) : (
            <div
              className="flex items-center justify-between text-[11px] font-semibold text-[#615346] mb-2 pt-0.5"
              data-testid="no-mana-label"
            >
              <span>Mana</span>
              <span>None (No Spells)</span>
            </div>
          )}

          {/* Dungeon Encounter, Survivors, Loot & Shrinking Zone Readout */}
          <div className="flex items-center justify-between gap-2 pt-1.5 border-t border-[#241c16]/15 text-[11px] font-semibold text-[#241c16]">
            {hud.isMultiplayer ? (
              <span className="font-mono-num text-[#a83c2b]" data-testid="survivors-counter">
                {hud.alivePlayers} / {hud.totalPlayers} Alive · {hud.roomCode}
              </span>
            ) : (
              <span className="font-mono-num" data-testid="foes-counter">
                {hud.enemiesRemaining} / {hud.totalEnemies} Foes
              </span>
            )}
            <span className="font-mono-num text-[#4e7342]" data-testid="loot-counter">
              {hud.itemsCollected} Loot
            </span>
          </div>

          <div className="flex items-center justify-between gap-2 mt-1 text-[10px] font-semibold">
            <span
              className={hud.inHazardZone ? 'text-[#a83c2b] font-bold' : 'text-[#615346]'}
              data-testid="zone-status"
            >
              {hud.inHazardZone ? 'Outside Safe Zone!' : hud.zonePhaseLabel}
            </span>
            {activeBuffs.length > 0 && (
              <span
                className="text-[#2c4e80] font-mono-num truncate max-w-[140px]"
                data-testid="active-effects"
              >
                {activeBuffs.join(' · ')}
              </span>
            )}
          </div>
        </div>

        {/* Top-Right Compact Utility Controls */}
        <div className="flex items-center gap-2 pointer-events-auto">
          <button
            type="button"
            tabIndex={-1}
            aria-label={muted ? 'Unmute audio (M)' : 'Mute audio (M)'}
            title={muted ? 'Unmute (M)' : 'Mute (M)'}
            onClick={(e) => {
              e.currentTarget.blur();
              onToggleMute();
            }}
            className="ink-button-secondary w-10 h-10 flex items-center justify-center cursor-pointer"
          >
            <svg viewBox="0 0 24 24" className="w-5 h-5" fill="none" stroke="#241c16" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
              <polygon points="11 5 6 9 2 9 2 15 6 15 11 19 11 5" fill="#d9cbb1" />
              {muted ? (
                <>
                  <line x1="22" y1="9" x2="16" y2="15" stroke="#a83c2b" />
                  <line x1="16" y1="9" x2="22" y2="15" stroke="#a83c2b" />
                </>
              ) : (
                <>
                  <path d="M15.54 8.46a5 5 0 0 1 0 7.07" />
                  <path d="M19.07 4.93a10 10 0 0 1 0 14.14" />
                </>
              )}
            </svg>
          </button>

          <button
            type="button"
            tabIndex={-1}
            aria-label="Open Game Plan"
            title="Game Plan"
            onClick={(e) => {
              e.currentTarget.blur();
              onOpenPlan();
            }}
            className="ink-button-secondary w-10 h-10 flex items-center justify-center cursor-pointer"
          >
            <svg viewBox="0 0 24 24" className="w-5 h-5" fill="none" stroke="#241c16" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
              <path d="M4 6h16M4 12h10M4 18h14" />
            </svg>
          </button>

          <button
            type="button"
            tabIndex={-1}
            aria-label="Pause Game (P)"
            title="Pause (P / Esc)"
            onClick={(e) => {
              e.currentTarget.blur();
              onPause();
            }}
            className="ink-button-secondary w-10 h-10 flex items-center justify-center cursor-pointer"
          >
            <svg viewBox="0 0 24 24" className="w-5 h-5" fill="none" stroke="#241c16" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
              <rect x="6" y="5" width="4" height="14" rx="1" fill="#d9cbb1" />
              <rect x="14" y="5" width="4" height="14" rx="1" fill="#d9cbb1" />
            </svg>
          </button>
        </div>
      </div>

      {/* Bottom Row: Dungeon Minimap Left + 1/2/3 & Space Action Bar */}
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div className="ink-card p-2.5 flex items-center gap-3 pointer-events-auto">
          <canvas
            ref={minimapCanvasRef}
            width={96}
            height={96}
            data-testid="dungeon-minimap"
            className="w-20 h-20 sm:w-24 sm:h-24 border border-[#241c16] bg-[#d7c6a8] rounded-sm shrink-0"
            aria-label="Dungeon minimap showing explored rooms and shrinking safe zone"
          />

          <div className="text-xs text-[#4f4237] pr-1 hidden sm:block">
            <div className="font-semibold text-[#241c16] mb-0.5" data-testid="room-name">
              {hud.currentRoomName}
            </div>
            <div className="font-mono-num text-[11px]" data-testid="rooms-counter">
              Rooms {hud.roomsDiscovered} / {hud.totalRooms}
            </div>
            <div className="mt-1 text-[10px] text-[#615346]">
              Hold Click Move · Cursor Aim · 1-3 · Space Dash
            </div>
          </div>
        </div>

        {/* Bottom-Center / Right Action Hotbar: 1, 2, 3 & Space Dash */}
        <div
          className="flex items-stretch gap-2 pointer-events-auto mx-auto sm:mx-0"
          role="toolbar"
          aria-label="Combat abilities and dash"
        >
          {hud.abilities.map((ab, idx) => {
            const cd = hud.abilityCooldowns[idx] ?? 0;
            const canAffordMana = hud.mana >= ab.manaCost;
            const canAffordStam = hud.stamina >= ab.staminaCost;
            const ready = cd <= 0.02 && canAffordMana && canAffordStam;

            const costParts: string[] = [];
            if (ab.manaCost > 0) costParts.push(`${ab.manaCost} MP`);
            if (ab.staminaCost > 0) costParts.push(`${ab.staminaCost} ST`);
            const costLabel = costParts.length > 0 ? costParts.join(' · ') : 'Free';

            return (
              <button
                key={ab.id}
                type="button"
                tabIndex={-1}
                data-testid={`ability-slot-${ab.slot}`}
                onClick={(e) => {
                  e.currentTarget.blur();
                  onTriggerAbility(ab.slot);
                }}
                className={`relative ink-card px-3 py-2 min-w-[104px] sm:min-w-[118px] text-left transition-colors cursor-pointer ${
                  ready ? 'hover:bg-[#f4e8d1]' : 'opacity-70 bg-[#e8dcc5]'
                }`}
              >
                <div className="flex items-center justify-between gap-2 mb-0.5">
                  <span className="inline-flex items-center justify-center px-1.5 py-0.5 text-[11px] font-mono-num font-bold bg-[#241c16] text-[#fbf6eb] rounded-sm leading-none">
                    {ab.slot}
                  </span>
                  <span
                    className={`text-[10px] font-semibold font-mono-num ${
                      ab.manaCost > 0
                        ? canAffordMana
                          ? 'text-[#3e6396]'
                          : 'text-[#a83c2b]'
                        : ab.staminaCost > 0
                        ? canAffordStam
                          ? 'text-[#4e7342]'
                          : 'text-[#a83c2b]'
                        : 'text-[#615346]'
                    }`}
                  >
                    {cd > 0.02 ? `${cd.toFixed(1)}s` : costLabel}
                  </span>
                </div>
                <div className="text-xs font-bold text-[#241c16] leading-tight truncate">
                  {ab.name}
                </div>
                <div className="text-[10px] text-[#615346] leading-tight truncate">
                  {ab.roleClue}
                </div>
              </button>
            );
          })}

          <button
            type="button"
            tabIndex={-1}
            data-testid="dash-slot"
            onClick={(e) => {
              e.currentTarget.blur();
              onTriggerDash();
            }}
            className={`ink-card px-3 py-2 min-w-[90px] text-left transition-colors cursor-pointer ${
              hud.dashReady ? 'hover:bg-[#f4e8d1]' : 'opacity-70 bg-[#e8dcc5]'
            }`}
          >
            <div className="flex items-center justify-between gap-2 mb-0.5">
              <span className="inline-flex items-center justify-center px-1.5 py-0.5 text-[10px] font-mono-num font-bold bg-[#241c16] text-[#fbf6eb] rounded-sm leading-none">
                Space
              </span>
              <span className="text-[10px] font-semibold font-mono-num text-[#4e7342]">
                {hud.dashReady ? 'Ready' : 'CD'}
              </span>
            </div>
            <div className="text-xs font-bold text-[#241c16] leading-tight">Dash</div>
            <div className="text-[10px] text-[#615346] leading-tight">28 ST</div>
          </button>
        </div>
      </div>
    </div>
  );
}

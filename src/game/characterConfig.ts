import type {
  AbilityDefinition,
  CharacterProfile,
  CharacterStats,
  ClassId,
  LoadoutId,
  RaceId,
} from './types';

export interface RaceOption {
  id: RaceId;
  label: string;
  tagline: string;
  bonusSummary: string;
  hpBonus: number;
  speedBonus: number;
  staminaBonus: number;
  manaBonus: number;
  dashCooldownDelta: number;
  skinColor: string;
  accentColor: string;
}

export interface LoadoutOption {
  id: LoadoutId;
  classId: ClassId;
  label: string;
  shortLabel: string;
  summary: string;
  abilities: AbilityDefinition[];
}

export interface ClassOption {
  id: ClassId;
  label: string;
  tagline: string;
  gearSummary: string;
  spellProfileLabel: string;
  defaultLoadoutId: LoadoutId;
  baseHp: number;
  baseSpeed: number;
  baseStamina: number;
  baseMana: number;
  baseDashSpeed: number;
  baseDashCooldown: number;
  baseStaminaRegen: number;
  baseManaRegen: number;
  tunicColor: string;
  cloakColor: string;
  abilities: AbilityDefinition[];
}

export const RACE_OPTIONS: RaceOption[] = [
  {
    id: 'human',
    label: 'Human',
    tagline: 'Versatile and steady across every discipline.',
    bonusSummary: '+10 HP · +0.15 Speed · +10 Mana',
    hpBonus: 10,
    speedBonus: 0.15,
    staminaBonus: 10,
    manaBonus: 10,
    dashCooldownDelta: 0,
    skinColor: '#edd2b4',
    accentColor: '#3b2b20',
  },
  {
    id: 'elf',
    label: 'Elf',
    tagline: 'Light-footed duelist with keen woodland reflexes.',
    bonusSummary: '+0.55 Speed · +15 Stamina · +15 Mana',
    hpBonus: 0,
    speedBonus: 0.55,
    staminaBonus: 15,
    manaBonus: 15,
    dashCooldownDelta: -0.05,
    skinColor: '#f2dec6',
    accentColor: '#d9c48c',
  },
  {
    id: 'dwarf',
    label: 'Dwarf',
    tagline: 'Stout iron-hearted stalwart built to hold the line.',
    bonusSummary: '+35 HP · Iron Resilience',
    hpBonus: 35,
    speedBonus: -0.2,
    staminaBonus: 5,
    manaBonus: 0,
    dashCooldownDelta: 0.05,
    skinColor: '#e4be9c',
    accentColor: '#8d4c2c',
  },
  {
    id: 'tiefling',
    label: 'Tiefling',
    tagline: 'Horned arcane bloodline with rapid dash recovery.',
    bonusSummary: '-0.18s Dash CD · +20 Mana · +10 HP',
    hpBonus: 10,
    speedBonus: 0.25,
    staminaBonus: 10,
    manaBonus: 20,
    dashCooldownDelta: -0.18,
    skinColor: '#c97d76',
    accentColor: '#2c1e22',
  },
];

export const LOADOUT_OPTIONS: LoadoutOption[] = [
  // Fighter (Pure Martial Weapons — 0 Mana)
  {
    id: 'sword_shield',
    classId: 'fighter',
    label: 'Broadsword & Buckler',
    shortLabel: 'Sword & Shield',
    summary: 'Balanced steel cleave & shield bash',
    abilities: [
      {
        slot: 1,
        id: 'cleave',
        name: 'Cleave',
        kind: 'martial',
        roleClue: 'Wide Steel Arc',
        manaCost: 0,
        staminaCost: 0,
        cooldown: 0.42,
        damage: 28,
        range: 1.9,
      },
      {
        slot: 2,
        id: 'shield_bash',
        name: 'Shield Bash',
        kind: 'martial',
        roleClue: 'Knockback Strike',
        manaCost: 0,
        staminaCost: 18,
        cooldown: 2.2,
        damage: 22,
        range: 1.65,
      },
      {
        slot: 3,
        id: 'whirlwind',
        name: 'Whirlwind',
        kind: 'martial',
        roleClue: '360° Spin Sweep',
        manaCost: 0,
        staminaCost: 30,
        cooldown: 3.6,
        damage: 42,
        range: 2.2,
      },
    ],
  },
  {
    id: 'greataxe',
    classId: 'fighter',
    label: 'Iron Greataxe',
    shortLabel: 'Greataxe',
    summary: 'Heavy chopping blows & rending slows',
    abilities: [
      {
        slot: 1,
        id: 'heavy_chop',
        name: 'Heavy Chop',
        kind: 'martial',
        roleClue: 'Crushing Slash',
        manaCost: 0,
        staminaCost: 0,
        cooldown: 0.56,
        damage: 36,
        range: 2.0,
      },
      {
        slot: 2,
        id: 'rend_sweep',
        name: 'Rend Sweep',
        kind: 'martial',
        roleClue: 'Slowing Cleave',
        manaCost: 0,
        staminaCost: 20,
        cooldown: 2.4,
        damage: 28,
        range: 2.1,
      },
      {
        slot: 3,
        id: 'executioner_spin',
        name: 'Axe Cyclone',
        kind: 'martial',
        roleClue: 'Heavy 360° Swing',
        manaCost: 0,
        staminaCost: 32,
        cooldown: 3.8,
        damage: 50,
        range: 2.35,
      },
    ],
  },
  {
    id: 'halberd',
    classId: 'fighter',
    label: 'Steel Halberd',
    shortLabel: 'Halberd',
    summary: 'Long-reach polearm thrusts & sweeps',
    abilities: [
      {
        slot: 1,
        id: 'long_thrust',
        name: 'Long Thrust',
        kind: 'martial',
        roleClue: 'Long-Reach Stab',
        manaCost: 0,
        staminaCost: 0,
        cooldown: 0.44,
        damage: 26,
        range: 2.75,
      },
      {
        slot: 2,
        id: 'pole_sweep',
        name: 'Pole Sweep',
        kind: 'martial',
        roleClue: 'Wide Knockback',
        manaCost: 0,
        staminaCost: 18,
        cooldown: 2.3,
        damage: 30,
        range: 2.4,
      },
      {
        slot: 3,
        id: 'impale_lunge',
        name: 'Impale Lunge',
        kind: 'martial',
        roleClue: 'Piercing Strike',
        manaCost: 0,
        staminaCost: 28,
        cooldown: 3.3,
        damage: 46,
        range: 3.0,
      },
    ],
  },

  // Ranger (Hybrid Weapons & Woodland Spells)
  {
    id: 'longbow',
    classId: 'ranger',
    label: 'Yew Longbow & Briar',
    shortLabel: 'Longbow',
    summary: 'Swift arrows, briar slows & fan volley',
    abilities: [
      {
        slot: 1,
        id: 'oak_arrow',
        name: 'Oak Arrow',
        kind: 'martial',
        roleClue: 'Fast Bow Shot',
        manaCost: 0,
        staminaCost: 0,
        cooldown: 0.36,
        damage: 22,
        range: 9.5,
      },
      {
        slot: 2,
        id: 'briar_snare',
        name: 'Briar Bolt',
        kind: 'spell',
        roleClue: 'Slowing Spell',
        manaCost: 18,
        staminaCost: 0,
        cooldown: 2.0,
        damage: 26,
        range: 9.0,
      },
      {
        slot: 3,
        id: 'arrow_volley',
        name: 'Gale Volley',
        kind: 'spell',
        roleClue: '3-Arrow Fan',
        manaCost: 26,
        staminaCost: 12,
        cooldown: 3.2,
        damage: 20,
        range: 8.5,
      },
    ],
  },
  {
    id: 'crossbow',
    classId: 'ranger',
    label: 'Heavy Crossbow & Runes',
    shortLabel: 'Crossbow',
    summary: 'Piercing iron bolts & snare rune burst',
    abilities: [
      {
        slot: 1,
        id: 'iron_bolt',
        name: 'Iron Bolt',
        kind: 'martial',
        roleClue: 'Piercing Quarrel',
        manaCost: 0,
        staminaCost: 0,
        cooldown: 0.48,
        damage: 28,
        range: 10.0,
      },
      {
        slot: 2,
        id: 'snare_rune',
        name: 'Snare Rune',
        kind: 'spell',
        roleClue: '360° Thorn Trap',
        manaCost: 20,
        staminaCost: 0,
        cooldown: 2.4,
        damage: 24,
        range: 2.8,
      },
      {
        slot: 3,
        id: 'twin_quarrels',
        name: 'Twin Quarrels',
        kind: 'spell',
        roleClue: 'Heavy Knockback',
        manaCost: 24,
        staminaCost: 12,
        cooldown: 3.0,
        damage: 25,
        range: 9.0,
      },
    ],
  },
  {
    id: 'javelin',
    classId: 'ranger',
    label: 'War Javelins & Gale',
    shortLabel: 'Javelins',
    summary: 'Piercing spears & wind knockback',
    abilities: [
      {
        slot: 1,
        id: 'hurl_javelin',
        name: 'Hurl Javelin',
        kind: 'martial',
        roleClue: 'Piercing Spear',
        manaCost: 0,
        staminaCost: 0,
        cooldown: 0.44,
        damage: 27,
        range: 8.8,
      },
      {
        slot: 2,
        id: 'tempest_gust',
        name: 'Tempest Gust',
        kind: 'spell',
        roleClue: 'Wind Knockback',
        manaCost: 18,
        staminaCost: 0,
        cooldown: 2.2,
        damage: 22,
        range: 3.0,
      },
      {
        slot: 3,
        id: 'piercing_skewer',
        name: 'Skewer Fan',
        kind: 'spell',
        roleClue: '3-Spear Volley',
        manaCost: 28,
        staminaCost: 12,
        cooldown: 3.4,
        damage: 21,
        range: 8.8,
      },
    ],
  },

  // Wizard (Pure Arcane Spellbooks — 100% Mana Spells)
  {
    id: 'pyromancy',
    classId: 'wizard',
    label: 'Ember Tome',
    shortLabel: 'Pyromancy',
    summary: 'Solar bolts, fire nova & sun lance',
    abilities: [
      {
        slot: 1,
        id: 'inkbolt',
        name: 'Inkbolt',
        kind: 'spell',
        roleClue: 'Arcane Bolt',
        manaCost: 10,
        staminaCost: 0,
        cooldown: 0.38,
        damage: 24,
        range: 9.5,
      },
      {
        slot: 2,
        id: 'ember_ring',
        name: 'Ember Ring',
        kind: 'spell',
        roleClue: 'Knockback Nova',
        manaCost: 26,
        staminaCost: 0,
        cooldown: 2.6,
        damage: 34,
        range: 2.65,
      },
      {
        slot: 3,
        id: 'arcane_lance',
        name: 'Sun Lance',
        kind: 'spell',
        roleClue: 'Piercing Beam',
        manaCost: 36,
        staminaCost: 0,
        cooldown: 3.8,
        damage: 54,
        range: 11.5,
      },
    ],
  },
  {
    id: 'frostweave',
    classId: 'wizard',
    label: 'Rime Grimoire',
    shortLabel: 'Frostweave',
    summary: 'Chilling shards, glacial nova & ice lance',
    abilities: [
      {
        slot: 1,
        id: 'frost_shard',
        name: 'Frost Shard',
        kind: 'spell',
        roleClue: 'Chilling Bolt',
        manaCost: 10,
        staminaCost: 0,
        cooldown: 0.4,
        damage: 22,
        range: 9.5,
      },
      {
        slot: 2,
        id: 'glacial_nova',
        name: 'Glacial Nova',
        kind: 'spell',
        roleClue: 'Freezing Ring',
        manaCost: 26,
        staminaCost: 0,
        cooldown: 2.7,
        damage: 30,
        range: 3.1,
      },
      {
        slot: 3,
        id: 'ice_spear',
        name: 'Ice Spear',
        kind: 'spell',
        roleClue: 'Piercing Frost',
        manaCost: 34,
        staminaCost: 0,
        cooldown: 3.6,
        damage: 48,
        range: 11.0,
      },
    ],
  },
  {
    id: 'stormcaller',
    classId: 'wizard',
    label: 'Storm Codex',
    shortLabel: 'Stormcaller',
    summary: 'Rapid spark bolts, shockwave & storm fan',
    abilities: [
      {
        slot: 1,
        id: 'spark_arc',
        name: 'Spark Arc',
        kind: 'spell',
        roleClue: 'Rapid Bolt',
        manaCost: 9,
        staminaCost: 0,
        cooldown: 0.28,
        damage: 21,
        range: 10.0,
      },
      {
        slot: 2,
        id: 'thunderclap',
        name: 'Thunderclap',
        kind: 'spell',
        roleClue: 'Shock Knockback',
        manaCost: 25,
        staminaCost: 0,
        cooldown: 2.5,
        damage: 32,
        range: 2.85,
      },
      {
        slot: 3,
        id: 'storm_barrage',
        name: 'Storm Fan',
        kind: 'spell',
        roleClue: '3-Bolt Barrage',
        manaCost: 34,
        staminaCost: 0,
        cooldown: 3.5,
        damage: 23,
        range: 9.5,
      },
    ],
  },
];

export const CLASS_OPTIONS: ClassOption[] = [
  {
    id: 'fighter',
    label: 'Fighter',
    tagline: 'Pure martial vanguard with no spells—steel and stamina alone.',
    gearSummary: 'No Spells · Sword / Axe / Halberd',
    spellProfileLabel: 'Martial Only (No Spells)',
    defaultLoadoutId: 'sword_shield',
    baseHp: 120,
    baseSpeed: 4.25,
    baseStamina: 105,
    baseMana: 0,
    baseDashSpeed: 11.4,
    baseDashCooldown: 0.72,
    baseStaminaRegen: 25,
    baseManaRegen: 0,
    tunicColor: '#6d787d',
    cloakColor: '#a83c2b',
    abilities: LOADOUT_OPTIONS[0].abilities,
  },
  {
    id: 'ranger',
    label: 'Ranger',
    tagline: 'Swift skirmisher pairing ranged weapons with woodland spells.',
    gearSummary: 'Hybrid · Bow / Crossbow / Javelin',
    spellProfileLabel: 'Hybrid Weapons & Spells',
    defaultLoadoutId: 'longbow',
    baseHp: 95,
    baseSpeed: 4.7,
    baseStamina: 110,
    baseMana: 65,
    baseDashSpeed: 12.2,
    baseDashCooldown: 0.65,
    baseStaminaRegen: 26,
    baseManaRegen: 9,
    tunicColor: '#566b4c',
    cloakColor: '#3f5237',
    abilities: LOADOUT_OPTIONS[3].abilities,
  },
  {
    id: 'wizard',
    label: 'Wizard',
    tagline: 'Pure arcane caster whose every attack channels living Mana.',
    gearSummary: 'Spells Only · Ember / Frost / Storm',
    spellProfileLabel: 'Spells Only (Pure Caster)',
    defaultLoadoutId: 'pyromancy',
    baseHp: 85,
    baseSpeed: 4.35,
    baseStamina: 100,
    baseMana: 120,
    baseDashSpeed: 11.8,
    baseDashCooldown: 0.62,
    baseStaminaRegen: 24,
    baseManaRegen: 15,
    tunicColor: '#3d4f6b',
    cloakColor: '#68456e',
    abilities: LOADOUT_OPTIONS[6].abilities,
  },
];

export const DEFAULT_CHARACTER: CharacterProfile = {
  name: 'Alden',
  race: 'human',
  characterClass: 'fighter',
  loadoutId: 'sword_shield',
};

const STORAGE_KEY = 'inkbound_arena_character_v1';

export function getRaceOption(race: RaceId): RaceOption {
  return RACE_OPTIONS.find((r) => r.id === race) ?? RACE_OPTIONS[0];
}

export function getClassOption(characterClass: ClassId): ClassOption {
  return CLASS_OPTIONS.find((c) => c.id === characterClass) ?? CLASS_OPTIONS[0];
}

export function getLoadoutsForClass(characterClass: ClassId): LoadoutOption[] {
  return LOADOUT_OPTIONS.filter((l) => l.classId === characterClass);
}

export function getDefaultLoadoutForClass(characterClass: ClassId): LoadoutId {
  return getClassOption(characterClass).defaultLoadoutId;
}

export function getLoadoutById(loadoutId: LoadoutId): LoadoutOption | undefined {
  return LOADOUT_OPTIONS.find((l) => l.id === loadoutId);
}

export function getLoadoutOption(
  characterClass: ClassId,
  loadoutId?: LoadoutId
): LoadoutOption {
  if (loadoutId) {
    const direct = LOADOUT_OPTIONS.find((l) => l.id === loadoutId);
    if (direct) return direct;
  }
  const options = getLoadoutsForClass(characterClass);
  return options[0];
}

export function getClassAbilities(
  characterClass: ClassId,
  loadoutId?: LoadoutId
): AbilityDefinition[] {
  return getLoadoutOption(characterClass, loadoutId).abilities;
}

export function computeCharacterStats(
  race: RaceId,
  characterClass: ClassId
): CharacterStats {
  const r = getRaceOption(race);
  const c = getClassOption(characterClass);

  // Fighter has no spells -> 0 Mana regardless of race bonus
  const hasMana = c.baseMana > 0;

  return {
    maxHp: Math.max(60, c.baseHp + r.hpBonus),
    maxStamina: Math.max(70, c.baseStamina + r.staminaBonus),
    maxMana: hasMana ? c.baseMana + r.manaBonus : 0,
    moveSpeed: Number(Math.max(3.2, c.baseSpeed + r.speedBonus).toFixed(2)),
    dashSpeed: c.baseDashSpeed,
    dashCooldown: Number(Math.max(0.35, c.baseDashCooldown + r.dashCooldownDelta).toFixed(2)),
    staminaRegen: c.baseStaminaRegen,
    manaRegen: hasMana ? c.baseManaRegen : 0,
  };
}

export function sanitizeCharacterName(raw: string): string {
  const trimmed = raw.trim().slice(0, 18);
  return trimmed;
}

export function formatCharacterSubtitle(profile: CharacterProfile): string {
  const r = getRaceOption(profile.race).label;
  const c = getClassOption(profile.characterClass).label;
  const l = getLoadoutOption(profile.characterClass, profile.loadoutId).shortLabel;
  return `${r} · ${c} · ${l}`;
}

export function loadSavedCharacter(): CharacterProfile {
  if (typeof window === 'undefined') return DEFAULT_CHARACTER;
  try {
    const raw = window.localStorage.getItem(STORAGE_KEY);
    if (!raw) return DEFAULT_CHARACTER;
    const parsed = JSON.parse(raw) as Partial<CharacterProfile>;
    const validRace = RACE_OPTIONS.some((r) => r.id === parsed.race)
      ? (parsed.race as RaceId)
      : DEFAULT_CHARACTER.race;
    const validClass = CLASS_OPTIONS.some((c) => c.id === parsed.characterClass)
      ? (parsed.characterClass as ClassId)
      : DEFAULT_CHARACTER.characterClass;
    const validLoadouts = getLoadoutsForClass(validClass);
    const validLoadout = validLoadouts.some((l) => l.id === parsed.loadoutId)
      ? (parsed.loadoutId as LoadoutId)
      : getDefaultLoadoutForClass(validClass);
    const name =
      typeof parsed.name === 'string' && parsed.name.trim().length > 0
        ? sanitizeCharacterName(parsed.name)
        : DEFAULT_CHARACTER.name;
    return {
      name,
      race: validRace,
      characterClass: validClass,
      loadoutId: validLoadout,
    };
  } catch {
    return DEFAULT_CHARACTER;
  }
}

export function saveCharacter(profile: CharacterProfile): void {
  if (typeof window === 'undefined') return;
  try {
    window.localStorage.setItem(STORAGE_KEY, JSON.stringify(profile));
  } catch {
    // Ignore storage quota errors in restricted environments
  }
}

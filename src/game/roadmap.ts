import type { RoadmapBatch } from './types';

export const GAME_PLAN_BATCHES: RoadmapBatch[] = [
  {
    batchNumber: 1,
    title: 'Core Isometric Engine & Courtyard Movement',
    status: 'completed',
    summary:
      'Establish the hand-drawn ink-and-watercolor aesthetic, 2D isometric camera-follow loop, single starter adventurer, and walkable stone arena.',
    deliverables: [
      'Hand-inked parchment & watercolor 2:1 isometric renderer',
      'Simplified 16×16 courtyard arena with stone walls, pillars, and brazier',
      'Smooth movement, dash, and wall sliding',
      'Critically-damped follow camera & live ink minimap',
    ],
  },
  {
    batchNumber: 2,
    title: 'D&D-Lite Character Creator (Race & Class)',
    status: 'completed',
    summary:
      'Add a compact sketchbook character sheet before entering the arena so players pick a race and class with distinct silhouettes and stat modifiers.',
    deliverables: [
      '4 Races: Human, Elf, Dwarf, Tiefling with distinct race silhouettes',
      '3 Classes: Fighter (no spells), Ranger (hybrid), Wizard (spells only)',
      'Live isometric hand-drawn character preview in the Character Sheet',
      'Local character save slot persisted in browser storage',
    ],
  },
  {
    batchNumber: 3,
    title: 'Arena Combat, Mana System & Practice Duels',
    status: 'completed',
    summary:
      'Bring real-time combat online with HP, Stamina, and Mana, 1/2/3 ability hotbar slots, Spacebar dashing, and multi-archetype sparring foes.',
    deliverables: [
      '1 / 2 / 3 ability keys for attacks & spells and Spacebar for dashing',
      'Mana bar & regeneration for spellcasters (Fighter stays 100% martial, Wizard 100% spells)',
      '3 distinct sparring enemy policies with telegraphs, hitstop, knockback, and KO transitions',
      'Victory / Defeat summary & instant Play Again',
    ],
  },
  {
    batchNumber: 4,
    title: 'Expanded Dungeon, Loadouts & Effect Relics',
    status: 'completed',
    summary:
      'Scale up to an expansive 44×44 multi-room stone dungeon with cursor movement & aiming, 9 weapon/spellbook loadouts, rare weapon-swap & buff loot (Healing, Invisibility, Haste, Iron Ward), and a shrinking ink mist zone.',
    deliverables: [
      'Hold-mouse cursor steering + live cursor aiming for 1/2/3 attacks & spells',
      '9 weapon & spellbook loadouts across Fighter, Ranger, and Wizard',
      '44×44 9-room dungeon with scarce loot that swaps weapons or grants Healing, Invisibility, Haste, and Ward',
      'Shrinking ink-mist outer hazard zone pushing explorers toward the Grand Sanctum',
    ],
  },
  {
    batchNumber: 5,
    title: 'Friend Lobbies & Static WebRTC Dungeon Royale',
    status: 'completed',
    summary:
      'Connect friends in shareable room-code lobbies directly on a static Netlify build via PeerJS WebRTC DataChannels, spawn in random rooms, and fight to be the last survivor.',
    deliverables: [
      'Host / Join Friend Lobby with shareable room code & ?room= invite links',
      'Random distinct starting room spawns across the 9-room dungeon on match start',
      'Real-time P2P sync for movement, invisibility stealth, 1/2/3 combat, chests, loot, and PvP KOs',
      'Zero-backend Netlify static deployment configuration (netlify.toml)',
    ],
  },
];

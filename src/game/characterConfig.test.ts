import test from 'node:test';
import assert from 'node:assert/strict';
import {
  CLASS_OPTIONS,
  computeCharacterStats,
  formatCharacterSubtitle,
  getClassAbilities,
  getLoadoutsForClass,
  LOADOUT_OPTIONS,
  RACE_OPTIONS,
  sanitizeCharacterName,
} from './characterConfig';

test('all race and class combinations compute positive, distinct stats and mana rules', () => {
  for (const race of RACE_OPTIONS) {
    for (const cls of CLASS_OPTIONS) {
      const stats = computeCharacterStats(race.id, cls.id);
      assert.ok(stats.maxHp >= 60);
      assert.ok(stats.maxStamina >= 70);
      assert.ok(stats.moveSpeed >= 3.2);
      assert.ok(stats.dashCooldown >= 0.35);

      if (cls.id === 'fighter') {
        assert.equal(stats.maxMana, 0);
        assert.equal(stats.manaRegen, 0);
      } else {
        assert.ok(stats.maxMana > 0);
        assert.ok(stats.manaRegen > 0);
      }
    }
  }

  const dwarfFighter = computeCharacterStats('dwarf', 'fighter');
  const elfRanger = computeCharacterStats('elf', 'ranger');
  const tieflingWizard = computeCharacterStats('tiefling', 'wizard');

  assert.ok(dwarfFighter.maxHp > elfRanger.maxHp);
  assert.ok(elfRanger.moveSpeed > dwarfFighter.moveSpeed);
  assert.ok(tieflingWizard.dashCooldown < dwarfFighter.dashCooldown);
  assert.ok(tieflingWizard.maxMana > elfRanger.maxMana);
});

test('every class has 3 distinct loadouts and respects martial/spell mana rules', () => {
  assert.equal(LOADOUT_OPTIONS.length, 9);

  const fighterLoadouts = getLoadoutsForClass('fighter');
  assert.equal(fighterLoadouts.length, 3);
  for (const loadout of fighterLoadouts) {
    const abilities = getClassAbilities('fighter', loadout.id);
    assert.equal(abilities.length, 3);
    assert.ok(abilities.every((a) => a.kind === 'martial' && a.manaCost === 0));
  }

  const wizardLoadouts = getLoadoutsForClass('wizard');
  assert.equal(wizardLoadouts.length, 3);
  for (const loadout of wizardLoadouts) {
    const abilities = getClassAbilities('wizard', loadout.id);
    assert.equal(abilities.length, 3);
    assert.ok(abilities.every((a) => a.kind === 'spell' && a.manaCost > 0));
  }

  const rangerLoadouts = getLoadoutsForClass('ranger');
  assert.equal(rangerLoadouts.length, 3);
  for (const loadout of rangerLoadouts) {
    const abilities = getClassAbilities('ranger', loadout.id);
    assert.equal(abilities.length, 3);
    assert.ok(abilities.some((a) => a.kind === 'martial'));
    assert.ok(abilities.some((a) => a.kind === 'spell' && a.manaCost > 0));
  }
});

test('sanitizeCharacterName trims whitespace and enforces max length', () => {
  assert.equal(sanitizeCharacterName('  Vesper  '), 'Vesper');
  assert.equal(sanitizeCharacterName('   '), '');
  assert.equal(sanitizeCharacterName('ArchmageBartholomewTheThird').length, 18);
});

test('formatCharacterSubtitle renders race, class, and loadout short label', () => {
  assert.equal(
    formatCharacterSubtitle({
      name: 'Lyra',
      race: 'elf',
      characterClass: 'ranger',
      loadoutId: 'crossbow',
    }),
    'Elf · Ranger · Crossbow'
  );
  assert.equal(
    formatCharacterSubtitle({
      name: 'Alden',
      race: 'human',
      characterClass: 'fighter',
    }),
    'Human · Fighter · Sword & Shield'
  );
});

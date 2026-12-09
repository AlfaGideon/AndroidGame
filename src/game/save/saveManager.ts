import {
  CITADEL_BUILDINGS,
  COMPANION_PETS,
  ELEMENT_META,
  HERO_STANCES,
  RARITY_META,
  RELIC_CATALOG,
  RUN_CARDS_POOL,
  TALENT_TREE,
} from '../data/catalogs';
import type {
  ElementType,
  EquipSlot,
  EquipmentAffix,
  EquipmentItem,
  GameSaveData,
  Rarity,
} from '../types';

export const SAVE_STORAGE_KEY = 'bastion_chronicles_save_v1';

export function createInitialGameSave(): GameSaveData {
  return {
    version: 2,
    lastSavedAt: Date.now(),

    gold: 200,
    gems: 95,
    essences: 24,
    eternityShards: 0,

    currentStage: 1,
    maxStageReached: 1,
    towerFloor: 1,
    activeMode: 'campaign',
    heatCurseLevel: 0,
    territoryPlotsUnlocked: 2,

    hero: {
      customName: 'Ратибор Чемпион',
      level: 1,
      rankStars: 1,
      activeStance: 'bastion_guard',
      statPointsAvailable: 2,
      allocatedStats: {
        might: 0,
        vitality: 0,
        agility: 0,
        wisdom: 0,
      },
      equippedIds: {
        weapon: 'eq-starter-sword',
      },
      activePetId: 'pet_ember_drake',
      unlockedPetIds: ['pet_ember_drake'],
    },

    activeRunCards: [],

    backpackRelics: [
      { uid: 'rel-init-1', defId: 'rune_ember_blade', tier: 1, cellIndex: 5 },
      { uid: 'rel-init-2', defId: 'rune_frost_orb', tier: 1, cellIndex: 6 },
      { uid: 'rel-init-3', defId: 'rune_ember_blade', tier: 1, cellIndex: 9 },
    ],

    inventory: [
      {
        uid: 'eq-starter-sword',
        name: 'Выкованный Меч Бастиона 🔥',
        slot: 'weapon',
        rarity: 'rare',
        tier: 1,
        upgradeLevel: 0,
        element: 'fire',
        baseAtk: 24,
        baseHp: 60,
        affixes: [{ stat: 'critChance', label: '+5% Шанс крита', value: 5 }],
      },
    ],
    autoSalvageCommon: false,
    chestPityCounter: 0,

    buildings: {
      gold_mine: 1,
      blacksmith_forge: 1,
      alchemist_cauldron: 0,
      bastion_walls: 1,
      guild_tavern: 0,
    },
    talents: {},
    prestigeCount: 0,
    bossTrophies: [],

    stats: {
      enemiesKilled: 0,
      mergesDone: 0,
      bossesDefeated: 0,
      stagesCleared: 0,
      chestsOpened: 0,
      highestDps: 0,
    },
    claimedQuestIds: [],
    seasonXp: 0,
    claimedSeasonTiers: [],
    dailyGiftLastClaimDay: '',

    discoveredEnemyIds: ['goblin_scavenger'],
    discoveredRelicIds: ['rune_ember_blade', 'rune_frost_orb'],
    claimedCodexIds: [],

    expeditions: [
      {
        id: 'exp_ruins_patrol',
        title: 'Разведка Шепчущих Руин (Следопыты)',
        durationSec: 45,
        startedAt: null,
        rewardGold: 240,
        rewardEssence: 9,
        rewardGems: 14,
      },
      {
        id: 'exp_crystal_cavern',
        title: 'Поход в Кристальный Грот (Гильдия)',
        durationSec: 90,
        startedAt: null,
        rewardGold: 520,
        rewardEssence: 20,
        rewardGems: 28,
      },
    ],

    settings: {
      soundEnabled: true,
      musicEnabled: false,
      hapticsEnabled: true,
      screenShakeEnabled: true,
      cameraAngle: 'iso',
      battleSpeed: 1,
      autoCastSkills: true,
    },
  };
}

interface LegacySaveV1 {
  heroes?: Array<{
    id: string;
    level: number;
    stars: number;
    equippedIds?: Partial<Record<EquipSlot, string>>;
  }>;
  settings?: {
    autoUlt?: boolean;
  };
}

export function migrateAndNormalizeSave(rawObj: unknown): GameSaveData {
  const fallback = createInitialGameSave();
  if (!rawObj || typeof rawObj !== 'object') return fallback;

  const parsed = rawObj as Partial<GameSaveData> & LegacySaveV1;

  // Migrate v1 multi-hero squad save cleanly into v2 single-protagonist save!
  let migratedHero = fallback.hero;
  if (parsed.hero && typeof parsed.hero.level === 'number') {
    migratedHero = {
      ...fallback.hero,
      ...parsed.hero,
      allocatedStats: {
        ...fallback.hero.allocatedStats,
        ...(parsed.hero.allocatedStats || {}),
      },
      equippedIds: { ...(parsed.hero.equippedIds || {}) },
      unlockedPetIds: Array.isArray(parsed.hero.unlockedPetIds) && parsed.hero.unlockedPetIds.length > 0
        ? parsed.hero.unlockedPetIds
        : ['pet_ember_drake'],
    };
  } else if (Array.isArray(parsed.heroes) && parsed.heroes.length > 0) {
    const maxLv = Math.max(...parsed.heroes.map((h) => h.level || 1));
    const maxStars = Math.max(...parsed.heroes.map((h) => h.stars || 1));
    const combinedEquip: Partial<Record<EquipSlot, string>> = {};
    for (const h of parsed.heroes) {
      if (h.equippedIds) {
        (['weapon', 'armor', 'amulet', 'ring'] as EquipSlot[]).forEach((sl) => {
          if (!combinedEquip[sl] && h.equippedIds?.[sl]) {
            combinedEquip[sl] = h.equippedIds[sl];
          }
        });
      }
    }
    migratedHero = {
      ...fallback.hero,
      level: maxLv,
      rankStars: maxStars,
      statPointsAvailable: Math.max(2, (maxLv - 1) * 2),
      equippedIds: combinedEquip,
    };
  }

  const normalizedInventory: EquipmentItem[] = Array.isArray(parsed.inventory)
    ? parsed.inventory.map((it) => ({
        ...it,
        upgradeLevel: typeof it.upgradeLevel === 'number' ? it.upgradeLevel : 0,
      }))
    : fallback.inventory;

  const merged: GameSaveData = {
    ...fallback,
    ...parsed,
    version: 2,
    hero: migratedHero,
    inventory: normalizedInventory,
    activeRunCards: Array.isArray(parsed.activeRunCards) ? parsed.activeRunCards : [],
    settings: {
      ...fallback.settings,
      ...(parsed.settings || {}),
      autoCastSkills:
        typeof parsed.settings?.autoCastSkills === 'boolean'
          ? parsed.settings.autoCastSkills
          : typeof (parsed as LegacySaveV1).settings?.autoUlt === 'boolean'
            ? Boolean((parsed as LegacySaveV1).settings?.autoUlt)
            : true,
    },
    stats: { ...fallback.stats, ...(parsed.stats || {}) },
    buildings: { ...fallback.buildings, ...(parsed.buildings || {}) },
    talents: { ...(parsed.talents || {}) },
  };

  return merged;
}

export function loadGameSave(): {
  save: GameSaveData;
  offlineSec: number;
  offlineGold: number;
  offlineEssence: number;
} {
  const fallback = createInitialGameSave();
  try {
    const raw = localStorage.getItem(SAVE_STORAGE_KEY);
    if (!raw) {
      return { save: fallback, offlineSec: 0, offlineGold: 0, offlineEssence: 0 };
    }
    const parsed = JSON.parse(raw);
    const merged = migrateAndNormalizeSave(parsed);

    const now = Date.now();
    const elapsedSec = Math.max(
      0,
      Math.min(8 * 3600, Math.floor((now - (merged.lastSavedAt || now)) / 1000))
    );
    if (elapsedSec >= 20) {
      const { goldPerMin, essencePerMin } = computeIdleProductionRates(merged);
      const offlineGold = Math.max(12, Math.floor((goldPerMin * elapsedSec) / 60));
      const offlineEssence = Math.floor((essencePerMin * elapsedSec) / 60);
      return { save: merged, offlineSec: elapsedSec, offlineGold, offlineEssence };
    }

    return { save: merged, offlineSec: 0, offlineGold: 0, offlineEssence: 0 };
  } catch {
    return { save: fallback, offlineSec: 0, offlineGold: 0, offlineEssence: 0 };
  }
}

export function persistGameSave(save: GameSaveData): void {
  try {
    const updated: GameSaveData = { ...save, lastSavedAt: Date.now() };
    localStorage.setItem(SAVE_STORAGE_KEY, JSON.stringify(updated));
  } catch {
    // ignore quota issues
  }
}

// ==================== GLOBAL SYNERGY & SINGLE HERO STAT CALCULATIONS ====================

export interface ComputedHeroCombatProfile {
  maxHp: number;
  atk: number;
  attackSpeed: number;
  critChancePct: number;
  critDamageMult: number;
  cooldownSpeedMult: number;
  reactionDamageMult: number;
  summonDamageMult: number;
  goldDropMult: number;
  essenceDropMult: number;
  lifestealPct: number;
  thornsReflectPct: number;
  backpackAtkPct: number;
  backpackHpPct: number;
  activeSynergyLinks: number;
  evolvedPairsCount: number;
}

export function getNeighbors4x4(cell: number): number[] {
  const r = Math.floor(cell / 4);
  const c = cell % 4;
  const res: number[] = [];
  if (r > 0) res.push((r - 1) * 4 + c);
  if (r < 3) res.push((r + 1) * 4 + c);
  if (c > 0) res.push(r * 4 + (c - 1));
  if (c < 3) res.push(r * 4 + (c + 1));
  return res;
}

export function computeHeroCombatProfile(save: GameSaveData): ComputedHeroCombatProfile {
  const hero = save.hero;
  const stance =
    HERO_STANCES.find((s) => s.id === hero.activeStance) || HERO_STANCES[0];

  // 1. Backpack 4x4 Grid + Adjacency Synergies + Evolution Pairs
  const gridMap = new Map<number, (typeof save.backpackRelics)[number]>();
  for (const rel of save.backpackRelics) {
    if (rel.cellIndex !== null && rel.cellIndex >= 0 && rel.cellIndex < 16) {
      gridMap.set(rel.cellIndex, rel);
    }
  }

  const resonanceRank = save.talents['prosp_backpack_resonance'] || 0;
  const adjacencyScale = 1 + resonanceRank * 0.1;

  let backpackAtkPct = 0;
  let backpackHpPct = 0;
  let activeSynergyLinks = 0;
  let evolvedPairsCount = 0;
  let stormGearCooldownBonus = 0;

  gridMap.forEach((rel, cell) => {
    const def = RELIC_CATALOG.find((d) => d.id === rel.defId);
    if (!def) return;
    const tierMult = Math.pow(1.45, rel.tier - 1);
    backpackAtkPct += def.atkBonusPct * tierMult;
    backpackHpPct += def.hpBonusPct * tierMult;
    if (def.id === 'rune_storm_gear') {
      stormGearCooldownBonus += 0.04 * rel.tier;
    }

    const neighbors = getNeighbors4x4(cell);
    for (const nCell of neighbors) {
      const neighbor = gridMap.get(nCell);
      if (neighbor) {
        activeSynergyLinks++;
        backpackAtkPct += def.adjacencySynergyBonusPct * adjacencyScale;
        backpackHpPct += def.adjacencySynergyBonusPct * 0.7 * adjacencyScale;
        if (
          def.evolutionPartnerId &&
          neighbor.defId === def.evolutionPartnerId &&
          rel.tier >= 2 &&
          neighbor.tier >= 2 &&
          cell < nCell
        ) {
          evolvedPairsCount++;
          backpackAtkPct += 32;
          backpackHpPct += 26;
        }
      }
    }
  });

  activeSynergyLinks = Math.floor(activeSynergyLinks / 2);

  // 2. Equipped Items + Upgrade Levels + ALL Affixes (including critMult, statusPower, goldBonus!)
  let flatEquipAtk = 0;
  let flatEquipHp = 0;
  let equipAtkPct = 0;
  let equipHpPct = 0;
  let equipCritChance = 0;
  let equipCritMultBonus = 0;
  let equipStatusPowerPct = 0;
  let equipGoldBonusPct = 0;

  Object.values(hero.equippedIds || {}).forEach((uid) => {
    if (!uid) return;
    const item = save.inventory.find((i) => i.uid === uid);
    if (!item) return;
    const upgScale = 1 + (item.upgradeLevel || 0) * 0.14;
    flatEquipAtk += Math.round(item.baseAtk * upgScale);
    flatEquipHp += Math.round(item.baseHp * upgScale);
    item.affixes.forEach((af) => {
      if (af.stat === 'atkPct') equipAtkPct += af.value;
      if (af.stat === 'hpPct') equipHpPct += af.value;
      if (af.stat === 'critChance') equipCritChance += af.value;
      if (af.stat === 'critMult') equipCritMultBonus += af.value / 100;
      if (af.stat === 'statusPower') equipStatusPowerPct += af.value;
      if (af.stat === 'goldBonus') equipGoldBonusPct += af.value;
    });
  });

  // 3. Companion Pet Bonuses
  const activePet = COMPANION_PETS.find((p) => p.id === hero.activePetId);
  const petAtkBonus = activePet?.id === 'pet_ember_drake' ? 0.12 : 0;
  const petCritBonus = activePet?.id === 'pet_frost_owl' ? 10 : 0;
  const petCdBonus = activePet?.id === 'pet_clockwork_hound' ? 0.15 : 0;
  const petGoldBonus = activePet?.id === 'pet_astral_spirit' ? 0.2 : 0;

  // 4. Roguelike Run Cards
  let cardAtkPct = 0;
  let cardHpPct = 0;
  let cardCritPct = 0;
  let lifestealPct = 0;
  for (const cardId of save.activeRunCards) {
    const c = RUN_CARDS_POOL.find((rc) => rc.id === cardId);
    if (!c) continue;
    cardAtkPct += c.atkBonusPct || 0;
    cardHpPct += c.hpBonusPct || 0;
    cardCritPct += c.critBonusPct || 0;
    lifestealPct += c.lifestealPct || 0;
  }

  // 5. Citadel Buildings, Talents, Prestige, Territory & Boss Trophies
  const forgeLv = save.buildings['blacksmith_forge'] || 0;
  const wallsLv = save.buildings['bastion_walls'] || 0;
  const alchLv = save.buildings['alchemist_cauldron'] || 0;
  const tavernLv = save.buildings['guild_tavern'] || 0;

  const sharpRank = save.talents['might_sharp_blades'] || 0;
  const critRank = save.talents['might_crit_fury'] || 0;
  const elemRank = save.talents['elem_reaction_nova'] || 0;
  const summonRank = save.talents['elem_summon_overdrive'] || 0;
  const goldRank = save.talents['prosp_treasure_hunter'] || 0;

  const prestigeMult = 1 + save.prestigeCount * 0.35 + save.eternityShards * 0.05;
  const territoryMult = 1 + (save.territoryPlotsUnlocked - 1) * 0.06;

  const hasPhoenix = save.bossTrophies.includes('trophy_phoenix_heart');
  const hasOdin = save.bossTrophies.includes('trophy_odin_eye');
  const hasMidas = save.bossTrophies.includes('trophy_midas_anvil');

  // 6. Hero Base Scaling + Stat Points + Stance Multipliers
  // Solo hero is stronger than 1 squad member so solo combat feels epic & balanced!
  const baseHeroHp = 920;
  const baseHeroAtk = 82;
  const levelMult = Math.pow(1.13, hero.level - 1);
  const starMult = 1 + (hero.rankStars - 1) * 0.35;

  const mightAtkMult = 1 + hero.allocatedStats.might * 0.045;
  const vitHpMult = 1 + hero.allocatedStats.vitality * 0.055;
  const agiSpeedMult = 1 + hero.allocatedStats.agility * 0.025;
  const agiCritBonus = hero.allocatedStats.agility * 1.2;
  const wisSkillMult = 1 + hero.allocatedStats.wisdom * 0.05;
  const wisCdBonus = hero.allocatedStats.wisdom * 0.02;

  const globalAtkMult =
    stance.atkMultiplier *
    mightAtkMult *
    (1 + petAtkBonus) *
    (1 + (backpackAtkPct + equipAtkPct + cardAtkPct) / 100) *
    (1 + forgeLv * 0.12) *
    (1 + sharpRank * 0.09) *
    (hasPhoenix ? 1.22 : 1) *
    territoryMult *
    prestigeMult;

  const globalHpMult =
    stance.hpMultiplier *
    vitHpMult *
    (1 + (backpackHpPct + equipHpPct + cardHpPct) / 100) *
    (1 + wallsLv * 0.14) *
    territoryMult *
    prestigeMult;

  const atk = Math.round((baseHeroAtk * levelMult * starMult + flatEquipAtk) * globalAtkMult);
  const maxHp = Math.round((baseHeroHp * levelMult * starMult + flatEquipHp) * globalHpMult);

  const stanceCritBonus = stance.id === 'shadow_reaper' ? 15 : 0;
  const critChancePct = Math.min(
    90,
    Math.round(
      10 +
        stanceCritBonus +
        critRank * 2 +
        agiCritBonus +
        equipCritChance +
        petCritBonus +
        cardCritPct +
        (hasOdin ? 15 : 0)
    )
  );

  const critDamageMult =
    1.8 + critRank * 0.06 + hero.allocatedStats.might * 0.02 + equipCritMultBonus;

  const attackSpeed = Number((stance.attackSpeed * agiSpeedMult).toFixed(2));

  const cooldownSpeedMult =
    1 +
    wisCdBonus +
    petCdBonus +
    stormGearCooldownBonus +
    (hasOdin ? 0.15 : 0);

  const stanceReactionBonus = stance.id === 'frost_arcanist' ? 1.3 : 1.0;
  const reactionDamageMult =
    stanceReactionBonus *
    wisSkillMult *
    (1 + equipStatusPowerPct / 100) *
    (1 + alchLv * 0.15) *
    (1 + elemRank * 0.15);

  const stanceSummonBonus = stance.id === 'goblin_machinist' ? 1.35 : 1.0;
  const summonDamageMult = stanceSummonBonus * (1 + summonRank * 0.14);

  const goldDropMult =
    (1 + tavernLv * 0.14) *
    (1 + goldRank * 0.1) *
    (1 + equipGoldBonusPct / 100) *
    (1 + petGoldBonus) *
    (hasMidas ? 1.3 : 1) *
    (1 + save.heatCurseLevel * 0.35) *
    prestigeMult;

  const essenceDropMult =
    (1 + alchLv * 0.1) *
    (hasMidas ? 1.3 : 1) *
    (1 + save.heatCurseLevel * 0.25);

  const thornsReflectPct = stance.id === 'bastion_guard' ? 15 : 0;

  return {
    maxHp,
    atk,
    attackSpeed,
    critChancePct,
    critDamageMult,
    cooldownSpeedMult,
    reactionDamageMult,
    summonDamageMult,
    goldDropMult,
    essenceDropMult,
    lifestealPct,
    thornsReflectPct,
    backpackAtkPct: Math.round(backpackAtkPct),
    backpackHpPct: Math.round(backpackHpPct),
    activeSynergyLinks,
    evolvedPairsCount,
  };
}

export function computeIdleProductionRates(save: GameSaveData): {
  goldPerMin: number;
  essencePerMin: number;
} {
  const mineLv = save.buildings['gold_mine'] || 1;
  const alchLv = save.buildings['alchemist_cauldron'] || 0;
  const plots = save.territoryPlotsUnlocked || 1;
  const stageScale = 1 + (save.maxStageReached - 1) * 0.15;
  const prestigeMult = 1 + save.prestigeCount * 0.35 + save.eternityShards * 0.05;

  const goldPerMin = Math.round((26 + mineLv * 20 + plots * 11) * stageScale * prestigeMult);
  const essencePerMin = Number(
    ((0.65 + alchLv * 0.5 + plots * 0.2) * Math.sqrt(stageScale)).toFixed(1)
  );
  return { goldPerMin, essencePerMin };
}

const SLOT_NAMES: Record<EquipSlot, string[]> = {
  weapon: ['Клинок Руин', 'Секира Грома', 'Посох Звёзд', 'Кинжал Тени'],
  armor: ['Латы Бастиона', 'Мантия Севера', 'Кираса Дракона', 'Доспех Стража'],
  amulet: ['Оберег Велеса', 'Сердце Пламени', 'Талисман Бездны', 'Око Валькирии'],
  ring: ['Перстень Титана', 'Кольцо Молний', 'Печать Алхимика', 'Кристальный Обод'],
};

export function rollEquipmentChest(
  stage: number,
  currentPity: number
): { item: EquipmentItem; nextPity: number; isPityTriggered: boolean } {
  const newPity = currentPity + 1;
  let rarity: Rarity = 'common';
  let isPityTriggered = false;

  if (newPity >= 10) {
    rarity = Math.random() < 0.28 ? 'mythic' : 'legendary';
    isPityTriggered = true;
  } else {
    const r = Math.random();
    if (r < 0.035) rarity = 'mythic';
    else if (r < 0.14) rarity = 'legendary';
    else if (r < 0.38) rarity = 'epic';
    else if (r < 0.74) rarity = 'rare';
    else rarity = 'common';
  }

  const nextPity = rarity === 'legendary' || rarity === 'mythic' ? 0 : newPity;

  const slots: EquipSlot[] = ['weapon', 'armor', 'amulet', 'ring'];
  const slot = slots[Math.floor(Math.random() * slots.length)];
  const elements: ElementType[] = ['fire', 'ice', 'lightning', 'poison', 'arcane'];
  const element = elements[Math.floor(Math.random() * elements.length)];

  const tier = Math.max(1, Math.ceil(stage / 4));
  const rarityMult = RARITY_META[rarity].mult;
  const stageScale = Math.pow(1.11, Math.max(0, stage - 1));

  const baseAtk = Math.round(
    (slot === 'weapon' || slot === 'ring' ? 20 : 10) * rarityMult * stageScale
  );
  const baseHp = Math.round(
    (slot === 'armor' || slot === 'amulet' ? 125 : 55) * rarityMult * stageScale
  );

  const affixCount =
    rarity === 'common'
      ? 1
      : rarity === 'rare'
        ? 1
        : rarity === 'epic'
          ? 2
          : rarity === 'legendary'
            ? 3
            : 4;

  const affixes: EquipmentAffix[] = [];
  const pool: Array<{
    stat: EquipmentAffix['stat'];
    labelFn: (v: number) => string;
    min: number;
    max: number;
  }> = [
    { stat: 'atkPct', labelFn: (v) => `+${v}% Атака`, min: 7, max: 24 },
    { stat: 'hpPct', labelFn: (v) => `+${v}% Здоровье`, min: 9, max: 28 },
    { stat: 'critChance', labelFn: (v) => `+${v}% Шанс крита`, min: 3, max: 12 },
    { stat: 'critMult', labelFn: (v) => `+${v}% Крит. урон`, min: 12, max: 40 },
    { stat: 'statusPower', labelFn: (v) => `+${v}% Стихийный урон`, min: 10, max: 32 },
    { stat: 'goldBonus', labelFn: (v) => `+${v}% Добыча золота`, min: 8, max: 25 },
  ];

  for (let i = 0; i < affixCount; i++) {
    const pick = pool[(i + Math.floor(Math.random() * pool.length)) % pool.length];
    const val = Math.round(
      (pick.min + Math.random() * (pick.max - pick.min)) * (0.8 + rarityMult * 0.2)
    );
    affixes.push({
      stat: pick.stat,
      value: val,
      label: pick.labelFn(val),
    });
  }

  const baseNames = SLOT_NAMES[slot];
  const itemName = `${baseNames[Math.floor(Math.random() * baseNames.length)]} ${ELEMENT_META[element].emoji}`;

  return {
    item: {
      uid: `eq-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
      name: itemName,
      slot,
      rarity,
      tier,
      upgradeLevel: 0,
      element,
      baseAtk,
      baseHp,
      affixes,
    },
    nextPity,
    isPityTriggered,
  };
}

export function rerollEquipmentAffixes(item: EquipmentItem): EquipmentItem {
  const rarityMult = RARITY_META[item.rarity].mult;
  const pool: Array<{
    stat: EquipmentAffix['stat'];
    labelFn: (v: number) => string;
    min: number;
    max: number;
  }> = [
    { stat: 'atkPct', labelFn: (v) => `+${v}% Атака`, min: 9, max: 27 },
    { stat: 'hpPct', labelFn: (v) => `+${v}% Здоровье`, min: 11, max: 30 },
    { stat: 'critChance', labelFn: (v) => `+${v}% Шанс крита`, min: 4, max: 14 },
    { stat: 'critMult', labelFn: (v) => `+${v}% Крит. урон`, min: 15, max: 45 },
    { stat: 'statusPower', labelFn: (v) => `+${v}% Стихийный урон`, min: 12, max: 35 },
    { stat: 'goldBonus', labelFn: (v) => `+${v}% Добыча золота`, min: 10, max: 28 },
  ];
  const newAffixes = item.affixes.map(() => {
    const pick = pool[Math.floor(Math.random() * pool.length)];
    const val = Math.round(
      (pick.min + Math.random() * (pick.max - pick.min)) * (0.85 + rarityMult * 0.22)
    );
    return {
      stat: pick.stat,
      value: val,
      label: pick.labelFn(val),
    };
  });
  return { ...item, affixes: newAffixes };
}

export function getHeroUpgradeGoldCost(level: number): number {
  return Math.round(40 * Math.pow(1.22, level - 1));
}

export function getEquipEnhanceGoldCost(currentUpgradeLv: number): number {
  return Math.round(55 * Math.pow(1.42, currentUpgradeLv));
}

export function getBuildingUpgradeCost(
  defId: string,
  currentLv: number
): { gold: number; essence: number } {
  const def = CITADEL_BUILDINGS.find((b) => b.id === defId)!;
  return {
    gold: Math.round(def.baseGoldCost * Math.pow(1.38, currentLv)),
    essence:
      def.baseEssenceCost > 0
        ? Math.round(def.baseEssenceCost * Math.pow(1.32, currentLv))
        : 0,
  };
}

export function getTalentUpgradeCost(talentId: string, currentRank: number): number {
  const def = TALENT_TREE.find((t) => t.id === talentId)!;
  return Math.round(def.costEssenceBase * Math.pow(1.35, currentRank));
}

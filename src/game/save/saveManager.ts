import {
  CITADEL_BUILDINGS,
  ELEMENT_META,
  HERO_CATALOG,
  RARITY_META,
  RELIC_CATALOG,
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
    version: 1,
    lastSavedAt: Date.now(),

    gold: 180,
    gems: 90,
    essences: 20,
    eternityShards: 0,

    currentStage: 1,
    maxStageReached: 1,
    towerFloor: 1,
    activeMode: 'campaign',
    heatCurseLevel: 0,
    territoryPlotsUnlocked: 2,

    heroes: HERO_CATALOG.map((h, idx) => ({
      id: h.id,
      unlocked: idx < 2, // Ratibor (Tank) + Veleslava (Ice Control Mage) unlocked right away
      level: 1,
      stars: 1,
      gridSlot: idx === 0 ? 1 : idx === 1 ? 4 : null, // Slot 1 = Front Center, Slot 4 = Back Center
      equippedIds: {},
    })),

    backpackRelics: [
      { uid: 'rel-init-1', defId: 'rune_ember_blade', tier: 1, cellIndex: 5 },
      { uid: 'rel-init-2', defId: 'rune_frost_orb', tier: 1, cellIndex: 6 },
      { uid: 'rel-init-3', defId: 'rune_ember_blade', tier: 1, cellIndex: 9 },
    ],

    inventory: [
      {
        uid: 'eq-starter-sword',
        name: 'Выкованный Меч Бастиона',
        slot: 'weapon',
        rarity: 'rare',
        tier: 1,
        element: 'fire',
        baseAtk: 18,
        baseHp: 45,
        affixes: [{ stat: 'critChance', label: '+4% Шанс крита', value: 4 }],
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
        title: 'Разведка Шепчущих Руин',
        durationSec: 45,
        heroId: null,
        startedAt: null,
        rewardGold: 220,
        rewardEssence: 8,
        rewardGems: 12,
      },
      {
        id: 'exp_crystal_cavern',
        title: 'Поход в Кристальный Грот',
        durationSec: 90,
        heroId: null,
        startedAt: null,
        rewardGold: 480,
        rewardEssence: 18,
        rewardGems: 25,
      },
    ],

    settings: {
      soundEnabled: true,
      musicEnabled: false,
      hapticsEnabled: true,
      screenShakeEnabled: true,
      cameraAngle: 'iso',
      battleSpeed: 1,
      autoUlt: true,
    },
  };
}

export function loadGameSave(): { save: GameSaveData; offlineSec: number; offlineGold: number; offlineEssence: number } {
  const fallback = createInitialGameSave();
  try {
    const raw = localStorage.getItem(SAVE_STORAGE_KEY);
    if (!raw) {
      return { save: fallback, offlineSec: 0, offlineGold: 0, offlineEssence: 0 };
    }
    const parsed = JSON.parse(raw) as Partial<GameSaveData>;
    const merged: GameSaveData = {
      ...fallback,
      ...parsed,
      settings: { ...fallback.settings, ...(parsed.settings || {}) },
      stats: { ...fallback.stats, ...(parsed.stats || {}) },
      buildings: { ...fallback.buildings, ...(parsed.buildings || {}) },
    };

    // Ensure any newly added catalog heroes exist in save
    const existingHeroIds = new Set(merged.heroes.map((h) => h.id));
    for (const def of HERO_CATALOG) {
      if (!existingHeroIds.has(def.id)) {
        merged.heroes.push({
          id: def.id,
          unlocked: false,
          level: 1,
          stars: 1,
          gridSlot: null,
          equippedIds: {},
        });
      }
    }

    const now = Date.now();
    const elapsedSec = Math.max(0, Math.min(8 * 3600, Math.floor((now - (merged.lastSavedAt || now)) / 1000)));
    if (elapsedSec >= 20) {
      const { goldPerMin, essencePerMin } = computeIdleProductionRates(merged);
      const offlineGold = Math.max(10, Math.floor((goldPerMin * elapsedSec) / 60));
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

// ==================== GLOBAL SYNERGY & STAT CALCULATIONS ====================

export interface ComputedEmpireBonuses {
  atkMultiplier: number;
  hpMultiplier: number;
  critChancePct: number;
  critDamageMult: number;
  reactionDamageMult: number;
  summonDamageMult: number;
  goldDropMult: number;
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

export function computeEmpireBonuses(save: GameSaveData): ComputedEmpireBonuses {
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

  gridMap.forEach((rel, cell) => {
    const def = RELIC_CATALOG.find((d) => d.id === rel.defId);
    if (!def) return;
    const tierMult = Math.pow(1.45, rel.tier - 1);
    backpackAtkPct += def.atkBonusPct * tierMult;
    backpackHpPct += def.hpBonusPct * tierMult;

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
          backpackAtkPct += 28;
          backpackHpPct += 22;
        }
      }
    }
  });

  // Active links counted twice (A->B and B->A), normalize for display
  activeSynergyLinks = Math.floor(activeSynergyLinks / 2);

  // 2. Citadel Buildings
  const forgeLv = save.buildings['blacksmith_forge'] || 0;
  const wallsLv = save.buildings['bastion_walls'] || 0;
  const alchLv = save.buildings['alchemist_cauldron'] || 0;
  const tavernLv = save.buildings['guild_tavern'] || 0;

  // 3. Talents & Prestige & Territory Plots & Boss Trophies
  const sharpRank = save.talents['might_sharp_blades'] || 0;
  const critRank = save.talents['might_crit_fury'] || 0;
  const elemRank = save.talents['elem_reaction_nova'] || 0;
  const summonRank = save.talents['elem_summon_overdrive'] || 0;
  const goldRank = save.talents['prosp_treasure_hunter'] || 0;

  const prestigeMult = 1 + save.prestigeCount * 0.35 + save.eternityShards * 0.04;
  const territoryMult = 1 + (save.territoryPlotsUnlocked - 1) * 0.06;

  const hasPhoenix = save.bossTrophies.includes('trophy_phoenix_heart');
  const hasOdin = save.bossTrophies.includes('trophy_odin_eye');
  const hasMidas = save.bossTrophies.includes('trophy_midas_anvil');

  const atkMultiplier =
    (1 + backpackAtkPct / 100) *
    (1 + forgeLv * 0.1) *
    (1 + sharpRank * 0.08) *
    (hasPhoenix ? 1.22 : 1) *
    territoryMult *
    prestigeMult;

  const hpMultiplier =
    (1 + backpackHpPct / 100) *
    (1 + wallsLv * 0.12) *
    territoryMult *
    prestigeMult;

  const critChancePct = 8 + critRank * 2 + (hasOdin ? 15 : 0);
  const critDamageMult = 1.75 + critRank * 0.06;
  const reactionDamageMult = (1 + alchLv * 0.14) * (1 + elemRank * 0.15);
  const summonDamageMult = 1 + summonRank * 0.12;
  const goldDropMult =
    (1 + tavernLv * 0.12) *
    (1 + goldRank * 0.1) *
    (hasMidas ? 1.3 : 1) *
    (1 + save.heatCurseLevel * 0.35) *
    prestigeMult;

  return {
    atkMultiplier,
    hpMultiplier,
    critChancePct,
    critDamageMult,
    reactionDamageMult,
    summonDamageMult,
    goldDropMult,
    backpackAtkPct: Math.round(backpackAtkPct),
    backpackHpPct: Math.round(backpackHpPct),
    activeSynergyLinks,
    evolvedPairsCount,
  };
}

export function computeHeroCombatStats(
  heroId: string,
  save: GameSaveData,
  empire = computeEmpireBonuses(save)
): { maxHp: number; atk: number; critChance: number; critMult: number } {
  const def = HERO_CATALOG.find((h) => h.id === heroId)!;
  const state = save.heroes.find((h) => h.id === heroId);
  const lv = state?.level || 1;
  const stars = state?.stars || 1;

  const levelMult = Math.pow(1.13, lv - 1);
  const starMult = 1 + (stars - 1) * 0.35;

  let flatEquipAtk = 0;
  let flatEquipHp = 0;
  let equipAtkPct = 0;
  let equipHpPct = 0;
  let equipCrit = 0;

  if (state?.equippedIds) {
    Object.values(state.equippedIds).forEach((uid) => {
      if (!uid) return;
      const item = save.inventory.find((i) => i.uid === uid);
      if (!item) return;
      flatEquipAtk += item.baseAtk;
      flatEquipHp += item.baseHp;
      item.affixes.forEach((af) => {
        if (af.stat === 'atkPct') equipAtkPct += af.value;
        if (af.stat === 'hpPct') equipHpPct += af.value;
        if (af.stat === 'critChance') equipCrit += af.value;
      });
    });
  }

  const atk = Math.round(
    (def.baseAtk * levelMult * starMult + flatEquipAtk) *
      (1 + equipAtkPct / 100) *
      empire.atkMultiplier
  );
  const maxHp = Math.round(
    (def.baseHp * levelMult * starMult + flatEquipHp) *
      (1 + equipHpPct / 100) *
      empire.hpMultiplier
  );

  return {
    atk,
    maxHp,
    critChance: Math.min(85, empire.critChancePct + equipCrit),
    critMult: empire.critDamageMult,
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
  const prestigeMult = 1 + save.prestigeCount * 0.35;

  const goldPerMin = Math.round((24 + mineLv * 18 + plots * 10) * stageScale * prestigeMult);
  const essencePerMin = Number(((0.6 + alchLv * 0.45 + plots * 0.18) * Math.sqrt(stageScale)).toFixed(1));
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
    rarity = Math.random() < 0.25 ? 'mythic' : 'legendary';
    isPityTriggered = true;
  } else {
    const r = Math.random();
    if (r < 0.03) rarity = 'mythic';
    else if (r < 0.13) rarity = 'legendary';
    else if (r < 0.36) rarity = 'epic';
    else if (r < 0.72) rarity = 'rare';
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

  const baseAtk = Math.round((slot === 'weapon' || slot === 'ring' ? 16 : 8) * rarityMult * stageScale);
  const baseHp = Math.round((slot === 'armor' || slot === 'amulet' ? 95 : 42) * rarityMult * stageScale);

  const affixCount =
    rarity === 'common' ? 1 : rarity === 'rare' ? 1 : rarity === 'epic' ? 2 : rarity === 'legendary' ? 3 : 4;

  const affixes: EquipmentAffix[] = [];
  const pool: Array<{ stat: EquipmentAffix['stat']; labelFn: (v: number) => string; min: number; max: number }> = [
    { stat: 'atkPct', labelFn: (v) => `+${v}% Атака`, min: 6, max: 22 },
    { stat: 'hpPct', labelFn: (v) => `+${v}% Здоровье`, min: 8, max: 26 },
    { stat: 'critChance', labelFn: (v) => `+${v}% Шанс крита`, min: 3, max: 11 },
    { stat: 'statusPower', labelFn: (v) => `+${v}% Стихийный урон`, min: 10, max: 30 },
    { stat: 'goldBonus', labelFn: (v) => `+${v}% Добыча золота`, min: 8, max: 24 },
  ];

  for (let i = 0; i < affixCount; i++) {
    const pick = pool[(i + Math.floor(Math.random() * pool.length)) % pool.length];
    const val = Math.round((pick.min + Math.random() * (pick.max - pick.min)) * (0.8 + rarityMult * 0.2));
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
  const pool: Array<{ stat: EquipmentAffix['stat']; labelFn: (v: number) => string; min: number; max: number }> = [
    { stat: 'atkPct', labelFn: (v) => `+${v}% Атака`, min: 8, max: 26 },
    { stat: 'hpPct', labelFn: (v) => `+${v}% Здоровье`, min: 10, max: 28 },
    { stat: 'critChance', labelFn: (v) => `+${v}% Шанс крита`, min: 4, max: 13 },
    { stat: 'statusPower', labelFn: (v) => `+${v}% Стихийный урон`, min: 12, max: 34 },
  ];
  const newAffixes = item.affixes.map(() => {
    const pick = pool[Math.floor(Math.random() * pool.length)];
    const val = Math.round((pick.min + Math.random() * (pick.max - pick.min)) * (0.85 + rarityMult * 0.22));
    return {
      stat: pick.stat,
      value: val,
      label: pick.labelFn(val),
    };
  });
  return { ...item, affixes: newAffixes };
}

export function getHeroUpgradeGoldCost(level: number): number {
  return Math.round(35 * Math.pow(1.22, level - 1));
}

export function getBuildingUpgradeCost(defId: string, currentLv: number): { gold: number; essence: number } {
  const def = CITADEL_BUILDINGS.find((b) => b.id === defId)!;
  return {
    gold: Math.round(def.baseGoldCost * Math.pow(1.38, currentLv)),
    essence: def.baseEssenceCost > 0 ? Math.round(def.baseEssenceCost * Math.pow(1.32, currentLv)) : 0,
  };
}

export function getTalentUpgradeCost(talentId: string, currentRank: number): number {
  const def = TALENT_TREE.find((t) => t.id === talentId)!;
  return Math.round(def.costEssenceBase * Math.pow(1.35, currentRank));
}

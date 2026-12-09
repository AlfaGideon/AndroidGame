export type ElementType = 'fire' | 'ice' | 'lightning' | 'poison' | 'arcane';
export type HeroRole = 'tank' | 'dps' | 'support' | 'control' | 'summoner';
export type Rarity = 'common' | 'rare' | 'epic' | 'legendary' | 'mythic';
export type EquipSlot = 'weapon' | 'armor' | 'amulet' | 'ring';

export interface HeroDefinition {
  id: string;
  name: string;
  title: string;
  role: HeroRole;
  element: ElementType;
  colorHex: string;
  baseHp: number;
  baseAtk: number;
  attackSpeed: number; // attacks per second
  range: number;
  ultName: string;
  ultDesc: string;
  ultCooldown: number;
  lore: string;
  unlockStage: number;
  unlockGemsCost: number;
}

export interface HeroSaveState {
  id: string;
  unlocked: boolean;
  level: number;
  stars: number; // 1..5
  gridSlot: number | null; // 0..5 (Front row: 0,1,2 | Back row: 3,4,5) or null if bench/expedition
  equippedIds: Partial<Record<EquipSlot, string>>;
}

export interface EquipmentAffix {
  stat: 'atkPct' | 'hpPct' | 'critChance' | 'critMult' | 'statusPower' | 'goldBonus';
  label: string;
  value: number;
}

export interface EquipmentItem {
  uid: string;
  name: string;
  slot: EquipSlot;
  rarity: Rarity;
  tier: number;
  element: ElementType;
  baseAtk: number;
  baseHp: number;
  affixes: EquipmentAffix[];
  evolved?: boolean;
}

export interface GridRelic {
  uid: string;
  defId: string;
  tier: number; // 1..5 (Merge-2 upgradeable!)
  cellIndex: number | null; // 0..15 on 4x4 Backpack Grid
}

export interface RelicDefinition {
  id: string;
  name: string;
  element: ElementType;
  iconEmoji: string;
  colorHex: string;
  desc: string;
  atkBonusPct: number;
  hpBonusPct: number;
  adjacencySynergyBonusPct: number;
  evolutionPartnerId?: string;
  evolvedResultName?: string;
}

export interface CitadelBuildingDef {
  id: string;
  name: string;
  npcMaster: string;
  npcQuote: string;
  desc: string;
  baseGoldCost: number;
  baseEssenceCost: number;
  effectPerLevelLabel: string;
}

export interface TalentNodeDef {
  id: string;
  branch: 'might' | 'elements' | 'prosperity';
  name: string;
  desc: string;
  maxRank: number;
  costEssenceBase: number;
  bonusPerRank: number;
}

export interface BiomeDefinition {
  id: string;
  name: string;
  stageStart: number;
  stageEnd: number;
  groundColor: string;
  fogColor: string;
  accentColor: string;
  envRuleDesc: string;
  loreIntro: string;
}

export type EnemyArchetype = 'swarm' | 'shield_tank' | 'sniper' | 'healer' | 'kamikaze' | 'boss' | 'golden_goblin';
export type EliteAffix = 'vampiric' | 'haste' | 'armored' | 'splitter';

export interface EnemyBlueprint {
  id: string;
  name: string;
  archetype: EnemyArchetype;
  element: ElementType;
  colorHex: string;
  hpMult: number;
  atkMult: number;
  speed: number;
  scale: number;
  lore: string;
}

export interface PathNodeChoice {
  id: string;
  type: 'battle' | 'elite' | 'merchant' | 'event_dnd' | 'shrine' | 'boss';
  title: string;
  subtitle: string;
  rewardHint: string;
}

export interface DndEventDef {
  id: string;
  title: string;
  npcSpeaker: string;
  story: string;
  dcDifficulty: number; // D20 roll target
  statTested: string;
  choiceRiskLabel: string;
  choiceSafeLabel: string;
  successText: string;
  failText: string;
  safeText: string;
}

export interface ExpeditionMissionState {
  id: string;
  title: string;
  durationSec: number;
  heroId: string | null;
  startedAt: number | null;
  rewardGold: number;
  rewardEssence: number;
  rewardGems: number;
}

export interface QuestDef {
  id: string;
  title: string;
  target: number;
  statKey: 'enemiesKilled' | 'mergesDone' | 'bossesDefeated' | 'stagesCleared' | 'chestsOpened';
  rewardGems: number;
  rewardSeasonXp: number;
}

export interface GameSaveData {
  version: number;
  lastSavedAt: number;

  // Currencies
  gold: number;
  gems: number;
  essences: number;
  eternityShards: number;

  // Campaign & Modes
  currentStage: number; // 1..50+
  maxStageReached: number;
  towerFloor: number;
  activeMode: 'campaign' | 'tower';
  heatCurseLevel: number; // 0..5 (+reward multiplier, +enemy power)
  territoryPlotsUnlocked: number; // 1..12 expandable island plots

  // Heroes & Formation (2x3 Tactical Grid)
  heroes: HeroSaveState[];

  // Backpack 4x4 Synergy & Merge Grid
  backpackRelics: GridRelic[];

  // Equipment Inventory & Pity
  inventory: EquipmentItem[];
  autoSalvageCommon: boolean;
  chestPityCounter: number; // 0..10 -> guaranteed Legendary/Mythic at 10

  // Citadel Buildings & Talents & Prestige
  buildings: Record<string, number>;
  talents: Record<string, number>;
  prestigeCount: number;

  // Relics chosen from Bosses (permanent run/ascension artifacts)
  bossTrophies: string[];

  // Meta Tracking, Quests, Season Pass & Codex
  stats: {
    enemiesKilled: number;
    mergesDone: number;
    bossesDefeated: number;
    stagesCleared: number;
    chestsOpened: number;
    highestDps: number;
  };
  claimedQuestIds: string[];
  seasonXp: number;
  claimedSeasonTiers: number[];
  dailyGiftLastClaimDay: string;

  discoveredEnemyIds: string[];
  discoveredRelicIds: string[];
  claimedCodexIds: string[];

  // Expeditions
  expeditions: ExpeditionMissionState[];

  // Settings
  settings: {
    soundEnabled: boolean;
    musicEnabled: boolean;
    hapticsEnabled: boolean;
    screenShakeEnabled: boolean;
    cameraAngle: 'iso' | 'topdown' | 'arena';
    battleSpeed: 1 | 2 | 3;
    autoUlt: boolean;
  };
}

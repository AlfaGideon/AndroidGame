export type ElementType = 'fire' | 'ice' | 'lightning' | 'poison' | 'arcane';
export type HeroStanceId =
  | 'bastion_guard'
  | 'frost_arcanist'
  | 'goblin_machinist'
  | 'shadow_reaper'
  | 'thunder_warlord';
export type Rarity = 'common' | 'rare' | 'epic' | 'legendary' | 'mythic';
export type EquipSlot = 'weapon' | 'armor' | 'amulet' | 'ring';

export interface HeroStanceDefinition {
  id: HeroStanceId;
  name: string;
  title: string;
  element: ElementType;
  colorHex: string;
  shape: 'knight' | 'mage' | 'berserker';
  hpMultiplier: number;
  atkMultiplier: number;
  attackSpeed: number; // attacks per second
  range: number;
  moveSpeed: number;
  activeSkillName: string;
  activeSkillDesc: string;
  activeCooldown: number;
  ultName: string;
  ultDesc: string;
  ultCooldown: number;
  passiveDesc: string;
  lore: string;
}

export interface CompanionPetDef {
  id: string;
  name: string;
  element: ElementType;
  emoji: string;
  colorHex: string;
  atkRatio: number; // % of hero ATK
  attackSpeed: number;
  passiveBonusLabel: string;
  lore: string;
  unlockStage: number;
  unlockGemsCost: number;
}

export interface SingleHeroState {
  customName: string;
  level: number;
  rankStars: number; // 1..10 Ascension Star Ranks
  activeStance: HeroStanceId;
  statPointsAvailable: number;
  allocatedStats: {
    might: number; // +ATK & Crit Mult
    vitality: number; // +MaxHP & Regen
    agility: number; // +Attack Speed & Crit Chance
    wisdom: number; // +Skill/Reaction Power & Cooldown Speed
  };
  equippedIds: Partial<Record<EquipSlot, string>>;
  activePetId: string | null;
  unlockedPetIds: string[];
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
  upgradeLevel: number; // +0..+15 smithing enhancement!
  element: ElementType;
  baseAtk: number;
  baseHp: number;
  affixes: EquipmentAffix[];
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

export type EnemyArchetype =
  | 'swarm'
  | 'shield_tank'
  | 'sniper'
  | 'healer'
  | 'kamikaze'
  | 'boss'
  | 'golden_goblin';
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

export type MapNodeType = 'combat' | 'elite_hunt' | 'goblin_bazaar' | 'campfire_shrine' | 'dnd_event';

export interface BranchingNodeOption {
  id: string;
  type: MapNodeType;
  title: string;
  desc: string;
  rewardText: string;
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

export interface RunCardBuff {
  id: string;
  name: string;
  desc: string;
  atkBonusPct?: number;
  hpBonusPct?: number;
  critBonusPct?: number;
  lifestealPct?: number;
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

  // Single Protagonist Hero!
  hero: SingleHeroState;

  // Roguelike Run Perks / Cards collected during current run
  activeRunCards: string[];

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

  // Guild Mercenary Expeditions
  expeditions: ExpeditionMissionState[];

  // Settings
  settings: {
    soundEnabled: boolean;
    musicEnabled: boolean;
    hapticsEnabled: boolean;
    screenShakeEnabled: boolean;
    cameraAngle: 'iso' | 'topdown' | 'arena';
    battleSpeed: 1 | 2 | 3;
    autoCastSkills: boolean;
  };
}

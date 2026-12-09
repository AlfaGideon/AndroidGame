import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  Award,
  Backpack,
  BookOpen,
  Castle,
  Coins,
  Crown,
  Dices,
  Flame,
  Gem,
  Gift,
  Hammer,
  MapPin,
  PackageOpen,
  Settings,
  Shield,
  Sparkles,
  Swords,
  Trophy,
  Volume2,
  VolumeX,
  Zap,
} from 'lucide-react';
import { soundEngine } from '../audio/soundEngine';
import {
  BIOMES,
  BOSS_TROPHY_CHOICES,
  CITADEL_BUILDINGS,
  COMPANION_PETS,
  DND_EVENTS,
  ELEMENT_META,
  ENEMY_BLUEPRINTS,
  HERO_STANCES,
  QUEST_LIST,
  RARITY_META,
  RELIC_CATALOG,
  RUN_CARDS_POOL,
  TALENT_TREE,
} from '../data/catalogs';
import {
  BattleArena3D,
  type BattleSnapshot,
  type ManualActionQueue,
} from '../engine/BattleArena3D';
import {
  computeHeroCombatProfile,
  computeIdleProductionRates,
  createInitialGameSave,
  getBuildingUpgradeCost,
  getEquipEnhanceGoldCost,
  getHeroUpgradeGoldCost,
  getTalentUpgradeCost,
  loadGameSave,
  migrateAndNormalizeSave,
  persistGameSave,
  rerollEquipmentAffixes,
  rollEquipmentChest,
} from '../save/saveManager';
import type {
  BranchingNodeOption,
  DndEventDef,
  EquipSlot,
  EquipmentItem,
  GameSaveData,
  HeroStanceId,
} from '../types';

type GameNavTab = 'battle' | 'hero' | 'backpack' | 'citadel' | 'codex';

interface BastionGameAppProps {
  onOpenPlannerStudio?: () => void;
}

const SLOT_LABELS: Record<EquipSlot, string> = {
  weapon: 'Оружие',
  armor: 'Броня',
  amulet: 'Амулет',
  ring: 'Кольцо',
};

const SALVAGE_VALUES: Record<EquipmentItem['rarity'], { gold: number; ess: number }> = {
  common: { gold: 40, ess: 4 },
  rare: { gold: 90, ess: 8 },
  epic: { gold: 180, ess: 14 },
  legendary: { gold: 380, ess: 24 },
  mythic: { gold: 800, ess: 40 },
};

function shuffleArray<T>(arr: T[]): T[] {
  const copy = [...arr];
  for (let i = copy.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [copy[i], copy[j]] = [copy[j], copy[i]];
  }
  return copy;
}

export const BastionGameApp: React.FC<BastionGameAppProps> = ({ onOpenPlannerStudio }) => {
  const initialBoot = useMemo(() => loadGameSave(), []);
  const [save, setSave] = useState<GameSaveData>(initialBoot.save);
  const [offlineReport, setOfflineReport] = useState<{
    sec: number;
    gold: number;
    essence: number;
  } | null>(() =>
    initialBoot.offlineSec >= 20
      ? {
          sec: initialBoot.offlineSec,
          gold: initialBoot.offlineGold,
          essence: initialBoot.offlineEssence,
        }
      : null
  );

  const [activeTab, setActiveTab] = useState<GameNavTab>('battle');
  const [citadelSubTab, setCitadelSubTab] = useState<
    'buildings' | 'talents' | 'expeditions' | 'prestige'
  >('buildings');
  const [heroSubTab, setHeroSubTab] = useState<'overview' | 'forge' | 'pets'>('overview');
  const [codexSubTab, setCodexSubTab] = useState<'quests' | 'bestiary' | 'shop' | 'settings'>(
    'quests'
  );

  const [selectedBackpackCell, setSelectedBackpackCell] = useState<number | null>(null);
  const [showDpsDrawer, setShowDpsDrawer] = useState<boolean>(false);
  const [onboardingDismissed, setOnboardingDismissed] = useState<boolean>(
    () => initialBoot.save.stats.enemiesKilled > 5
  );

  // Branching Path / Bazaar / DnD / Boss Trophy Modals
  const [showBranching, setShowBranching] = useState<boolean>(false);
  const [branchingOptions, setBranchingOptions] = useState<BranchingNodeOption[]>([]);
  const [bazaarOpen, setBazaarOpen] = useState<boolean>(false);
  const [activeDndEvent, setActiveDndEvent] = useState<DndEventDef | null>(null);
  const [dndRollResult, setDndRollResult] = useState<{ roll: number; text: string } | null>(null);
  const [pendingBossTrophyModal, setPendingBossTrophyModal] = useState<boolean>(false);
  const [trophyChoices, setTrophyChoices] = useState<typeof BOSS_TROPHY_CHOICES>([]);
  const [chapterBanner, setChapterBanner] = useState<string | null>(null);
  const [boost2xTimer, setBoost2xTimer] = useState<number>(0);
  const [toast, setToast] = useState<string | null>(null);
  const [importJsonDraft, setImportJsonDraft] = useState<string>('');

  const manualActionsRef = useRef<ManualActionQueue>({
    dash: false,
    activeSkill: false,
    ultimate: false,
  });
  const eliteHuntBonusWaveRef = useRef<boolean>(false);

  const [battleSnap, setBattleSnap] = useState<BattleSnapshot>({
    waveInStage: 1,
    enemiesAlive: 3,
    bossName: null,
    bossHpPct: null,
    bossEnraged: false,
    bossSlamWarning: false,
    goblinActive: false,
    comboCount: 0,
    currentDps: 0,
    heroHud: {
      name: save.hero.customName,
      stanceName: 'Страж Солнечного Бастиона',
      element: 'fire',
      colorHex: '#f97316',
      hp: 1,
      maxHp: 1,
      shield: 0,
      dashChargePct: 100,
      activeSkillName: 'Навык',
      activeSkillChargePct: 0,
      ultName: 'Ультимейт',
      ultChargePct: 0,
      heroDamage: 0,
      summonDamage: 0,
      bastionDamage: 0,
      activeSummonsCount: 0,
    },
    floatingTexts: [],
  });

  const showToast = (msg: string) => {
    setToast(msg);
    window.setTimeout(() => {
      setToast((prev) => (prev === msg ? null : prev));
    }, 3200);
  };

  // Sync audio & haptics settings
  useEffect(() => {
    soundEngine.configure(
      save.settings.soundEnabled,
      save.settings.musicEnabled,
      save.settings.hapticsEnabled
    );
  }, [save.settings.soundEnabled, save.settings.musicEnabled, save.settings.hapticsEnabled]);

  // Auto-save on changes + Android lifecycle pause/hide guard!
  const latestSaveRef = useRef(save);
  latestSaveRef.current = save;

  useEffect(() => {
    persistGameSave(save);
  }, [save]);

  useEffect(() => {
    const handleVisibilityOrHide = () => {
      persistGameSave(latestSaveRef.current);
    };
    document.addEventListener('visibilitychange', handleVisibilityOrHide);
    window.addEventListener('pagehide', handleVisibilityOrHide);
    return () => {
      document.removeEventListener('visibilitychange', handleVisibilityOrHide);
      window.removeEventListener('pagehide', handleVisibilityOrHide);
    };
  }, []);

  // When returning to the battle tab, force the 3D canvas to re-measure its container
  useEffect(() => {
    if (activeTab === 'battle') {
      const t = window.setTimeout(() => window.dispatchEvent(new Event('resize')), 80);
      return () => window.clearTimeout(t);
    }
  }, [activeTab]);

  // Passive 1-second Idle Tick (Mines + Boost countdown)
  useEffect(() => {
    const timer = window.setInterval(() => {
      setBoost2xTimer((t) => Math.max(0, t - 1));
      setSave((prev) => {
        const { goldPerMin } = computeIdleProductionRates(prev);
        const passivePerSec = Math.max(1, Math.round(goldPerMin / 60));
        return {
          ...prev,
          gold: prev.gold + passivePerSec,
        };
      });
    }, 1000);
    return () => window.clearInterval(timer);
  }, []);

  const profile = useMemo(() => computeHeroCombatProfile(save), [save]);
  const idleRates = useMemo(() => computeIdleProductionRates(save), [save]);

  const activeStageNum = save.activeMode === 'tower' ? save.towerFloor : save.currentStage;
  const currentBiome =
    BIOMES.find((b) => activeStageNum >= b.stageStart && activeStageNum <= b.stageEnd) ||
    BIOMES[BIOMES.length - 1];
  const activeStance =
    HERO_STANCES.find((s) => s.id === save.hero.activeStance) || HERO_STANCES[0];
  const activePet = COMPANION_PETS.find((p) => p.id === save.hero.activePetId) || null;

  // ==================== BATTLE ENGINE CALLBACKS ====================
  const handleEnemyKilled = (
    enemyId: string,
    goldReward: number,
    essenceReward: number,
    gemReward: number,
    isBoss: boolean
  ) => {
    setOnboardingDismissed(true);
    const mult = boost2xTimer > 0 ? 2 : 1;
    setSave((prev) => {
      const discovered = prev.discoveredEnemyIds.includes(enemyId)
        ? prev.discoveredEnemyIds
        : [...prev.discoveredEnemyIds, enemyId];
      return {
        ...prev,
        gold: prev.gold + goldReward * mult,
        essences: prev.essences + essenceReward * mult,
        gems: prev.gems + gemReward,
        discoveredEnemyIds: discovered,
        stats: {
          ...prev.stats,
          enemiesKilled: prev.stats.enemiesKilled + 1,
          bossesDefeated: prev.stats.bossesDefeated + (isBoss ? 1 : 0),
        },
      };
    });
  };

  const handleStageWaveCleared = (isStageComplete: boolean, wasMajorBoss: boolean) => {
    if (!isStageComplete) return;

    setSave((prev) => {
      if (prev.activeMode === 'tower') {
        return {
          ...prev,
          towerFloor: prev.towerFloor + 1,
          gems: prev.gems + 12,
          essences: prev.essences + 4,
          stats: { ...prev.stats, stagesCleared: prev.stats.stagesCleared + 1 },
        };
      }

      const nextStage = prev.currentStage + 1;
      const newMax = Math.max(prev.maxStageReached, nextStage);

      const enteredNewBiome = BIOMES.find((b) => b.stageStart === nextStage);
      if (enteredNewBiome) {
        setChapterBanner(`${enteredNewBiome.name} — ${enteredNewBiome.loreIntro}`);
        window.setTimeout(() => setChapterBanner(null), 5000);
      }

      return {
        ...prev,
        currentStage: nextStage,
        maxStageReached: newMax,
        seasonXp: prev.seasonXp + 25,
        stats: { ...prev.stats, stagesCleared: prev.stats.stagesCleared + 1 },
      };
    });

    if (wasMajorBoss) {
      setTrophyChoices(shuffleArray(BOSS_TROPHY_CHOICES).slice(0, 3));
      setPendingBossTrophyModal(true);
    }
  };

  const handleHeroDefeated = () => {
    // Safe farm fallback: retreat one stage so the hero can farm and regroup
    setSave((prev) => {
      if (prev.activeMode === 'tower') {
        return { ...prev, towerFloor: Math.max(1, prev.towerFloor - 1) };
      }
      return { ...prev, currentStage: Math.max(1, prev.currentStage - 1) };
    });
    showToast(
      'Герой пал в бою! Он отступил на безопасную стадию для фарма — прокачай его во вкладке «Герой».'
    );
  };

  const handleSnapshotUpdate = (snap: BattleSnapshot) => {
    setBattleSnap(snap);
    if (snap.currentDps > 0) {
      setSave((prev) =>
        snap.currentDps > prev.stats.highestDps
          ? { ...prev, stats: { ...prev.stats, highestDps: snap.currentDps } }
          : prev
      );
    }
  };

  // ==================== PLAYER ACTIONS ====================
  const handleClaimOffline = (doubleBonus = false) => {
    if (!offlineReport) return;
    const mult = doubleBonus ? 2 : 1;
    soundEngine.playMerge(3);
    setSave((prev) => ({
      ...prev,
      gold: prev.gold + offlineReport.gold * mult,
      essences: prev.essences + offlineReport.essence * mult,
    }));
    setOfflineReport(null);
    showToast('Офлайн-сокровища Цитадели получены!');
  };

  const handleBuyOrCraftRelic = () => {
    const costGold = 75 + save.backpackRelics.length * 30;
    if (save.gold < costGold) {
      showToast(`Нужно ${costGold} золота для ковки руны!`);
      return;
    }
    const occupied = new Set(
      save.backpackRelics.map((r) => r.cellIndex).filter((c): c is number => c !== null)
    );
    let freeCell: number | null = null;
    for (let i = 0; i < 16; i++) {
      if (!occupied.has(i)) {
        freeCell = i;
        break;
      }
    }
    if (freeCell === null) {
      showToast('Сетка рюкзака 4×4 заполнена! Слей 2 одинаковые руны пальцем.');
      return;
    }

    const randomDef = RELIC_CATALOG[Math.floor(Math.random() * RELIC_CATALOG.length)];
    soundEngine.playTap();
    setSave((prev) => ({
      ...prev,
      gold: prev.gold - costGold,
      discoveredRelicIds: prev.discoveredRelicIds.includes(randomDef.id)
        ? prev.discoveredRelicIds
        : [...prev.discoveredRelicIds, randomDef.id],
      backpackRelics: [
        ...prev.backpackRelics,
        {
          uid: `rel-${Date.now()}-${Math.random().toString(36).slice(2, 5)}`,
          defId: randomDef.id,
          tier: 1,
          cellIndex: freeCell,
        },
      ],
    }));
    showToast(`Выкована руна: ${randomDef.name}!`);
  };

  const handleBackpackCellTap = (targetCell: number) => {
    if (selectedBackpackCell === null) {
      const hasItem = save.backpackRelics.some((r) => r.cellIndex === targetCell);
      if (hasItem) {
        soundEngine.playTap();
        setSelectedBackpackCell(targetCell);
      }
      return;
    }

    if (selectedBackpackCell === targetCell) {
      setSelectedBackpackCell(null);
      return;
    }

    const sourceRelic = save.backpackRelics.find((r) => r.cellIndex === selectedBackpackCell);
    const destRelic = save.backpackRelics.find((r) => r.cellIndex === targetCell);

    if (!sourceRelic) {
      setSelectedBackpackCell(null);
      return;
    }

    // Merge-2 (Same defId + Same tier < 5)!
    if (
      destRelic &&
      destRelic.defId === sourceRelic.defId &&
      destRelic.tier === sourceRelic.tier &&
      destRelic.tier < 5
    ) {
      const nextTier = destRelic.tier + 1;
      soundEngine.playMerge(nextTier);
      setSave((prev) => ({
        ...prev,
        backpackRelics: prev.backpackRelics
          .filter((r) => r.uid !== sourceRelic.uid)
          .map((r) => (r.uid === destRelic.uid ? { ...r, tier: nextTier } : r)),
        stats: { ...prev.stats, mergesDone: prev.stats.mergesDone + 1 },
      }));
      setSelectedBackpackCell(null);
      showToast(`✨ Слияние! Руна возвышена до Ранга ★${nextTier}!`);
      return;
    }

    // Otherwise swap or move to empty cell
    soundEngine.playTap();
    setSave((prev) => ({
      ...prev,
      backpackRelics: prev.backpackRelics.map((r) => {
        if (r.uid === sourceRelic.uid) return { ...r, cellIndex: targetCell };
        if (destRelic && r.uid === destRelic.uid)
          return { ...r, cellIndex: selectedBackpackCell };
        return r;
      }),
    }));
    setSelectedBackpackCell(null);
  };

  const handleAutoMergeAllRelics = () => {
    let merges = 0;
    let list = [...save.backpackRelics];
    let changed = true;
    while (changed) {
      changed = false;
      for (let i = 0; i < list.length; i++) {
        for (let j = i + 1; j < list.length; j++) {
          if (
            list[i].defId === list[j].defId &&
            list[i].tier === list[j].tier &&
            list[i].tier < 5
          ) {
            list[i] = { ...list[i], tier: list[i].tier + 1 };
            list.splice(j, 1);
            merges++;
            changed = true;
            break;
          }
        }
        if (changed) break;
      }
    }
    if (merges > 0) {
      soundEngine.playMerge(3);
      setSave((prev) => ({
        ...prev,
        backpackRelics: list,
        stats: { ...prev.stats, mergesDone: prev.stats.mergesDone + merges },
      }));
      showToast(`Выполнено авто-слияний рун: ${merges}!`);
    } else {
      showToast('Нет одинаковых пар рун для слияния.');
    }
  };

  const handleOpenEquipmentChest = () => {
    const gemCost = 35;
    if (save.gems < gemCost) {
      showToast(`Нужно ${gemCost} кристаллов! Выполняй квесты и побеждай боссов.`);
      return;
    }

    const { item, nextPity, isPityTriggered } = rollEquipmentChest(
      save.maxStageReached,
      save.chestPityCounter
    );

    soundEngine.playMerge(item.rarity === 'legendary' || item.rarity === 'mythic' ? 5 : 2);

    if (save.autoSalvageCommon && item.rarity === 'common') {
      setSave((prev) => ({
        ...prev,
        gems: prev.gems - gemCost,
        essences: prev.essences + 6,
        chestPityCounter: nextPity,
        stats: { ...prev.stats, chestsOpened: prev.stats.chestsOpened + 1 },
      }));
      showToast('Обычный предмет автоматически разобран в +6 Эссенций!');
      return;
    }

    setSave((prev) => ({
      ...prev,
      gems: prev.gems - gemCost,
      chestPityCounter: nextPity,
      inventory: [item, ...prev.inventory],
      stats: { ...prev.stats, chestsOpened: prev.stats.chestsOpened + 1 },
    }));

    showToast(
      isPityTriggered
        ? `🌟 СРАБОТАЛ ГАРАНТ! Выпал ${RARITY_META[item.rarity].name}: ${item.name}!`
        : `Получен предмет (${RARITY_META[item.rarity].name}): ${item.name}`
    );
  };

  // ==================== SINGLE HERO ACTIONS ====================
  const handleLevelUpHero = () => {
    const cost = getHeroUpgradeGoldCost(save.hero.level);
    if (save.gold < cost) {
      showToast(`Нужно ${cost} золота для повышения уровня!`);
      return;
    }
    soundEngine.playTap();
    setSave((prev) => ({
      ...prev,
      gold: prev.gold - cost,
      hero: {
        ...prev.hero,
        level: prev.hero.level + 1,
        statPointsAvailable: prev.hero.statPointsAvailable + 2,
      },
    }));
    showToast(`⬆️ Герой достиг уровня ${save.hero.level + 1}! +2 очка характеристик!`);
  };

  const handleAscendStar = () => {
    const stars = save.hero.rankStars;
    if (stars >= 10) {
      showToast('Максимальная звезда возвышения (★10) уже достигнута!');
      return;
    }
    const cost = stars * 30;
    if (save.essences < cost) {
      showToast(`Нужно ${cost} эссенций для возвышения звезды!`);
      return;
    }
    soundEngine.playMerge(stars + 1);
    setSave((prev) => ({
      ...prev,
      essences: prev.essences - cost,
      hero: { ...prev.hero, rankStars: prev.hero.rankStars + 1 },
    }));
    showToast(`🌟 Герой возвышен до ★${stars + 1}! Мощь выросла на +35%!`);
  };

  const handleSelectStance = (stanceId: HeroStanceId) => {
    if (save.hero.activeStance === stanceId) return;
    soundEngine.playTap();
    setSave((prev) => ({ ...prev, hero: { ...prev.hero, activeStance: stanceId } }));
    const stance = HERO_STANCES.find((s) => s.id === stanceId);
    showToast(`Стойка изменена: ${stance?.name}! Герой на поле мгновенно перестроился.`);
  };

  const handleAllocateStat = (key: 'might' | 'vitality' | 'agility' | 'wisdom') => {
    if (save.hero.statPointsAvailable <= 0) {
      showToast('Нет свободных очков характеристик! Повысь уровень героя.');
      return;
    }
    soundEngine.playTap();
    setSave((prev) => ({
      ...prev,
      hero: {
        ...prev.hero,
        statPointsAvailable: prev.hero.statPointsAvailable - 1,
        allocatedStats: {
          ...prev.hero.allocatedStats,
          [key]: prev.hero.allocatedStats[key] + 1,
        },
      },
    }));
  };

  const handleRespecStats = () => {
    const totalAllocated =
      save.hero.allocatedStats.might +
      save.hero.allocatedStats.vitality +
      save.hero.allocatedStats.agility +
      save.hero.allocatedStats.wisdom;
    if (totalAllocated <= 0) {
      showToast('Характеристики ещё не распределены.');
      return;
    }
    if (save.essences < 10) {
      showToast('Перераспределение стоит 10 эссенций!');
      return;
    }
    soundEngine.playMerge(2);
    setSave((prev) => ({
      ...prev,
      essences: prev.essences - 10,
      hero: {
        ...prev.hero,
        statPointsAvailable: prev.hero.statPointsAvailable + totalAllocated,
        allocatedStats: { might: 0, vitality: 0, agility: 0, wisdom: 0 },
      },
    }));
    showToast('Характеристики сброшены! Очки возвращены в пул.');
  };

  const handleEquipItem = (item: EquipmentItem) => {
    soundEngine.playTap();
    setSave((prev) => ({
      ...prev,
      hero: {
        ...prev.hero,
        equippedIds: { ...prev.hero.equippedIds, [item.slot]: item.uid },
      },
    }));
    showToast(`Надето: ${item.name} (+${item.upgradeLevel})`);
  };

  const handleEnhanceItem = (item: EquipmentItem) => {
    if (item.upgradeLevel >= 15) {
      showToast('Максимальная заточка +15 уже достигнута!');
      return;
    }
    const cost = getEquipEnhanceGoldCost(item.upgradeLevel);
    if (save.gold < cost) {
      showToast(`Нужно ${cost} золота для заточки у Кузнеца Торвальда!`);
      return;
    }
    soundEngine.playMerge(Math.min(5, 1 + Math.floor(item.upgradeLevel / 3)));
    setSave((prev) => ({
      ...prev,
      gold: prev.gold - cost,
      inventory: prev.inventory.map((it) =>
        it.uid === item.uid ? { ...it, upgradeLevel: it.upgradeLevel + 1 } : it
      ),
    }));
    showToast(`⚒️ ${item.name} заточен до +${item.upgradeLevel + 1}!`);
  };

  const handleReforgeItem = (item: EquipmentItem) => {
    if (save.essences < 8) {
      showToast('Нужно 8 эссенций для перековки у Торвальда!');
      return;
    }
    soundEngine.playMerge(2);
    setSave((prev) => ({
      ...prev,
      essences: prev.essences - 8,
      inventory: prev.inventory.map((it) =>
        it.uid === item.uid ? rerollEquipmentAffixes(it) : it
      ),
    }));
    showToast('Кузнец Торвальд перековал бонусные свойства предмета!');
  };

  const handleSalvageItem = (item: EquipmentItem) => {
    const val = SALVAGE_VALUES[item.rarity];
    soundEngine.playCoinCollect();
    setSave((prev) => {
      const equippedIds = { ...prev.hero.equippedIds };
      (Object.keys(equippedIds) as EquipSlot[]).forEach((sl) => {
        if (equippedIds[sl] === item.uid) delete equippedIds[sl];
      });
      return {
        ...prev,
        gold: prev.gold + val.gold,
        essences: prev.essences + val.ess,
        inventory: prev.inventory.filter((it) => it.uid !== item.uid),
        hero: { ...prev.hero, equippedIds },
      };
    });
    showToast(`Разобран: ${item.name} → +${val.gold} 🪙, +${val.ess} ✨`);
  };

  const handleUnlockOrEquipPet = (petId: string) => {
    const pet = COMPANION_PETS.find((p) => p.id === petId);
    if (!pet) return;
    if (save.hero.unlockedPetIds.includes(petId)) {
      soundEngine.playTap();
      setSave((prev) => ({ ...prev, hero: { ...prev.hero, activePetId: petId } }));
      showToast(`Питомец ${pet.name} теперь сражается рядом с героем!`);
      return;
    }
    const freeByStage = save.maxStageReached >= pet.unlockStage;
    if (!freeByStage && save.gems < pet.unlockGemsCost) {
      showToast(
        `Откроется бесплатно на стадии ${pet.unlockStage} или за ${pet.unlockGemsCost} 💎!`
      );
      return;
    }
    soundEngine.playUltimate();
    setSave((prev) => ({
      ...prev,
      gems: prev.gems - (freeByStage ? 0 : pet.unlockGemsCost),
      hero: {
        ...prev.hero,
        unlockedPetIds: [...prev.hero.unlockedPetIds, petId],
        activePetId: petId,
      },
    }));
    showToast(`🎉 Питомец ${pet.name} присоединился к герою!`);
  };

  // ==================== BRANCHING PATH (Slay-the-Spire style) ====================
  const handleTriggerBranching = () => {
    const pool: BranchingNodeOption[] = [
      {
        id: 'node_elite',
        type: 'elite_hunt',
        title: 'Элитный Охотник',
        desc: 'Следопыт ведёт героя на охоту за элитным отрядом: следующая волна будет усилена, но награда — карта похода и двойной лут!',
        rewardText: 'Бонусная элитная волна + Карта похода (Run Card)',
      },
      {
        id: 'node_bazaar',
        type: 'goblin_bazaar',
        title: 'Гоблинский Базар',
        desc: 'Торговец Зубокрут развернул прилавок прямо на тропе: эссенции, кристаллы и руны за золото — без риска и очередей.',
        rewardText: 'Торговля: эссенции / кристаллы / руны за золото',
      },
      {
        id: 'node_camp',
        type: 'campfire_shrine',
        title: 'Костёр-Алтарь',
        desc: 'Тёплый костёр и древний алтарь: герой передохнёт, напитается стихиями и получит очко характеристик.',
        rewardText: '+Эссенции, +Золото и +1 очко характеристик',
      },
      {
        id: 'node_dnd',
        type: 'dnd_event',
        title: 'Событие D20',
        desc: 'Случайная встреча на пути: брось кубик D20 вместе с Мудростью (или Мощью) героя и испытай удачу!',
        rewardText: 'Проверка D20 + характеристика героя → кристаллы',
      },
    ];
    setBranchingOptions(shuffleArray(pool).slice(0, 3));
    setShowBranching(true);
  };

  const handleBranchingChoice = (option: BranchingNodeOption) => {
    soundEngine.playTap();
    if (option.type === 'elite_hunt') {
      eliteHuntBonusWaveRef.current = true;
      const available = RUN_CARDS_POOL.filter((c) => !save.activeRunCards.includes(c.id));
      if (available.length > 0) {
        const card = available[Math.floor(Math.random() * available.length)];
        setSave((prev) => ({
          ...prev,
          activeRunCards: [...prev.activeRunCards, card.id],
        }));
        showToast(`🏹 Элитная охота назначена! Получена карта похода: «${card.name}» — ${card.desc}`);
      } else {
        setSave((prev) => ({ ...prev, gems: prev.gems + 40 }));
        showToast('🏹 Элитная охота назначена! Все карты уже собраны — вместо них +40 💎.');
      }
      setShowBranching(false);
      return;
    }
    if (option.type === 'goblin_bazaar') {
      setShowBranching(false);
      setBazaarOpen(true);
      return;
    }
    if (option.type === 'campfire_shrine') {
      const essGain = 8 + save.currentStage * 2;
      const goldGain = 120 + save.currentStage * 35;
      soundEngine.playMerge(3);
      setSave((prev) => ({
        ...prev,
        essences: prev.essences + essGain,
        gold: prev.gold + goldGain,
        hero: { ...prev.hero, statPointsAvailable: prev.hero.statPointsAvailable + 1 },
      }));
      showToast(`🔥 Костёр-Алтарь: +${essGain} ✨, +${goldGain} 🪙 и +1 очко характеристик!`);
      setShowBranching(false);
      return;
    }
    // dnd_event
    setShowBranching(false);
    handleTriggerDndNode();
  };

  const handleBazaarBuy = (kind: 'essences' | 'gems' | 'relic') => {
    if (kind === 'essences') {
      if (save.gold < 300) {
        showToast('Нужно 300 золота!');
        return;
      }
      soundEngine.playCoinCollect();
      setSave((prev) => ({ ...prev, gold: prev.gold - 300, essences: prev.essences + 15 }));
      showToast('Куплено: +15 стихийных эссенций ✨');
      return;
    }
    if (kind === 'gems') {
      if (save.gold < 500) {
        showToast('Нужно 500 золота!');
        return;
      }
      soundEngine.playCoinCollect();
      setSave((prev) => ({ ...prev, gold: prev.gold - 500, gems: prev.gems + 25 }));
      showToast('Куплено: +25 звёздных кристаллов 💎');
      return;
    }
    // relic
    const costGold = 250;
    if (save.gold < costGold) {
      showToast(`Нужно ${costGold} золота!`);
      return;
    }
    const occupied = new Set(
      save.backpackRelics.map((r) => r.cellIndex).filter((c): c is number => c !== null)
    );
    let freeCell: number | null = null;
    for (let i = 0; i < 16; i++) {
      if (!occupied.has(i)) {
        freeCell = i;
        break;
      }
    }
    if (freeCell === null) {
      showToast('Сетка рюкзака 4×4 заполнена!');
      return;
    }
    const randomDef = RELIC_CATALOG[Math.floor(Math.random() * RELIC_CATALOG.length)];
    soundEngine.playMerge(2);
    setSave((prev) => ({
      ...prev,
      gold: prev.gold - costGold,
      discoveredRelicIds: prev.discoveredRelicIds.includes(randomDef.id)
        ? prev.discoveredRelicIds
        : [...prev.discoveredRelicIds, randomDef.id],
      backpackRelics: [
        ...prev.backpackRelics,
        {
          uid: `rel-bazaar-${Date.now()}`,
          defId: randomDef.id,
          tier: 1,
          cellIndex: freeCell,
        },
      ],
    }));
    showToast(`Куплена руна: ${randomDef.name}!`);
  };

  const handleTriggerDndNode = () => {
    const pick = DND_EVENTS[Math.floor(Math.random() * DND_EVENTS.length)];
    setDndRollResult(null);
    setActiveDndEvent(pick);
  };

  const handleResolveDndChoice = (riskRoll: boolean) => {
    if (!activeDndEvent) return;
    if (!riskRoll) {
      const goldGain = 120 + save.currentStage * 40;
      soundEngine.playCoinCollect();
      setSave((prev) => ({
        ...prev,
        gold: prev.gold + goldGain,
        essences: prev.essences + 6,
      }));
      setDndRollResult({
        roll: 20,
        text: `${activeDndEvent.safeText} (+${goldGain} 🪙, +6 ✨)`,
      });
      return;
    }

    const roll = 1 + Math.floor(Math.random() * 20);
    const usesMight = activeDndEvent.id === 'event_cursed_blacksmith';
    const statMod = usesMight
      ? save.hero.allocatedStats.might
      : save.hero.allocatedStats.wisdom;
    const total = roll + statMod;
    const success = total >= activeDndEvent.dcDifficulty;
    const modLabel = usesMight
      ? `Мощь ${statMod}`
      : `Мудрость ${statMod}`;
    if (success) {
      soundEngine.playMerge(4);
      setSave((prev) => ({
        ...prev,
        gems: prev.gems + 30,
        essences: prev.essences + 12,
      }));
      setDndRollResult({
        roll,
        text: `🎲 D20 = ${roll} + ${modLabel} = ${total} (Нужно ${activeDndEvent.dcDifficulty}+) — ${activeDndEvent.successText} (+30 💎, +12 ✨)`,
      });
    } else {
      soundEngine.playTap();
      setSave((prev) => ({
        ...prev,
        essences: prev.essences + 4,
      }));
      setDndRollResult({
        roll,
        text: `🎲 D20 = ${roll} + ${modLabel} = ${total} (Нужно ${activeDndEvent.dcDifficulty}+) — ${activeDndEvent.failText} (+4 ✨)`,
      });
    }
  };

  const handlePrestigeAscension = () => {
    if (save.maxStageReached < 10) {
      showToast('Возвышение Престижа открывается с 10-й стадии кампании!');
      return;
    }
    const shardsGain = Math.max(3, Math.floor(save.maxStageReached * 0.8));
    soundEngine.playUltimate();
    setSave((prev) => {
      const newLevel = Math.max(1, Math.floor(prev.hero.level * 0.5));
      const totalAllocated =
        prev.hero.allocatedStats.might +
        prev.hero.allocatedStats.vitality +
        prev.hero.allocatedStats.agility +
        prev.hero.allocatedStats.wisdom;
      return {
        ...prev,
        currentStage: 1,
        towerFloor: 1,
        gold: 250,
        prestigeCount: prev.prestigeCount + 1,
        eternityShards: prev.eternityShards + shardsGain,
        hero: {
          ...prev.hero,
          level: newLevel,
          rankStars: 1,
          statPointsAvailable: Math.max(0, 2 + (newLevel - 1) * 2 - totalAllocated),
        },
      };
    });
    showToast(
      `🌌 Возвышение совершено! Получено +${shardsGain} Камней Вечности (+множитель навсегда)!`
    );
  };

  const hud = battleSnap.heroHud;
  const hudHpPct = Math.max(0, Math.min(100, Math.round((hud.hp / Math.max(1, hud.maxHp)) * 100)));

  return (
    <div className="min-h-screen bg-[#080c18] text-slate-100 flex flex-col max-w-3xl mx-auto border-x border-slate-800/80 shadow-2xl select-none">
      {/* ==================== TOP RESOURCE HUD BAR ==================== */}
      <header className="safe-top sticky top-0 z-30 bg-[#0b1020]/95 backdrop-blur-md border-b border-amber-500/25 px-3 pb-2">
        <div className="flex items-center justify-between gap-2 pt-1">
          <div className="flex items-center gap-2 flex-wrap">
            <div className="flex items-center gap-1 px-2.5 py-1 rounded-xl bg-slate-900 border border-amber-500/35 text-xs font-extrabold text-amber-300">
              <Coins className="w-3.5 h-3.5 text-amber-400" />
              <span>{save.gold.toLocaleString('ru-RU')}</span>
            </div>
            <div className="flex items-center gap-1 px-2.5 py-1 rounded-xl bg-slate-900 border border-sky-500/35 text-xs font-extrabold text-sky-300">
              <Gem className="w-3.5 h-3.5 text-sky-400" />
              <span>{save.gems}</span>
            </div>
            <div className="flex items-center gap-1 px-2.5 py-1 rounded-xl bg-slate-900 border border-purple-500/35 text-xs font-extrabold text-purple-300">
              <Sparkles className="w-3.5 h-3.5 text-purple-400" />
              <span>{save.essences}</span>
            </div>
          </div>

          <div className="flex items-center gap-1.5">
            <button
              onClick={() => {
                if (boost2xTimer <= 0) {
                  soundEngine.playMerge(3);
                  setBoost2xTimer(90);
                  showToast('🔥 Активировано Благословение Бастиона: x2 Золота и Эссенций на 90 сек!');
                }
              }}
              className={`px-2.5 py-1.5 rounded-xl text-[11px] font-extrabold border transition min-h-[36px] ${
                boost2xTimer > 0
                  ? 'bg-amber-500/25 border-amber-400 text-amber-200 animate-pulse'
                  : 'bg-slate-900 border-slate-700 text-amber-300 hover:border-amber-400'
              }`}
            >
              {boost2xTimer > 0 ? `x2 (${boost2xTimer}с)` : '⚡ Бонус x2'}
            </button>

            <button
              onClick={() =>
                setSave((prev) => ({
                  ...prev,
                  settings: { ...prev.settings, soundEnabled: !prev.settings.soundEnabled },
                }))
              }
              className="p-2 rounded-xl bg-slate-900 border border-slate-800 text-slate-300 min-h-[36px] min-w-[36px] flex items-center justify-center"
              title="Звук ВКЛ/ВЫКЛ"
            >
              {save.settings.soundEnabled ? (
                <Volume2 className="w-4 h-4 text-emerald-400" />
              ) : (
                <VolumeX className="w-4 h-4 text-slate-500" />
              )}
            </button>
          </div>
        </div>
      </header>

      {/* Toast Notification */}
      {toast && (
        <div className="fixed top-16 left-1/2 -translate-x-1/2 z-50 max-w-md w-[92%] bg-slate-900/95 border border-amber-400/60 text-amber-100 px-4 py-2.5 rounded-2xl shadow-2xl text-xs font-bold text-center">
          {toast}
        </div>
      )}

      {/* Chapter Illustrated Banner */}
      {chapterBanner && (
        <div className="mx-3 mt-2 p-3 rounded-2xl bg-gradient-to-r from-amber-950/90 via-indigo-950/90 to-slate-900 border border-amber-400/50 text-xs text-amber-100 font-semibold shadow-lg">
          📜 {chapterBanner}
        </div>
      )}

      {/* ==================== OFFLINE IDLE CHEST MODAL ==================== */}
      {offlineReport && (
        <div className="fixed inset-0 z-50 bg-black/75 backdrop-blur-sm flex items-center justify-center p-4">
          <div className="bg-slate-900 border border-amber-400/50 rounded-3xl p-5 max-w-sm w-full space-y-4 shadow-2xl">
            <div className="flex items-center gap-3">
              <div className="w-12 h-12 rounded-2xl bg-amber-500/20 border border-amber-400/40 flex items-center justify-center">
                <PackageOpen className="w-6 h-6 text-amber-300" />
              </div>
              <div>
                <h2 className="text-base font-extrabold text-white">Сундук Офлайн-Добычи!</h2>
                <p className="text-xs text-slate-400">
                  Герой сражался {Math.floor(offlineReport.sec / 60)} мин{' '}
                  {offlineReport.sec % 60} сек
                </p>
              </div>
            </div>
            <div className="bg-slate-950 rounded-2xl p-3.5 border border-slate-800 space-y-1.5 text-xs">
              <div className="flex justify-between">
                <span className="text-slate-300">Добыто Золота:</span>
                <span className="font-extrabold text-amber-300">+{offlineReport.gold} 🪙</span>
              </div>
              <div className="flex justify-between">
                <span className="text-slate-300">Стихийные Эссенции:</span>
                <span className="font-extrabold text-purple-300">+{offlineReport.essence} ✨</span>
              </div>
            </div>
            <div className="grid grid-cols-2 gap-2.5">
              <button
                onClick={() => handleClaimOffline(false)}
                className="py-3 rounded-xl bg-slate-800 hover:bg-slate-700 text-xs font-bold text-white min-h-[48px]"
              >
                Забрать
              </button>
              <button
                onClick={() => handleClaimOffline(true)}
                className="py-3 rounded-xl bg-amber-500 hover:bg-amber-400 text-slate-950 text-xs font-extrabold min-h-[48px]"
              >
                ⚡ Забрать x2 Бонус!
              </button>
            </div>
          </div>
        </div>
      )}

      {/* ==================== BOSS TROPHY 1-OF-3 MODAL ==================== */}
      {pendingBossTrophyModal && (
        <div className="fixed inset-0 z-50 bg-black/80 backdrop-blur-sm flex items-center justify-center p-4">
          <div className="bg-slate-900 border border-amber-400/60 rounded-3xl p-5 max-w-md w-full space-y-3.5 shadow-2xl">
            <div className="text-center space-y-1">
              <span className="text-[11px] font-extrabold uppercase tracking-wider text-amber-400">
                Повержен Босс Главы!
              </span>
              <h2 className="text-base font-extrabold text-white">
                Выбери Древний Трофей Бастиона (1 из 3)
              </h2>
            </div>
            <div className="space-y-2">
              {trophyChoices.map((tr) => {
                const owned = save.bossTrophies.includes(tr.id);
                return (
                  <button
                    key={tr.id}
                    onClick={() => {
                      soundEngine.playMerge(5);
                      setSave((prev) => ({
                        ...prev,
                        bossTrophies: owned ? prev.bossTrophies : [...prev.bossTrophies, tr.id],
                        gems: prev.gems + (owned ? 45 : 15),
                      }));
                      setPendingBossTrophyModal(false);
                      showToast(`Трофей «${tr.name}» ${owned ? 'превращён в +45 💎' : 'получен!'}`);
                    }}
                    className="w-full text-left p-3.5 rounded-2xl bg-slate-950 hover:bg-indigo-950/50 border border-amber-500/40 transition min-h-[56px]"
                  >
                    <div className="flex items-center justify-between">
                      <span className="text-xs font-extrabold text-amber-300">🏆 {tr.name}</span>
                      {owned && (
                        <span className="text-[10px] text-emerald-300">+45💎 дубликат</span>
                      )}
                    </div>
                    <p className="text-[11px] text-slate-300 mt-1">{tr.desc}</p>
                  </button>
                );
              })}
            </div>
          </div>
        </div>
      )}

      {/* ==================== BRANCHING PATH MODAL (3 choices) ==================== */}
      {showBranching && (
        <div className="fixed inset-0 z-50 bg-black/80 backdrop-blur-sm flex items-center justify-center p-4">
          <div className="bg-slate-900 border border-indigo-400/50 rounded-3xl p-5 max-w-md w-full space-y-3.5 shadow-2xl">
            <div className="text-center space-y-1">
              <span className="text-[11px] font-extrabold uppercase tracking-wider text-indigo-300">
                Развилка Пути • Стадия {save.currentStage}
              </span>
              <h2 className="text-base font-extrabold text-white">
                Куда отправится герой дальше?
              </h2>
            </div>
            <div className="space-y-2">
              {branchingOptions.map((opt) => (
                <button
                  key={opt.id}
                  onClick={() => handleBranchingChoice(opt)}
                  className="w-full text-left p-3.5 rounded-2xl bg-slate-950 hover:bg-indigo-950/50 border border-indigo-500/40 transition min-h-[64px]"
                >
                  <div className="text-xs font-extrabold text-indigo-200">
                    {opt.type === 'elite_hunt'
                      ? '🏹'
                      : opt.type === 'goblin_bazaar'
                        ? '🛒'
                        : opt.type === 'campfire_shrine'
                          ? '🔥'
                          : '🎲'}{' '}
                    {opt.title}
                  </div>
                  <p className="text-[11px] text-slate-300 mt-1 leading-relaxed">{opt.desc}</p>
                  <p className="text-[11px] text-amber-300 mt-1 font-bold">{opt.rewardText}</p>
                </button>
              ))}
            </div>
            <button
              onClick={() => setShowBranching(false)}
              className="w-full py-2.5 rounded-xl bg-slate-800 text-slate-300 text-xs font-bold min-h-[44px]"
            >
              Остаться на текущей тропе
            </button>
          </div>
        </div>
      )}

      {/* ==================== GOBLIN BAZAAR MODAL ==================== */}
      {bazaarOpen && (
        <div className="fixed inset-0 z-50 bg-black/80 backdrop-blur-sm flex items-center justify-center p-4">
          <div className="bg-slate-900 border border-emerald-400/50 rounded-3xl p-5 max-w-md w-full space-y-3.5 shadow-2xl">
            <div className="text-center space-y-1">
              <span className="text-[11px] font-extrabold uppercase tracking-wider text-emerald-300">
                Гоблин Зубокрут • Честные цены!
              </span>
              <h2 className="text-base font-extrabold text-white">Гоблинский Базар</h2>
            </div>
            <div className="space-y-2">
              <button
                onClick={() => handleBazaarBuy('essences')}
                className="w-full text-left p-3.5 rounded-2xl bg-slate-950 hover:bg-purple-950/40 border border-purple-500/40 min-h-[56px]"
              >
                <div className="text-xs font-extrabold text-purple-300">
                  ✨ 15 Стихийных Эссенций
                </div>
                <p className="text-[11px] text-slate-300 mt-0.5">Цена: 300 🪙</p>
              </button>
              <button
                onClick={() => handleBazaarBuy('gems')}
                className="w-full text-left p-3.5 rounded-2xl bg-slate-950 hover:bg-sky-950/40 border border-sky-500/40 min-h-[56px]"
              >
                <div className="text-xs font-extrabold text-sky-300">💎 25 Звёздных Кристаллов</div>
                <p className="text-[11px] text-slate-300 mt-0.5">Цена: 500 🪙</p>
              </button>
              <button
                onClick={() => handleBazaarBuy('relic')}
                className="w-full text-left p-3.5 rounded-2xl bg-slate-950 hover:bg-amber-950/40 border border-amber-500/40 min-h-[56px]"
              >
                <div className="text-xs font-extrabold text-amber-300">🗡️ Случайная Руна в Рюкзак</div>
                <p className="text-[11px] text-slate-300 mt-0.5">Цена: 250 🪙 • Сразу в свободную клетку 4×4</p>
              </button>
            </div>
            <button
              onClick={() => setBazaarOpen(false)}
              className="w-full py-2.5 rounded-xl bg-slate-800 text-slate-300 text-xs font-bold min-h-[44px]"
            >
              Уйти с базара
            </button>
          </div>
        </div>
      )}

      {/* ==================== DND D20 EVENT MODAL ==================== */}
      {activeDndEvent && (
        <div className="fixed inset-0 z-50 bg-black/80 backdrop-blur-sm flex items-center justify-center p-4">
          <div className="bg-slate-900 border border-purple-500/50 rounded-3xl p-5 max-w-md w-full space-y-3.5 shadow-2xl">
            <div className="flex items-center justify-between">
              <span className="text-xs font-extrabold text-purple-300 flex items-center gap-1.5">
                <Dices className="w-4 h-4" /> Событие Пути • {activeDndEvent.npcSpeaker}
              </span>
            </div>
            <h3 className="text-base font-extrabold text-white">{activeDndEvent.title}</h3>
            <p className="text-xs text-slate-300 leading-relaxed">{activeDndEvent.story}</p>
            <p className="text-[11px] text-indigo-300 font-bold">{activeDndEvent.statTested}</p>

            {!dndRollResult ? (
              <div className="space-y-2 pt-1">
                <button
                  onClick={() => handleResolveDndChoice(true)}
                  className="w-full p-3.5 rounded-2xl bg-purple-600 hover:bg-purple-500 text-white text-xs font-extrabold text-left min-h-[50px]"
                >
                  {activeDndEvent.choiceRiskLabel}
                </button>
                <button
                  onClick={() => handleResolveDndChoice(false)}
                  className="w-full p-3.5 rounded-2xl bg-slate-800 hover:bg-slate-700 text-slate-200 text-xs font-bold text-left min-h-[50px]"
                >
                  {activeDndEvent.choiceSafeLabel}
                </button>
              </div>
            ) : (
              <div className="space-y-3 pt-1">
                <div className="p-3.5 rounded-2xl bg-slate-950 border border-emerald-500/40 text-xs text-emerald-200 leading-relaxed">
                  {dndRollResult.text}
                </div>
                <button
                  onClick={() => setActiveDndEvent(null)}
                  className="w-full py-3 rounded-xl bg-emerald-600 hover:bg-emerald-500 text-white text-xs font-extrabold min-h-[48px]"
                >
                  Продолжить поход!
                </button>
              </div>
            )}
          </div>
        </div>
      )}

      {/* ==================== MAIN CONTENT AREA ==================== */}
      <main className="flex-1 overflow-y-auto pb-24">
        {/* ==================== TAB 1: 3D BATTLE ARENA (ALWAYS MOUNTED!) ==================== */}
        <div className={activeTab === 'battle' ? 'flex flex-col' : 'hidden'}>
          {/* Stage & Biome Header Strip */}
          <div className="px-3 py-2 bg-slate-950/90 border-b border-slate-800 flex items-center justify-between gap-2 flex-wrap">
            <div>
              <div className="flex items-center gap-2">
                <span className="text-xs font-extrabold text-white">
                  {save.activeMode === 'tower'
                    ? `🗼 Башня Испытаний • Этаж ${save.towerFloor}`
                    : `⚔️ Стадия ${save.currentStage}/50 • Волна ${battleSnap.waveInStage}/4`}
                </span>
                {battleSnap.comboCount >= 3 && (
                  <span className="text-[10px] px-2 py-0.5 rounded-full bg-amber-500/20 text-amber-300 font-extrabold border border-amber-400/40">
                    КОМБО x{battleSnap.comboCount}
                  </span>
                )}
                {battleSnap.goblinActive && (
                  <span className="text-[10px] px-2 py-0.5 rounded-full bg-yellow-500/20 text-yellow-300 font-extrabold border border-yellow-400/50 animate-pulse">
                    💰 ЗОЛОТОЙ ГОБЛИН!
                  </span>
                )}
              </div>
              <p className="text-[11px] text-slate-400 truncate">{currentBiome.name}</p>
              <p className="text-[10px] text-slate-500 truncate">{currentBiome.envRuleDesc}</p>
            </div>

            <div className="flex items-center gap-1.5 flex-wrap">
              <button
                onClick={() =>
                  setSave((prev) => ({
                    ...prev,
                    activeMode: prev.activeMode === 'campaign' ? 'tower' : 'campaign',
                  }))
                }
                className={`px-2.5 py-1.5 rounded-xl text-[11px] font-bold border min-h-[38px] ${
                  save.activeMode === 'tower'
                    ? 'bg-purple-600 text-white border-purple-400'
                    : 'bg-slate-900 text-slate-300 border-slate-700'
                }`}
              >
                {save.activeMode === 'tower' ? 'В Кампанию' : '🗼 Башня'}
              </button>

              <button
                onClick={handleTriggerBranching}
                className="px-2.5 py-1.5 rounded-xl bg-indigo-600/25 hover:bg-indigo-600/40 border border-indigo-400/40 text-indigo-200 text-[11px] font-bold flex items-center gap-1 min-h-[38px]"
              >
                <MapPin className="w-3.5 h-3.5" /> Развилка Пути
              </button>
            </div>
          </div>

          {/* Stage Selector (safe farm fallback) */}
          {save.activeMode === 'campaign' && (
            <div className="px-3 py-2 bg-slate-900/70 border-b border-slate-800 flex items-center justify-between gap-2">
              <button
                disabled={save.currentStage <= 1}
                onClick={() =>
                  setSave((prev) => ({
                    ...prev,
                    currentStage: Math.max(1, prev.currentStage - 1),
                  }))
                }
                className="px-3 py-2 rounded-xl bg-slate-950 border border-slate-700 text-xs font-bold text-slate-200 min-h-[40px] disabled:opacity-40"
              >
                ◀ Стадия
              </button>
              <span className="text-xs font-extrabold text-amber-300 text-center">
                Стадия {save.currentStage} • Открыто до {save.maxStageReached}
              </span>
              <button
                disabled={save.currentStage >= save.maxStageReached}
                onClick={() =>
                  setSave((prev) => ({
                    ...prev,
                    currentStage: Math.min(prev.maxStageReached, prev.currentStage + 1),
                  }))
                }
                className="px-3 py-2 rounded-xl bg-slate-950 border border-slate-700 text-xs font-bold text-slate-200 min-h-[40px] disabled:opacity-40"
              >
                Стадия ▶
              </button>
            </div>
          )}

          {/* 3D WebGL Stylized Viewport */}
          <div className="relative w-full h-[310px] sm:h-[360px] bg-[#090e1c] border-b border-slate-800 overflow-hidden">
            <BattleArena3D
              save={save}
              manualActionsRef={manualActionsRef}
              eliteHuntBonusWaveRef={eliteHuntBonusWaveRef}
              onEnemyKilled={handleEnemyKilled}
              onStageWaveCleared={handleStageWaveCleared}
              onHeroDefeated={handleHeroDefeated}
              onSnapshotUpdate={handleSnapshotUpdate}
            />

            {/* Boss HP Bar Overlay */}
            {battleSnap.bossName && battleSnap.bossHpPct !== null && (
              <div className="absolute top-2.5 left-1/2 -translate-x-1/2 w-[88%] max-w-sm bg-slate-950/90 border border-rose-500/60 rounded-xl px-3 py-1.5 shadow-lg pointer-events-none">
                <div className="flex items-center justify-between text-[11px] font-extrabold">
                  <span className="text-rose-300 truncate">
                    👹 {battleSnap.bossName} {battleSnap.bossEnraged ? '(ЯРОСТЬ!)' : ''}
                  </span>
                  <span className="text-white">{battleSnap.bossHpPct}%</span>
                </div>
                <div className="w-full h-2 bg-slate-800 rounded-full overflow-hidden mt-1">
                  <div
                    className="h-full bg-gradient-to-r from-rose-600 to-amber-400 transition-all duration-150"
                    style={{ width: `${battleSnap.bossHpPct}%` }}
                  />
                </div>
                {battleSnap.bossSlamWarning && (
                  <div className="text-[11px] font-extrabold text-yellow-300 mt-1 animate-pulse">
                    ⚠️ БОСС ЗАМАХНУЛСЯ! ЖМИ «РЫВОК» ДЛЯ УКЛОНЕНИЯ!
                  </div>
                )}
              </div>
            )}

            {/* Hero HP / Shield HUD */}
            <div className="absolute top-2.5 left-2.5 w-[46%] max-w-[220px] bg-slate-950/85 border border-slate-700 rounded-xl px-2.5 py-1.5 pointer-events-none">
              <div className="flex items-center justify-between text-[10px] font-extrabold">
                <span className="truncate" style={{ color: hud.colorHex }}>
                  {ELEMENT_META[hud.element].emoji} {hud.name}
                </span>
                <span className="text-white">
                  {hud.hp}/{hud.maxHp}
                </span>
              </div>
              <div className="w-full h-2 bg-slate-800 rounded-full overflow-hidden mt-1">
                <div
                  className="h-full bg-emerald-500 transition-all duration-150"
                  style={{ width: `${hudHpPct}%` }}
                />
              </div>
              {hud.shield > 0 && (
                <div className="text-[10px] font-bold text-sky-300 mt-0.5">🛡️ Щит: {hud.shield}</div>
              )}
              <div className="text-[9px] text-slate-400 mt-0.5 truncate">{hud.stanceName}</div>
            </div>

            {/* Floating Damage & Elemental Reaction Numbers */}
            <div className="absolute inset-0 pointer-events-none overflow-hidden">
              {battleSnap.floatingTexts.map((ft) => (
                <div
                  key={ft.id}
                  style={{ left: `${ft.xPct}%`, top: `${ft.yPct}%`, color: ft.color }}
                  className={`absolute -translate-x-1/2 -translate-y-1/2 font-extrabold drop-shadow-[0_2px_3px_rgba(0,0,0,0.95)] whitespace-nowrap transition-transform ${
                    ft.isBig ? 'text-sm sm:text-base scale-110' : 'text-xs'
                  }`}
                >
                  {ft.text}
                </div>
              ))}
            </div>

            {/* Camera, Speed & DPS Pill */}
            <div className="absolute bottom-2.5 left-2.5 right-2.5 flex items-center justify-between gap-2 pointer-events-auto">
              <div className="flex items-center gap-1.5">
                <button
                  onClick={() => {
                    const nextSpeed =
                      save.settings.battleSpeed === 1
                        ? 2
                        : save.settings.battleSpeed === 2
                          ? 3
                          : 1;
                    setSave((prev) => ({
                      ...prev,
                      settings: { ...prev.settings, battleSpeed: nextSpeed },
                    }));
                  }}
                  className="px-3 py-1.5 rounded-xl bg-slate-950/90 border border-amber-500/40 text-xs font-extrabold text-amber-300 min-h-[40px]"
                >
                  ⏩ x{save.settings.battleSpeed}
                </button>

                <button
                  onClick={() => {
                    const nextCam =
                      save.settings.cameraAngle === 'iso'
                        ? 'topdown'
                        : save.settings.cameraAngle === 'topdown'
                          ? 'arena'
                          : 'iso';
                    setSave((prev) => ({
                      ...prev,
                      settings: { ...prev.settings, cameraAngle: nextCam },
                    }));
                  }}
                  className="px-2.5 py-1.5 rounded-xl bg-slate-950/90 border border-slate-700 text-[11px] font-bold text-slate-200 min-h-[40px]"
                >
                  🎥{' '}
                  {save.settings.cameraAngle === 'iso'
                    ? '2.5D Изо'
                    : save.settings.cameraAngle === 'topdown'
                      ? 'Сверху'
                      : 'Близко'}
                </button>
              </div>

              <button
                onClick={() => setShowDpsDrawer((v) => !v)}
                className="px-3 py-1.5 rounded-xl bg-slate-950/90 border border-indigo-500/40 text-[11px] font-bold text-indigo-200 min-h-[40px]"
              >
                📊 DPS: {battleSnap.currentDps.toLocaleString('ru-RU')}
              </button>
            </div>
          </div>

          {/* Collapsible DPS Breakdown & Heat Curse Modifier */}
          {showDpsDrawer && (
            <div className="mx-3 mt-2.5 p-3 rounded-2xl bg-slate-900 border border-indigo-500/30 space-y-2 text-xs">
              <div className="flex items-center justify-between flex-wrap gap-2">
                <span className="font-bold text-indigo-300">
                  Урон героя, питомца, турелей и баллисты • Проклятие Пекла (Heat)
                </span>
                <div className="flex items-center gap-1.5">
                  <span className="text-[11px] text-rose-300">Пекло Lv.{save.heatCurseLevel}</span>
                  <button
                    onClick={() =>
                      setSave((prev) => ({
                        ...prev,
                        heatCurseLevel: (prev.heatCurseLevel + 1) % 6,
                      }))
                    }
                    className="px-2 py-1 rounded-lg bg-rose-500/20 border border-rose-400/40 text-rose-200 text-[11px] font-bold min-h-[36px]"
                  >
                    Изменить (+{save.heatCurseLevel * 35}% лута)
                  </button>
                </div>
              </div>
              <div className="flex items-center justify-between text-[11px]">
                <span className="text-slate-200">⚔️ Герой ({hud.name})</span>
                <span className="font-mono text-amber-300">
                  {hud.heroDamage.toLocaleString('ru-RU')} урона
                </span>
              </div>
              <div className="flex items-center justify-between text-[11px]">
                <span className="text-slate-200">🐾 Питомец + Турели ({hud.activeSummonsCount})</span>
                <span className="font-mono text-sky-300">
                  {hud.summonDamage.toLocaleString('ru-RU')} урона
                </span>
              </div>
              <div className="flex items-center justify-between text-[11px]">
                <span className="text-slate-200">🏰 Баллиста Бастиона</span>
                <span className="font-mono text-emerald-300">
                  {hud.bastionDamage.toLocaleString('ru-RU')} урона
                </span>
              </div>
              <div className="text-[11px] text-slate-400">
                Рекорд DPS: {save.stats.highestDps.toLocaleString('ru-RU')} • Врагов повержено:{' '}
                {save.stats.enemiesKilled}
              </div>
            </div>
          )}

          {/* 5-Second Action Onboarding Hint */}
          {!onboardingDismissed && (
            <div className="mx-3 mt-2.5 p-3 rounded-2xl bg-emerald-950/40 border border-emerald-400/40 flex items-center justify-between gap-2 text-xs">
              <span className="text-emerald-200">
                👆 <b>Быстрый старт:</b> Герой сражается сам! Жми <b>Рывок</b> перед ударом босса,
                заряжай <b>Навык</b> и <b>Ультимейт</b> ниже — или открой вкладку{' '}
                <b>«Герой»</b>, чтобы сменить стойку и питомца!
              </span>
              <button
                onClick={() => setOnboardingDismissed(true)}
                className="text-slate-400 hover:text-white text-xs px-2 min-h-[36px]"
              >
                ✕
              </button>
            </div>
          )}

          {/* THUMB ZONE: Manual Actions + Auto-Cast */}
          <div className="p-3 space-y-3">
            <div className="flex items-center justify-between gap-2 flex-wrap">
              <span className="text-xs font-extrabold uppercase tracking-wider text-slate-300">
                Боевой пульт героя (ручное управление)
              </span>
              <button
                onClick={() =>
                  setSave((prev) => ({
                    ...prev,
                    settings: {
                      ...prev.settings,
                      autoCastSkills: !prev.settings.autoCastSkills,
                    },
                  }))
                }
                className={`px-3 py-1.5 rounded-xl text-xs font-extrabold border min-h-[40px] ${
                  save.settings.autoCastSkills
                    ? 'bg-emerald-500/20 border-emerald-400 text-emerald-300'
                    : 'bg-slate-900 border-slate-700 text-slate-400'
                }`}
              >
                Авто-Каст: {save.settings.autoCastSkills ? 'ВКЛ' : 'РУЧНАЯ'}
              </button>
            </div>

            <div className="grid grid-cols-3 gap-2.5">
              <button
                onClick={() => {
                  manualActionsRef.current.dash = true;
                  soundEngine.playDash();
                }}
                className={`p-3 rounded-2xl border text-left transition min-h-[72px] active:scale-95 ${
                  hud.dashChargePct >= 100
                    ? 'bg-sky-950/60 border-sky-400 shadow-lg shadow-sky-500/15'
                    : 'bg-slate-900/85 border-slate-800'
                }`}
              >
                <div className="flex items-center justify-between gap-1">
                  <span className="text-xs font-extrabold text-white">💨 Рывок</span>
                  <span className="text-[10px] font-bold text-sky-300">
                    {hud.dashChargePct >= 100 ? 'ГОТОВО!' : `${hud.dashChargePct}%`}
                  </span>
                </div>
                <div className="w-full h-1.5 bg-slate-800 rounded-full overflow-hidden mt-1.5">
                  <div
                    className="h-full bg-sky-400 transition-all"
                    style={{ width: `${hud.dashChargePct}%` }}
                  />
                </div>
                <p className="text-[9px] text-slate-400 mt-1">Уклонение + неуязвимость</p>
              </button>

              <button
                onClick={() => {
                  manualActionsRef.current.activeSkill = true;
                }}
                className={`p-3 rounded-2xl border text-left transition min-h-[72px] active:scale-95 ${
                  hud.activeSkillChargePct >= 100
                    ? 'bg-indigo-950/60 border-indigo-400 shadow-lg shadow-indigo-500/15'
                    : 'bg-slate-900/85 border-slate-800'
                }`}
              >
                <div className="flex items-center justify-between gap-1">
                  <span className="text-xs font-extrabold text-white truncate">
                    ⚡ {hud.activeSkillName.split(' ')[0]}
                  </span>
                  <span className="text-[10px] font-bold text-indigo-300">
                    {hud.activeSkillChargePct >= 100 ? 'ГОТОВО!' : `${hud.activeSkillChargePct}%`}
                  </span>
                </div>
                <div className="w-full h-1.5 bg-slate-800 rounded-full overflow-hidden mt-1.5">
                  <div
                    className="h-full bg-indigo-400 transition-all"
                    style={{ width: `${hud.activeSkillChargePct}%` }}
                  />
                </div>
                <p className="text-[9px] text-slate-400 mt-1 truncate">{hud.activeSkillName}</p>
              </button>

              <button
                onClick={() => {
                  manualActionsRef.current.ultimate = true;
                }}
                className={`p-3 rounded-2xl border text-left transition min-h-[72px] active:scale-95 ${
                  hud.ultChargePct >= 100
                    ? 'bg-amber-950/60 border-amber-400 shadow-lg shadow-amber-500/20 animate-pulse'
                    : 'bg-slate-900/85 border-slate-800'
                }`}
              >
                <div className="flex items-center justify-between gap-1">
                  <span className="text-xs font-extrabold text-white truncate">
                    🌟 {hud.ultName.split(' ')[0]}
                  </span>
                  <span className="text-[10px] font-bold text-amber-300">
                    {hud.ultChargePct >= 100 ? 'ГОТОВО!' : `${hud.ultChargePct}%`}
                  </span>
                </div>
                <div className="w-full h-1.5 bg-slate-800 rounded-full overflow-hidden mt-1.5">
                  <div
                    className="h-full bg-amber-400 transition-all"
                    style={{ width: `${hud.ultChargePct}%` }}
                  />
                </div>
                <p className="text-[9px] text-slate-400 mt-1 truncate">{hud.ultName}</p>
              </button>
            </div>

            {/* Quick Thumb-Zone Upgrade Strip */}
            <div className="grid grid-cols-2 gap-2.5 pt-1">
              <button
                onClick={handleLevelUpHero}
                className="p-3 rounded-2xl bg-indigo-600 hover:bg-indigo-500 active:scale-[0.99] text-white text-xs font-extrabold flex items-center justify-between min-h-[52px]"
              >
                <span>⬆️ Прокачать героя</span>
                <span className="bg-black/25 px-2 py-1 rounded-lg text-amber-200">
                  {getHeroUpgradeGoldCost(save.hero.level)} 🪙
                </span>
              </button>

              <button
                onClick={handleOpenEquipmentChest}
                className="p-3 rounded-2xl bg-amber-600 hover:bg-amber-500 active:scale-[0.99] text-white text-xs font-extrabold flex items-center justify-between min-h-[52px]"
              >
                <span>📦 Сундук шмота ({save.chestPityCounter}/10)</span>
                <span className="bg-black/25 px-2 py-1 rounded-lg text-sky-200">35 💎</span>
              </button>
            </div>
          </div>
        </div>

        {/* ==================== TAB 2: SINGLE HERO (ГЕРОЙ) ==================== */}
        {activeTab === 'hero' && (
          <div className="p-4 space-y-4">
            <div className="grid grid-cols-3 gap-1.5">
              {(
                [
                  { id: 'overview', label: '🛡️ Герой' },
                  { id: 'forge', label: '🔨 Кузница' },
                  { id: 'pets', label: '🐾 Питомцы' },
                ] as const
              ).map((t) => (
                <button
                  key={t.id}
                  onClick={() => setHeroSubTab(t.id)}
                  className={`py-2.5 rounded-xl text-xs font-extrabold border min-h-[46px] ${
                    heroSubTab === t.id
                      ? 'bg-indigo-600 text-white border-indigo-400'
                      : 'bg-slate-900 text-slate-400 border-slate-800'
                  }`}
                >
                  {t.label}
                </button>
              ))}
            </div>

            {heroSubTab === 'overview' && (
              <div className="space-y-4">
                {/* Hero Header Card */}
                <div
                  className="bg-slate-900 border rounded-2xl p-4 space-y-3"
                  style={{ borderColor: activeStance.colorHex }}
                >
                  <div className="flex items-start justify-between gap-2 flex-wrap">
                    <div className="flex items-center gap-3">
                      <div
                        className="w-14 h-14 rounded-2xl flex items-center justify-center text-3xl border"
                        style={{
                          backgroundColor: `${activeStance.colorHex}22`,
                          borderColor: activeStance.colorHex,
                        }}
                      >
                        {ELEMENT_META[activeStance.element].emoji}
                      </div>
                      <div>
                        <input
                          type="text"
                          value={save.hero.customName}
                          maxLength={24}
                          onChange={(e) =>
                            setSave((prev) => ({
                              ...prev,
                              hero: { ...prev.hero, customName: e.target.value },
                            }))
                          }
                          className="bg-slate-950 border border-slate-700 rounded-lg px-2 py-1 text-sm font-extrabold text-white w-44 min-h-[36px]"
                          aria-label="Имя героя"
                        />
                        <p className="text-[11px] mt-1" style={{ color: activeStance.colorHex }}>
                          {activeStance.name} • {activeStance.title}
                        </p>
                      </div>
                    </div>
                    <span className="text-xs font-bold px-2.5 py-1 rounded-xl bg-slate-950 border border-slate-700 text-amber-300">
                      ★{save.hero.rankStars} • Ур. {save.hero.level}
                    </span>
                  </div>

                  <p className="text-xs text-slate-300 italic">{activeStance.lore}</p>

                  <div className="grid grid-cols-3 gap-2 text-center bg-slate-950 rounded-xl p-2.5 border border-slate-800 text-xs">
                    <div>
                      <div className="text-slate-400 text-[10px]">Здоровье</div>
                      <div className="font-extrabold text-emerald-400">
                        {profile.maxHp.toLocaleString('ru-RU')}
                      </div>
                    </div>
                    <div>
                      <div className="text-slate-400 text-[10px]">Атака</div>
                      <div className="font-extrabold text-amber-400">
                        {profile.atk.toLocaleString('ru-RU')}
                      </div>
                    </div>
                    <div>
                      <div className="text-slate-400 text-[10px]">Шанс крита</div>
                      <div className="font-extrabold text-rose-400">{profile.critChancePct}%</div>
                    </div>
                    <div>
                      <div className="text-slate-400 text-[10px]">Скорость атаки</div>
                      <div className="font-extrabold text-sky-400">{profile.attackSpeed}/сек</div>
                    </div>
                    <div>
                      <div className="text-slate-400 text-[10px]">Крит. урон</div>
                      <div className="font-extrabold text-rose-300">
                        x{profile.critDamageMult.toFixed(2)}
                      </div>
                    </div>
                    <div>
                      <div className="text-slate-400 text-[10px]">Скорость кулдаунов</div>
                      <div className="font-extrabold text-indigo-300">
                        x{profile.cooldownSpeedMult.toFixed(2)}
                      </div>
                    </div>
                    <div>
                      <div className="text-slate-400 text-[10px]">Стихийные реакции</div>
                      <div className="font-extrabold text-purple-300">
                        x{profile.reactionDamageMult.toFixed(2)}
                      </div>
                    </div>
                    <div>
                      <div className="text-slate-400 text-[10px]">Питомец/турели</div>
                      <div className="font-extrabold text-sky-300">
                        x{profile.summonDamageMult.toFixed(2)}
                      </div>
                    </div>
                    <div>
                      <div className="text-slate-400 text-[10px]">Добыча золота</div>
                      <div className="font-extrabold text-amber-300">
                        x{profile.goldDropMult.toFixed(2)}
                      </div>
                    </div>
                  </div>

                  <div className="text-xs bg-indigo-950/35 border border-indigo-500/30 rounded-xl p-3 space-y-1.5">
                    <div>
                      <b className="text-amber-300">⚡ Навык «{activeStance.activeSkillName}»:</b>{' '}
                      <span className="text-slate-200">{activeStance.activeSkillDesc}</span>
                    </div>
                    <div>
                      <b className="text-amber-300">🌟 Ультимейт «{activeStance.ultName}»:</b>{' '}
                      <span className="text-slate-200">{activeStance.ultDesc}</span>
                    </div>
                    <div className="text-slate-300">{activeStance.passiveDesc}</div>
                  </div>

                  <div className="grid grid-cols-2 gap-2.5">
                    <button
                      onClick={handleLevelUpHero}
                      className="py-3 px-3 rounded-xl bg-indigo-600 hover:bg-indigo-500 text-white text-xs font-extrabold min-h-[48px]"
                    >
                      ⬆️ Уровень ({getHeroUpgradeGoldCost(save.hero.level)} 🪙)
                    </button>
                    <button
                      disabled={save.hero.rankStars >= 10}
                      onClick={handleAscendStar}
                      className="py-3 px-3 rounded-xl bg-purple-600 hover:bg-purple-500 disabled:opacity-40 text-white text-xs font-extrabold min-h-[48px]"
                    >
                      {save.hero.rankStars >= 10
                        ? '★10 МАКСИМУМ'
                        : `🌟 Возвысить ★ (${save.hero.rankStars * 30} ✨)`}
                    </button>
                  </div>
                </div>

                {/* Combat Stances */}
                <div className="bg-slate-900/80 border border-slate-800 rounded-2xl p-4 space-y-2.5">
                  <h3 className="text-xs font-extrabold uppercase tracking-wider text-indigo-300">
                    Боевые стойки (классы) — переключаются мгновенно
                  </h3>
                  <div className="space-y-2">
                    {HERO_STANCES.map((stance) => {
                      const isActive = save.hero.activeStance === stance.id;
                      return (
                        <button
                          key={stance.id}
                          onClick={() => handleSelectStance(stance.id)}
                          className={`w-full text-left p-3 rounded-2xl border transition min-h-[60px] ${
                            isActive
                              ? 'bg-slate-950 ring-1'
                              : 'bg-slate-950/60 border-slate-800 hover:border-slate-600'
                          }`}
                          style={
                            isActive
                              ? { borderColor: stance.colorHex, ['--tw-ring-color' as string]: stance.colorHex }
                              : undefined
                          }
                        >
                          <div className="flex items-center justify-between gap-2">
                            <span className="text-xs font-extrabold text-white">
                              {ELEMENT_META[stance.element].emoji} {stance.name}
                            </span>
                            {isActive && (
                              <span
                                className="text-[10px] font-bold px-2 py-0.5 rounded-lg"
                                style={{ color: stance.colorHex, backgroundColor: `${stance.colorHex}22` }}
                              >
                                АКТИВНА
                              </span>
                            )}
                          </div>
                          <p className="text-[11px] text-slate-400 mt-0.5">
                            HP x{stance.hpMultiplier} • ATK x{stance.atkMultiplier} • Скорость{' '}
                            {stance.attackSpeed}/сек • Дальность {stance.range}м
                          </p>
                          <p className="text-[11px] text-slate-300 mt-0.5">{stance.passiveDesc}</p>
                        </button>
                      );
                    })}
                  </div>
                </div>

                {/* Attribute Points */}
                <div className="bg-slate-900/80 border border-slate-800 rounded-2xl p-4 space-y-2.5">
                  <div className="flex items-center justify-between flex-wrap gap-2">
                    <h3 className="text-xs font-extrabold uppercase tracking-wider text-emerald-300">
                      Характеристики героя
                    </h3>
                    <span className="text-xs font-extrabold text-amber-300">
                      Свободно очков: {save.hero.statPointsAvailable}
                    </span>
                  </div>
                  {(
                    [
                      {
                        key: 'might',
                        label: '💪 Мощь',
                        desc: '+4.5% Атаки и +2% крит. урона за очко. Проверяется в событиях D20!',
                      },
                      {
                        key: 'vitality',
                        label: '❤️ Живучесть',
                        desc: '+5.5% Здоровья за очко.',
                      },
                      {
                        key: 'agility',
                        label: '🌀 Ловкость',
                        desc: '+2.5% скорости атаки и +1.2% шанса крита за очко.',
                      },
                      {
                        key: 'wisdom',
                        label: '🔮 Мудрость',
                        desc: '+5% к навыкам и реакциям, +2% скорости кулдаунов. Проверяется в событиях D20!',
                      },
                    ] as const
                  ).map((attr) => (
                    <div
                      key={attr.key}
                      className="flex items-center justify-between gap-3 bg-slate-950 rounded-xl p-3 border border-slate-800"
                    >
                      <div>
                        <div className="text-xs font-extrabold text-white">
                          {attr.label} <span className="text-amber-300">• {save.hero.allocatedStats[attr.key]}</span>
                        </div>
                        <p className="text-[11px] text-slate-400 mt-0.5">{attr.desc}</p>
                      </div>
                      <button
                        onClick={() => handleAllocateStat(attr.key)}
                        disabled={save.hero.statPointsAvailable <= 0}
                        className="px-4 py-2.5 rounded-xl bg-emerald-600 hover:bg-emerald-500 disabled:opacity-40 text-white text-sm font-extrabold min-h-[44px] min-w-[48px]"
                      >
                        +
                      </button>
                    </div>
                  ))}
                  <button
                    onClick={handleRespecStats}
                    className="w-full py-2.5 rounded-xl bg-slate-800 hover:bg-slate-700 text-slate-200 text-xs font-bold min-h-[44px]"
                  >
                    🔄 Перераспределить характеристики (10 ✨)
                  </button>
                </div>

                {/* Active Run Cards */}
                <div className="bg-slate-900/80 border border-slate-800 rounded-2xl p-4 space-y-2">
                  <h3 className="text-xs font-extrabold uppercase tracking-wider text-amber-300">
                    🃏 Карты похода (Элитный Охотник)
                  </h3>
                  {save.activeRunCards.length === 0 ? (
                    <p className="text-xs text-slate-400">
                      Карт пока нет. Выбери «Элитный Охотник» на Развилке Пути в бою!
                    </p>
                  ) : (
                    <div className="space-y-1.5">
                      {save.activeRunCards.map((cardId) => {
                        const card = RUN_CARDS_POOL.find((c) => c.id === cardId);
                        if (!card) return null;
                        return (
                          <div
                            key={cardId}
                            className="bg-slate-950 rounded-xl p-2.5 border border-amber-500/30 text-xs"
                          >
                            <b className="text-amber-300">{card.name}</b>
                            <span className="text-slate-300"> — {card.desc}</span>
                          </div>
                        );
                      })}
                    </div>
                  )}
                </div>
              </div>
            )}

            {heroSubTab === 'forge' && (
              <div className="space-y-4">
                <div className="bg-slate-900 border border-amber-500/35 rounded-2xl p-4 space-y-3">
                  <div className="flex items-center justify-between flex-wrap gap-2">
                    <div>
                      <h3 className="text-sm font-extrabold text-white">
                        Сундуки Кузни (Гарант: {save.chestPityCounter}/10 до Легендарки!)
                      </h3>
                      <p className="text-xs text-slate-400">
                        Заточка +1..+15, перековка аффиксов и разбор в золото/эссенции!
                      </p>
                    </div>
                    <button
                      onClick={handleOpenEquipmentChest}
                      className="px-4 py-2.5 rounded-xl bg-amber-500 hover:bg-amber-400 text-slate-950 text-xs font-extrabold min-h-[44px]"
                    >
                      Открыть Сундук (35 💎)
                    </button>
                  </div>

                  <button
                    onClick={() =>
                      setSave((prev) => ({ ...prev, autoSalvageCommon: !prev.autoSalvageCommon }))
                    }
                    className={`w-full p-2.5 rounded-xl border text-xs font-bold flex items-center justify-between min-h-[42px] ${
                      save.autoSalvageCommon
                        ? 'bg-emerald-950/40 border-emerald-500/40 text-emerald-300'
                        : 'bg-slate-950 border-slate-800 text-slate-400'
                    }`}
                  >
                    <span>Авто-разборка обычного (Common) шмота в Эссенции</span>
                    <span>{save.autoSalvageCommon ? 'ВКЛ' : 'ВЫКЛ'}</span>
                  </button>
                </div>

                {/* Equipped Slots */}
                <div className="bg-slate-900/80 border border-slate-800 rounded-2xl p-4 space-y-2">
                  <h3 className="text-xs font-extrabold uppercase tracking-wider text-indigo-300">
                    Надето на героя
                  </h3>
                  <div className="grid grid-cols-2 gap-2">
                    {(Object.keys(SLOT_LABELS) as EquipSlot[]).map((slot) => {
                      const equippedUid = save.hero.equippedIds[slot];
                      const equipped = save.inventory.find((i) => i.uid === equippedUid);
                      return (
                        <div
                          key={slot}
                          className={`rounded-xl p-2.5 border text-xs ${
                            equipped
                              ? `${RARITY_META[equipped.rarity].bgClass} ${RARITY_META[equipped.rarity].borderClass}`
                              : 'bg-slate-950 border-dashed border-slate-700'
                          }`}
                        >
                          <div className="text-[10px] uppercase font-bold text-slate-400">
                            {SLOT_LABELS[slot]}
                          </div>
                          {equipped ? (
                            <div className="mt-0.5">
                              <div className="font-extrabold text-white truncate">
                                {equipped.name} +{equipped.upgradeLevel}
                              </div>
                              <div className="text-[10px] text-slate-300">
                                +{equipped.baseAtk} ATK • +{equipped.baseHp} HP
                              </div>
                            </div>
                          ) : (
                            <div className="mt-0.5 text-slate-500">Пусто — надень из рюкзака ниже</div>
                          )}
                        </div>
                      );
                    })}
                  </div>
                </div>

                {/* Inventory Items */}
                <div className="space-y-2.5">
                  {save.inventory.length === 0 && (
                    <p className="text-xs text-slate-400 text-center py-4">
                      Рюкзак пуст. Открой сундук или победи босса!
                    </p>
                  )}
                  {save.inventory.map((item) => {
                    const rMeta = RARITY_META[item.rarity];
                    const isEquipped = save.hero.equippedIds[item.slot] === item.uid;
                    const equippedInSlot = save.inventory.find(
                      (i) => i.uid === save.hero.equippedIds[item.slot]
                    );
                    const scale = (it: EquipmentItem) => 1 + it.upgradeLevel * 0.14;
                    const deltaAtk = equippedInSlot
                      ? Math.round(item.baseAtk * scale(item)) -
                        Math.round(equippedInSlot.baseAtk * scale(equippedInSlot))
                      : Math.round(item.baseAtk * scale(item));
                    const deltaHp = equippedInSlot
                      ? Math.round(item.baseHp * scale(item)) -
                        Math.round(equippedInSlot.baseHp * scale(equippedInSlot))
                      : Math.round(item.baseHp * scale(item));

                    return (
                      <div
                        key={item.uid}
                        className={`p-3.5 rounded-2xl border ${rMeta.bgClass} ${rMeta.borderClass} space-y-2`}
                      >
                        <div className="flex items-start justify-between gap-2">
                          <div>
                            <div className="text-xs font-extrabold text-white">
                              {item.name}{' '}
                              <span
                                className="text-[10px] uppercase px-1.5 py-0.5 rounded bg-black/30"
                                style={{ color: rMeta.color }}
                              >
                                {rMeta.name}
                              </span>
                            </div>
                            <div className="text-[11px] text-slate-300 mt-0.5">
                              {SLOT_LABELS[item.slot]} • Заточка +{item.upgradeLevel} • +
                              {Math.round(item.baseAtk * scale(item))} ATK • +
                              {Math.round(item.baseHp * scale(item))} HP
                            </div>
                            {!isEquipped && (
                              <div className="text-[11px] mt-0.5">
                                <span className={deltaAtk >= 0 ? 'text-emerald-300' : 'text-rose-300'}>
                                  Δ ATK {deltaAtk >= 0 ? '+' : ''}
                                  {deltaAtk}
                                </span>{' '}
                                <span className={deltaHp >= 0 ? 'text-emerald-300' : 'text-rose-300'}>
                                  Δ HP {deltaHp >= 0 ? '+' : ''}
                                  {deltaHp}
                                </span>
                                <span className="text-slate-500"> (vs надето)</span>
                              </div>
                            )}
                            <div className="flex flex-wrap gap-1.5 mt-1">
                              {item.affixes.map((af, idx) => (
                                <span
                                  key={idx}
                                  className="text-[10px] px-2 py-0.5 rounded-md bg-black/35 text-amber-200"
                                >
                                  {af.label}
                                </span>
                              ))}
                            </div>
                          </div>

                          {isEquipped && (
                            <span className="text-[10px] font-bold px-2 py-1 rounded-lg bg-emerald-500/20 text-emerald-300 shrink-0">
                              НАДЕТО
                            </span>
                          )}
                        </div>

                        <div className="flex items-center gap-2 pt-1 flex-wrap">
                          {!isEquipped && (
                            <button
                              onClick={() => handleEquipItem(item)}
                              className="flex-1 py-2 rounded-xl bg-indigo-600 hover:bg-indigo-500 text-white text-xs font-bold min-h-[42px]"
                            >
                              Надеть
                            </button>
                          )}
                          <button
                            onClick={() => handleEnhanceItem(item)}
                            disabled={item.upgradeLevel >= 15}
                            className="px-3 py-2 rounded-xl bg-amber-600 hover:bg-amber-500 disabled:opacity-40 text-white text-xs font-bold min-h-[42px]"
                          >
                            ⚒️ Заточка +{item.upgradeLevel + 1} (
                            {getEquipEnhanceGoldCost(item.upgradeLevel)} 🪙)
                          </button>
                          <button
                            onClick={() => handleReforgeItem(item)}
                            className="px-3 py-2 rounded-xl bg-slate-800 hover:bg-slate-700 text-amber-300 text-xs font-bold min-h-[42px]"
                          >
                            🔨 Перековать (8✨)
                          </button>
                          <button
                            onClick={() => handleSalvageItem(item)}
                            className="px-3 py-2 rounded-xl bg-rose-950/60 border border-rose-500/40 text-rose-300 text-xs font-bold min-h-[42px]"
                          >
                            ♻️ Разобрать (+{SALVAGE_VALUES[item.rarity].gold} 🪙)
                          </button>
                        </div>
                      </div>
                    );
                  })}
                </div>
              </div>
            )}

            {heroSubTab === 'pets' && (
              <div className="space-y-3">
                <p className="text-xs text-slate-300">
                  Питомец-фамильяр сражается рядом с героем на поле боя и даёт пассивный бонус!
                  {activePet && (
                    <>
                      {' '}
                      Сейчас с героем: <b>{activePet.emoji} {activePet.name}</b>
                    </>
                  )}
                </p>
                {COMPANION_PETS.map((pet) => {
                  const unlocked = save.hero.unlockedPetIds.includes(pet.id);
                  const isActive = save.hero.activePetId === pet.id;
                  return (
                    <div
                      key={pet.id}
                      className={`bg-slate-900 border rounded-2xl p-4 space-y-2 ${
                        isActive ? 'border-emerald-400' : 'border-slate-800'
                      }`}
                    >
                      <div className="flex items-center justify-between gap-2">
                        <div className="flex items-center gap-2.5">
                          <span className="text-3xl">{pet.emoji}</span>
                          <div>
                            <div className="text-sm font-extrabold text-white">{pet.name}</div>
                            <div className="text-[11px] text-slate-400">
                              {ELEMENT_META[pet.element].emoji} {ELEMENT_META[pet.element].name} •
                              Атака {Math.round(pet.atkRatio * 100)}% от героя
                            </div>
                          </div>
                        </div>
                        {isActive && (
                          <span className="text-[10px] font-bold px-2 py-1 rounded-lg bg-emerald-500/20 text-emerald-300">
                            В БОЮ
                          </span>
                        )}
                      </div>
                      <p className="text-[11px] text-slate-300 italic">{pet.lore}</p>
                      <p className="text-[11px] text-amber-300 font-bold">{pet.passiveBonusLabel}</p>
                      <button
                        onClick={() => handleUnlockOrEquipPet(pet.id)}
                        className={`w-full py-2.5 rounded-xl text-xs font-extrabold min-h-[44px] ${
                          isActive
                            ? 'bg-emerald-600 text-white'
                            : unlocked
                              ? 'bg-indigo-600 hover:bg-indigo-500 text-white'
                              : 'bg-slate-800 hover:bg-slate-700 text-amber-300'
                        }`}
                      >
                        {isActive
                          ? '✔ Сражается с героем'
                          : unlocked
                            ? 'Выбрать питомцем'
                            : save.maxStageReached >= pet.unlockStage
                              ? '🎉 Призвать бесплатно (стадия достигнута!)'
                              : `🔓 Призвать за ${pet.unlockGemsCost} 💎 (или на стадии ${pet.unlockStage})`}
                      </button>
                    </div>
                  );
                })}
              </div>
            )}
          </div>
        )}

        {/* ==================== TAB 3: 4x4 BACKPACK MERGE & ADJACENCY SYNERGY GRID ==================== */}
        {activeTab === 'backpack' && (
          <div className="p-4 space-y-4">
            <div className="bg-gradient-to-br from-indigo-950/70 via-slate-900 to-amber-950/35 border border-indigo-500/40 rounded-2xl p-4 space-y-2">
              <div className="flex items-center justify-between flex-wrap gap-2">
                <h2 className="text-sm font-extrabold text-white">
                  Тактический Рюкзак Рун 4×4 (Merge + Синергии Соседства)
                </h2>
                <span className="text-xs font-extrabold text-emerald-300">
                  +{profile.backpackAtkPct}% ATK • +{profile.backpackHpPct}% HP
                </span>
              </div>
              <p className="text-xs text-slate-300 leading-relaxed">
                Нажми на руну и затем на другую клетку: одинаковые руны одного ранга{' '}
                <b>сливаются (Merge ★1 → ★5)</b>! Соседние руны дают{' '}
                <b>+{profile.activeSynergyLinks} связей синергии</b>, а пары{' '}
                <i>Пламенный Клинок ★2+ и Сфера Льда ★2+</i> рядом пробуждают{' '}
                <b>Секретную Эволюцию ({profile.evolvedPairsCount})</b>!
              </p>

              <div className="grid grid-cols-2 gap-2.5 pt-1">
                <button
                  onClick={handleBuyOrCraftRelic}
                  className="py-3 px-3 rounded-xl bg-amber-500 hover:bg-amber-400 text-slate-950 text-xs font-extrabold min-h-[48px]"
                >
                  ➕ Выковать руну ({75 + save.backpackRelics.length * 30} 🪙)
                </button>
                <button
                  onClick={handleAutoMergeAllRelics}
                  className="py-3 px-3 rounded-xl bg-indigo-600 hover:bg-indigo-500 text-white text-xs font-extrabold min-h-[48px]"
                >
                  ✨ Авто-слияние пар
                </button>
              </div>
            </div>

            {/* 4x4 Interactive Grid */}
            <div className="grid grid-cols-4 gap-2.5 max-w-sm mx-auto">
              {Array.from({ length: 16 }).map((_, cellIdx) => {
                const relic = save.backpackRelics.find((r) => r.cellIndex === cellIdx);
                const def = relic ? RELIC_CATALOG.find((d) => d.id === relic.defId) : null;
                const isSelected = selectedBackpackCell === cellIdx;

                return (
                  <button
                    key={cellIdx}
                    onClick={() => handleBackpackCellTap(cellIdx)}
                    className={`aspect-square rounded-2xl border-2 flex flex-col items-center justify-center p-1.5 transition relative ${
                      isSelected
                        ? 'bg-amber-500/25 border-amber-400 scale-105 shadow-lg shadow-amber-500/25'
                        : relic
                          ? 'bg-slate-900 border-indigo-500/50 hover:border-indigo-400'
                          : 'bg-slate-950/70 border-slate-800/80'
                    }`}
                  >
                    {relic && def ? (
                      <>
                        <span className="text-2xl leading-none">{def.iconEmoji}</span>
                        <span className="text-[10px] font-extrabold text-amber-300 mt-1">
                          {'★'.repeat(relic.tier)}
                        </span>
                        <span className="text-[9px] text-slate-300 truncate max-w-full">
                          {def.name.split(' ')[0]}
                        </span>
                      </>
                    ) : (
                      <span className="text-[10px] text-slate-700">#{cellIdx + 1}</span>
                    )}
                  </button>
                );
              })}
            </div>

            {/* Evolution Recipes Guide */}
            <div className="bg-slate-900/80 border border-slate-800 rounded-2xl p-3.5 space-y-1.5 text-xs">
              <div className="font-bold text-amber-300">
                📜 Открытые рецепты Эволюции Соседства (Ранг ★2+ рядом):
              </div>
              <p className="text-slate-300">
                • 🗡️ Пламенный Клинок + 🔮 Сфера Льда = <b>Клинок Затмения (+32% ATK, +26% HP)</b>
              </p>
              <p className="text-slate-300">
                • ⚙️ Грозовая Шестерня + 🐍 Изумрудный Клык ={' '}
                <b>Ядро Токсичного Шторма (+32% ATK, +26% HP)</b>
              </p>
            </div>
          </div>
        )}

        {/* ==================== TAB 4: CITADEL BASE, TERRITORY, TALENTS, EXPEDITIONS & PRESTIGE ==================== */}
        {activeTab === 'citadel' && (
          <div className="p-4 space-y-4">
            {/* Sub-navigation */}
            <div className="grid grid-cols-4 gap-1.5">
              {(
                [
                  { id: 'buildings', label: '🏰 База' },
                  { id: 'talents', label: '🌌 Таланты' },
                  { id: 'expeditions', label: '🧭 Походы' },
                  { id: 'prestige', label: '♻️ Престиж' },
                ] as const
              ).map((t) => (
                <button
                  key={t.id}
                  onClick={() => setCitadelSubTab(t.id)}
                  className={`py-2.5 rounded-xl text-xs font-extrabold border min-h-[44px] ${
                    citadelSubTab === t.id
                      ? 'bg-emerald-600 text-white border-emerald-400'
                      : 'bg-slate-900 text-slate-400 border-slate-800'
                  }`}
                >
                  {t.label}
                </button>
              ))}
            </div>

            {citadelSubTab === 'buildings' && (
              <div className="space-y-3.5">
                {/* Expandable Territory Island Grid */}
                <div className="bg-slate-900 border border-emerald-500/35 rounded-2xl p-4 space-y-2.5">
                  <div>
                    <h3 className="text-sm font-extrabold text-white">
                      Расширение земель Цитадели ({save.territoryPlotsUnlocked}/12 участков)
                    </h3>
                    <p className="text-[11px] text-slate-400">
                      Расчистка завалов даёт +{idleRates.goldPerMin} золота/мин и +
                      {(save.territoryPlotsUnlocked - 1) * 6}% ко всем статам героя!
                    </p>
                  </div>
                  <div className="grid grid-cols-6 gap-1.5">
                    {Array.from({ length: 12 }).map((_, idx) => (
                      <div
                        key={idx}
                        className={`h-9 rounded-lg border flex items-center justify-center text-[10px] font-extrabold ${
                          idx < save.territoryPlotsUnlocked
                            ? 'bg-emerald-950/60 border-emerald-500/60 text-emerald-300'
                            : 'bg-slate-950 border-slate-800 text-slate-600'
                        }`}
                      >
                        {idx < save.territoryPlotsUnlocked ? '🌲' : `#${idx + 1}`}
                      </div>
                    ))}
                  </div>
                  <button
                    disabled={save.territoryPlotsUnlocked >= 12}
                    onClick={() => {
                      const plotCost = save.territoryPlotsUnlocked * 220;
                      if (save.gold < plotCost) {
                        showToast(`Нужно ${plotCost} золота для расчистки нового участка острова!`);
                        return;
                      }
                      soundEngine.playMerge(3);
                      setSave((prev) => ({
                        ...prev,
                        gold: prev.gold - plotCost,
                        territoryPlotsUnlocked: prev.territoryPlotsUnlocked + 1,
                      }));
                      showToast('🌲 Новый участок острова расчищен! Добыча и мощь выросли!');
                    }}
                    className="w-full py-3 rounded-xl bg-emerald-600 hover:bg-emerald-500 disabled:opacity-40 text-white text-xs font-extrabold min-h-[46px]"
                  >
                    {save.territoryPlotsUnlocked >= 12
                      ? 'Весь остров Цитадели открыт (12/12)!'
                      : `⛏️ Расчистить участок #${save.territoryPlotsUnlocked + 1} (${
                          save.territoryPlotsUnlocked * 220
                        } 🪙)`}
                  </button>
                </div>

                {/* NPC Buildings */}
                {CITADEL_BUILDINGS.map((b) => {
                  const lv = save.buildings[b.id] || 0;
                  const cost = getBuildingUpgradeCost(b.id, lv);
                  return (
                    <div
                      key={b.id}
                      className="bg-slate-900/85 border border-slate-800 rounded-2xl p-4 space-y-2"
                    >
                      <div className="flex items-start justify-between gap-2">
                        <div>
                          <h4 className="text-sm font-extrabold text-white">
                            {b.name} <span className="text-emerald-400">Ур. {lv}</span>
                          </h4>
                          <p className="text-[11px] text-amber-300 font-semibold">{b.npcMaster}</p>
                        </div>
                      </div>
                      <p className="text-[11px] text-slate-400 italic">{b.npcQuote}</p>
                      <p className="text-xs text-slate-200">{b.effectPerLevelLabel}</p>
                      <button
                        onClick={() => {
                          if (save.gold < cost.gold || save.essences < cost.essence) {
                            showToast(`Нужно ${cost.gold} 🪙 и ${cost.essence} ✨`);
                            return;
                          }
                          soundEngine.playTap();
                          setSave((prev) => ({
                            ...prev,
                            gold: prev.gold - cost.gold,
                            essences: prev.essences - cost.essence,
                            buildings: { ...prev.buildings, [b.id]: lv + 1 },
                          }));
                        }}
                        className="w-full py-2.5 rounded-xl bg-indigo-600 hover:bg-indigo-500 text-white text-xs font-extrabold min-h-[44px]"
                      >
                        Улучшить здание ({cost.gold} 🪙 {cost.essence > 0 ? `+ ${cost.essence} ✨` : ''})
                      </button>
                    </div>
                  );
                })}
              </div>
            )}

            {citadelSubTab === 'talents' && (
              <div className="space-y-3">
                {TALENT_TREE.map((t) => {
                  const rank = save.talents[t.id] || 0;
                  const cost = getTalentUpgradeCost(t.id, rank);
                  return (
                    <div
                      key={t.id}
                      className="bg-slate-900 border border-purple-500/30 rounded-2xl p-4 flex items-center justify-between gap-3"
                    >
                      <div className="space-y-1">
                        <div className="text-xs font-extrabold text-white">
                          ✨ {t.name}{' '}
                          <span className="text-purple-300">
                            ({rank}/{t.maxRank})
                          </span>
                        </div>
                        <p className="text-[11px] text-slate-300">{t.desc}</p>
                      </div>
                      <button
                        disabled={rank >= t.maxRank}
                        onClick={() => {
                          if (save.essences < cost) {
                            showToast(`Нужно ${cost} стихийных эссенций ✨!`);
                            return;
                          }
                          soundEngine.playMerge(2);
                          setSave((prev) => ({
                            ...prev,
                            essences: prev.essences - cost,
                            talents: { ...prev.talents, [t.id]: rank + 1 },
                          }));
                        }}
                        className="px-3.5 py-2.5 rounded-xl bg-purple-600 hover:bg-purple-500 disabled:opacity-40 text-white text-xs font-extrabold shrink-0 min-h-[44px]"
                      >
                        {rank >= t.maxRank ? 'МАКС' : `${cost} ✨`}
                      </button>
                    </div>
                  );
                })}
              </div>
            )}

            {citadelSubTab === 'expeditions' && (
              <div className="space-y-3">
                <p className="text-xs text-slate-300">
                  Отправляй отряды гильдии за редкими трофеями — таймер идёт даже когда ты в бою!
                  Таверна Наёмников усиливает награды.
                </p>
                {save.expeditions.map((exp) => {
                  const now = Date.now();
                  const elapsed = exp.startedAt ? Math.floor((now - exp.startedAt) / 1000) : 0;
                  const isDone = exp.startedAt !== null && elapsed >= exp.durationSec;
                  const isRunning = exp.startedAt !== null && !isDone;
                  const tavernLv = save.buildings['guild_tavern'] || 0;
                  const tavernMult = 1 + tavernLv * 0.15;
                  const rewardGold = Math.round(exp.rewardGold * tavernMult);
                  const rewardEss = Math.round(exp.rewardEssence * tavernMult);

                  return (
                    <div
                      key={exp.id}
                      className="bg-slate-900 border border-slate-800 rounded-2xl p-4 space-y-2.5"
                    >
                      <div className="flex items-center justify-between">
                        <h4 className="text-sm font-extrabold text-white">{exp.title}</h4>
                        <span className="text-xs text-amber-300 font-bold">{exp.durationSec} сек</span>
                      </div>
                      <p className="text-xs text-slate-300">
                        Награда: +{rewardGold} 🪙 • +{rewardEss} ✨ • +{exp.rewardGems} 💎
                      </p>

                      {!exp.startedAt && (
                        <button
                          onClick={() => {
                            soundEngine.playTap();
                            setSave((prev) => ({
                              ...prev,
                              expeditions: prev.expeditions.map((e) =>
                                e.id === exp.id ? { ...e, startedAt: Date.now() } : e
                              ),
                            }));
                          }}
                          className="w-full py-2.5 rounded-xl bg-indigo-600 hover:bg-indigo-500 text-white text-xs font-extrabold min-h-[44px]"
                        >
                          🧭 Отправить экспедицию
                        </button>
                      )}

                      {isRunning && (
                        <div className="text-xs text-sky-300 font-bold py-2 text-center bg-slate-950 rounded-xl">
                          ⏳ В пути... Осталось {Math.max(1, exp.durationSec - elapsed)} сек
                        </div>
                      )}

                      {isDone && (
                        <button
                          onClick={() => {
                            soundEngine.playMerge(4);
                            setSave((prev) => ({
                              ...prev,
                              gold: prev.gold + rewardGold,
                              essences: prev.essences + rewardEss,
                              gems: prev.gems + exp.rewardGems,
                              expeditions: prev.expeditions.map((e) =>
                                e.id === exp.id ? { ...e, startedAt: null } : e
                              ),
                            }));
                            showToast('Трофеи экспедиции доставлены в Цитадель!');
                          }}
                          className="w-full py-2.5 rounded-xl bg-emerald-600 hover:bg-emerald-500 text-white text-xs font-extrabold min-h-[44px]"
                        >
                          🎁 Забрать сундук экспедиции!
                        </button>
                      )}
                    </div>
                  );
                })}
              </div>
            )}

            {citadelSubTab === 'prestige' && (
              <div className="bg-gradient-to-br from-purple-950/60 via-slate-900 to-amber-950/40 border border-purple-400/40 rounded-2xl p-5 space-y-3">
                <h3 className="text-base font-extrabold text-white">
                  🌌 Алтарь Вечности (Престиж / Возвышение)
                </h3>
                <p className="text-xs text-slate-300 leading-relaxed">
                  Соверши Перерождение (с 10-й стадии): текущая стадия начнётся заново, уровень
                  героя сократится вдвое, а ты получишь <b>Камни Вечности</b> для глобального
                  множителя урона и золота! Здания, руны, экипировка и таланты сохранятся.
                </p>
                <div className="bg-slate-950 rounded-xl p-3 border border-slate-800 text-xs space-y-1">
                  <div>
                    Текущих Возвышений:{' '}
                    <b className="text-purple-300">{save.prestigeCount}</b>
                  </div>
                  <div>
                    Камней Вечности: <b className="text-amber-300">{save.eternityShards}</b>
                  </div>
                  <div>
                    Вечный множитель:{' '}
                    <b className="text-emerald-400">
                      x{(1 + save.prestigeCount * 0.35 + save.eternityShards * 0.05).toFixed(2)}
                    </b>
                  </div>
                </div>
                <button
                  onClick={handlePrestigeAscension}
                  className="w-full py-3.5 rounded-xl bg-gradient-to-r from-purple-600 to-amber-600 text-white text-xs font-extrabold min-h-[50px]"
                >
                  Совершить Возвышение (Макс. стадия: {save.maxStageReached}/10+)
                </button>
              </div>
            )}
          </div>
        )}

        {/* ==================== TAB 5: QUESTS, SEASON PASS, CODEX, SHOP & SETTINGS ==================== */}
        {activeTab === 'codex' && (
          <div className="p-4 space-y-4">
            <div className="grid grid-cols-4 gap-1.5">
              {(
                [
                  { id: 'quests', label: '🎯 Квесты' },
                  { id: 'bestiary', label: '📖 Кодекс' },
                  { id: 'shop', label: '🛒 Лавка' },
                  { id: 'settings', label: '⚙️ Опции' },
                ] as const
              ).map((t) => (
                <button
                  key={t.id}
                  onClick={() => setCodexSubTab(t.id)}
                  className={`py-2.5 rounded-xl text-xs font-extrabold border min-h-[44px] ${
                    codexSubTab === t.id
                      ? 'bg-indigo-600 text-white border-indigo-400'
                      : 'bg-slate-900 text-slate-400 border-slate-800'
                  }`}
                >
                  {t.label}
                </button>
              ))}
            </div>

            {codexSubTab === 'quests' && (
              <div className="space-y-3.5">
                {/* Free Season Track */}
                <div className="bg-gradient-to-r from-amber-950/50 to-indigo-950/50 border border-amber-500/40 rounded-2xl p-4 space-y-2">
                  <div className="flex items-center justify-between">
                    <span className="text-xs font-extrabold text-amber-300">
                      👑 Сезонный Путь Бастиона (Бесплатный Пропуск)
                    </span>
                    <span className="text-xs font-bold text-white">{save.seasonXp} XP</span>
                  </div>
                  <div className="grid grid-cols-4 gap-2 pt-1">
                    {[100, 250, 450, 700].map((xpReq, idx) => {
                      const tier = idx + 1;
                      const claimed = save.claimedSeasonTiers.includes(tier);
                      const ready = save.seasonXp >= xpReq && !claimed;
                      return (
                        <button
                          key={tier}
                          disabled={!ready}
                          onClick={() => {
                            soundEngine.playMerge(4);
                            setSave((prev) => ({
                              ...prev,
                              gems: prev.gems + tier * 40,
                              essences: prev.essences + tier * 10,
                              claimedSeasonTiers: [...prev.claimedSeasonTiers, tier],
                            }));
                            showToast(`Получена награда Ступени #${tier}!`);
                          }}
                          className={`p-2.5 rounded-xl border text-center text-[11px] font-bold min-h-[54px] ${
                            claimed
                              ? 'bg-emerald-950/30 border-emerald-500/40 text-emerald-400'
                              : ready
                                ? 'bg-amber-500 text-slate-950 border-amber-300 animate-pulse'
                                : 'bg-slate-950 border-slate-800 text-slate-400'
                          }`}
                        >
                          <div>Ступень {tier}</div>
                          <div className="text-[10px]">{claimed ? '✔ Взято' : `+${tier * 40}💎`}</div>
                        </button>
                      );
                    })}
                  </div>
                </div>

                {/* Quests List */}
                {QUEST_LIST.map((q) => {
                  const cur = save.stats[q.statKey];
                  const done = cur >= q.target;
                  const claimed = save.claimedQuestIds.includes(q.id);
                  return (
                    <div
                      key={q.id}
                      className="bg-slate-900 border border-slate-800 rounded-2xl p-3.5 flex items-center justify-between gap-3"
                    >
                      <div>
                        <div className="text-xs font-bold text-white">{q.title}</div>
                        <div className="text-[11px] text-slate-400 mt-0.5">
                          Прогресс: {Math.min(cur, q.target)}/{q.target} • Награда: +{q.rewardGems} 💎
                        </div>
                      </div>
                      <button
                        disabled={!done || claimed}
                        onClick={() => {
                          soundEngine.playMerge(3);
                          setSave((prev) => ({
                            ...prev,
                            gems: prev.gems + q.rewardGems,
                            seasonXp: prev.seasonXp + q.rewardSeasonXp,
                            claimedQuestIds: [...prev.claimedQuestIds, q.id],
                          }));
                        }}
                        className={`px-3.5 py-2 rounded-xl text-xs font-extrabold shrink-0 min-h-[42px] ${
                          claimed
                            ? 'bg-slate-800 text-slate-500'
                            : done
                              ? 'bg-emerald-600 text-white'
                              : 'bg-slate-950 text-slate-500 border border-slate-800'
                        }`}
                      >
                        {claimed ? 'Получено' : done ? 'Забрать!' : 'В бою'}
                      </button>
                    </div>
                  );
                })}
              </div>
            )}

            {codexSubTab === 'bestiary' && (
              <div className="space-y-3">
                <p className="text-xs text-slate-300">
                  Бестиарий врагов и Кодекс рун — получай <b>+15 💎</b> за каждую новую запись!
                </p>
                <h3 className="text-xs font-extrabold uppercase tracking-wider text-rose-300">
                  Бестиарий ({save.discoveredEnemyIds.length}/{ENEMY_BLUEPRINTS.length})
                </h3>
                {ENEMY_BLUEPRINTS.map((en) => {
                  const unlocked = save.discoveredEnemyIds.includes(en.id);
                  const claimed = save.claimedCodexIds.includes(en.id);
                  return (
                    <div
                      key={en.id}
                      className="bg-slate-900 border border-slate-800 rounded-2xl p-3.5 flex items-center justify-between gap-2"
                    >
                      <div>
                        <div className="text-xs font-extrabold text-white">
                          {unlocked ? en.name : '??? Неизвестное существо'}
                        </div>
                        <p className="text-[11px] text-slate-400 mt-0.5">
                          {unlocked ? en.lore : 'Повстречай этого врага в походе'}
                        </p>
                      </div>
                      {unlocked && !claimed && (
                        <button
                          onClick={() => {
                            soundEngine.playCoinCollect();
                            setSave((prev) => ({
                              ...prev,
                              gems: prev.gems + 15,
                              claimedCodexIds: [...prev.claimedCodexIds, en.id],
                            }));
                          }}
                          className="px-3 py-2 rounded-xl bg-amber-500 text-slate-950 text-xs font-extrabold shrink-0 min-h-[40px]"
                        >
                          +15 💎
                        </button>
                      )}
                      {unlocked && claimed && (
                        <span className="text-[10px] text-emerald-400 font-bold shrink-0">✔</span>
                      )}
                    </div>
                  );
                })}

                <h3 className="text-xs font-extrabold uppercase tracking-wider text-indigo-300 pt-2">
                  Кодекс рун ({save.discoveredRelicIds.length}/{RELIC_CATALOG.length})
                </h3>
                {RELIC_CATALOG.map((rel) => {
                  const unlocked = save.discoveredRelicIds.includes(rel.id);
                  const claimed = save.claimedCodexIds.includes(rel.id);
                  return (
                    <div
                      key={rel.id}
                      className="bg-slate-900 border border-slate-800 rounded-2xl p-3.5 flex items-center justify-between gap-2"
                    >
                      <div>
                        <div className="text-xs font-extrabold text-white">
                          {unlocked ? `${rel.iconEmoji} ${rel.name}` : '??? Неизвестная руна'}
                        </div>
                        <p className="text-[11px] text-slate-400 mt-0.5">
                          {unlocked
                            ? `${rel.desc} (+${rel.atkBonusPct}% ATK, +${rel.hpBonusPct}% HP)`
                            : 'Выкуй или купи руну в Рюкзаке / на Базаре'}
                        </p>
                      </div>
                      {unlocked && !claimed && (
                        <button
                          onClick={() => {
                            soundEngine.playCoinCollect();
                            setSave((prev) => ({
                              ...prev,
                              gems: prev.gems + 15,
                              claimedCodexIds: [...prev.claimedCodexIds, rel.id],
                            }));
                          }}
                          className="px-3 py-2 rounded-xl bg-amber-500 text-slate-950 text-xs font-extrabold shrink-0 min-h-[40px]"
                        >
                          +15 💎
                        </button>
                      )}
                      {unlocked && claimed && (
                        <span className="text-[10px] text-emerald-400 font-bold shrink-0">✔</span>
                      )}
                    </div>
                  );
                })}
              </div>
            )}

            {codexSubTab === 'shop' && (
              <div className="space-y-3.5">
                <div className="bg-slate-900 border border-emerald-500/40 rounded-2xl p-4 space-y-2.5">
                  <h3 className="text-sm font-extrabold text-white">
                    🎁 Ежедневный Дар Таверны (100% без доната)
                  </h3>
                  <button
                    onClick={() => {
                      const today = new Date().toISOString().split('T')[0];
                      if (save.dailyGiftLastClaimDay === today) {
                        showToast('Сегодняшний подарок уже получен! Возвращайся завтра.');
                        return;
                      }
                      soundEngine.playMerge(4);
                      setSave((prev) => ({
                        ...prev,
                        gold: prev.gold + 500,
                        gems: prev.gems + 60,
                        essences: prev.essences + 15,
                        dailyGiftLastClaimDay: today,
                      }));
                      showToast('Получено +500 🪙, +60 💎 и +15 ✨!');
                    }}
                    className="w-full py-3 rounded-xl bg-emerald-600 hover:bg-emerald-500 text-white text-xs font-extrabold min-h-[48px]"
                  >
                    Забрать бесплатный сундук снабжения (+60 💎, +500 🪙)
                  </button>
                </div>

                <div className="bg-slate-900 border border-slate-800 rounded-2xl p-4 space-y-2.5">
                  <h3 className="text-sm font-extrabold text-white">Обмен сокровищ у Гоблина-Купца</h3>
                  <button
                    onClick={() => {
                      if (save.gold < 400) {
                        showToast('Нужно 400 золота!');
                        return;
                      }
                      soundEngine.playCoinCollect();
                      setSave((prev) => ({
                        ...prev,
                        gold: prev.gold - 400,
                        essences: prev.essences + 12,
                      }));
                    }}
                    className="w-full py-3 rounded-xl bg-purple-600 hover:bg-purple-500 text-white text-xs font-extrabold min-h-[46px]"
                  >
                    Купить 12 Стихийных Эссенций ✨ за 400 🪙
                  </button>
                  <button
                    onClick={() => {
                      if (save.gold < 600) {
                        showToast('Нужно 600 золота!');
                        return;
                      }
                      soundEngine.playCoinCollect();
                      setSave((prev) => ({
                        ...prev,
                        gold: prev.gold - 600,
                        gems: prev.gems + 30,
                      }));
                    }}
                    className="w-full py-3 rounded-xl bg-sky-600 hover:bg-sky-500 text-white text-xs font-extrabold min-h-[46px]"
                  >
                    Купить 30 Звёздных Кристаллов 💎 за 600 🪙
                  </button>
                </div>
              </div>
            )}

            {codexSubTab === 'settings' && (
              <div className="space-y-3.5">
                <div className="bg-slate-900 border border-slate-800 rounded-2xl p-4 space-y-2.5">
                  <h3 className="text-sm font-extrabold text-white">
                    Настройки звука, вибрации и камеры
                  </h3>
                  {(
                    [
                      { key: 'soundEnabled', label: 'Звуковые эффекты (Web Audio SFX)' },
                      { key: 'musicEnabled', label: 'Фоновый генеративный эмбиент' },
                      { key: 'hapticsEnabled', label: 'Тактильная вибрация Android' },
                      { key: 'screenShakeEnabled', label: 'Тряска экрана (Screen Shake) на боссах' },
                      { key: 'autoCastSkills', label: 'Авто-каст навыков и ультимейта в бою' },
                    ] as const
                  ).map((opt) => (
                    <button
                      key={opt.key}
                      onClick={() =>
                        setSave((prev) => ({
                          ...prev,
                          settings: { ...prev.settings, [opt.key]: !prev.settings[opt.key] },
                        }))
                      }
                      className="w-full p-3 rounded-xl bg-slate-950 border border-slate-800 flex items-center justify-between text-xs font-bold min-h-[44px]"
                    >
                      <span>{opt.label}</span>
                      <span className={save.settings[opt.key] ? 'text-emerald-400' : 'text-slate-500'}>
                        {save.settings[opt.key] ? 'ВКЛ' : 'ВЫКЛ'}
                      </span>
                    </button>
                  ))}
                </div>

                {/* Save Export / Import / Reset */}
                <div className="bg-slate-900 border border-slate-800 rounded-2xl p-4 space-y-2.5">
                  <h3 className="text-sm font-extrabold text-white">
                    Резервный Экспорт / Импорт Сохранения
                  </h3>
                  <div className="grid grid-cols-2 gap-2">
                    <button
                      onClick={() => {
                        navigator.clipboard?.writeText(JSON.stringify(save));
                        showToast('JSON сохранения скопирован в буфер!');
                      }}
                      className="py-2.5 rounded-xl bg-indigo-600 text-white text-xs font-bold min-h-[44px]"
                    >
                      📋 Экспорт в буфер
                    </button>
                    <button
                      onClick={() => {
                        try {
                          const parsed = JSON.parse(importJsonDraft);
                          if (parsed && typeof parsed.gold === 'number') {
                            setSave(migrateAndNormalizeSave(parsed));
                            showToast('Сохранение успешно импортировано!');
                          } else {
                            showToast('Ошибка: неверный формат сохранения.');
                          }
                        } catch {
                          showToast('Ошибка: вставь корректный JSON сохранения.');
                        }
                      }}
                      className="py-2.5 rounded-xl bg-emerald-600 text-white text-xs font-bold min-h-[44px]"
                    >
                      📥 Импортировать
                    </button>
                  </div>
                  <input
                    type="text"
                    value={importJsonDraft}
                    onChange={(e) => setImportJsonDraft(e.target.value)}
                    placeholder="Вставь сюда JSON сохранения для импорта..."
                    className="w-full rounded-xl bg-slate-950 border border-slate-800 px-3 py-2 text-xs text-white min-h-[42px]"
                  />

                  <div className="pt-2 flex items-center justify-between gap-2 flex-wrap">
                    <button
                      onClick={() => {
                        const fresh = createInitialGameSave();
                        setSave(fresh);
                        showToast('Прогресс сброшен к началу похода.');
                      }}
                      className="px-3 py-2 rounded-xl bg-rose-950/60 border border-rose-500/40 text-rose-300 text-xs font-bold min-h-[42px]"
                    >
                      Сбросить прогресс
                    </button>

                    {onOpenPlannerStudio && (
                      <button
                        onClick={onOpenPlannerStudio}
                        className="px-3 py-2 rounded-xl bg-slate-800 text-indigo-300 text-xs font-bold min-h-[44px]"
                      >
                        🛠️ Открыть GDD-Планировщик
                      </button>
                    )}
                  </div>
                </div>
              </div>
            )}
          </div>
        )}
      </main>

      {/* ==================== BOTTOM THUMB-ZONE NAVIGATION BAR (>= 52px targets) ==================== */}
      <nav className="safe-bottom fixed bottom-0 left-1/2 -translate-x-1/2 w-full max-w-3xl z-40 bg-[#0a0f1e]/95 backdrop-blur-md border-t border-slate-800 px-2 pt-1.5">
        <div className="grid grid-cols-5 gap-1">
          {[
            { id: 'battle' as GameNavTab, label: 'В Бой 3D', icon: Swords },
            { id: 'hero' as GameNavTab, label: 'Герой', icon: Crown },
            { id: 'backpack' as GameNavTab, label: 'Рюкзак', icon: Backpack },
            { id: 'citadel' as GameNavTab, label: 'Цитадель', icon: Castle },
            { id: 'codex' as GameNavTab, label: 'Кодекс', icon: BookOpen },
          ].map((tab) => {
            const Icon = tab.icon;
            const active = activeTab === tab.id;
            return (
              <button
                key={tab.id}
                onClick={() => {
                  soundEngine.playTap();
                  setActiveTab(tab.id);
                }}
                className={`flex flex-col items-center justify-center py-2 rounded-xl transition min-h-[52px] ${
                  active
                    ? 'text-amber-300 bg-amber-500/15 font-extrabold'
                    : 'text-slate-400 hover:text-slate-200'
                }`}
              >
                <Icon className="w-5 h-5 mb-0.5" />
                <span className="text-[10px]">{tab.label}</span>
              </button>
            );
          })}
        </div>
      </nav>
    </div>
  );
};

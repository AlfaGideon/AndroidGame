import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  Award,
  Backpack,
  BookOpen,
  Castle,
  ChevronRight,
  Coins,
  Compass,
  Crown,
  Dices,
  Flame,
  Gem,
  Gift,
  Hammer,
  Layers,
  MapPin,
  PackageOpen,
  RefreshCw,
  Settings,
  Shield,
  Sparkles,
  Swords,
  Trophy,
  Volume2,
  VolumeX,
  Wrench,
  Zap,
} from 'lucide-react';
import { soundEngine } from '../audio/soundEngine';
import {
  BIOMES,
  BOSS_TROPHY_CHOICES,
  CITADEL_BUILDINGS,
  DND_EVENTS,
  ELEMENT_META,
  ENEMY_BLUEPRINTS,
  HERO_CATALOG,
  QUEST_LIST,
  RARITY_META,
  RELIC_CATALOG,
  TALENT_TREE,
} from '../data/catalogs';
import { BattleArena3D, type BattleSnapshot } from '../engine/BattleArena3D';
import {
  computeEmpireBonuses,
  computeHeroCombatStats,
  computeIdleProductionRates,
  createInitialGameSave,
  getBuildingUpgradeCost,
  getHeroUpgradeGoldCost,
  getTalentUpgradeCost,
  loadGameSave,
  persistGameSave,
  rerollEquipmentAffixes,
  rollEquipmentChest,
} from '../save/saveManager';
import type { DndEventDef, EquipSlot, EquipmentItem, GameSaveData } from '../types';

type GameNavTab = 'battle' | 'squad' | 'backpack' | 'citadel' | 'codex';

interface BastionGameAppProps {
  onOpenPlannerStudio?: () => void;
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
  const [citadelSubTab, setCitadelSubTab] = useState<'buildings' | 'talents' | 'expeditions' | 'prestige'>('buildings');
  const [squadSubTab, setSquadSubTab] = useState<'heroes' | 'forge'>('heroes');
  const [codexSubTab, setCodexSubTab] = useState<'quests' | 'bestiary' | 'shop' | 'settings'>('quests');

  const [selectedHeroId, setSelectedHeroId] = useState<string>('ratibor_bastion');
  const [selectedBackpackCell, setSelectedBackpackCell] = useState<number | null>(null);
  const [showDpsDrawer, setShowDpsDrawer] = useState<boolean>(false);
  const [onboardingDismissed, setOnboardingDismissed] = useState<boolean>(
    () => initialBoot.save.stats.enemiesKilled > 5
  );

  // Branching Map / DnD Event / Boss Trophy Modals
  const [activeDndEvent, setActiveDndEvent] = useState<DndEventDef | null>(null);
  const [dndRollResult, setDndRollResult] = useState<{ roll: number; text: string } | null>(null);
  const [pendingBossTrophyModal, setPendingBossTrophyModal] = useState<boolean>(false);
  const [chapterBanner, setChapterBanner] = useState<string | null>(null);
  const [boost2xTimer, setBoost2xTimer] = useState<number>(0);
  const [toast, setToast] = useState<string | null>(null);
  const [importJsonDraft, setImportJsonDraft] = useState<string>('');

  const manualUltTriggerRef = useRef<string | null>(null);

  const [battleSnap, setBattleSnap] = useState<BattleSnapshot>({
    waveInStage: 1,
    enemiesAlive: 3,
    bossName: null,
    bossHpPct: null,
    bossEnraged: false,
    goblinActive: false,
    comboCount: 0,
    currentDps: 0,
    heroesHud: [],
    floatingTexts: [],
  });

  const showToast = (msg: string) => {
    setToast(msg);
    setTimeout(() => {
      setToast((prev) => (prev === msg ? null : prev));
    }, 3000);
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
    return () => clearInterval(timer);
  }, []);

  const empire = useMemo(() => computeEmpireBonuses(save), [save]);
  const idleRates = useMemo(() => computeIdleProductionRates(save), [save]);

  const activeStageNum = save.activeMode === 'tower' ? save.towerFloor : save.currentStage;
  const currentBiome =
    BIOMES.find((b) => activeStageNum >= b.stageStart && activeStageNum <= b.stageEnd) ||
    BIOMES[BIOMES.length - 1];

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

      // Show illustrated chapter banner when entering a new biome (11, 21, 31, 41)
      const enteredNewBiome = BIOMES.find((b) => b.stageStart === nextStage);
      if (enteredNewBiome) {
        setChapterBanner(`${enteredNewBiome.name} — ${enteredNewBiome.loreIntro}`);
        setTimeout(() => setChapterBanner(null), 5000);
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
      setPendingBossTrophyModal(true);
    }
  };

  const handleSquadWiped = () => {
    showToast('Отряд отступил к костру Цитадели для перегруппировки! Прокачай героев или руны.');
  };

  const handleSnapshotUpdate = (snap: BattleSnapshot) => {
    setBattleSnap(snap);
    if (snap.currentDps > save.stats.highestDps) {
      setSave((prev) => ({
        ...prev,
        stats: { ...prev.stats, highestDps: Math.max(prev.stats.highestDps, snap.currentDps) },
      }));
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

    // Check Merge-2 (Same defId + Same tier < 5)!
    if (destRelic && destRelic.defId === sourceRelic.defId && destRelic.tier === sourceRelic.tier && destRelic.tier < 5) {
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
        if (destRelic && r.uid === destRelic.uid) return { ...r, cellIndex: selectedBackpackCell };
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
          if (list[i].defId === list[j].defId && list[i].tier === list[j].tier && list[i].tier < 5) {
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

  const handleEquipItemOnHero = (item: EquipmentItem, heroId: string) => {
    soundEngine.playTap();
    setSave((prev) => ({
      ...prev,
      heroes: prev.heroes.map((h) => {
        // Unequip from anyone else if equipped
        const cleanedEquip = { ...h.equippedIds };
        (Object.keys(cleanedEquip) as EquipSlot[]).forEach((sl) => {
          if (cleanedEquip[sl] === item.uid) delete cleanedEquip[sl];
        });
        if (h.id === heroId) {
          cleanedEquip[item.slot] = item.uid;
        }
        return { ...h, equippedIds: cleanedEquip };
      }),
    }));
    showToast(`Надето: ${item.name}`);
  };

  const handleTriggerDndNode = () => {
    const pick = DND_EVENTS[Math.floor(Math.random() * DND_EVENTS.length)];
    setDndRollResult(null);
    setActiveDndEvent(pick);
  };

  const handleResolveDndChoice = (riskRoll: boolean) => {
    if (!activeDndEvent) return;
    if (!riskRoll) {
      soundEngine.playCoinCollect();
      setSave((prev) => ({
        ...prev,
        gold: prev.gold + 150 * prev.maxStageReached,
        essences: prev.essences + 6,
      }));
      setDndRollResult({ roll: 20, text: activeDndEvent.safeText });
      return;
    }

    const roll = 1 + Math.floor(Math.random() * 20);
    const success = roll >= activeDndEvent.dcDifficulty;
    if (success) {
      soundEngine.playMerge(4);
      setSave((prev) => ({
        ...prev,
        gems: prev.gems + 30,
        essences: prev.essences + 12,
      }));
      setDndRollResult({
        roll,
        text: `🎲 Выпало ${roll} (Нужно ${activeDndEvent.dcDifficulty}+) — ${activeDndEvent.successText} (+30💎, +12 Эссенций)`,
      });
    } else {
      soundEngine.playTap();
      setSave((prev) => ({
        ...prev,
        essences: prev.essences + 4,
      }));
      setDndRollResult({
        roll,
        text: `🎲 Выпало ${roll} (Нужно ${activeDndEvent.dcDifficulty}+) — ${activeDndEvent.failText} (+4 Эссенции)`,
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
    setSave((prev) => ({
      ...prev,
      currentStage: 1,
      gold: 250,
      prestigeCount: prev.prestigeCount + 1,
      eternityShards: prev.eternityShards + shardsGain,
      heroes: prev.heroes.map((h) => ({ ...h, level: Math.max(1, Math.floor(h.level * 0.5)) })),
    }));
    showToast(`🌌 Возвышение совершено! Получено +${shardsGain} Камней Вечности (+множитель навсегда)!`);
  };

  const selectedHeroDef = HERO_CATALOG.find((h) => h.id === selectedHeroId) || HERO_CATALOG[0];
  const selectedHeroState = save.heroes.find((h) => h.id === selectedHeroId) || save.heroes[0];
  const selectedHeroStats = computeHeroCombatStats(selectedHeroDef.id, save, empire);

  return (
    <div className="min-h-screen bg-[#080c18] text-slate-100 flex flex-col max-w-3xl mx-auto border-x border-slate-800/80 shadow-2xl select-none">
      {/* ==================== TOP RESOURCE HUD BAR (Clean 3-Focus Mobile UX Gate) ==================== */}
      <header className="safe-top sticky top-0 z-30 bg-[#0b1020]/95 backdrop-blur-md border-b border-amber-500/25 px-3 pb-2">
        <div className="flex items-center justify-between gap-2 pt-1">
          {/* Currencies Block */}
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

          {/* Quick Audio & Boost Controls */}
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
                  Отряд сражался {Math.floor(offlineReport.sec / 60)} мин {offlineReport.sec % 60} сек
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
              {BOSS_TROPHY_CHOICES.slice(0, 3).map((tr) => {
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
                      showToast(`Трофей «${tr.name}» усилен!`);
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
        {/* ==================== TAB 1: 3D BATTLE ARENA + TACTICAL CONTROLS ==================== */}
        {activeTab === 'battle' && (
          <div className="flex flex-col">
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
                </div>
                <p className="text-[11px] text-slate-400 truncate">{currentBiome.name}</p>
              </div>

              <div className="flex items-center gap-1.5">
                {/* Mode Toggle: Campaign vs Endless Tower */}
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

                {/* Branching Event / D20 Node Button */}
                <button
                  onClick={handleTriggerDndNode}
                  className="px-2.5 py-1.5 rounded-xl bg-indigo-600/25 hover:bg-indigo-600/40 border border-indigo-400/40 text-indigo-200 text-[11px] font-bold flex items-center gap-1 min-h-[38px]"
                >
                  <Dices className="w-3.5 h-3.5" /> Путь D20
                </button>
              </div>
            </div>

            {/* 3D WebGL Stylized Viewport */}
            <div className="relative w-full h-[310px] sm:h-[360px] bg-[#090e1c] border-b border-slate-800 overflow-hidden">
              <BattleArena3D
                save={save}
                manualUltTriggerRef={manualUltTriggerRef}
                onEnemyKilled={handleEnemyKilled}
                onStageWaveCleared={handleStageWaveCleared}
                onSquadWiped={handleSquadWiped}
                onSnapshotUpdate={handleSnapshotUpdate}
              />

              {/* Boss HP Bar Overlay if Boss is Alive */}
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
                </div>
              )}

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

              {/* Camera, Speed x1/x2/x3 & Collapsible DPS Meter Pill */}
              <div className="absolute bottom-2.5 left-2.5 right-2.5 flex items-center justify-between gap-2 pointer-events-auto">
                <div className="flex items-center gap-1.5">
                  <button
                    onClick={() => {
                      const nextSpeed =
                        save.settings.battleSpeed === 1 ? 2 : save.settings.battleSpeed === 2 ? 3 : 1;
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
                    🎥 {save.settings.cameraAngle === 'iso' ? '2.5D Изо' : save.settings.cameraAngle === 'topdown' ? 'Сверху' : 'Близко'}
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
                <div className="flex items-center justify-between">
                  <span className="font-bold text-indigo-300">Статистика урона отряда и Проклятие Пекла (Heat)</span>
                  <div className="flex items-center gap-1.5">
                    <span className="text-[11px] text-rose-300">Пекло Lv.{save.heatCurseLevel}</span>
                    <button
                      onClick={() =>
                        setSave((prev) => ({
                          ...prev,
                          heatCurseLevel: (prev.heatCurseLevel + 1) % 6,
                        }))
                      }
                      className="px-2 py-1 rounded-lg bg-rose-500/20 border border-rose-400/40 text-rose-200 text-[11px] font-bold"
                    >
                      Изменить (+{save.heatCurseLevel * 35}% лута)
                    </button>
                  </div>
                </div>
                {battleSnap.heroesHud.map((h) => (
                  <div key={h.id} className="flex items-center justify-between text-[11px]">
                    <span className="text-slate-200">{h.name}</span>
                    <span className="font-mono text-amber-300">
                      {h.totalDamage.toLocaleString('ru-RU')} урона
                    </span>
                  </div>
                ))}
              </div>
            )}

            {/* 5-Second Action Onboarding Hint */}
            {!onboardingDismissed && (
              <div className="mx-3 mt-2.5 p-3 rounded-2xl bg-emerald-950/40 border border-emerald-400/40 flex items-center justify-between gap-2 text-xs">
                <span className="text-emerald-200">
                  👆 <b>Быстрый старт:</b> Герои сражаются сами! Жми на заряженные <b>Ультимейты</b> ниже или открой вкладку <b>«Рюкзак»</b>, чтобы слить 2 одинаковые руны!
                </span>
                <button
                  onClick={() => setOnboardingDismissed(true)}
                  className="text-slate-400 hover:text-white text-xs px-2"
                >
                  ✕
                </button>
              </div>
            )}

            {/* THUMB ZONE: Active Squad Cards & Manual/Auto Ultimates (>= 48dp touch targets!) */}
            <div className="p-3 space-y-3">
              <div className="flex items-center justify-between">
                <span className="text-xs font-extrabold uppercase tracking-wider text-slate-300">
                  Боевой пульт ультимейтов отряда
                </span>
                <button
                  onClick={() =>
                    setSave((prev) => ({
                      ...prev,
                      settings: { ...prev.settings, autoUlt: !prev.settings.autoUlt },
                    }))
                  }
                  className={`px-3 py-1.5 rounded-xl text-xs font-extrabold border min-h-[40px] ${
                    save.settings.autoUlt
                      ? 'bg-emerald-500/20 border-emerald-400 text-emerald-300'
                      : 'bg-slate-900 border-slate-700 text-slate-400'
                  }`}
                >
                  Авто-Ульта: {save.settings.autoUlt ? 'ВКЛ' : 'РУЧНАЯ'}
                </button>
              </div>

              <div className="grid grid-cols-2 sm:grid-cols-3 gap-2.5">
                {battleSnap.heroesHud.map((h) => {
                  const ready = h.ultChargePct >= 100;
                  const hpPct = Math.max(0, Math.min(100, Math.round((h.hp / h.maxHp) * 100)));
                  return (
                    <button
                      key={h.id}
                      onClick={() => {
                        manualUltTriggerRef.current = h.id;
                      }}
                      className={`p-3 rounded-2xl border text-left transition min-h-[68px] ${
                        ready
                          ? 'bg-amber-950/50 border-amber-400 shadow-lg shadow-amber-500/15 active:scale-95'
                          : 'bg-slate-900/85 border-slate-800'
                      }`}
                    >
                      <div className="flex items-center justify-between gap-1">
                        <span className="text-xs font-extrabold text-white truncate">
                          {ELEMENT_META[h.element].emoji} {h.name.split(' ')[0]}
                        </span>
                        <span className="text-[10px] font-bold text-amber-300">
                          {ready ? '⚡ ГОТОВО!' : `${h.ultChargePct}%`}
                        </span>
                      </div>
                      {/* HP Bar */}
                      <div className="w-full h-1.5 bg-slate-800 rounded-full overflow-hidden mt-1.5">
                        <div
                          className="h-full bg-emerald-500 transition-all"
                          style={{ width: `${hpPct}%` }}
                        />
                      </div>
                      {/* Ult Charge Bar */}
                      <div className="w-full h-1.5 bg-slate-800 rounded-full overflow-hidden mt-1">
                        <div
                          className="h-full bg-amber-400 transition-all"
                          style={{ width: `${h.ultChargePct}%` }}
                        />
                      </div>
                    </button>
                  );
                })}
              </div>

              {/* Quick Thumb-Zone Upgrade Strip */}
              <div className="grid grid-cols-2 gap-2.5 pt-1">
                <button
                  onClick={() => {
                    const firstHero = save.heroes.find((h) => h.unlocked)!;
                    const cost = getHeroUpgradeGoldCost(firstHero.level);
                    if (save.gold < cost) {
                      showToast(`Нужно ${cost} золота!`);
                      return;
                    }
                    soundEngine.playTap();
                    setSave((prev) => ({
                      ...prev,
                      gold: prev.gold - cost,
                      heroes: prev.heroes.map((h) =>
                        h.id === firstHero.id ? { ...h, level: h.level + 1 } : h
                      ),
                    }));
                  }}
                  className="p-3 rounded-2xl bg-indigo-600 hover:bg-indigo-500 active:scale-[0.99] text-white text-xs font-extrabold flex items-center justify-between min-h-[52px]"
                >
                  <span>⬆️ Прокачать лидера</span>
                  <span className="bg-black/25 px-2 py-1 rounded-lg text-amber-200">
                    {getHeroUpgradeGoldCost(save.heroes[0].level)} 🪙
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
        )}

        {/* ==================== TAB 2: SQUAD, 2x3 FORMATION & FORGE EQUIPMENT ==================== */}
        {activeTab === 'squad' && (
          <div className="p-4 space-y-4">
            <div className="grid grid-cols-2 gap-2">
              <button
                onClick={() => setSquadSubTab('heroes')}
                className={`py-2.5 rounded-xl text-xs font-extrabold border min-h-[46px] ${
                  squadSubTab === 'heroes'
                    ? 'bg-indigo-600 text-white border-indigo-400'
                    : 'bg-slate-900 text-slate-400 border-slate-800'
                }`}
              >
                🛡️ Герои и Сетка Строя 2×3
              </button>
              <button
                onClick={() => setSquadSubTab('forge')}
                className={`py-2.5 rounded-xl text-xs font-extrabold border min-h-[46px] ${
                  squadSubTab === 'forge'
                    ? 'bg-amber-600 text-white border-amber-400'
                    : 'bg-slate-900 text-slate-400 border-slate-800'
                }`}
              >
                🔨 Экипировка и Перековка ({save.inventory.length})
              </button>
            </div>

            {squadSubTab === 'heroes' && (
              <div className="space-y-4">
                {/* 2x3 Tactical Formation Grid */}
                <div className="bg-slate-900/80 border border-slate-800 rounded-2xl p-4 space-y-2.5">
                  <div className="flex items-center justify-between">
                    <h3 className="text-xs font-extrabold uppercase tracking-wider text-indigo-300">
                      Тактическая расстановка отряда (Первая и Задняя линия)
                    </h3>
                    <span className="text-[11px] text-slate-400">Нажми слот, чтобы поставить выбранного героя</span>
                  </div>
                  <div className="grid grid-cols-2 gap-3">
                    <div>
                      <span className="text-[10px] font-bold text-slate-400 uppercase">Задняя линия (Маги/Саппорт)</span>
                      <div className="space-y-1.5 mt-1">
                        {[3, 4, 5].map((slot) => {
                          const occupant = save.heroes.find((h) => h.gridSlot === slot && h.unlocked);
                          const occDef = occupant ? HERO_CATALOG.find((d) => d.id === occupant.id) : null;
                          return (
                            <button
                              key={slot}
                              onClick={() => {
                                if (!selectedHeroState?.unlocked) return;
                                soundEngine.playTap();
                                setSave((prev) => ({
                                  ...prev,
                                  heroes: prev.heroes.map((h) => {
                                    if (h.id === selectedHeroId) return { ...h, gridSlot: slot };
                                    if (h.gridSlot === slot) return { ...h, gridSlot: null };
                                    return h;
                                  }),
                                }));
                              }}
                              className={`w-full p-2.5 rounded-xl border text-xs font-bold flex items-center justify-between min-h-[46px] ${
                                occDef
                                  ? 'bg-indigo-950/60 border-indigo-500/60 text-white'
                                  : 'bg-slate-950 border-dashed border-slate-700 text-slate-500'
                              }`}
                            >
                              <span>{occDef ? `${ELEMENT_META[occDef.element].emoji} ${occDef.name}` : `Слот тыла #${slot - 2}`}</span>
                              {occupant && <span className="text-[10px] text-amber-300">Lv.{occupant.level}</span>}
                            </button>
                          );
                        })}
                      </div>
                    </div>

                    <div>
                      <span className="text-[10px] font-bold text-amber-300 uppercase">Первая линия (Авангард)</span>
                      <div className="space-y-1.5 mt-1">
                        {[0, 1, 2].map((slot) => {
                          const occupant = save.heroes.find((h) => h.gridSlot === slot && h.unlocked);
                          const occDef = occupant ? HERO_CATALOG.find((d) => d.id === occupant.id) : null;
                          return (
                            <button
                              key={slot}
                              onClick={() => {
                                if (!selectedHeroState?.unlocked) return;
                                soundEngine.playTap();
                                setSave((prev) => ({
                                  ...prev,
                                  heroes: prev.heroes.map((h) => {
                                    if (h.id === selectedHeroId) return { ...h, gridSlot: slot };
                                    if (h.gridSlot === slot) return { ...h, gridSlot: null };
                                    return h;
                                  }),
                                }));
                              }}
                              className={`w-full p-2.5 rounded-xl border text-xs font-bold flex items-center justify-between min-h-[46px] ${
                                occDef
                                  ? 'bg-amber-950/45 border-amber-500/60 text-white'
                                  : 'bg-slate-950 border-dashed border-slate-700 text-slate-500'
                              }`}
                            >
                              <span>{occDef ? `${ELEMENT_META[occDef.element].emoji} ${occDef.name}` : `Авангард #${slot + 1}`}</span>
                              {occupant && <span className="text-[10px] text-amber-300">Lv.{occupant.level}</span>}
                            </button>
                          );
                        })}
                      </div>
                    </div>
                  </div>
                </div>

                {/* Heroes Selector & Upgrade Cards */}
                <div className="grid grid-cols-2 sm:grid-cols-3 gap-2">
                  {HERO_CATALOG.map((hDef) => {
                    const st = save.heroes.find((x) => x.id === hDef.id)!;
                    const isSel = selectedHeroId === hDef.id;
                    return (
                      <button
                        key={hDef.id}
                        onClick={() => setSelectedHeroId(hDef.id)}
                        className={`p-3 rounded-2xl border text-left transition min-h-[64px] ${
                          isSel
                            ? 'bg-indigo-950/70 border-indigo-400 ring-1 ring-indigo-400'
                            : st.unlocked
                              ? 'bg-slate-900 border-slate-800'
                              : 'bg-slate-950/60 border-slate-800/60 opacity-75'
                        }`}
                      >
                        <div className="flex items-center justify-between">
                          <span className="text-xs font-extrabold text-white truncate">
                            {ELEMENT_META[hDef.element].emoji} {hDef.name.split(' ')[0]}
                          </span>
                          <span className="text-[10px] text-amber-300 font-bold">
                            {st.unlocked ? `★${st.stars} Lv.${st.level}` : '🔒'}
                          </span>
                        </div>
                        <p className="text-[10px] text-slate-400 mt-1 uppercase">{hDef.role}</p>
                      </button>
                    );
                  })}
                </div>

                {/* Selected Hero Inspector Card */}
                <div className="bg-slate-900 border border-indigo-500/40 rounded-2xl p-4 space-y-3">
                  <div className="flex items-start justify-between gap-2">
                    <div>
                      <h3 className="text-base font-extrabold text-white">
                        {ELEMENT_META[selectedHeroDef.element].emoji} {selectedHeroDef.name}
                      </h3>
                      <p className="text-xs text-indigo-300">{selectedHeroDef.title}</p>
                    </div>
                    <span className="text-xs font-bold px-2.5 py-1 rounded-xl bg-slate-950 border border-slate-700 text-amber-300">
                      ★{selectedHeroState.stars} • Ур. {selectedHeroState.level}
                    </span>
                  </div>

                  <p className="text-xs text-slate-300 italic">{selectedHeroDef.lore}</p>

                  <div className="grid grid-cols-3 gap-2 text-center bg-slate-950 rounded-xl p-2.5 border border-slate-800 text-xs">
                    <div>
                      <div className="text-slate-400 text-[10px]">Здоровье</div>
                      <div className="font-extrabold text-emerald-400">{selectedHeroStats.maxHp}</div>
                    </div>
                    <div>
                      <div className="text-slate-400 text-[10px]">Атака</div>
                      <div className="font-extrabold text-amber-400">{selectedHeroStats.atk}</div>
                    </div>
                    <div>
                      <div className="text-slate-400 text-[10px]">Шанс крита</div>
                      <div className="font-extrabold text-rose-400">{selectedHeroStats.critChance}%</div>
                    </div>
                  </div>

                  <div className="text-xs bg-indigo-950/35 border border-indigo-500/30 rounded-xl p-3">
                    <b className="text-amber-300">⚡ Ультимейт «{selectedHeroDef.ultName}»:</b>{' '}
                    <span className="text-slate-200">{selectedHeroDef.ultDesc}</span>
                  </div>

                  {selectedHeroState.unlocked ? (
                    <div className="grid grid-cols-2 gap-2.5">
                      <button
                        onClick={() => {
                          const cost = getHeroUpgradeGoldCost(selectedHeroState.level);
                          if (save.gold < cost) {
                            showToast(`Нужно ${cost} золота!`);
                            return;
                          }
                          soundEngine.playTap();
                          setSave((prev) => ({
                            ...prev,
                            gold: prev.gold - cost,
                            heroes: prev.heroes.map((h) =>
                              h.id === selectedHeroDef.id ? { ...h, level: h.level + 1 } : h
                            ),
                          }));
                        }}
                        className="py-3 px-3 rounded-xl bg-indigo-600 hover:bg-indigo-500 text-white text-xs font-extrabold min-h-[48px]"
                      >
                        ⬆️ Повысить Уровень ({getHeroUpgradeGoldCost(selectedHeroState.level)} 🪙)
                      </button>

                      <button
                        disabled={selectedHeroState.stars >= 5}
                        onClick={() => {
                          const starCost = selectedHeroState.stars * 25;
                          if (save.essences < starCost) {
                            showToast(`Нужно ${starCost} эссенций для возвышения звезды!`);
                            return;
                          }
                          soundEngine.playMerge(selectedHeroState.stars + 1);
                          setSave((prev) => ({
                            ...prev,
                            essences: prev.essences - starCost,
                            heroes: prev.heroes.map((h) =>
                              h.id === selectedHeroDef.id ? { ...h, stars: h.stars + 1 } : h
                            ),
                          }));
                          showToast(`${selectedHeroDef.name} возвышен до ★${selectedHeroState.stars + 1}!`);
                        }}
                        className="py-3 px-3 rounded-xl bg-purple-600 hover:bg-purple-500 disabled:opacity-40 text-white text-xs font-extrabold min-h-[48px]"
                      >
                        {selectedHeroState.stars >= 5
                          ? '★5 МАКСИМУМ'
                          : `🌟 Возвысить ★ (${selectedHeroState.stars * 25} ✨)`}
                      </button>
                    </div>
                  ) : (
                    <button
                      onClick={() => {
                        if (save.maxStageReached >= selectedHeroDef.unlockStage || save.gems >= selectedHeroDef.unlockGemsCost) {
                          const payGems = save.maxStageReached >= selectedHeroDef.unlockStage ? 0 : selectedHeroDef.unlockGemsCost;
                          soundEngine.playUltimate();
                          const freeSlot = [0, 1, 2, 3, 4, 5].find(
                            (sl) => !save.heroes.some((h) => h.gridSlot === sl && h.unlocked)
                          ) ?? null;
                          setSave((prev) => ({
                            ...prev,
                            gems: prev.gems - payGems,
                            heroes: prev.heroes.map((h) =>
                              h.id === selectedHeroDef.id
                                ? { ...h, unlocked: true, gridSlot: freeSlot }
                                : h
                            ),
                          }));
                          showToast(`Герой ${selectedHeroDef.name} присоединился к отряду!`);
                        } else {
                          showToast(
                            `Откроется бесплатно на стадии ${selectedHeroDef.unlockStage} или за ${selectedHeroDef.unlockGemsCost} 💎!`
                          );
                        }
                      }}
                      className="w-full py-3.5 rounded-xl bg-emerald-600 hover:bg-emerald-500 text-white text-xs font-extrabold min-h-[48px]"
                    >
                      {save.maxStageReached >= selectedHeroDef.unlockStage
                        ? '🎉 Призвать героя БЕСПЛАТНО (Стадия достигнута!)'
                        : `🔓 Нанять досрочно за ${selectedHeroDef.unlockGemsCost} 💎 (или на стадии ${selectedHeroDef.unlockStage})`}
                    </button>
                  )}
                </div>
              </div>
            )}

            {squadSubTab === 'forge' && (
              <div className="space-y-4">
                <div className="bg-slate-900 border border-amber-500/35 rounded-2xl p-4 space-y-3">
                  <div className="flex items-center justify-between flex-wrap gap-2">
                    <div>
                      <h3 className="text-sm font-extrabold text-white">
                        Сундуки Кузни (Честный Гарант: {save.chestPityCounter}/10 до Легендарки!)
                      </h3>
                      <p className="text-xs text-slate-400">
                        Экипируй выбранного героя ({selectedHeroDef.name}) или перековывай характеристики!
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

                {/* Inventory Items */}
                <div className="space-y-2.5">
                  {save.inventory.map((item) => {
                    const rMeta = RARITY_META[item.rarity];
                    const equippedOwner = save.heroes.find((h) =>
                      Object.values(h.equippedIds).includes(item.uid)
                    );
                    const ownerDef = equippedOwner
                      ? HERO_CATALOG.find((d) => d.id === equippedOwner.id)
                      : null;

                    return (
                      <div
                        key={item.uid}
                        className={`p-3.5 rounded-2xl border ${rMeta.bgClass} ${rMeta.borderClass} space-y-2`}
                      >
                        <div className="flex items-start justify-between gap-2">
                          <div>
                            <div className="text-xs font-extrabold text-white">
                              {item.name}{' '}
                              <span className="text-[10px] uppercase px-1.5 py-0.5 rounded bg-black/30" style={{ color: rMeta.color }}>
                                {rMeta.name}
                              </span>
                            </div>
                            <div className="text-[11px] text-slate-300 mt-0.5">
                              Слот: <b>{item.slot}</b> • +{item.baseAtk} ATK • +{item.baseHp} HP
                            </div>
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

                          {ownerDef && (
                            <span className="text-[10px] font-bold px-2 py-1 rounded-lg bg-emerald-500/20 text-emerald-300 shrink-0">
                              Надето: {ownerDef.name.split(' ')[0]}
                            </span>
                          )}
                        </div>

                        <div className="flex items-center gap-2 pt-1">
                          <button
                            onClick={() => handleEquipItemOnHero(item, selectedHeroDef.id)}
                            className="flex-1 py-2 rounded-xl bg-indigo-600 hover:bg-indigo-500 text-white text-xs font-bold min-h-[42px]"
                          >
                            Надеть на {selectedHeroDef.name.split(' ')[0]}
                          </button>
                          <button
                            onClick={() => {
                              if (save.essences < 8) {
                                showToast('Нужно 8 Эссенций для перековки у Торвальда!');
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
                              showToast('Кузнец Торвальд перековал бонусные свойства!');
                            }}
                            className="px-3 py-2 rounded-xl bg-slate-800 hover:bg-slate-700 text-amber-300 text-xs font-bold min-h-[42px]"
                          >
                            🔨 Перековать (8✨)
                          </button>
                        </div>
                      </div>
                    );
                  })}
                </div>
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
                  +{empire.backpackAtkPct}% ATK • +{empire.backpackHpPct}% HP
                </span>
              </div>
              <p className="text-xs text-slate-300 leading-relaxed">
                Нажми на руну и затем на другую клетку: одинаковые руны одного ранга <b>сливаются (Merge ★1 → ★5)</b>! Соседние руны дают <b>+{empire.activeSynergyLinks} связей синергии</b>, а пары <i>Пламенный Клинок ★2+ и Сфера Льда ★2+</i> рядом пробуждают <b>Секретную Эволюцию ({empire.evolvedPairsCount})</b>!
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
              <div className="font-bold text-amber-300">📜 Открытые рецепты Эволюции Соседства (Ранг ★2+ рядом):</div>
              <p className="text-slate-300">• 🗡️ Пламенный Клинок + 🔮 Сфера Льда = <b>Клинок Затмения (+28% ATK, +22% HP)</b></p>
              <p className="text-slate-300">• ⚙️ Грозовая Шестерня + 🐍 Изумрудный Клык = <b>Ядро Токсичного Шторма (+28% ATK, +22% HP)</b></p>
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
                  <div className="flex items-center justify-between">
                    <div>
                      <h3 className="text-sm font-extrabold text-white">
                        Расширениеземель Цитадели ({save.territoryPlotsUnlocked}/12 участков)
                      </h3>
                      <p className="text-[11px] text-slate-400">
                        Расчистка завалов даёт +{idleRates.goldPerMin} золота/мин и +{(save.territoryPlotsUnlocked - 1) * 6}% ко всем статам!
                      </p>
                    </div>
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
                      : `⛏️ Расчистить участок #${save.territoryPlotsUnlocked + 1} (${save.territoryPlotsUnlocked * 220} 🪙)`}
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
                </p>
                {save.expeditions.map((exp) => {
                  const now = Date.now();
                  const elapsed = exp.startedAt ? Math.floor((now - exp.startedAt) / 1000) : 0;
                  const isDone = exp.startedAt !== null && elapsed >= exp.durationSec;
                  const isRunning = exp.startedAt !== null && !isDone;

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
                        Награда: +{exp.rewardGold} 🪙 • +{exp.rewardEssence} ✨ • +{exp.rewardGems} 💎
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
                              gold: prev.gold + exp.rewardGold,
                              essences: prev.essences + exp.rewardEssence,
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
                  Соверши Перерождение (с 10-й стадии): текущая стадия начнётся заново, но все здания Цитадели, руны рюкзака, экипировка и таланты сохранятся, а ты получишь <b>Камни Вечности</b> для глобального множителя урона и золота!
                </p>
                <div className="bg-slate-950 rounded-xl p-3 border border-slate-800 text-xs space-y-1">
                  <div>Текущих Возвышений: <b className="text-purple-300">{save.prestigeCount}</b></div>
                  <div>Камней Вечности: <b className="text-amber-300">{save.eternityShards}</b></div>
                  <div>Вечный множитель Империи: <b className="text-emerald-400">x{(1 + save.prestigeCount * 0.35 + save.eternityShards * 0.04).toFixed(2)}</b></div>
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
                  Бестиарий и Кодекс Артефактов — получай <b>+15 💎</b> за каждую новую запись!
                </p>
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
                    </div>
                  );
                })}
              </div>
            )}

            {codexSubTab === 'shop' && (
              <div className="space-y-3.5">
                <div className="bg-slate-900 border border-emerald-500/40 rounded-2xl p-4 space-y-2.5">
                  <h3 className="text-sm font-extrabold text-white">🎁 Ежедневный Дар Таверны (100% без доната)</h3>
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
                </div>
              </div>
            )}

            {codexSubTab === 'settings' && (
              <div className="space-y-3.5">
                <div className="bg-slate-900 border border-slate-800 rounded-2xl p-4 space-y-2.5">
                  <h3 className="text-sm font-extrabold text-white">Настройки звука, вибрации и камеры</h3>
                  {(
                    [
                      { key: 'soundEnabled', label: 'Звуковые эффекты (Web Audio SFX)' },
                      { key: 'musicEnabled', label: 'Фоновый генеративный эмбиент' },
                      { key: 'hapticsEnabled', label: 'Тактильная вибрация Android' },
                      { key: 'screenShakeEnabled', label: 'Тряска экрана (Screen Shake) на боссах' },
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
                  <h3 className="text-sm font-extrabold text-white">Резервный Экспорт / Импорт Сохранения</h3>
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
                            setSave(parsed);
                            showToast('Сохранение успешно импортировано!');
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

                  <div className="pt-2 flex items-center justify-between gap-2">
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
                        className="px-3 py-2 rounded-xl bg-slate-800 text-indigo-300 text-xs font-bold min-h-[42px]"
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
            { id: 'squad' as GameNavTab, label: 'Отряд', icon: Shield },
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

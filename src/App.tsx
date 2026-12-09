import React, { useEffect, useMemo, useState } from 'react';
import {
  AlertTriangle,
  BookOpen,
  Bot,
  Check,
  CheckCircle2,
  ChevronLeft,
  ChevronRight,
  Coins,
  Copy,
  Cpu,
  Download,
  FileCode2,
  Flame,
  FolderGit2,
  KeyRound,
  Layers,
  Plus,
  RotateCcw,
  Send,
  Settings,
  Smartphone,
  Sparkles,
  Trash2,
  TrendingUp,
  Wand2,
} from 'lucide-react';
import { BUNDLED_REPO_FILES, STUDIO_AGENTS } from './data/bundledAgents';
import { createInitialPlanState, GENRE_PRESETS, JUICE_OPTIONS } from './data/genrePresets';
import type {
  AISettings,
  ChatMessage,
  GamePlanState,
  GenreId,
  MonetizationId,
  TechStackId,
  VisualStyleId,
} from './types';
import { askStudioAgent, generateOfflineAgentAdvice } from './utils/agentAdvisor';
import { copyMarkdownToClipboard, downloadMarkdownFile, sanitizeFilename } from './utils/exportPlan';
import { evaluatePlanQuality, generateGamePlanMarkdown } from './utils/markdownGenerator';

const STORAGE_PLAN_KEY = 'gamedev_agent_studio_plan_v1';
const STORAGE_AI_KEY = 'gamedev_agent_studio_ai_v1';

type MainTab = 'wizard' | 'advisor' | 'markdown' | 'library' | 'settings';

const WIZARD_STEPS = [
  { id: 0, short: '1. Рынок', agentName: 'Market Analyst', icon: TrendingUp },
  { id: 1, short: '2. Дизайн', agentName: 'Sr Game Designer', icon: Sparkles },
  { id: 2, short: '3. Баланс', agentName: 'Economy Agent', icon: Coins },
  { id: 3, short: '4. UI/Джус', agentName: 'UI/UX & Feel', icon: Smartphone },
  { id: 4, short: '5. Архитектура', agentName: 'Game Architect', icon: Cpu },
];

export default function App() {
  const [activeTab, setActiveTab] = useState<MainTab>('wizard');
  const [wizardStep, setWizardStep] = useState<number>(0);

  const [plan, setPlan] = useState<GamePlanState>(() => {
    try {
      const saved = localStorage.getItem(STORAGE_PLAN_KEY);
      if (saved) {
        return { ...createInitialPlanState('backpack_roguelite'), ...JSON.parse(saved) };
      }
    } catch {
      // ignore corrupted storage
    }
    return createInitialPlanState('backpack_roguelite');
  });

  const [aiSettings, setAiSettings] = useState<AISettings>(() => {
    try {
      const saved = localStorage.getItem(STORAGE_AI_KEY);
      if (saved) {
        return JSON.parse(saved);
      }
    } catch {
      // ignore
    }
    return {
      provider: 'openrouter',
      apiKey: '',
      model: 'openai/gpt-4o-mini',
      customBaseUrl: '',
    };
  });

  const [selectedAgentId, setSelectedAgentId] = useState<string>('market_analyst');
  const [chatInput, setChatInput] = useState<string>('');
  const [isSendingChat, setIsSendingChat] = useState<boolean>(false);
  const [chatHistory, setChatHistory] = useState<ChatMessage[]>(() => [
    {
      id: 'welcome-msg',
      sender: 'agent',
      agentId: 'market_analyst',
      text:
        'Привет! Я **Market Analyst Agent** (из `gamestudio-subagents`). Мы работаем в автономном режиме прямо в приложении — ключи не нужны!\n\n' +
        'Пройди 5 шагов во вкладке **«План»** (или выбери любой готовый жанр-хит 2026 года), спрашивай совет у любого из 5 агентов здесь, а затем скачай готовый **`GAME_PLAN.md`** во вкладке **«MD План»**, чтобы собрать по нему саму игру!',
      timestamp: new Date().toLocaleTimeString('ru-RU', { hour: '2-digit', minute: '2-digit' }),
      isOfflineAdvisor: true,
    },
  ]);

  const [selectedRepoFileId, setSelectedRepoFileId] = useState<string>(BUNDLED_REPO_FILES[0].id);
  const [toastMessage, setToastMessage] = useState<string | null>(null);
  const [newItemDraft, setNewItemDraft] = useState<string>('');

  useEffect(() => {
    try {
      localStorage.setItem(STORAGE_PLAN_KEY, JSON.stringify(plan));
    } catch {
      // ignore quota errors
    }
  }, [plan]);

  useEffect(() => {
    try {
      localStorage.setItem(STORAGE_AI_KEY, JSON.stringify(aiSettings));
    } catch {
      // ignore
    }
  }, [aiSettings]);

  const showToast = (msg: string) => {
    setToastMessage(msg);
    setTimeout(() => {
      setToastMessage((prev) => (prev === msg ? null : prev));
    }, 3600);
  };

  const audit = useMemo(() => evaluatePlanQuality(plan), [plan]);
  const markdown = useMemo(() => generateGamePlanMarkdown(plan), [plan]);
  const currentPreset = GENRE_PRESETS[plan.genreId];

  const handleSelectGenrePreset = (genreId: GenreId) => {
    const fresh = createInitialPlanState(genreId);
    setPlan((prev) => ({
      ...fresh,
      monetizationId: prev.monetizationId,
      techStackId: prev.techStackId,
    }));
    showToast(`Загружен шаблон агентов: ${GENRE_PRESETS[genreId].titleRu}`);
  };

  const handleResetPlan = () => {
    const fresh = createInitialPlanState('backpack_roguelite');
    setPlan(fresh);
    setWizardStep(0);
    showToast('План сброшен к эталонному шаблону 2026 года');
  };

  const handleDownloadMd = async () => {
    const res = await downloadMarkdownFile(markdown, plan.projectName);
    showToast(res.message);
  };

  const handleCopyMd = async () => {
    const res = await copyMarkdownToClipboard(markdown);
    showToast(res.message);
  };

  const handleAskAgent = async (presetPrompt?: string) => {
    const question = (presetPrompt ?? chatInput).trim();
    if (!question || isSendingChat) return;

    const userMsg: ChatMessage = {
      id: `u-${Date.now()}`,
      sender: 'user',
      agentId: selectedAgentId,
      text: question,
      timestamp: new Date().toLocaleTimeString('ru-RU', { hour: '2-digit', minute: '2-digit' }),
    };

    setChatHistory((prev) => [...prev, userMsg]);
    if (!presetPrompt) setChatInput('');
    setIsSendingChat(true);

    const { reply, isOffline } = await askStudioAgent(selectedAgentId, question, plan, aiSettings);

    const agentMsg: ChatMessage = {
      id: `a-${Date.now()}`,
      sender: 'agent',
      agentId: selectedAgentId,
      text: reply,
      timestamp: new Date().toLocaleTimeString('ru-RU', { hour: '2-digit', minute: '2-digit' }),
      isOfflineAdvisor: isOffline,
    };

    setChatHistory((prev) => [...prev, agentMsg]);
    setIsSendingChat(false);
  };

  const toggleStringInList = (list: string[], item: string): string[] => {
    return list.includes(item) ? list.filter((x) => x !== item) : [...list, item];
  };

  const selectedRepoFile =
    BUNDLED_REPO_FILES.find((f) => f.id === selectedRepoFileId) ?? BUNDLED_REPO_FILES[0];

  return (
    <div className="min-h-screen bg-[#090d16] text-slate-100 flex flex-col max-w-2xl mx-auto border-x border-slate-800/70 shadow-2xl">
      {/* Top App Bar */}
      <header className="safe-top sticky top-0 z-30 bg-[#0d1322]/95 backdrop-blur-md border-b border-slate-800/80 px-4 pb-3">
        <div className="flex items-center justify-between gap-2 pt-1">
          <div className="flex items-center gap-2.5 min-w-0">
            <div className="w-10 h-10 rounded-xl bg-gradient-to-br from-indigo-500 via-violet-500 to-fuchsia-500 flex items-center justify-center shadow-lg shadow-indigo-500/25 shrink-0">
              <Bot className="w-5 h-5 text-white" />
            </div>
            <div className="min-w-0">
              <div className="flex items-center gap-1.5">
                <h1 className="text-sm sm:text-base font-bold tracking-tight text-white truncate">
                  GameDev Agent Studio
                </h1>
                <span className="text-[10px] font-semibold px-1.5 py-0.5 rounded bg-emerald-500/15 text-emerald-300 border border-emerald-500/30 shrink-0">
                  APK v1.0
                </span>
              </div>
              <p className="text-xs text-slate-400 truncate">
                Проект: <span className="text-indigo-300 font-medium">{plan.projectName}</span>
              </p>
            </div>
          </div>

          <div className="flex items-center gap-2 shrink-0">
            <button
              onClick={() => setActiveTab('markdown')}
              className="flex items-center gap-1.5 px-3 py-2 rounded-xl bg-indigo-600 hover:bg-indigo-500 active:scale-95 transition text-xs font-semibold text-white shadow-md shadow-indigo-600/25 min-h-[40px]"
              title="Перейти к готовому GAME_PLAN.md"
            >
              <Download className="w-3.5 h-3.5" />
              <span>.MD ({audit.overall}%)</span>
            </button>
          </div>
        </div>

        {/* Agent Audit Mini-Bar */}
        <div className="mt-2.5 grid grid-cols-4 gap-1.5 text-[11px]">
          <div className="bg-slate-900/90 border border-slate-800 rounded-lg px-2 py-1 flex items-center justify-between">
            <span className="text-slate-400">Рынок</span>
            <span className="font-bold text-emerald-400">{audit.marketFit}</span>
          </div>
          <div className="bg-slate-900/90 border border-slate-800 rounded-lg px-2 py-1 flex items-center justify-between">
            <span className="text-slate-400">Петля</span>
            <span className="font-bold text-indigo-400">{audit.coreLoopClarity}</span>
          </div>
          <div className="bg-slate-900/90 border border-slate-800 rounded-lg px-2 py-1 flex items-center justify-between">
            <span className="text-slate-400">UI 48dp</span>
            <span className="font-bold text-pink-400">{audit.mobileUxSafety}</span>
          </div>
          <div className="bg-slate-900/90 border border-slate-800 rounded-lg px-2 py-1 flex items-center justify-between">
            <span className="text-slate-400">Реализ.</span>
            <span className="font-bold text-cyan-400">{audit.scopeFeasibility}</span>
          </div>
        </div>
      </header>

      {/* Toast Notification */}
      {toastMessage && (
        <div className="fixed top-20 left-1/2 -translate-x-1/2 z-50 max-w-sm w-[92%] bg-emerald-950/95 border border-emerald-500/50 text-emerald-100 px-4 py-3 rounded-2xl shadow-2xl flex items-center gap-2.5 text-xs font-medium animate-fade-in">
          <CheckCircle2 className="w-4 h-4 text-emerald-400 shrink-0" />
          <span>{toastMessage}</span>
        </div>
      )}

      {/* Main Content Area */}
      <main className="flex-1 px-4 py-4 pb-28 space-y-5 overflow-y-auto">
        {/* ==================== TAB 1: WIZARD PLANNER ==================== */}
        {activeTab === 'wizard' && (
          <div className="space-y-4">
            {/* Stepper Pills */}
            <div className="flex gap-1.5 overflow-x-auto pb-1 no-scrollbar">
              {WIZARD_STEPS.map((st) => {
                const Icon = st.icon;
                const isActive = wizardStep === st.id;
                return (
                  <button
                    key={st.id}
                    onClick={() => setWizardStep(st.id)}
                    className={`flex items-center gap-1.5 px-3 py-2.5 rounded-xl text-xs font-semibold whitespace-nowrap transition min-h-[44px] border ${
                      isActive
                        ? 'bg-indigo-600 text-white border-indigo-400 shadow-lg shadow-indigo-600/20'
                        : 'bg-slate-900/80 text-slate-400 border-slate-800 hover:text-slate-200'
                    }`}
                  >
                    <Icon className="w-3.5 h-3.5 shrink-0" />
                    <span>{st.short}</span>
                  </button>
                );
              })}
            </div>

            {/* Active Agent Banner */}
            <div className="rounded-2xl bg-gradient-to-r from-slate-900 via-indigo-950/40 to-slate-900 border border-indigo-500/25 p-3.5 flex items-start justify-between gap-3">
              <div className="space-y-1">
                <div className="flex items-center gap-2">
                  <span className="text-[11px] uppercase tracking-wider font-bold text-indigo-400">
                    Активный агент фазы {wizardStep + 1}/5
                  </span>
                </div>
                <p className="text-sm font-bold text-white">{STUDIO_AGENTS[wizardStep].name}</p>
                <p className="text-xs text-slate-300 leading-relaxed">
                  {STUDIO_AGENTS[wizardStep].summaryRu}
                </p>
              </div>
              <button
                onClick={() => {
                  setSelectedAgentId(STUDIO_AGENTS[wizardStep].id);
                  setActiveTab('advisor');
                }}
                className="shrink-0 px-3 py-2 rounded-xl bg-slate-800 hover:bg-slate-700 text-indigo-300 text-xs font-semibold border border-slate-700 min-h-[42px]"
              >
                Спросить
              </button>
            </div>

            {/* STEP 0: MARKET ANALYST & CONCEPT */}
            {wizardStep === 0 && (
              <div className="space-y-4">
                <div>
                  <div className="flex items-center justify-between mb-2">
                    <label className="text-xs font-bold uppercase tracking-wider text-slate-300">
                      Выбери горячий жанр 2026 (Hybrid-Casual GO-лист)
                    </label>
                    <button
                      onClick={handleResetPlan}
                      className="text-xs text-slate-400 hover:text-white flex items-center gap-1"
                    >
                      <RotateCcw className="w-3 h-3" /> Сброс
                    </button>
                  </div>

                  <div className="grid grid-cols-1 gap-2.5">
                    {(Object.keys(GENRE_PRESETS) as GenreId[]).map((gId) => {
                      const g = GENRE_PRESETS[gId];
                      const selected = plan.genreId === gId;
                      return (
                        <button
                          key={gId}
                          onClick={() => handleSelectGenrePreset(gId)}
                          className={`text-left p-3.5 rounded-2xl border transition-all ${
                            selected
                              ? 'bg-indigo-950/50 border-indigo-500 ring-1 ring-indigo-400/50'
                              : 'bg-slate-900/70 border-slate-800 hover:border-slate-700'
                          }`}
                        >
                          <div className="flex items-start justify-between gap-2">
                            <div>
                              <div className="flex items-center gap-2 flex-wrap">
                                <span className="font-bold text-sm text-white">{g.titleRu}</span>
                                <span
                                  className={`text-[10px] font-extrabold px-2 py-0.5 rounded-full ${
                                    g.verdict === 'HOT GO'
                                      ? 'bg-amber-500/20 text-amber-300 border border-amber-500/40'
                                      : 'bg-emerald-500/20 text-emerald-300 border border-emerald-500/40'
                                  }`}
                                >
                                  {g.verdict} • {g.opportunityScore}/10
                                </span>
                              </div>
                              <p className="text-xs text-slate-300 mt-1">{g.subtitleRu}</p>
                            </div>
                            {selected && (
                              <div className="w-6 h-6 rounded-full bg-indigo-500 flex items-center justify-center shrink-0">
                                <Check className="w-3.5 h-3.5 text-white" />
                              </div>
                            )}
                          </div>
                          <div className="mt-2.5 pt-2 border-t border-slate-800/80 flex flex-wrap items-center justify-between gap-2 text-[11px] text-slate-400">
                            <span className="text-emerald-300/90 font-medium">{g.revenueTrend2026}</span>
                            <span>Хиты: {g.benchmarkGames.join(', ')}</span>
                          </div>
                        </button>
                      );
                    })}
                  </div>
                </div>

                {/* Market Analyst Insight Box */}
                <div className="rounded-2xl bg-emerald-950/25 border border-emerald-500/30 p-3.5 space-y-2 text-xs">
                  <div className="flex items-center gap-1.5 font-bold text-emerald-300">
                    <Flame className="w-4 h-4" />
                    <span>Вердикт Market Analyst по выбранному жанру:</span>
                  </div>
                  <p className="text-slate-200 leading-relaxed">
                    <strong>Почему любят игроки:</strong> {currentPreset.whyPlayersLoveIt}
                  </p>
                  <p className="text-slate-300 leading-relaxed">
                    <strong>Почему реально собрать уже сегодня:</strong> {currentPreset.whyBuildableToday}
                  </p>
                </div>

                {/* Editable Project Identity */}
                <div className="space-y-3 bg-slate-900/70 border border-slate-800 rounded-2xl p-4">
                  <div>
                    <label className="block text-xs font-semibold text-slate-300 mb-1.5">
                      Название будущей игры
                    </label>
                    <input
                      type="text"
                      value={plan.projectName}
                      onChange={(e) => setPlan({ ...plan, projectName: e.target.value })}
                      className="w-full rounded-xl bg-slate-950 border border-slate-700 px-3.5 py-2.5 text-sm text-white focus:border-indigo-500 focus:outline-none min-h-[46px]"
                      placeholder="Например: Pocket Grid Defenders"
                    />
                  </div>

                  <div>
                    <label className="block text-xs font-semibold text-slate-300 mb-1.5">
                      Короткий слоган (о чём игра в 1 строке)
                    </label>
                    <input
                      type="text"
                      value={plan.tagline}
                      onChange={(e) => setPlan({ ...plan, tagline: e.target.value })}
                      className="w-full rounded-xl bg-slate-950 border border-slate-700 px-3.5 py-2.5 text-sm text-white focus:border-indigo-500 focus:outline-none min-h-[46px]"
                    />
                  </div>

                  <div>
                    <label className="block text-xs font-semibold text-slate-300 mb-1.5">
                      Уникальная фишка (USP / Twist — чем цепляем игрока)
                    </label>
                    <textarea
                      rows={3}
                      value={plan.customTwist}
                      onChange={(e) => setPlan({ ...plan, customTwist: e.target.value })}
                      className="w-full rounded-xl bg-slate-950 border border-slate-700 px-3.5 py-2.5 text-sm text-white focus:border-indigo-500 focus:outline-none"
                    />
                  </div>

                  <div className="grid grid-cols-2 gap-3 pt-1">
                    <div>
                      <label className="block text-xs font-semibold text-slate-300 mb-1.5">
                        Ориентация экрана
                      </label>
                      <select
                        value={plan.orientation}
                        onChange={(e) =>
                          setPlan({
                            ...plan,
                            orientation: e.target.value as 'portrait' | 'landscape',
                          })
                        }
                        className="w-full rounded-xl bg-slate-950 border border-slate-700 px-3 py-2.5 text-sm text-white min-h-[46px]"
                      >
                        <option value="portrait">Portrait (Вертикально, 1 рукой)</option>
                        <option value="landscape">Landscape (Горизонтально)</option>
                      </select>
                    </div>
                    <div>
                      <label className="block text-xs font-semibold text-slate-300 mb-1.5">
                        Длина сессии: {plan.sessionMinutes} мин.
                      </label>
                      <input
                        type="range"
                        min={1}
                        max={12}
                        value={plan.sessionMinutes}
                        onChange={(e) =>
                          setPlan({ ...plan, sessionMinutes: Number(e.target.value) })
                        }
                        className="w-full accent-indigo-500 mt-3"
                      />
                    </div>
                  </div>
                </div>
              </div>
            )}

            {/* STEP 1: SR GAME DESIGNER (MDA, LOOPS, MECHANICS) */}
            {wizardStep === 1 && (
              <div className="space-y-4">
                <div className="bg-slate-900/70 border border-slate-800 rounded-2xl p-4 space-y-3">
                  <div>
                    <label className="block text-xs font-semibold text-indigo-300 mb-1.5">
                      Целевая эмоция игрока (MDA Aesthetics)
                    </label>
                    <input
                      type="text"
                      value={plan.targetEmotion}
                      onChange={(e) => setPlan({ ...plan, targetEmotion: e.target.value })}
                      className="w-full rounded-xl bg-slate-950 border border-slate-700 px-3.5 py-2.5 text-sm text-white min-h-[46px]"
                    />
                  </div>

                  <div>
                    <label className="block text-xs font-semibold text-emerald-300 mb-1.5">
                      Микро-петля (каждые 3–5 секунд)
                    </label>
                    <textarea
                      rows={2}
                      value={plan.microLoop}
                      onChange={(e) => setPlan({ ...plan, microLoop: e.target.value })}
                      className="w-full rounded-xl bg-slate-950 border border-slate-700 px-3.5 py-2 text-sm text-white"
                    />
                  </div>

                  <div>
                    <label className="block text-xs font-semibold text-amber-300 mb-1.5">
                      Сессионная петля ({plan.sessionMinutes} мин раунд)
                    </label>
                    <textarea
                      rows={2}
                      value={plan.sessionLoop}
                      onChange={(e) => setPlan({ ...plan, sessionLoop: e.target.value })}
                      className="w-full rounded-xl bg-slate-950 border border-slate-700 px-3.5 py-2 text-sm text-white"
                    />
                  </div>

                  <div>
                    <label className="block text-xs font-semibold text-cyan-300 mb-1.5">
                      Мета-петля (зачем возвращаться завтра)
                    </label>
                    <textarea
                      rows={2}
                      value={plan.metaLoop}
                      onChange={(e) => setPlan({ ...plan, metaLoop: e.target.value })}
                      className="w-full rounded-xl bg-slate-950 border border-slate-700 px-3.5 py-2 text-sm text-white"
                    />
                  </div>
                </div>

                {/* Mechanics Checklist */}
                <div className="bg-slate-900/70 border border-slate-800 rounded-2xl p-4 space-y-3">
                  <div className="flex items-center justify-between">
                    <h3 className="text-xs font-bold uppercase tracking-wider text-slate-200">
                      Ключевые механики ядра ({plan.selectedMechanics.length} выбрано)
                    </h3>
                  </div>

                  <div className="space-y-2">
                    {Array.from(
                      new Set([...currentPreset.recommendedMechanics, ...plan.selectedMechanics])
                    ).map((mech) => {
                      const checked = plan.selectedMechanics.includes(mech);
                      return (
                        <button
                          key={mech}
                          onClick={() =>
                            setPlan({
                              ...plan,
                              selectedMechanics: toggleStringInList(plan.selectedMechanics, mech),
                            })
                          }
                          className={`w-full text-left p-3 rounded-xl border text-xs flex items-start gap-2.5 transition min-h-[46px] ${
                            checked
                              ? 'bg-indigo-950/45 border-indigo-500/60 text-white'
                              : 'bg-slate-950/60 border-slate-800 text-slate-400'
                          }`}
                        >
                          <div
                            className={`w-5 h-5 rounded-md flex items-center justify-center shrink-0 mt-0.5 ${
                              checked ? 'bg-indigo-500 text-white' : 'border border-slate-600'
                            }`}
                          >
                            {checked && <Check className="w-3.5 h-3.5" />}
                          </div>
                          <span className="leading-relaxed">{mech}</span>
                        </button>
                      );
                    })}
                  </div>

                  {/* Add Custom Mechanic */}
                  <div className="flex gap-2 pt-1">
                    <input
                      type="text"
                      value={newItemDraft}
                      onChange={(e) => setNewItemDraft(e.target.value)}
                      placeholder="Добавить свою механику..."
                      className="flex-1 rounded-xl bg-slate-950 border border-slate-700 px-3 py-2 text-xs text-white min-h-[44px]"
                    />
                    <button
                      onClick={() => {
                        if (!newItemDraft.trim()) return;
                        setPlan({
                          ...plan,
                          selectedMechanics: [...plan.selectedMechanics, newItemDraft.trim()],
                        });
                        setNewItemDraft('');
                      }}
                      className="px-3.5 rounded-xl bg-indigo-600 hover:bg-indigo-500 text-white text-xs font-semibold flex items-center gap-1 min-h-[44px]"
                    >
                      <Plus className="w-4 h-4" /> Добавить
                    </button>
                  </div>
                </div>

                {/* Anti-Pillars (Scope Guard) */}
                <div className="bg-rose-950/20 border border-rose-500/30 rounded-2xl p-4 space-y-2.5">
                  <h3 className="text-xs font-bold uppercase tracking-wider text-rose-300">
                    Анти-столпы (чего мы НЕ делаем, чтобы не раздуть разработку)
                  </h3>
                  {plan.antiPillars.map((ap, idx) => (
                    <div key={idx} className="flex items-center gap-2">
                      <input
                        type="text"
                        value={ap}
                        onChange={(e) => {
                          const updated = [...plan.antiPillars];
                          updated[idx] = e.target.value;
                          setPlan({ ...plan, antiPillars: updated });
                        }}
                        className="flex-1 rounded-xl bg-slate-950/80 border border-rose-500/25 px-3 py-2 text-xs text-slate-200 min-h-[42px]"
                      />
                      <button
                        onClick={() =>
                          setPlan({
                            ...plan,
                            antiPillars: plan.antiPillars.filter((_, i) => i !== idx),
                          })
                        }
                        className="p-2.5 rounded-xl bg-slate-900 text-slate-400 hover:text-rose-400"
                        title="Удалить"
                      >
                        <Trash2 className="w-4 h-4" />
                      </button>
                    </div>
                  ))}
                </div>
              </div>
            )}

            {/* STEP 2: ECONOMY & BALANCE */}
            {wizardStep === 2 && (
              <div className="space-y-4">
                <div className="bg-slate-900/70 border border-slate-800 rounded-2xl p-4 space-y-3.5">
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                    <div>
                      <label className="block text-xs font-semibold text-amber-300 mb-1.5">
                        Боевая валюта (внутри раунда)
                      </label>
                      <input
                        type="text"
                        value={plan.primaryCurrency}
                        onChange={(e) => setPlan({ ...plan, primaryCurrency: e.target.value })}
                        className="w-full rounded-xl bg-slate-950 border border-slate-700 px-3 py-2.5 text-xs text-white min-h-[44px]"
                      />
                    </div>
                    <div>
                      <label className="block text-xs font-semibold text-purple-300 mb-1.5">
                        Мета-валюта (вечная прокачка)
                      </label>
                      <input
                        type="text"
                        value={plan.metaCurrency}
                        onChange={(e) => setPlan({ ...plan, metaCurrency: e.target.value })}
                        className="w-full rounded-xl bg-slate-950 border border-slate-700 px-3 py-2.5 text-xs text-white min-h-[44px]"
                      />
                    </div>
                  </div>

                  <div>
                    <label className="block text-xs font-semibold text-slate-300 mb-1.5">
                      Количество волн / этапов в базовом забеге: {plan.startingWaveOrLevelCount}
                    </label>
                    <input
                      type="range"
                      min={5}
                      max={30}
                      step={1}
                      value={plan.startingWaveOrLevelCount}
                      onChange={(e) =>
                        setPlan({ ...plan, startingWaveOrLevelCount: Number(e.target.value) })
                      }
                      className="w-full accent-amber-500"
                    />
                  </div>

                  <div>
                    <label className="block text-xs font-semibold text-slate-300 mb-1.5">
                      Кривая сложности (Difficulty Curve)
                    </label>
                    <div className="grid grid-cols-3 gap-2">
                      {(
                        [
                          { id: 'relaxed', label: 'Cozy (+8%)' },
                          { id: 'balanced', label: 'Flow (+14%)' },
                          { id: 'challenging', label: 'Hard (+20%)' },
                        ] as const
                      ).map((d) => (
                        <button
                          key={d.id}
                          onClick={() => setPlan({ ...plan, difficultyCurve: d.id })}
                          className={`py-2.5 px-2 rounded-xl text-xs font-semibold border min-h-[44px] ${
                            plan.difficultyCurve === d.id
                              ? 'bg-amber-500/20 border-amber-400 text-amber-200'
                              : 'bg-slate-950 border-slate-800 text-slate-400'
                          }`}
                        >
                          {d.label}
                        </button>
                      ))}
                    </div>
                  </div>

                  <div>
                    <label className="block text-xs font-semibold text-slate-300 mb-1.5">
                      Модель монетизации (Ethical F2P Gate)
                    </label>
                    <select
                      value={plan.monetizationId}
                      onChange={(e) =>
                        setPlan({ ...plan, monetizationId: e.target.value as MonetizationId })
                      }
                      className="w-full rounded-xl bg-slate-950 border border-slate-700 px-3 py-2.5 text-xs text-white min-h-[46px]"
                    >
                      <option value="ethical_hybrid">
                        Этичный Hybrid F2P (честный баланс + опциональный x2 бонус)
                      </option>
                      <option value="rewarded_ads_only">
                        Только добровольные бонусы по кнопке игрока
                      </option>
                      <option value="premium_no_ads">
                        Премиум-стиль (вообще без рекламы и покупок)
                      </option>
                      <option value="pure_free_hobby">
                        100% бесплатная игра (фокус на фан и рекорды)
                      </option>
                    </select>
                  </div>
                </div>

                {/* Meta Upgrades List */}
                <div className="bg-slate-900/70 border border-slate-800 rounded-2xl p-4 space-y-2.5">
                  <h3 className="text-xs font-bold uppercase tracking-wider text-amber-300">
                    Постоянные улучшения в Мета-магазине ({plan.metaUpgrades.length})
                  </h3>
                  {plan.metaUpgrades.map((upg, idx) => (
                    <div key={idx} className="flex items-center gap-2">
                      <input
                        type="text"
                        value={upg}
                        onChange={(e) => {
                          const next = [...plan.metaUpgrades];
                          next[idx] = e.target.value;
                          setPlan({ ...plan, metaUpgrades: next });
                        }}
                        className="flex-1 rounded-xl bg-slate-950 border border-slate-800 px-3 py-2 text-xs text-white min-h-[42px]"
                      />
                      <button
                        onClick={() =>
                          setPlan({
                            ...plan,
                            metaUpgrades: plan.metaUpgrades.filter((_, i) => i !== idx),
                          })
                        }
                        className="p-2.5 rounded-xl bg-slate-950 text-slate-400 hover:text-rose-400"
                      >
                        <Trash2 className="w-4 h-4" />
                      </button>
                    </div>
                  ))}
                  <button
                    onClick={() =>
                      setPlan({
                        ...plan,
                        metaUpgrades: [...plan.metaUpgrades, 'Новый постоянный талант (+10% к силе)'],
                      })
                    }
                    className="w-full py-2.5 rounded-xl border border-dashed border-slate-700 text-xs text-slate-300 hover:border-amber-400 hover:text-amber-300 flex items-center justify-center gap-1.5 min-h-[44px]"
                  >
                    <Plus className="w-4 h-4" /> Добавить апгрейд в магазин
                  </button>
                </div>
              </div>
            )}

            {/* STEP 3: MOBILE UI/UX & GAME FEEL */}
            {wizardStep === 3 && (
              <div className="space-y-4">
                <div className="bg-slate-900/70 border border-slate-800 rounded-2xl p-4 space-y-3.5">
                  <div>
                    <label className="block text-xs font-semibold text-pink-300 mb-1.5">
                      Визуальный стиль (Art Direction)
                    </label>
                    <select
                      value={plan.visualStyleId}
                      onChange={(e) =>
                        setPlan({ ...plan, visualStyleId: e.target.value as VisualStyleId })
                      }
                      className="w-full rounded-xl bg-slate-950 border border-slate-700 px-3 py-2.5 text-xs text-white min-h-[46px]"
                    >
                      <option value="clean_2d_vector">
                        Чистый контрастный 2D Vector / Glossy Cards (Топ читаемость)
                      </option>
                      <option value="juicy_cartoon">
                        Сочный казуальный Cartoon с пружинящими анимациями
                      </option>
                      <option value="neon_cyber_arcade">
                        Контрастный тёмный Кибер-Неон со свечением (Glow)
                      </option>
                      <option value="cozy_pastel">
                        Тёплый уютный фэнтези-стиль с золотыми акцентами
                      </option>
                      <option value="stylized_pixel">Чёткий современный HD Pixel Art</option>
                    </select>
                  </div>

                  <div>
                    <label className="block text-xs font-semibold text-slate-300 mb-1.5">
                      Цветовая палитра
                    </label>
                    <input
                      type="text"
                      value={plan.colorPalette}
                      onChange={(e) => setPlan({ ...plan, colorPalette: e.target.value })}
                      className="w-full rounded-xl bg-slate-950 border border-slate-700 px-3 py-2.5 text-xs text-white min-h-[44px]"
                    />
                  </div>

                  <div className="grid grid-cols-2 gap-3">
                    <div className="bg-slate-950 border border-slate-800 rounded-xl p-3">
                      <span className="block text-[11px] text-slate-400">Макс. блоков HUD</span>
                      <div className="flex items-center justify-between mt-1">
                        <span className="text-base font-bold text-white">{plan.maxHudElements}</span>
                        <div className="flex gap-1">
                          {[2, 3, 4].map((n) => (
                            <button
                              key={n}
                              onClick={() => setPlan({ ...plan, maxHudElements: n })}
                              className={`w-8 h-8 rounded-lg text-xs font-bold ${
                                plan.maxHudElements === n
                                  ? 'bg-pink-600 text-white'
                                  : 'bg-slate-800 text-slate-400'
                              }`}
                            >
                              {n}
                            </button>
                          ))}
                        </div>
                      </div>
                    </div>

                    <div className="bg-slate-950 border border-slate-800 rounded-xl p-3">
                      <span className="block text-[11px] text-slate-400">Мин. кнопка (dp)</span>
                      <div className="flex items-center justify-between mt-1">
                        <span className="text-base font-bold text-emerald-400">
                          {plan.minTouchTargetDp}dp
                        </span>
                        <div className="flex gap-1">
                          {[44, 48, 52].map((dp) => (
                            <button
                              key={dp}
                              onClick={() => setPlan({ ...plan, minTouchTargetDp: dp })}
                              className={`px-2 h-8 rounded-lg text-xs font-bold ${
                                plan.minTouchTargetDp === dp
                                  ? 'bg-emerald-600 text-white'
                                  : 'bg-slate-800 text-slate-400'
                              }`}
                            >
                              {dp}
                            </button>
                          ))}
                        </div>
                      </div>
                    </div>
                  </div>

                  <button
                    onClick={() => setPlan({ ...plan, oneHandThumbZone: !plan.oneHandThumbZone })}
                    className={`w-full p-3 rounded-xl border text-left text-xs flex items-center justify-between min-h-[46px] ${
                      plan.oneHandThumbZone
                        ? 'bg-emerald-950/30 border-emerald-500/40 text-emerald-200'
                        : 'bg-slate-950 border-slate-800 text-slate-400'
                    }`}
                  >
                    <span>Управление одним большим пальцем (Thumb Zone — нижние 60% экрана)</span>
                    <span className="font-bold">{plan.oneHandThumbZone ? 'ВКЛ' : 'ВЫКЛ'}</span>
                  </button>
                </div>

                {/* Game Feel / Juice Checklist */}
                <div className="bg-slate-900/70 border border-slate-800 rounded-2xl p-4 space-y-2.5">
                  <h3 className="text-xs font-bold uppercase tracking-wider text-pink-300">
                    Чек-лист «Джуса» и тактильного кайфа ({plan.juiceFeatures.length})
                  </h3>
                  {JUICE_OPTIONS.map((j) => {
                    const active = plan.juiceFeatures.includes(j);
                    return (
                      <button
                        key={j}
                        onClick={() =>
                          setPlan({
                            ...plan,
                            juiceFeatures: toggleStringInList(plan.juiceFeatures, j),
                          })
                        }
                        className={`w-full text-left p-3 rounded-xl border text-xs flex items-start gap-2.5 min-h-[46px] ${
                          active
                            ? 'bg-pink-950/30 border-pink-500/50 text-white'
                            : 'bg-slate-950/60 border-slate-800 text-slate-400'
                        }`}
                      >
                        <div
                          className={`w-5 h-5 rounded-md flex items-center justify-center shrink-0 mt-0.5 ${
                            active ? 'bg-pink-500 text-white' : 'border border-slate-600'
                          }`}
                        >
                          {active && <Check className="w-3.5 h-3.5" />}
                        </div>
                        <span>{j}</span>
                      </button>
                    );
                  })}
                </div>
              </div>
            )}

            {/* STEP 4: TECHNICAL ARCHITECTURE & APK SLICES */}
            {wizardStep === 4 && (
              <div className="space-y-4">
                <div className="bg-slate-900/70 border border-slate-800 rounded-2xl p-4 space-y-3.5">
                  <div>
                    <label className="block text-xs font-semibold text-cyan-300 mb-1.5">
                      Целевой стек для сборки самой игры в APK
                    </label>
                    <select
                      value={plan.techStackId}
                      onChange={(e) =>
                        setPlan({ ...plan, techStackId: e.target.value as TechStackId })
                      }
                      className="w-full rounded-xl bg-slate-950 border border-slate-700 px-3 py-2.5 text-xs text-white min-h-[46px]"
                    >
                      <option value="ts_canvas_capacitor">
                        TypeScript + React + HTML5 Canvas 60FPS + Capacitor APK (Живое превью + APK)
                      </option>
                      <option value="ts_phaser_capacitor">
                        TypeScript + Phaser 3 Engine + Capacitor APK (Живое превью + APK)
                      </option>
                      <option value="godot_4_mobile">
                        Godot 4 Mobile (GDScript + Android Export)
                      </option>
                    </select>
                  </div>

                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                    <button
                      onClick={() => setPlan({ ...plan, offlineFirst: !plan.offlineFirst })}
                      className={`p-3 rounded-xl border text-xs text-left flex items-center justify-between min-h-[46px] ${
                        plan.offlineFirst
                          ? 'bg-cyan-950/30 border-cyan-500/40 text-cyan-200'
                          : 'bg-slate-950 border-slate-800 text-slate-400'
                      }`}
                    >
                      <span>100% Офлайн без интернета</span>
                      <span className="font-bold">{plan.offlineFirst ? 'ДА' : 'НЕТ'}</span>
                    </button>

                    <button
                      onClick={() => setPlan({ ...plan, autoSaveOnPause: !plan.autoSaveOnPause })}
                      className={`p-3 rounded-xl border text-xs text-left flex items-center justify-between min-h-[46px] ${
                        plan.autoSaveOnPause
                          ? 'bg-cyan-950/30 border-cyan-500/40 text-cyan-200'
                          : 'bg-slate-950 border-slate-800 text-slate-400'
                      }`}
                    >
                      <span>Автосейв при сворачивании</span>
                      <span className="font-bold">{plan.autoSaveOnPause ? 'ДА' : 'НЕТ'}</span>
                    </button>
                  </div>

                  <div>
                    <label className="block text-xs font-semibold text-slate-300 mb-1.5">
                      Дополнительные пожелания для сборки игры (попадут в конец GAME_PLAN.md)
                    </label>
                    <textarea
                      rows={3}
                      value={plan.extraNotesForCoderAgent}
                      onChange={(e) =>
                        setPlan({ ...plan, extraNotesForCoderAgent: e.target.value })
                      }
                      className="w-full rounded-xl bg-slate-950 border border-slate-700 px-3.5 py-2.5 text-xs text-white"
                      placeholder="Любые детали: любимые цвета, сложность, особые враги или режимы..."
                    />
                  </div>
                </div>

                {/* Audit Warnings or Ready Box */}
                {audit.warnings.length > 0 ? (
                  <div className="rounded-2xl bg-amber-950/30 border border-amber-500/40 p-4 space-y-2">
                    <div className="flex items-center gap-2 text-xs font-bold text-amber-300">
                      <AlertTriangle className="w-4 h-4" />
                      <span>Рекомендации агентов перед экспортом:</span>
                    </div>
                    <ul className="list-disc pl-5 space-y-1 text-xs text-amber-100/90">
                      {audit.warnings.map((w, i) => (
                        <li key={i}>{w}</li>
                      ))}
                    </ul>
                  </div>
                ) : (
                  <div className="rounded-2xl bg-emerald-950/30 border border-emerald-500/40 p-4 flex items-center gap-3">
                    <CheckCircle2 className="w-6 h-6 text-emerald-400 shrink-0" />
                    <div className="text-xs">
                      <p className="font-bold text-emerald-200">
                        Все гейты качества агентов пройдены ({audit.overall}/100)!
                      </p>
                      <p className="text-slate-300 mt-0.5">
                        План полностью сбалансирован и готов к выгрузке в файл GAME_PLAN.md.
                      </p>
                    </div>
                  </div>
                )}

                <button
                  onClick={() => setActiveTab('markdown')}
                  className="w-full py-3.5 px-4 rounded-2xl bg-gradient-to-r from-indigo-600 via-violet-600 to-fuchsia-600 hover:opacity-95 text-white font-bold text-sm shadow-xl shadow-indigo-600/30 flex items-center justify-center gap-2 min-h-[52px]"
                >
                  <FileCode2 className="w-5 h-5" />
                  <span>Открыть и скачать готовый GAME_PLAN.md</span>
                </button>
              </div>
            )}

            {/* Bottom Stepper Navigation */}
            <div className="flex items-center justify-between gap-3 pt-2">
              <button
                disabled={wizardStep === 0}
                onClick={() => setWizardStep((s) => Math.max(0, s - 1))}
                className="px-4 py-3 rounded-xl bg-slate-900 border border-slate-800 text-xs font-semibold text-slate-300 disabled:opacity-40 flex items-center gap-1.5 min-h-[46px]"
              >
                <ChevronLeft className="w-4 h-4" /> Назад
              </button>

              {wizardStep < 4 ? (
                <button
                  onClick={() => setWizardStep((s) => Math.min(4, s + 1))}
                  className="flex-1 py-3 px-4 rounded-xl bg-indigo-600 hover:bg-indigo-500 text-xs font-bold text-white flex items-center justify-center gap-1.5 min-h-[46px]"
                >
                  <span>Следующий агент ({WIZARD_STEPS[wizardStep + 1].short})</span>
                  <ChevronRight className="w-4 h-4" />
                </button>
              ) : (
                <button
                  onClick={handleDownloadMd}
                  className="flex-1 py-3 px-4 rounded-xl bg-emerald-600 hover:bg-emerald-500 text-xs font-bold text-white flex items-center justify-center gap-1.5 min-h-[46px]"
                >
                  <Download className="w-4 h-4" />
                  <span>Скачать {sanitizeFilename(plan.projectName)}</span>
                </button>
              )}
            </div>
          </div>
        )}

        {/* ==================== TAB 2: AI & OFFLINE AGENT COUNCIL ==================== */}
        {activeTab === 'advisor' && (
          <div className="space-y-4">
            <div className="space-y-2">
              <label className="block text-xs font-bold uppercase tracking-wider text-slate-400">
                Выбери специалиста из команды агентов:
              </label>
              <div className="flex gap-2 overflow-x-auto pb-1">
                {STUDIO_AGENTS.map((ag) => {
                  const active = selectedAgentId === ag.id;
                  return (
                    <button
                      key={ag.id}
                      onClick={() => setSelectedAgentId(ag.id)}
                      className={`px-3 py-2.5 rounded-xl text-xs font-semibold whitespace-nowrap border transition min-h-[44px] ${
                        active
                          ? `bg-gradient-to-r ${ag.badgeColor} text-white border-white/20 shadow-md`
                          : 'bg-slate-900 text-slate-300 border-slate-800'
                      }`}
                    >
                      {ag.name}
                    </button>
                  );
                })}
              </div>
            </div>

            {/* Selected Agent Card + Checklist */}
            {(() => {
              const ag = STUDIO_AGENTS.find((a) => a.id === selectedAgentId) ?? STUDIO_AGENTS[0];
              return (
                <div className="bg-slate-900/80 border border-slate-800 rounded-2xl p-3.5 space-y-2.5">
                  <div className="flex items-center justify-between gap-2">
                    <div>
                      <h3 className="text-sm font-bold text-white">{ag.name}</h3>
                      <p className="text-[11px] text-slate-400">{ag.roleRu}</p>
                    </div>
                    <span className="text-[10px] px-2 py-0.5 rounded-full bg-slate-800 text-indigo-300 border border-slate-700">
                      {aiSettings.apiKey.trim() ? 'Live LLM + База' : 'Автономный движок'}
                    </span>
                  </div>

                  <div className="grid grid-cols-1 gap-1.5 pt-1">
                    {ag.checklistRu.map((c, idx) => (
                      <div key={idx} className="flex items-start gap-2 text-xs text-slate-300">
                        <CheckCircle2 className="w-3.5 h-3.5 text-emerald-400 shrink-0 mt-0.5" />
                        <span>{c}</span>
                      </div>
                    ))}
                  </div>

                  {/* Quick One-Tap Prompts */}
                  <div className="flex flex-wrap gap-1.5 pt-2 border-t border-slate-800">
                    <button
                      onClick={() =>
                        handleAskAgent(`Проведи аудит моего текущего проекта «${plan.projectName}» и дай главные рекомендации`)
                      }
                      className="px-2.5 py-1.5 rounded-lg bg-indigo-500/15 hover:bg-indigo-500/25 border border-indigo-500/30 text-[11px] text-indigo-200 font-medium"
                    >
                      ⚡ Разобрать мой текущий план
                    </button>
                    <button
                      onClick={() =>
                        handleAskAgent('Какие главные риски у этого жанра на мобилках и как их обойти?')
                      }
                      className="px-2.5 py-1.5 rounded-lg bg-slate-800 hover:bg-slate-700 text-[11px] text-slate-200"
                    >
                      🛡️ Какие риски и конкуренты?
                    </button>
                  </div>
                </div>
              );
            })()}

            {/* Chat Messages */}
            <div className="space-y-3 max-h-[380px] overflow-y-auto pr-1">
              {chatHistory.map((m) => {
                const ag = STUDIO_AGENTS.find((a) => a.id === m.agentId);
                const isUser = m.sender === 'user';
                return (
                  <div
                    key={m.id}
                    className={`flex flex-col ${isUser ? 'items-end' : 'items-start'}`}
                  >
                    <div
                      className={`max-w-[90%] rounded-2xl px-3.5 py-3 text-xs leading-relaxed whitespace-pre-wrap ${
                        isUser
                          ? 'bg-indigo-600 text-white rounded-br-sm'
                          : 'bg-slate-900 border border-slate-800 text-slate-100 rounded-bl-sm'
                      }`}
                    >
                      {!isUser && (
                        <div className="flex items-center justify-between gap-2 mb-1.5 pb-1 border-b border-slate-800 text-[10px] text-indigo-300 font-bold">
                          <span>{ag?.name ?? 'Studio Agent'}</span>
                          <span className="text-slate-500">{m.timestamp}</span>
                        </div>
                      )}
                      {m.text}
                    </div>
                  </div>
                );
              })}
            </div>

            {/* Chat Input */}
            <div className="flex gap-2">
              <input
                type="text"
                value={chatInput}
                onChange={(e) => setChatInput(e.target.value)}
                onKeyDown={(e) => {
                  if (e.key === 'Enter') handleAskAgent();
                }}
                placeholder="Задай вопрос выбранному агенту..."
                className="flex-1 rounded-xl bg-slate-900 border border-slate-700 px-3.5 py-3 text-xs text-white focus:border-indigo-500 focus:outline-none min-h-[48px]"
              />
              <button
                onClick={() => handleAskAgent()}
                disabled={isSendingChat}
                className="px-4 rounded-xl bg-indigo-600 hover:bg-indigo-500 disabled:opacity-50 text-white flex items-center justify-center min-h-[48px] min-w-[48px]"
              >
                <Send className="w-4 h-4" />
              </button>
            </div>
          </div>
        )}

        {/* ==================== TAB 3: EXPORT GAME_PLAN.MD ==================== */}
        {activeTab === 'markdown' && (
          <div className="space-y-4">
            <div className="rounded-2xl bg-gradient-to-br from-indigo-950/70 via-slate-900 to-emerald-950/40 border border-indigo-500/40 p-4 space-y-3">
              <div className="flex items-start justify-between gap-2">
                <div>
                  <h2 className="text-base font-bold text-white">
                    Готовый файл плана: {sanitizeFilename(plan.projectName)}
                  </h2>
                  <p className="text-xs text-slate-300 mt-1 leading-relaxed">
                    Скачай этот `.md` файл (или скопируй текст) и отправь его в наш чат со словами:{' '}
                    <span className="text-emerald-300 font-semibold">
                      «Собери APK-игру по этому плану»
                    </span>
                    .
                  </p>
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5 pt-1">
                <button
                  onClick={handleDownloadMd}
                  className="py-3.5 px-4 rounded-xl bg-emerald-600 hover:bg-emerald-500 active:scale-[0.99] transition text-white font-bold text-xs flex items-center justify-center gap-2 shadow-lg shadow-emerald-600/25 min-h-[48px]"
                >
                  <Download className="w-4 h-4" />
                  <span>Скачать / Сохранить .MD файл</span>
                </button>

                <button
                  onClick={handleCopyMd}
                  className="py-3.5 px-4 rounded-xl bg-slate-800 hover:bg-slate-700 active:scale-[0.99] transition text-slate-100 font-bold text-xs flex items-center justify-center gap-2 border border-slate-700 min-h-[48px]"
                >
                  <Copy className="w-4 h-4" />
                  <span>Скопировать весь MD в буфер</span>
                </button>
              </div>
            </div>

            {/* Live Markdown Source Preview */}
            <div className="bg-slate-950 border border-slate-800 rounded-2xl overflow-hidden">
              <div className="px-4 py-2.5 bg-slate-900/90 border-b border-slate-800 flex items-center justify-between text-xs">
                <span className="font-mono text-indigo-300">{sanitizeFilename(plan.projectName)}</span>
                <span className="text-slate-400">{markdown.length} симв.</span>
              </div>
              <pre className="p-4 text-[11px] leading-relaxed font-mono text-slate-200 whitespace-pre-wrap overflow-x-auto max-h-[520px] overflow-y-auto">
                {markdown}
              </pre>
            </div>
          </div>
        )}

        {/* ==================== TAB 4: BUNDLED GITHUB AGENT REPOS ==================== */}
        {activeTab === 'library' && (
          <div className="space-y-4">
            <div className="bg-slate-900/80 border border-slate-800 rounded-2xl p-4 space-y-2">
              <div className="flex items-center gap-2 text-indigo-300 text-xs font-bold">
                <FolderGit2 className="w-4 h-4" />
                <span>Вшитые в APK оригинальные GitHub-агенты (MIT)</span>
              </div>
              <p className="text-xs text-slate-300 leading-relaxed">
                Все системные профили из репозиториев{' '}
                <code className="text-indigo-300">pamirtuna/gamestudio-subagents</code> и{' '}
                <code className="text-emerald-300">guangyuspace/codex-gamestudio-skill</code> упакованы
                прямо внутрь этого APK и доступны офлайн:
              </p>

              <select
                value={selectedRepoFileId}
                onChange={(e) => setSelectedRepoFileId(e.target.value)}
                className="w-full mt-2 rounded-xl bg-slate-950 border border-slate-700 px-3 py-3 text-xs text-white min-h-[46px]"
              >
                {BUNDLED_REPO_FILES.map((file) => (
                  <option key={file.id} value={file.id}>
                    [{file.repo.split('/')[1]}] {file.titleRu}
                  </option>
                ))}
              </select>
            </div>

            <div className="bg-slate-950 border border-slate-800 rounded-2xl overflow-hidden">
              <div className="px-4 py-2.5 bg-slate-900 border-b border-slate-800 flex items-center justify-between gap-2 text-[11px]">
                <span className="font-mono text-emerald-300 truncate">
                  {selectedRepoFile.repo}/{selectedRepoFile.path}
                </span>
                <button
                  onClick={async () => {
                    const r = await copyMarkdownToClipboard(selectedRepoFile.content);
                    showToast(r.ok ? 'Профиль агента скопирован!' : r.message);
                  }}
                  className="px-2.5 py-1 rounded-lg bg-slate-800 hover:bg-slate-700 text-slate-200 shrink-0"
                >
                  Копировать промпт
                </button>
              </div>
              <pre className="p-4 text-[11px] leading-relaxed font-mono text-slate-300 whitespace-pre-wrap max-h-[500px] overflow-y-auto">
                {selectedRepoFile.content}
              </pre>
            </div>
          </div>
        )}

        {/* ==================== TAB 5: OPTIONAL AI API KEY SETTINGS ==================== */}
        {activeTab === 'settings' && (
          <div className="space-y-4">
            <div className="bg-slate-900/80 border border-slate-800 rounded-2xl p-4 space-y-3.5">
              <div className="flex items-center gap-2">
                <KeyRound className="w-4 h-4 text-amber-400" />
                <h2 className="text-sm font-bold text-white">
                  Опциональное подключение живой нейросети (BYOK)
                </h2>
              </div>
              <p className="text-xs text-slate-300 leading-relaxed">
                По умолчанию приложение работает <strong>на 100% автономно и бесплатно</strong> без
                интернета и ключей. Но если захочешь вести свободный диалог с агентами через внешний LLM,
                можешь вставить свой ключ (он хранится только локально на твоём телефоне).
              </p>

              <div>
                <label className="block text-xs font-semibold text-slate-300 mb-1.5">
                  Провайдер API
                </label>
                <select
                  value={aiSettings.provider}
                  onChange={(e) =>
                    setAiSettings({
                      ...aiSettings,
                      provider: e.target.value as AISettings['provider'],
                    })
                  }
                  className="w-full rounded-xl bg-slate-950 border border-slate-700 px-3 py-2.5 text-xs text-white min-h-[46px]"
                >
                  <option value="openrouter">OpenRouter (рекомендуется — есть бесплатные модели)</option>
                  <option value="openai">OpenAI Compatible API</option>
                  <option value="gemini_openai">Google Gemini (OpenAI-совместимый endpoint)</option>
                  <option value="groq">Groq Cloud (сверхбыстрые модели)</option>
                </select>
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-300 mb-1.5">
                  API-ключ (необязательно)
                </label>
                <input
                  type="password"
                  value={aiSettings.apiKey}
                  onChange={(e) => setAiSettings({ ...aiSettings, apiKey: e.target.value })}
                  placeholder="sk-... (оставь пустым для автономного режима)"
                  className="w-full rounded-xl bg-slate-950 border border-slate-700 px-3.5 py-2.5 text-xs text-white min-h-[46px]"
                />
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-300 mb-1.5">
                  Название модели
                </label>
                <input
                  type="text"
                  value={aiSettings.model}
                  onChange={(e) => setAiSettings({ ...aiSettings, model: e.target.value })}
                  placeholder="openai/gpt-4o-mini"
                  className="w-full rounded-xl bg-slate-950 border border-slate-700 px-3.5 py-2.5 text-xs text-white min-h-[46px]"
                />
              </div>

              <button
                onClick={() => showToast('Настройки сохранены на устройстве!')}
                className="w-full py-3 rounded-xl bg-indigo-600 hover:bg-indigo-500 text-xs font-bold text-white min-h-[46px]"
              >
                Сохранить настройки
              </button>
            </div>
          </div>
        )}
      </main>

      {/* Bottom Mobile Navigation Bar (>= 56px touch targets) */}
      <nav className="safe-bottom fixed bottom-0 left-1/2 -translate-x-1/2 w-full max-w-2xl z-40 bg-[#0c111f]/95 backdrop-blur-md border-t border-slate-800 px-2 pt-1.5">
        <div className="grid grid-cols-5 gap-1">
          {[
            { id: 'wizard' as MainTab, label: 'План', icon: Wand2 },
            { id: 'advisor' as MainTab, label: 'Агенты', icon: Bot },
            { id: 'markdown' as MainTab, label: 'MD План', icon: FileCode2 },
            { id: 'library' as MainTab, label: 'База GitHub', icon: BookOpen },
            { id: 'settings' as MainTab, label: 'Ключ ИИ', icon: Settings },
          ].map((tab) => {
            const Icon = tab.icon;
            const active = activeTab === tab.id;
            return (
              <button
                key={tab.id}
                onClick={() => setActiveTab(tab.id)}
                className={`flex flex-col items-center justify-center py-2 rounded-xl transition min-h-[52px] ${
                  active
                    ? 'text-indigo-400 bg-indigo-500/10 font-bold'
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
}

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
  Compass,
  Copy,
  Cpu,
  Crown,
  Download,
  FileCode2,
  FolderGit2,
  Gamepad2,
  KeyRound,
  Layers,
  Palette,
  Plus,
  RotateCcw,
  Save,
  Search,
  Send,
  Settings,
  Sparkles,
  Swords,
  Trash2,
  Wand2,
  X,
} from 'lucide-react';
import { MultiSelectBlock } from './components/MultiSelectBlock';
import { BUNDLED_REPO_FILES, STUDIO_AGENTS } from './data/bundledAgents';
import {
  AI_ENEMY_SYSTEMS,
  ALL_GENRES,
  ART_STYLE_OPTIONS,
  AUDIO_OPTIONS,
  CAMERA_OPTIONS,
  COMBAT_MECHANICS,
  CONTROL_OPTIONS,
  CORE_MECHANICS,
  createDefaultStateV2,
  CURRENCY_OPTIONS,
  GENRE_CATEGORIES,
  JUICE_FEATURES,
  LOOT_OPTIONS,
  META_RETENTION_SYSTEMS,
  MONETIZATION_OPTIONS,
  NARRATIVE_OPTIONS,
  PROGRESSION_SYSTEMS,
  QUICK_MIX_TEMPLATES,
  SETTING_OPTIONS,
  SOCIAL_MODES,
  TECH_ARCHITECTURE_FEATURES,
  TECH_STACK_OPTIONS,
  UI_UX_RULES,
  WORLD_STRUCTURES,
} from './data/megaCatalog';
import type { AISettings, ChatMessage, GamePlanStateV2, SavedPresetSlot } from './types';
import { askStudioAgent } from './utils/agentAdvisor';
import { copyMarkdownToClipboard, downloadMarkdownFile, sanitizeFilename } from './utils/exportPlan';
import { evaluatePlanV2, generateGamePlanMarkdown } from './utils/markdownGenerator';

const STORAGE_PLAN_V2_KEY = 'gamedev_agent_studio_plan_v2_pro';
const STORAGE_SLOTS_KEY = 'gamedev_agent_studio_slots_v2';
const STORAGE_AI_KEY = 'gamedev_agent_studio_ai_v1';

type MainTab = 'builder' | 'advisor' | 'markdown' | 'library' | 'settings';

const BUILDER_SECTIONS = [
  { id: 0, label: '1. Микс Жанров (29+)', icon: Layers },
  { id: 1, label: '2. Мир и Камера', icon: Compass },
  { id: 2, label: '3. Ядро и Боёвка', icon: Swords },
  { id: 3, label: '4. Прокачка и Мета', icon: Crown },
  { id: 4, label: '5. Экономика и Лут', icon: Coins },
  { id: 5, label: '6. Арт, Звук и UI', icon: Palette },
  { id: 6, label: '7. Архитектура APK', icon: Cpu },
];

export default function App() {
  const [activeTab, setActiveTab] = useState<MainTab>('builder');
  const [builderStep, setBuilderStep] = useState<number>(0);

  const [plan, setPlan] = useState<GamePlanStateV2>(() => {
    try {
      const saved = localStorage.getItem(STORAGE_PLAN_V2_KEY);
      if (saved) {
        return { ...createDefaultStateV2(), ...JSON.parse(saved) };
      }
    } catch {
      // ignore
    }
    return createDefaultStateV2();
  });

  const [savedSlots, setSavedSlots] = useState<SavedPresetSlot[]>(() => {
    try {
      const raw = localStorage.getItem(STORAGE_SLOTS_KEY);
      if (raw) return JSON.parse(raw);
    } catch {
      // ignore
    }
    return [];
  });

  const [genreCategoryFilter, setGenreCategoryFilter] = useState<string>('Все категории');
  const [genreSearch, setGenreSearch] = useState<string>('');
  const [customGenreDraft, setCustomGenreDraft] = useState<string>('');

  const [aiSettings, setAiSettings] = useState<AISettings>(() => {
    try {
      const saved = localStorage.getItem(STORAGE_AI_KEY);
      if (saved) return JSON.parse(saved);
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

  const [selectedAgentId, setSelectedAgentId] = useState<string>('sr_game_designer');
  const [chatInput, setChatInput] = useState<string>('');
  const [isSendingChat, setIsSendingChat] = useState<boolean>(false);
  const [chatHistory, setChatHistory] = useState<ChatMessage[]>(() => [
    {
      id: 'welcome-v2',
      sender: 'agent',
      agentId: 'sr_game_designer',
      text:
        'Добро пожаловать в **GameDev Agent Studio v2.0 PRO**!\n\n' +
        'Теперь нет никаких жёстких рамок в 5 жанров: смешивай **любое количество жанров** из 29+ категорий (например: `Idle RPG + Стратегия Цитадели + Тактический Рюкзак + Merge`), выбирай десятки механик боёвки, прокачки, лута, камеры и управления, а также добавляй свои собственные пункты в любой блок!\n\n' +
        'Всё выбранное тобой автоматически собирается в мощный документ **`GAME_PLAN.md`**.',
      timestamp: new Date().toLocaleTimeString('ru-RU', { hour: '2-digit', minute: '2-digit' }),
      isOfflineAdvisor: true,
    },
  ]);

  const [selectedRepoFileId, setSelectedRepoFileId] = useState<string>(BUNDLED_REPO_FILES[0].id);
  const [toastMessage, setToastMessage] = useState<string | null>(null);

  useEffect(() => {
    try {
      localStorage.setItem(STORAGE_PLAN_V2_KEY, JSON.stringify(plan));
    } catch {
      // ignore
    }
  }, [plan]);

  useEffect(() => {
    try {
      localStorage.setItem(STORAGE_SLOTS_KEY, JSON.stringify(savedSlots));
    } catch {
      // ignore
    }
  }, [savedSlots]);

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
    }, 3400);
  };

  const toggleId = (list: string[], id: string): string[] =>
    list.includes(id) ? list.filter((x) => x !== id) : [...list, id];

  const handleToggleGenre = (genreId: string) => {
    setPlan((prev) => {
      const exists = prev.selectedGenreIds.includes(genreId);
      const nextIds = exists
        ? prev.selectedGenreIds.filter((x) => x !== genreId)
        : [...prev.selectedGenreIds, genreId];
      const nextPrimary =
        prev.primaryGenreId === genreId
          ? nextIds[0] || ''
          : prev.primaryGenreId || nextIds[0] || '';
      return {
        ...prev,
        selectedGenreIds: nextIds,
        primaryGenreId: nextPrimary,
      };
    });
  };

  const filteredGenres = useMemo(() => {
    return ALL_GENRES.filter((g) => {
      const matchesCat =
        genreCategoryFilter === 'Все категории' || g.category === genreCategoryFilter;
      const q = genreSearch.trim().toLowerCase();
      const matchesSearch =
        !q ||
        g.title.toLowerCase().includes(q) ||
        g.desc.toLowerCase().includes(q) ||
        g.category.toLowerCase().includes(q);
      return matchesCat && matchesSearch;
    });
  }, [genreCategoryFilter, genreSearch]);

  const audit = useMemo(() => evaluatePlanV2(plan), [plan]);
  const markdown = useMemo(() => generateGamePlanMarkdown(plan), [plan]);

  const handleSaveSlot = () => {
    const slot: SavedPresetSlot = {
      id: `slot-${Date.now()}`,
      name: plan.projectName || 'Без названия',
      updatedAt: new Date().toLocaleString('ru-RU', {
        day: '2-digit',
        month: '2-digit',
        hour: '2-digit',
        minute: '2-digit',
      }),
      state: plan,
    };
    setSavedSlots((prev) => [slot, ...prev.slice(0, 9)]);
    showToast(`Сборка «${slot.name}» сохранена в слоты памяти!`);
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

  const selectedRepoFile =
    BUNDLED_REPO_FILES.find((f) => f.id === selectedRepoFileId) ?? BUNDLED_REPO_FILES[0];

  const selectedGenreObjects = ALL_GENRES.filter((g) => plan.selectedGenreIds.includes(g.id));

  return (
    <div className="min-h-screen bg-[#080c15] text-slate-100 flex flex-col max-w-3xl mx-auto border-x border-slate-800/70 shadow-2xl">
      {/* Top Header */}
      <header className="safe-top sticky top-0 z-30 bg-[#0c1221]/95 backdrop-blur-md border-b border-slate-800/90 px-4 pb-3">
        <div className="flex items-center justify-between gap-2 pt-1">
          <div className="flex items-center gap-2.5 min-w-0">
            <div className="w-10 h-10 rounded-xl bg-gradient-to-br from-indigo-500 via-purple-500 to-emerald-500 flex items-center justify-center shadow-lg shadow-indigo-500/25 shrink-0">
              <Gamepad2 className="w-5 h-5 text-white" />
            </div>
            <div className="min-w-0">
              <div className="flex items-center gap-1.5">
                <h1 className="text-sm sm:text-base font-extrabold tracking-tight text-white truncate">
                  GameDev Studio PRO
                </h1>
                <span className="text-[10px] font-bold px-1.5 py-0.5 rounded bg-indigo-500/20 text-indigo-300 border border-indigo-500/40 shrink-0">
                  v2.0 Multi-Mix
                </span>
              </div>
              <p className="text-[11px] text-slate-400 truncate">
                Жанров: <b className="text-emerald-400">{plan.selectedGenreIds.length + plan.customGenres.length}</b> • Модулей:{' '}
                <b className="text-indigo-300">{audit.totalSelectedFeatures}</b> • {audit.complexityLabel}
              </p>
            </div>
          </div>

          <div className="flex items-center gap-1.5 shrink-0">
            <button
              onClick={handleSaveSlot}
              className="p-2.5 rounded-xl bg-slate-800 hover:bg-slate-700 text-slate-200 border border-slate-700 min-h-[40px]"
              title="Сохранить текущую сборку в слот памяти"
            >
              <Save className="w-4 h-4" />
            </button>
            <button
              onClick={() => setActiveTab('markdown')}
              className="flex items-center gap-1.5 px-3 py-2 rounded-xl bg-emerald-600 hover:bg-emerald-500 active:scale-95 transition text-xs font-bold text-white shadow-md shadow-emerald-600/25 min-h-[40px]"
            >
              <Download className="w-3.5 h-3.5" />
              <span>.MD ({audit.overall}%)</span>
            </button>
          </div>
        </div>
      </header>

      {/* Toast */}
      {toastMessage && (
        <div className="fixed top-20 left-1/2 -translate-x-1/2 z-50 max-w-md w-[92%] bg-emerald-950/95 border border-emerald-500/60 text-emerald-100 px-4 py-3 rounded-2xl shadow-2xl flex items-center gap-2.5 text-xs font-semibold">
          <CheckCircle2 className="w-4 h-4 text-emerald-400 shrink-0" />
          <span>{toastMessage}</span>
        </div>
      )}

      {/* Main Scrollable Content */}
      <main className="flex-1 px-4 py-4 pb-28 space-y-5 overflow-y-auto">
        {/* ==================== TAB 1: MODULAR MULTI-GENRE BUILDER ==================== */}
        {activeTab === 'builder' && (
          <div className="space-y-4">
            {/* 7 Section Pills */}
            <div className="flex gap-1.5 overflow-x-auto pb-1">
              {BUILDER_SECTIONS.map((sec) => {
                const Icon = sec.icon;
                const active = builderStep === sec.id;
                return (
                  <button
                    key={sec.id}
                    onClick={() => setBuilderStep(sec.id)}
                    className={`flex items-center gap-1.5 px-3 py-2.5 rounded-xl text-xs font-bold whitespace-nowrap border transition min-h-[44px] ${
                      active
                        ? 'bg-indigo-600 text-white border-indigo-400 shadow-lg shadow-indigo-600/25'
                        : 'bg-slate-900/85 text-slate-400 border-slate-800 hover:text-slate-200'
                    }`}
                  >
                    <Icon className="w-3.5 h-3.5 shrink-0" />
                    <span>{sec.label}</span>
                  </button>
                );
              })}
            </div>

            {/* ==================== SECTION 0: MULTI-GENRE BLENDER ==================== */}
            {builderStep === 0 && (
              <div className="space-y-4">
                {/* Quick Multi-Genre Starter Mixes or Blank Slate */}
                <div className="bg-slate-900/75 border border-slate-800 rounded-2xl p-4 space-y-2.5">
                  <div className="flex items-center justify-between">
                    <span className="text-xs font-bold uppercase tracking-wider text-indigo-300">
                      Быстрый старт (или выбери «Чистый лист» и собери с нуля)
                    </span>
                  </div>
                  <div className="flex gap-2 overflow-x-auto pb-1">
                    {QUICK_MIX_TEMPLATES.map((tpl) => (
                      <button
                        key={tpl.id}
                        onClick={() => {
                          setPlan((prev) => ({ ...prev, ...tpl.apply() }));
                          showToast(`Применён пресет: ${tpl.title}`);
                        }}
                        className="min-w-[220px] max-w-[250px] text-left p-3 rounded-xl bg-slate-950/90 hover:bg-slate-950 border border-slate-800 hover:border-indigo-500/60 transition shrink-0"
                      >
                        <div className="flex items-center justify-between gap-1 mb-1">
                          <span className="text-[10px] font-extrabold px-2 py-0.5 rounded-full bg-indigo-500/20 text-indigo-300">
                            {tpl.badge}
                          </span>
                        </div>
                        <div className="text-xs font-bold text-white leading-snug">{tpl.title}</div>
                        <div className="text-[11px] text-slate-400 mt-1 line-clamp-2">{tpl.desc}</div>
                      </button>
                    ))}
                  </div>
                </div>

                {/* Project Identity */}
                <div className="bg-slate-900/75 border border-slate-800 rounded-2xl p-4 space-y-3">
                  <h3 className="text-sm font-bold text-white">Паспорт твоей игры</h3>
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                    <div>
                      <label className="block text-xs font-semibold text-slate-300 mb-1">
                        Название проекта
                      </label>
                      <input
                        type="text"
                        value={plan.projectName}
                        onChange={(e) => setPlan({ ...plan, projectName: e.target.value })}
                        className="w-full rounded-xl bg-slate-950 border border-slate-700 px-3 py-2.5 text-xs text-white min-h-[44px]"
                      />
                    </div>
                    <div>
                      <label className="block text-xs font-semibold text-slate-300 mb-1">
                        Игры-ориентиры / Вдохновение (любые)
                      </label>
                      <input
                        type="text"
                        value={plan.inspirationGames}
                        onChange={(e) => setPlan({ ...plan, inspirationGames: e.target.value })}
                        placeholder="Напр.: Idle Heroes, Slay the Spire, Factorio..."
                        className="w-full rounded-xl bg-slate-950 border border-slate-700 px-3 py-2.5 text-xs text-white min-h-[44px]"
                      />
                    </div>
                  </div>
                  <div>
                    <label className="block text-xs font-semibold text-slate-300 mb-1">
                      Короткий слоган (Tagline)
                    </label>
                    <input
                      type="text"
                      value={plan.tagline}
                      onChange={(e) => setPlan({ ...plan, tagline: e.target.value })}
                      className="w-full rounded-xl bg-slate-950 border border-slate-700 px-3 py-2.5 text-xs text-white min-h-[44px]"
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-semibold text-slate-300 mb-1">
                      Общая задумка своими словами (Elevator Pitch)
                    </label>
                    <textarea
                      rows={2}
                      value={plan.elevatorPitch}
                      onChange={(e) => setPlan({ ...plan, elevatorPitch: e.target.value })}
                      placeholder="Опиши главную мечту: что делает игрок и почему это круто..."
                      className="w-full rounded-xl bg-slate-950 border border-slate-700 px-3 py-2 text-xs text-white"
                    />
                  </div>
                </div>

                {/* Selected Genre Mix Visual Blender */}
                <div className="rounded-2xl bg-gradient-to-br from-indigo-950/60 via-slate-900 to-emerald-950/40 border border-indigo-500/40 p-4 space-y-3">
                  <div className="flex items-center justify-between gap-2 flex-wrap">
                    <div>
                      <h3 className="text-sm font-bold text-white">
                        Твой Коктейль Жанров ({selectedGenreObjects.length + plan.customGenres.length} выбрано)
                      </h3>
                      <p className="text-[11px] text-slate-300">
                        Отмечай хоть 1, хоть 5 жанров ниже! Нажми на коронку 👑, чтобы назначить ведущий жанр ядра.
                      </p>
                    </div>
                    {(selectedGenreObjects.length > 0 || plan.customGenres.length > 0) && (
                      <button
                        onClick={() =>
                          setPlan({
                            ...plan,
                            selectedGenreIds: [],
                            primaryGenreId: '',
                            customGenres: [],
                          })
                        }
                        className="text-[11px] px-2.5 py-1 rounded-lg bg-slate-800 text-slate-300 hover:text-rose-300"
                      >
                        Очистить микс
                      </button>
                    )}
                  </div>

                  {selectedGenreObjects.length === 0 && plan.customGenres.length === 0 ? (
                    <div className="text-xs text-amber-300 bg-amber-950/30 border border-amber-500/30 rounded-xl p-3">
                      Выбери ниже любые жанры из всех 8 категорий (например: Idle RPG + Стратегия + Рогалик + Merge).
                    </div>
                  ) : (
                    <div className="flex flex-wrap gap-2">
                      {selectedGenreObjects.map((g) => {
                        const isPrimary = plan.primaryGenreId === g.id;
                        return (
                          <div
                            key={g.id}
                            className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl text-xs font-bold border ${
                              isPrimary
                                ? 'bg-amber-500/20 border-amber-400 text-amber-200'
                                : 'bg-indigo-500/20 border-indigo-400/50 text-indigo-100'
                            }`}
                          >
                            <button
                              type="button"
                              onClick={() => setPlan({ ...plan, primaryGenreId: g.id })}
                              title="Сделать главным ведущим жанром (Core)"
                              className={isPrimary ? 'text-amber-400' : 'text-slate-400 hover:text-amber-300'}
                            >
                              <Crown className="w-3.5 h-3.5" />
                            </button>
                            <span>{g.title.split('(')[0].trim()}</span>
                            {isPrimary && (
                              <span className="text-[9px] uppercase px-1.5 py-0.2 bg-amber-400/20 rounded text-amber-200">
                                Ядро
                              </span>
                            )}
                            <button
                              type="button"
                              onClick={() => handleToggleGenre(g.id)}
                              className="text-slate-300 hover:text-rose-400 ml-0.5"
                            >
                              <X className="w-3.5 h-3.5" />
                            </button>
                          </div>
                        );
                      })}

                      {plan.customGenres.map((cg, idx) => (
                        <div
                          key={idx}
                          className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl text-xs font-bold bg-emerald-500/20 border border-emerald-400/50 text-emerald-100"
                        >
                          <Sparkles className="w-3.5 h-3.5 text-emerald-300" />
                          <span>{cg}</span>
                          <button
                            type="button"
                            onClick={() =>
                              setPlan({
                                ...plan,
                                customGenres: plan.customGenres.filter((_, i) => i !== idx),
                              })
                            }
                            className="text-emerald-200 hover:text-rose-300"
                          >
                            <X className="w-3.5 h-3.5" />
                          </button>
                        </div>
                      ))}
                    </div>
                  )}

                  {/* Formula note */}
                  <div>
                    <label className="block text-[11px] font-semibold text-indigo-200 mb-1">
                      Как именно смешиваются выбранные жанры (по желанию):
                    </label>
                    <input
                      type="text"
                      value={plan.genreBlendFormulaNote}
                      onChange={(e) => setPlan({ ...plan, genreBlendFormulaNote: e.target.value })}
                      placeholder="Напр.: Бои и лут как в Action/Idle RPG, база как в Стратегии, а крафт через Merge..."
                      className="w-full rounded-xl bg-slate-950/90 border border-slate-700 px-3 py-2 text-xs text-white min-h-[42px]"
                    />
                  </div>
                </div>

                {/* Full All-Genres Matrix Browser (29+ genres across 8 categories + custom) */}
                <div className="bg-slate-900/75 border border-slate-800 rounded-2xl p-4 space-y-3">
                  <div className="flex items-center justify-between gap-2 flex-wrap">
                    <h3 className="text-sm font-bold text-white">
                      Полный каталог всех игровых жанров ({ALL_GENRES.length} направлений)
                    </h3>
                  </div>

                  {/* Search + Category Filter */}
                  <div className="relative">
                    <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
                    <input
                      type="text"
                      value={genreSearch}
                      onChange={(e) => setGenreSearch(e.target.value)}
                      placeholder="Поиск жанра (RPG, Idle, Стратегия, Выживание, Карточный, Шутер, Пазл...)"
                      className="w-full rounded-xl bg-slate-950 border border-slate-700 pl-9 pr-3 py-2.5 text-xs text-white min-h-[44px]"
                    />
                  </div>

                  <div className="flex gap-1.5 overflow-x-auto pb-1">
                    {GENRE_CATEGORIES.map((cat) => (
                      <button
                        key={cat}
                        type="button"
                        onClick={() => setGenreCategoryFilter(cat)}
                        className={`px-3 py-1.5 rounded-xl text-[11px] font-semibold whitespace-nowrap border transition min-h-[36px] ${
                          genreCategoryFilter === cat
                            ? 'bg-emerald-600 text-white border-emerald-400'
                            : 'bg-slate-950 text-slate-400 border-slate-800 hover:text-slate-200'
                        }`}
                      >
                        {cat}
                      </button>
                    ))}
                  </div>

                  {/* Genre Cards Multi-Select */}
                  <div className="grid grid-cols-1 gap-2.5 max-h-[520px] overflow-y-auto pr-1">
                    {filteredGenres.map((g) => {
                      const selected = plan.selectedGenreIds.includes(g.id);
                      const isPrimary = plan.primaryGenreId === g.id;
                      return (
                        <div
                          key={g.id}
                          onClick={() => handleToggleGenre(g.id)}
                          role="button"
                          tabIndex={0}
                          onKeyDown={(e) => {
                            if (e.key === 'Enter' || e.key === ' ') handleToggleGenre(g.id);
                          }}
                          className={`p-3.5 rounded-2xl border transition cursor-pointer ${
                            selected
                              ? 'bg-indigo-950/55 border-indigo-500 shadow-md shadow-indigo-500/10'
                              : 'bg-slate-950/70 border-slate-800 hover:border-slate-700'
                          }`}
                        >
                          <div className="flex items-start justify-between gap-2.5">
                            <div className="flex items-start gap-2.5">
                              <div
                                className={`w-5 h-5 rounded-md border flex items-center justify-center shrink-0 mt-0.5 ${
                                  selected
                                    ? 'bg-indigo-500 border-indigo-400 text-white'
                                    : 'border-slate-600 bg-slate-900'
                                }`}
                              >
                                {selected && <Check className="w-3.5 h-3.5 stroke-[3]" />}
                              </div>
                              <div>
                                <div className="flex items-center gap-2 flex-wrap">
                                  <span className="text-xs sm:text-sm font-bold text-white">
                                    {g.title}
                                  </span>
                                  <span className="text-[10px] px-2 py-0.5 rounded-full bg-slate-800 text-slate-300 border border-slate-700">
                                    {g.category}
                                  </span>
                                </div>
                                <p className="text-xs text-slate-300 mt-1 leading-relaxed">
                                  {g.desc}
                                </p>
                                <p className="text-[11px] text-emerald-300/90 mt-1.5">
                                  💡 {g.marketNote2026}
                                </p>
                              </div>
                            </div>

                            {selected && (
                              <button
                                type="button"
                                onClick={(e) => {
                                  e.stopPropagation();
                                  setPlan({ ...plan, primaryGenreId: g.id });
                                }}
                                className={`px-2 py-1 rounded-lg text-[10px] font-bold shrink-0 border ${
                                  isPrimary
                                    ? 'bg-amber-500/25 border-amber-400 text-amber-200'
                                    : 'bg-slate-900 border-slate-700 text-slate-400 hover:text-amber-200'
                                }`}
                              >
                                {isPrimary ? '👑 Ядро' : 'Сделать ядром'}
                              </button>
                            )}
                          </div>
                        </div>
                      );
                    })}
                  </div>

                  {/* Custom Genre Input */}
                  <div className="flex gap-2 pt-2 border-t border-slate-800">
                    <input
                      type="text"
                      value={customGenreDraft}
                      onChange={(e) => setCustomGenreDraft(e.target.value)}
                      onKeyDown={(e) => {
                        if (e.key === 'Enter' && customGenreDraft.trim()) {
                          setPlan({
                            ...plan,
                            customGenres: [...plan.customGenres, customGenreDraft.trim()],
                          });
                          setCustomGenreDraft('');
                        }
                      }}
                      placeholder="Не нашёл редкий поджанр? Впиши свой и добавь в микс!"
                      className="flex-1 rounded-xl bg-slate-950 border border-slate-700 px-3 py-2.5 text-xs text-white min-h-[44px]"
                    />
                    <button
                      type="button"
                      onClick={() => {
                        if (!customGenreDraft.trim()) return;
                        setPlan({
                          ...plan,
                          customGenres: [...plan.customGenres, customGenreDraft.trim()],
                        });
                        setCustomGenreDraft('');
                      }}
                      className="px-3.5 rounded-xl bg-emerald-600 hover:bg-emerald-500 text-white text-xs font-bold flex items-center gap-1 min-h-[44px]"
                    >
                      <Plus className="w-4 h-4" /> В микс
                    </button>
                  </div>
                </div>
              </div>
            )}

            {/* ==================== SECTION 1: WORLD, CAMERA & CONTROLS ==================== */}
            {builderStep === 1 && (
              <div className="space-y-4">
                <MultiSelectBlock
                  title="Сеттинг и Атмосфера мира (можно смешать несколько!)"
                  subtitle="Например: Тёмное фэнтези + Алхимический стимпанк, или Космос + Постапокалипсис"
                  items={SETTING_OPTIONS}
                  selectedIds={plan.selectedSettingIds}
                  onToggleId={(id) =>
                    setPlan({ ...plan, selectedSettingIds: toggleId(plan.selectedSettingIds, id) })
                  }
                  onClearAll={() => setPlan({ ...plan, selectedSettingIds: [], customSettings: [] })}
                  customItems={plan.customSettings}
                  onAddCustom={(txt) =>
                    setPlan({ ...plan, customSettings: [...plan.customSettings, txt] })
                  }
                  onRemoveCustom={(idx) =>
                    setPlan({
                      ...plan,
                      customSettings: plan.customSettings.filter((_, i) => i !== idx),
                    })
                  }
                  accentColor="violet"
                />

                <MultiSelectBlock
                  title="Подача сюжета и лора"
                  subtitle="Как игрок узнаёт историю мира, не скучая на старте"
                  items={NARRATIVE_OPTIONS}
                  selectedIds={plan.selectedNarrativeIds}
                  onToggleId={(id) =>
                    setPlan({
                      ...plan,
                      selectedNarrativeIds: toggleId(plan.selectedNarrativeIds, id),
                    })
                  }
                  accentColor="indigo"
                />

                {/* Dimension, Orientation & Session */}
                <div className="bg-slate-900/75 border border-slate-800 rounded-2xl p-4 space-y-3">
                  <h3 className="text-sm font-bold text-white">Измерение, Ориентация и Темп сессии</h3>
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                    <div>
                      <label className="block text-xs font-semibold text-slate-300 mb-1">
                        Измерение графики
                      </label>
                      <select
                        value={plan.dimensionMode}
                        onChange={(e) =>
                          setPlan({
                            ...plan,
                            dimensionMode: e.target.value as GamePlanStateV2['dimensionMode'],
                          })
                        }
                        className="w-full rounded-xl bg-slate-950 border border-slate-700 px-3 py-2.5 text-xs text-white min-h-[44px]"
                      >
                        <option value="2d">2D Высокой чёткости (Спрайты / Вектор / Частицы)</option>
                        <option value="2.5d_isometric">2.5D Изометрия с высотой и объёмом</option>
                        <option value="3d_lowpoly">3D Low-Poly / Стилизованное 3D (Three.js)</option>
                        <option value="3d_stylized">3D со свечением и спецэффектами</option>
                        <option value="text_ui_cards">Карточно-тактический / Настольный формат</option>
                      </select>
                    </div>

                    <div>
                      <label className="block text-xs font-semibold text-slate-300 mb-1">
                        Ориентация экрана смартфона
                      </label>
                      <select
                        value={plan.orientation}
                        onChange={(e) =>
                          setPlan({
                            ...plan,
                            orientation: e.target.value as GamePlanStateV2['orientation'],
                          })
                        }
                        className="w-full rounded-xl bg-slate-950 border border-slate-700 px-3 py-2.5 text-xs text-white min-h-[44px]"
                      >
                        <option value="portrait">Portrait (Вертикальная — игра 1 рукой)</option>
                        <option value="landscape">Landscape (Горизонтальная — широкий обзор)</option>
                        <option value="auto_universal">Универсальная адаптивная</option>
                      </select>
                    </div>
                  </div>

                  <div>
                    <label className="block text-xs font-semibold text-slate-300 mb-1">
                      Средняя длина одной активной сессии: <b>{plan.sessionLengthMin} мин.</b>
                    </label>
                    <input
                      type="range"
                      min={1}
                      max={25}
                      value={plan.sessionLengthMin}
                      onChange={(e) =>
                        setPlan({ ...plan, sessionLengthMin: Number(e.target.value) })
                      }
                      className="w-full accent-indigo-500"
                    />
                  </div>
                </div>

                <MultiSelectBlock
                  title="Ракурс камеры и компоновка экрана"
                  subtitle="Можно совместить (например, двухзонный экран в бою + карта базы)"
                  items={CAMERA_OPTIONS}
                  selectedIds={plan.selectedCameraIds}
                  onToggleId={(id) =>
                    setPlan({ ...plan, selectedCameraIds: toggleId(plan.selectedCameraIds, id) })
                  }
                  accentColor="cyan"
                />

                <MultiSelectBlock
                  title="Схемы управления на телефоне (мульти-выбор)"
                  subtitle="Выбери все элементы управления, которые нужны твоей игре"
                  items={CONTROL_OPTIONS}
                  selectedIds={plan.selectedControlIds}
                  onToggleId={(id) =>
                    setPlan({ ...plan, selectedControlIds: toggleId(plan.selectedControlIds, id) })
                  }
                  customItems={plan.customControls}
                  onAddCustom={(txt) =>
                    setPlan({ ...plan, customControls: [...plan.customControls, txt] })
                  }
                  onRemoveCustom={(idx) =>
                    setPlan({
                      ...plan,
                      customControls: plan.customControls.filter((_, i) => i !== idx),
                    })
                  }
                  accentColor="emerald"
                />
              </div>
            )}

            {/* ==================== SECTION 2: CORE MECHANICS, COMBAT & AI ==================== */}
            {builderStep === 2 && (
              <div className="space-y-4">
                <MultiSelectBlock
                  title="Механики ядра (Core Gameplay — выбирай любые комбинации!)"
                  subtitle="Из чего состоит сам игровой процесс каждую секунду"
                  items={CORE_MECHANICS}
                  selectedIds={plan.selectedCoreMechanicIds}
                  onToggleId={(id) =>
                    setPlan({
                      ...plan,
                      selectedCoreMechanicIds: toggleId(plan.selectedCoreMechanicIds, id),
                    })
                  }
                  onSelectAll={() =>
                    setPlan({ ...plan, selectedCoreMechanicIds: CORE_MECHANICS.map((x) => x.id) })
                  }
                  onClearAll={() =>
                    setPlan({ ...plan, selectedCoreMechanicIds: [], customMechanics: [] })
                  }
                  customItems={plan.customMechanics}
                  onAddCustom={(txt) =>
                    setPlan({ ...plan, customMechanics: [...plan.customMechanics, txt] })
                  }
                  onRemoveCustom={(idx) =>
                    setPlan({
                      ...plan,
                      customMechanics: plan.customMechanics.filter((_, i) => i !== idx),
                    })
                  }
                  accentColor="indigo"
                />

                <MultiSelectBlock
                  title="Боевая система, Стихии и Синергии"
                  subtitle="Эффекты атак, статусов, призыва и тактических взаимодействий"
                  items={COMBAT_MECHANICS}
                  selectedIds={plan.selectedCombatMechanicIds}
                  onToggleId={(id) =>
                    setPlan({
                      ...plan,
                      selectedCombatMechanicIds: toggleId(plan.selectedCombatMechanicIds, id),
                    })
                  }
                  onSelectAll={() =>
                    setPlan({
                      ...plan,
                      selectedCombatMechanicIds: COMBAT_MECHANICS.map((x) => x.id),
                    })
                  }
                  onClearAll={() => setPlan({ ...plan, selectedCombatMechanicIds: [] })}
                  accentColor="pink"
                />

                <MultiSelectBlock
                  title="ИИ Врагов, Элитные модификаторы и Боссы"
                  subtitle="Кто противостоит игроку и создаёт тактический вызов"
                  items={AI_ENEMY_SYSTEMS}
                  selectedIds={plan.selectedAiEnemyIds}
                  onToggleId={(id) =>
                    setPlan({ ...plan, selectedAiEnemyIds: toggleId(plan.selectedAiEnemyIds, id) })
                  }
                  onSelectAll={() =>
                    setPlan({ ...plan, selectedAiEnemyIds: AI_ENEMY_SYSTEMS.map((x) => x.id) })
                  }
                  onClearAll={() => setPlan({ ...plan, selectedAiEnemyIds: [] })}
                  accentColor="amber"
                />
              </div>
            )}

            {/* ==================== SECTION 3: PROGRESSION, WORLD & META ==================== */}
            {builderStep === 3 && (
              <div className="space-y-4">
                <MultiSelectBlock
                  title="Системы Прокачки (RPG, Классы, Шмот, Таланты, Цитадель, Престиж)"
                  subtitle="Выбери все слои роста силы, которые хочешь видеть в игре"
                  items={PROGRESSION_SYSTEMS}
                  selectedIds={plan.selectedProgressionIds}
                  onToggleId={(id) =>
                    setPlan({
                      ...plan,
                      selectedProgressionIds: toggleId(plan.selectedProgressionIds, id),
                    })
                  }
                  onSelectAll={() =>
                    setPlan({
                      ...plan,
                      selectedProgressionIds: PROGRESSION_SYSTEMS.map((x) => x.id),
                    })
                  }
                  onClearAll={() => setPlan({ ...plan, selectedProgressionIds: [] })}
                  accentColor="emerald"
                />

                <MultiSelectBlock
                  title="Структура мира, карт, волн и стадий"
                  subtitle="Как организовано продвижение игрока вперёд"
                  items={WORLD_STRUCTURES}
                  selectedIds={plan.selectedWorldStructureIds}
                  onToggleId={(id) =>
                    setPlan({
                      ...plan,
                      selectedWorldStructureIds: toggleId(plan.selectedWorldStructureIds, id),
                    })
                  }
                  accentColor="cyan"
                />

                <MultiSelectBlock
                  title="Мета-игра, Достижения, Башня Испытаний и Экспедиции"
                  subtitle="Что удерживает интерес на десятки часов"
                  items={META_RETENTION_SYSTEMS}
                  selectedIds={plan.selectedMetaSystemIds}
                  onToggleId={(id) =>
                    setPlan({
                      ...plan,
                      selectedMetaSystemIds: toggleId(plan.selectedMetaSystemIds, id),
                    })
                  }
                  onSelectAll={() =>
                    setPlan({
                      ...plan,
                      selectedMetaSystemIds: META_RETENTION_SYSTEMS.map((x) => x.id),
                    })
                  }
                  onClearAll={() => setPlan({ ...plan, selectedMetaSystemIds: [] })}
                  accentColor="violet"
                />

                <MultiSelectBlock
                  title="Режимы игры, DPS-статистика и Обмен кодами сборок"
                  items={SOCIAL_MODES}
                  selectedIds={plan.selectedSocialModeIds}
                  onToggleId={(id) =>
                    setPlan({
                      ...plan,
                      selectedSocialModeIds: toggleId(plan.selectedSocialModeIds, id),
                    })
                  }
                  accentColor="indigo"
                />
              </div>
            )}

            {/* ==================== SECTION 4: ECONOMY, LOOT & BALANCE ==================== */}
            {builderStep === 4 && (
              <div className="space-y-4">
                <div className="bg-slate-900/75 border border-slate-800 rounded-2xl p-4 space-y-3">
                  <h3 className="text-sm font-bold text-white">Математика сложности и объём кампании</h3>
                  <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
                    {(
                      [
                        { id: 'cozy_relaxed', label: 'Cozy / Антистресс' },
                        { id: 'adaptive_flow', label: 'Flow / Баланс' },
                        { id: 'tactical_midcore', label: 'Тактика / Мидкор' },
                        { id: 'hardcore_roguelike', label: 'Хардкор / Вызов' },
                      ] as const
                    ).map((d) => (
                      <button
                        key={d.id}
                        type="button"
                        onClick={() => setPlan({ ...plan, difficultyProfile: d.id })}
                        className={`p-2.5 rounded-xl text-xs font-bold border min-h-[44px] ${
                          plan.difficultyProfile === d.id
                            ? 'bg-amber-500/20 border-amber-400 text-amber-200'
                            : 'bg-slate-950 border-slate-800 text-slate-400'
                        }`}
                      >
                        {d.label}
                      </button>
                    ))}
                  </div>

                  <div>
                    <label className="block text-xs font-semibold text-slate-300 mb-1">
                      Количество стадий / волн / глав основной кампании:{' '}
                      <b className="text-amber-300">{plan.startingContentScale}</b> (+ бесконечный эндгейм)
                    </label>
                    <input
                      type="range"
                      min={5}
                      max={50}
                      step={5}
                      value={plan.startingContentScale}
                      onChange={(e) =>
                        setPlan({ ...plan, startingContentScale: Number(e.target.value) })
                      }
                      className="w-full accent-amber-500"
                    />
                  </div>
                </div>

                <MultiSelectBlock
                  title="Валюты и Ресурсы игры"
                  subtitle="Выбери ресурсы, на которых строится экономика"
                  items={CURRENCY_OPTIONS}
                  selectedIds={plan.selectedCurrencyTypes}
                  onToggleId={(id) =>
                    setPlan({
                      ...plan,
                      selectedCurrencyTypes: toggleId(plan.selectedCurrencyTypes, id),
                    })
                  }
                  customItems={plan.customEconomyItems}
                  onAddCustom={(txt) =>
                    setPlan({ ...plan, customEconomyItems: [...plan.customEconomyItems, txt] })
                  }
                  onRemoveCustom={(idx) =>
                    setPlan({
                      ...plan,
                      customEconomyItems: plan.customEconomyItems.filter((_, i) => i !== idx),
                    })
                  }
                  accentColor="amber"
                />

                <MultiSelectBlock
                  title="Система Лута, Сундуков и Кузницы"
                  items={LOOT_OPTIONS}
                  selectedIds={plan.selectedLootSystemIds}
                  onToggleId={(id) =>
                    setPlan({
                      ...plan,
                      selectedLootSystemIds: toggleId(plan.selectedLootSystemIds, id),
                    })
                  }
                  onSelectAll={() =>
                    setPlan({ ...plan, selectedLootSystemIds: LOOT_OPTIONS.map((x) => x.id) })
                  }
                  accentColor="emerald"
                />

                <MultiSelectBlock
                  title="Модель монетизации и Магазина"
                  items={MONETIZATION_OPTIONS}
                  selectedIds={plan.selectedMonetizationIds}
                  onToggleId={(id) =>
                    setPlan({
                      ...plan,
                      selectedMonetizationIds: toggleId(plan.selectedMonetizationIds, id),
                    })
                  }
                  accentColor="indigo"
                />
              </div>
            )}

            {/* ==================== SECTION 5: ART, AUDIO, UI/UX & JUICE ==================== */}
            {builderStep === 5 && (
              <div className="space-y-4">
                <MultiSelectBlock
                  title="Визуальный стиль (можно комбинировать направления)"
                  items={ART_STYLE_OPTIONS}
                  selectedIds={plan.selectedArtStyleIds}
                  onToggleId={(id) =>
                    setPlan({ ...plan, selectedArtStyleIds: toggleId(plan.selectedArtStyleIds, id) })
                  }
                  customItems={plan.customVisualAudioItems}
                  onAddCustom={(txt) =>
                    setPlan({
                      ...plan,
                      customVisualAudioItems: [...plan.customVisualAudioItems, txt],
                    })
                  }
                  onRemoveCustom={(idx) =>
                    setPlan({
                      ...plan,
                      customVisualAudioItems: plan.customVisualAudioItems.filter(
                        (_, i) => i !== idx
                      ),
                    })
                  }
                  accentColor="pink"
                />

                <div className="bg-slate-900/75 border border-slate-800 rounded-2xl p-4">
                  <label className="block text-xs font-semibold text-pink-300 mb-1.5">
                    Пожелания по цветовой палитре и атмосфере:
                  </label>
                  <input
                    type="text"
                    value={plan.colorPaletteNote}
                    onChange={(e) => setPlan({ ...plan, colorPaletteNote: e.target.value })}
                    className="w-full rounded-xl bg-slate-950 border border-slate-700 px-3 py-2.5 text-xs text-white min-h-[44px]"
                  />
                </div>

                <MultiSelectBlock
                  title="Звуковой движок, музыка и тактильная виброотдача"
                  items={AUDIO_OPTIONS}
                  selectedIds={plan.selectedAudioIds}
                  onToggleId={(id) =>
                    setPlan({ ...plan, selectedAudioIds: toggleId(plan.selectedAudioIds, id) })
                  }
                  onSelectAll={() =>
                    setPlan({ ...plan, selectedAudioIds: AUDIO_OPTIONS.map((x) => x.id) })
                  }
                  accentColor="violet"
                />

                <MultiSelectBlock
                  title="Правила мобильного UI/UX (удобство на экране телефона)"
                  items={UI_UX_RULES}
                  selectedIds={plan.selectedUiUxRuleIds}
                  onToggleId={(id) =>
                    setPlan({ ...plan, selectedUiUxRuleIds: toggleId(plan.selectedUiUxRuleIds, id) })
                  }
                  onSelectAll={() =>
                    setPlan({ ...plan, selectedUiUxRuleIds: UI_UX_RULES.map((x) => x.id) })
                  }
                  accentColor="cyan"
                />

                <MultiSelectBlock
                  title="Эффекты «Джуса» (Game Feel & Визуальный кайф)"
                  items={JUICE_FEATURES}
                  selectedIds={plan.selectedJuiceIds}
                  onToggleId={(id) =>
                    setPlan({ ...plan, selectedJuiceIds: toggleId(plan.selectedJuiceIds, id) })
                  }
                  onSelectAll={() =>
                    setPlan({ ...plan, selectedJuiceIds: JUICE_FEATURES.map((x) => x.id) })
                  }
                  accentColor="amber"
                />
              </div>
            )}

            {/* ==================== SECTION 6: TECH ARCHITECTURE & FINAL REVIEW ==================== */}
            {builderStep === 6 && (
              <div className="space-y-4">
                <div className="bg-slate-900/75 border border-slate-800 rounded-2xl p-4 space-y-3">
                  <h3 className="text-sm font-bold text-white">
                    Движок и стек для сборки твоей игры в Android APK
                  </h3>
                  <div className="space-y-2">
                    {TECH_STACK_OPTIONS.map((ts) => {
                      const active = plan.targetTechStackId === ts.id;
                      return (
                        <button
                          key={ts.id}
                          type="button"
                          onClick={() => setPlan({ ...plan, targetTechStackId: ts.id })}
                          className={`w-full text-left p-3.5 rounded-xl border transition ${
                            active
                              ? 'bg-cyan-950/50 border-cyan-400 text-white'
                              : 'bg-slate-950 border-slate-800 text-slate-300'
                          }`}
                        >
                          <div className="text-xs font-bold">{ts.title}</div>
                          <div className="text-[11px] text-slate-400 mt-1">{ts.desc}</div>
                        </button>
                      );
                    })}
                  </div>
                </div>

                <MultiSelectBlock
                  title="Системные возможности APK (Офлайн-доход, Автосейв, Экспорт сейвов, Пулинг 60 FPS)"
                  items={TECH_ARCHITECTURE_FEATURES}
                  selectedIds={plan.selectedTechFeatureIds}
                  onToggleId={(id) =>
                    setPlan({
                      ...plan,
                      selectedTechFeatureIds: toggleId(plan.selectedTechFeatureIds, id),
                    })
                  }
                  onSelectAll={() =>
                    setPlan({
                      ...plan,
                      selectedTechFeatureIds: TECH_ARCHITECTURE_FEATURES.map((x) => x.id),
                    })
                  }
                  accentColor="cyan"
                />

                <div className="bg-slate-900/75 border border-slate-800 rounded-2xl p-4 space-y-2">
                  <label className="block text-xs font-bold text-emerald-300">
                    Особые инструкции от тебя (любые детали, которые обязательно должны быть в игре):
                  </label>
                  <textarea
                    rows={4}
                    value={plan.extraInstructionsForBuilder}
                    onChange={(e) =>
                      setPlan({ ...plan, extraInstructionsForBuilder: e.target.value })
                    }
                    placeholder="Впиши сюда любые уникальные механики, названия героев, правила экономики или фишки..."
                    className="w-full rounded-xl bg-slate-950 border border-slate-700 px-3.5 py-2.5 text-xs text-white"
                  />
                </div>

                {/* Synergy & Audit Summary */}
                <div className="rounded-2xl bg-slate-900 border border-indigo-500/40 p-4 space-y-2.5">
                  <div className="flex items-center justify-between">
                    <span className="text-xs font-bold text-indigo-300">
                      Итоговая сводка перед генерацией GAME_PLAN.md
                    </span>
                    <span className="text-sm font-extrabold text-emerald-400">
                      {audit.overall}/100
                    </span>
                  </div>
                  {audit.synergyInsights.map((ins, i) => (
                    <p key={i} className="text-xs text-emerald-200 flex items-start gap-2">
                      <CheckCircle2 className="w-4 h-4 text-emerald-400 shrink-0 mt-0.5" />
                      <span>{ins}</span>
                    </p>
                  ))}
                  {audit.warnings.map((w, i) => (
                    <p key={i} className="text-xs text-amber-200 flex items-start gap-2">
                      <AlertTriangle className="w-4 h-4 text-amber-400 shrink-0 mt-0.5" />
                      <span>{w}</span>
                    </p>
                  ))}
                </div>

                <button
                  type="button"
                  onClick={() => setActiveTab('markdown')}
                  className="w-full py-4 px-4 rounded-2xl bg-gradient-to-r from-indigo-600 via-purple-600 to-emerald-600 hover:opacity-95 text-white font-extrabold text-sm shadow-xl flex items-center justify-center gap-2 min-h-[54px]"
                >
                  <FileCode2 className="w-5 h-5" />
                  <span>Сформировать и скачать полный GAME_PLAN.md ({audit.totalSelectedFeatures} модулей)</span>
                </button>
              </div>
            )}

            {/* Saved Slots Drawer if any */}
            {savedSlots.length > 0 && builderStep === 0 && (
              <div className="bg-slate-900/60 border border-slate-800 rounded-2xl p-3.5 space-y-2">
                <div className="text-xs font-bold text-slate-300">
                  Твои сохранённые слоты сборок ({savedSlots.length}):
                </div>
                <div className="space-y-1.5">
                  {savedSlots.map((sl) => (
                    <div
                      key={sl.id}
                      className="flex items-center justify-between gap-2 bg-slate-950 border border-slate-800 rounded-xl px-3 py-2 text-xs"
                    >
                      <button
                        type="button"
                        onClick={() => {
                          setPlan(sl.state);
                          showToast(`Загружена сборка «${sl.name}»`);
                        }}
                        className="text-left flex-1 truncate font-semibold text-indigo-300 hover:text-white"
                      >
                        {sl.name} <span className="text-slate-500 font-normal">({sl.updatedAt})</span>
                      </button>
                      <button
                        type="button"
                        onClick={() =>
                          setSavedSlots((prev) => prev.filter((x) => x.id !== sl.id))
                        }
                        className="text-slate-500 hover:text-rose-400 p-1"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                      </button>
                    </div>
                  ))}
                </div>
              </div>
            )}

            {/* Step Navigation Footer */}
            <div className="flex items-center justify-between gap-3 pt-2">
              <button
                type="button"
                disabled={builderStep === 0}
                onClick={() => setBuilderStep((s) => Math.max(0, s - 1))}
                className="px-4 py-3 rounded-xl bg-slate-900 border border-slate-800 text-xs font-bold text-slate-300 disabled:opacity-40 flex items-center gap-1.5 min-h-[48px]"
              >
                <ChevronLeft className="w-4 h-4" /> Назад
              </button>

              {builderStep < BUILDER_SECTIONS.length - 1 ? (
                <button
                  type="button"
                  onClick={() => setBuilderStep((s) => Math.min(BUILDER_SECTIONS.length - 1, s + 1))}
                  className="flex-1 py-3 px-4 rounded-xl bg-indigo-600 hover:bg-indigo-500 text-xs font-bold text-white flex items-center justify-center gap-1.5 min-h-[48px]"
                >
                  <span>Далее: {BUILDER_SECTIONS[builderStep + 1].label}</span>
                  <ChevronRight className="w-4 h-4" />
                </button>
              ) : (
                <button
                  type="button"
                  onClick={handleDownloadMd}
                  className="flex-1 py-3 px-4 rounded-xl bg-emerald-600 hover:bg-emerald-500 text-xs font-bold text-white flex items-center justify-center gap-1.5 min-h-[48px]"
                >
                  <Download className="w-4 h-4" />
                  <span>Скачать {sanitizeFilename(plan.projectName)}</span>
                </button>
              )}
            </div>
          </div>
        )}

        {/* ==================== TAB 2: MULTI-AGENT COUNCIL ==================== */}
        {activeTab === 'advisor' && (
          <div className="space-y-4">
            <div className="flex gap-2 overflow-x-auto pb-1">
              {STUDIO_AGENTS.map((ag) => {
                const active = selectedAgentId === ag.id;
                return (
                  <button
                    key={ag.id}
                    onClick={() => setSelectedAgentId(ag.id)}
                    className={`px-3 py-2.5 rounded-xl text-xs font-bold whitespace-nowrap border transition min-h-[44px] ${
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

            {(() => {
              const ag = STUDIO_AGENTS.find((a) => a.id === selectedAgentId) ?? STUDIO_AGENTS[0];
              return (
                <div className="bg-slate-900/80 border border-slate-800 rounded-2xl p-4 space-y-2.5">
                  <div className="flex items-center justify-between">
                    <div>
                      <h3 className="text-sm font-bold text-white">{ag.name}</h3>
                      <p className="text-[11px] text-slate-400">{ag.roleRu}</p>
                    </div>
                    <span className="text-[10px] px-2 py-0.5 rounded-full bg-slate-800 text-indigo-300 border border-slate-700">
                      {aiSettings.apiKey.trim() ? 'Онлайн LLM + База' : 'Автономный анализ'}
                    </span>
                  </div>

                  <div className="flex flex-wrap gap-1.5 pt-2 border-t border-slate-800">
                    <button
                      onClick={() =>
                        handleAskAgent(
                          `Проанализируй мой мульти-жанровый микс для «${plan.projectName}» и подскажи, как связать все выбранные системы в единый геймплей`
                        )
                      }
                      className="px-3 py-1.5 rounded-xl bg-indigo-500/20 hover:bg-indigo-500/30 border border-indigo-500/40 text-xs text-indigo-200 font-semibold"
                    >
                      ⚡ Разобрать мой микс жанров и систем
                    </button>
                    <button
                      onClick={() =>
                        handleAskAgent('Как лучше сбалансировать экономику и интерфейс для всех выбранных мной модулей?')
                      }
                      className="px-3 py-1.5 rounded-xl bg-slate-800 hover:bg-slate-700 text-xs text-slate-200"
                    >
                      ⚖️ Совет по балансу и UI
                    </button>
                  </div>
                </div>
              );
            })()}

            <div className="space-y-3 max-h-[400px] overflow-y-auto pr-1">
              {chatHistory.map((m) => {
                const ag = STUDIO_AGENTS.find((a) => a.id === m.agentId);
                const isUser = m.sender === 'user';
                return (
                  <div key={m.id} className={`flex flex-col ${isUser ? 'items-end' : 'items-start'}`}>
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

            <div className="flex gap-2">
              <input
                type="text"
                value={chatInput}
                onChange={(e) => setChatInput(e.target.value)}
                onKeyDown={(e) => {
                  if (e.key === 'Enter') handleAskAgent();
                }}
                placeholder="Спроси агента о сочетании жанров, балансе или механиках..."
                className="flex-1 rounded-xl bg-slate-900 border border-slate-700 px-3.5 py-3 text-xs text-white min-h-[48px]"
              />
              <button
                onClick={() => handleAskAgent()}
                disabled={isSendingChat}
                className="px-4 rounded-xl bg-indigo-600 hover:bg-indigo-500 text-white flex items-center justify-center min-h-[48px] min-w-[48px]"
              >
                <Send className="w-4 h-4" />
              </button>
            </div>
          </div>
        )}

        {/* ==================== TAB 3: EXPORT GAME_PLAN.MD ==================== */}
        {activeTab === 'markdown' && (
          <div className="space-y-4">
            <div className="rounded-2xl bg-gradient-to-br from-indigo-950/70 via-slate-900 to-emerald-950/50 border border-indigo-500/40 p-4 space-y-3">
              <div>
                <div className="flex items-center justify-between flex-wrap gap-2">
                  <h2 className="text-base font-extrabold text-white">
                    {sanitizeFilename(plan.projectName)}
                  </h2>
                  <span className="text-xs font-bold px-2.5 py-0.5 rounded-full bg-emerald-500/20 text-emerald-300 border border-emerald-500/40">
                    Включено модулей: {audit.totalSelectedFeatures}
                  </span>
                </div>
                <p className="text-xs text-slate-300 mt-1 leading-relaxed">
                  Этот документ динамически собран ровно из тех жанров, механик, систем прокачки и правил, которые ты отметил галочками. Скачай его или скопируй и отправь в чат для сборки самой игры!
                </p>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                <button
                  onClick={handleDownloadMd}
                  className="py-3.5 px-4 rounded-xl bg-emerald-600 hover:bg-emerald-500 text-white font-bold text-xs flex items-center justify-center gap-2 shadow-lg min-h-[48px]"
                >
                  <Download className="w-4 h-4" />
                  <span>Скачать / Поделиться .MD файлом</span>
                </button>
                <button
                  onClick={handleCopyMd}
                  className="py-3.5 px-4 rounded-xl bg-slate-800 hover:bg-slate-700 text-white font-bold text-xs flex items-center justify-center gap-2 border border-slate-700 min-h-[48px]"
                >
                  <Copy className="w-4 h-4" />
                  <span>Скопировать весь MD в буфер</span>
                </button>
              </div>
            </div>

            <div className="bg-slate-950 border border-slate-800 rounded-2xl overflow-hidden">
              <div className="px-4 py-2.5 bg-slate-900 border-b border-slate-800 flex items-center justify-between text-xs">
                <span className="font-mono text-indigo-300">{sanitizeFilename(plan.projectName)}</span>
                <span className="text-slate-400">{markdown.length} симв.</span>
              </div>
              <pre className="p-4 text-[11px] leading-relaxed font-mono text-slate-200 whitespace-pre-wrap overflow-x-auto max-h-[540px] overflow-y-auto">
                {markdown}
              </pre>
            </div>
          </div>
        )}

        {/* ==================== TAB 4: GITHUB AGENT LIBRARY ==================== */}
        {activeTab === 'library' && (
          <div className="space-y-4">
            <div className="bg-slate-900/80 border border-slate-800 rounded-2xl p-4 space-y-2">
              <div className="flex items-center gap-2 text-indigo-300 text-xs font-bold">
                <FolderGit2 className="w-4 h-4" />
                <span>Оригинальные базы знаний геймдев-агентов из GitHub</span>
              </div>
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
                    showToast(r.ok ? 'Скопировано!' : r.message);
                  }}
                  className="px-2.5 py-1 rounded-lg bg-slate-800 hover:bg-slate-700 text-slate-200 shrink-0"
                >
                  Копировать
                </button>
              </div>
              <pre className="p-4 text-[11px] leading-relaxed font-mono text-slate-300 whitespace-pre-wrap max-h-[500px] overflow-y-auto">
                {selectedRepoFile.content}
              </pre>
            </div>
          </div>
        )}

        {/* ==================== TAB 5: OPTIONAL LLM API SETTINGS ==================== */}
        {activeTab === 'settings' && (
          <div className="space-y-4">
            <div className="bg-slate-900/80 border border-slate-800 rounded-2xl p-4 space-y-3.5">
              <div className="flex items-center gap-2">
                <KeyRound className="w-4 h-4 text-amber-400" />
                <h2 className="text-sm font-bold text-white">
                  Опциональный API-ключ для живого LLM-чата (необязательно)
                </h2>
              </div>
              <p className="text-xs text-slate-300 leading-relaxed">
                Весь конструктор из 29+ жанров и 120+ модулей работает <strong>полностью офлайн и бесплатно</strong>. Ключ нужен только если захочешь общаться со свободным генеративным ИИ во вкладке «Агенты».
              </p>

              <div>
                <label className="block text-xs font-semibold text-slate-300 mb-1">Провайдер</label>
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
                  <option value="openrouter">OpenRouter</option>
                  <option value="openai">OpenAI Compatible</option>
                  <option value="gemini_openai">Google Gemini</option>
                  <option value="groq">Groq Cloud</option>
                </select>
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-300 mb-1">API-ключ</label>
                <input
                  type="password"
                  value={aiSettings.apiKey}
                  onChange={(e) => setAiSettings({ ...aiSettings, apiKey: e.target.value })}
                  placeholder="Оставь пустым для автономной работы"
                  className="w-full rounded-xl bg-slate-950 border border-slate-700 px-3.5 py-2.5 text-xs text-white min-h-[46px]"
                />
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-300 mb-1">Модель</label>
                <input
                  type="text"
                  value={aiSettings.model}
                  onChange={(e) => setAiSettings({ ...aiSettings, model: e.target.value })}
                  className="w-full rounded-xl bg-slate-950 border border-slate-700 px-3.5 py-2.5 text-xs text-white min-h-[46px]"
                />
              </div>

              <div className="pt-2 border-t border-slate-800 flex items-center justify-between gap-2">
                <button
                  type="button"
                  onClick={() => {
                    setPlan(createDefaultStateV2());
                    showToast('Сброшено к базовой мульти-жанровой сборке');
                  }}
                  className="px-3.5 py-2.5 rounded-xl bg-slate-800 hover:bg-slate-700 text-xs font-semibold text-slate-200 flex items-center gap-1.5 min-h-[44px]"
                >
                  <RotateCcw className="w-3.5 h-3.5" /> Сбросить конструктор
                </button>
                <button
                  type="button"
                  onClick={() => showToast('Настройки сохранены!')}
                  className="px-5 py-2.5 rounded-xl bg-indigo-600 hover:bg-indigo-500 text-xs font-bold text-white min-h-[44px]"
                >
                  Сохранить
                </button>
              </div>
            </div>
          </div>
        )}
      </main>

      {/* Bottom Mobile Navigation Bar */}
      <nav className="safe-bottom fixed bottom-0 left-1/2 -translate-x-1/2 w-full max-w-3xl z-40 bg-[#0b101d]/95 backdrop-blur-md border-t border-slate-800 px-2 pt-1.5">
        <div className="grid grid-cols-5 gap-1">
          {[
            { id: 'builder' as MainTab, label: 'Конструктор', icon: Wand2 },
            { id: 'advisor' as MainTab, label: 'Агенты', icon: Bot },
            { id: 'markdown' as MainTab, label: 'MD План', icon: FileCode2 },
            { id: 'library' as MainTab, label: 'База GitHub', icon: BookOpen },
            { id: 'settings' as MainTab, label: 'Настройки', icon: Settings },
          ].map((tab) => {
            const Icon = tab.icon;
            const active = activeTab === tab.id;
            return (
              <button
                key={tab.id}
                onClick={() => setActiveTab(tab.id)}
                className={`flex flex-col items-center justify-center py-2 rounded-xl transition min-h-[52px] ${
                  active
                    ? 'text-indigo-400 bg-indigo-500/15 font-bold'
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

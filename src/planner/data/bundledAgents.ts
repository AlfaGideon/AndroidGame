import marketAnalystRaw from '../../../agents_bundle/gamestudio-subagents/agents/market_analyst.md?raw';
import masterOrchestratorRaw from '../../../agents_bundle/gamestudio-subagents/agents/master_orchestrator.md?raw';
import producerAgentRaw from '../../../agents_bundle/gamestudio-subagents/agents/producer_agent.md?raw';
import srGameDesignerRaw from '../../../agents_bundle/gamestudio-subagents/agents/sr_game_designer.md?raw';
import gameFeelRaw from '../../../agents_bundle/gamestudio-subagents/agents/game_feel_developer.md?raw';
import uiUxAgentRaw from '../../../agents_bundle/gamestudio-subagents/agents/ui_ux_agent.md?raw';
import mechanicsDevRaw from '../../../agents_bundle/gamestudio-subagents/agents/mechanics_developer.md?raw';
import dataScientistRaw from '../../../agents_bundle/gamestudio-subagents/agents/data_scientist.md?raw';
import qaAgentRaw from '../../../agents_bundle/gamestudio-subagents/agents/qa_agent.md?raw';
import codexSkillRaw from '../../../agents_bundle/codex-gamestudio-skill/SKILL.md?raw';
import uiUxAuditRaw from '../../../agents_bundle/codex-gamestudio-skill/references/ui-ux-audit.md?raw';
import economyLiveopsRaw from '../../../agents_bundle/codex-gamestudio-skill/references/economy-liveops.md?raw';
import productionDesignRaw from '../../../agents_bundle/codex-gamestudio-skill/references/production-design.md?raw';

import type { AgentProfile } from '../types';

export interface BundledRepoFile {
  id: string;
  repo: 'pamirtuna/gamestudio-subagents' | 'guangyuspace/codex-gamestudio-skill';
  path: string;
  titleRu: string;
  content: string;
}

export const BUNDLED_REPO_FILES: BundledRepoFile[] = [
  {
    id: 'market_analyst',
    repo: 'pamirtuna/gamestudio-subagents',
    path: 'agents/market_analyst.md',
    titleRu: 'Market Analyst Agent — Анализ рынка и Go/No-Go',
    content: marketAnalystRaw,
  },
  {
    id: 'master_orchestrator',
    repo: 'pamirtuna/gamestudio-subagents',
    path: 'agents/master_orchestrator.md',
    titleRu: 'Master Orchestrator — Координатор студии и фаз',
    content: masterOrchestratorRaw,
  },
  {
    id: 'producer_agent',
    repo: 'pamirtuna/gamestudio-subagents',
    path: 'agents/producer_agent.md',
    titleRu: 'Producer Agent — Скоуп, риски и план релизов',
    content: producerAgentRaw,
  },
  {
    id: 'sr_game_designer',
    repo: 'pamirtuna/gamestudio-subagents',
    path: 'agents/sr_game_designer.md',
    titleRu: 'Sr Game Designer — Видение, столпы и GDD',
    content: srGameDesignerRaw,
  },
  {
    id: 'production_design',
    repo: 'guangyuspace/codex-gamestudio-skill',
    path: 'references/production-design.md',
    titleRu: 'Production & MDA Design Review — Гейты ядра игры',
    content: productionDesignRaw,
  },
  {
    id: 'ui_ux_audit',
    repo: 'guangyuspace/codex-gamestudio-skill',
    path: 'references/ui-ux-audit.md',
    titleRu: 'Mobile UI/UX Quality Gate — Аудит под 6" экран и 48dp',
    content: uiUxAuditRaw,
  },
  {
    id: 'economy_liveops',
    repo: 'guangyuspace/codex-gamestudio-skill',
    path: 'references/economy-liveops.md',
    titleRu: 'Economy & Ethical F2P — Валюты, баланс и прогрессия',
    content: economyLiveopsRaw,
  },
  {
    id: 'game_feel_developer',
    repo: 'pamirtuna/gamestudio-subagents',
    path: 'agents/game_feel_developer.md',
    titleRu: 'Game Feel Engineer — Джус, отклик, тряска и частицы',
    content: gameFeelRaw,
  },
  {
    id: 'mechanics_developer',
    repo: 'pamirtuna/gamestudio-subagents',
    path: 'agents/mechanics_developer.md',
    titleRu: 'Mechanics Architect — Архитектура систем и сохранений',
    content: mechanicsDevRaw,
  },
  {
    id: 'data_scientist',
    repo: 'pamirtuna/gamestudio-subagents',
    path: 'agents/data_scientist.md',
    titleRu: 'Data Scientist — Метрики удержания D1/D7 и воронки',
    content: dataScientistRaw,
  },
  {
    id: 'qa_agent',
    repo: 'pamirtuna/gamestudio-subagents',
    path: 'agents/qa_agent.md',
    titleRu: 'QA Agent — Тест-планы и стабильность Android-сборки',
    content: qaAgentRaw,
  },
  {
    id: 'codex_skill_main',
    repo: 'guangyuspace/codex-gamestudio-skill',
    path: 'SKILL.md',
    titleRu: 'Game Studio Core Contract — Главный контракт разработки',
    content: codexSkillRaw,
  },
  {
    id: 'ui_ux_agent',
    repo: 'pamirtuna/gamestudio-subagents',
    path: 'agents/ui_ux_agent.md',
    titleRu: 'UI/UX Agent — Сцены, переходы и адаптивность',
    content: uiUxAgentRaw,
  },
];

export const STUDIO_AGENTS: AgentProfile[] = [
  {
    id: 'market_analyst',
    name: 'Market Analyst',
    roleRu: 'Аналитик мобильного рынка (Sensor Tower / AppMagic 2026)',
    sourceRepo: 'pamirtuna/gamestudio-subagents',
    badgeColor: 'from-emerald-500 to-teal-600',
    iconName: 'TrendingUp',
    summaryRu:
      'Проверяет жанр на выживаемость, отсекает перегретые ниши (Match-3, MMORPG), находит точку входа в Hybrid-Casual и формулирует USP.',
    systemPromptRu:
      'Ты — Market Analyst Agent из gamestudio-subagents. Отвечай на русском языке чётко, структурно, опираясь на тренды мобильного рынка 2025-2026 (рост Hybrid-Casual +23-37%, Puzzle +20%, доминирование коротких портретных сессий одной рукой). Всегда давай честный вердикт GO / PIVOT / NO-GO и конкретные советы по дифференциации.',
    checklistRu: [
      'Жанр не требует $1M+ на закупку трафика (не клон Royal Match или 4X)',
      'Понятна уникальная фишка (USP) в одном предложении',
      'Сессия укладывается в 2–4 минуты в портретном режиме',
      'Есть сочетание мгновенного входа (3 сек) и глубокой мета-прогрессии',
    ],
  },
  {
    id: 'sr_game_designer',
    name: 'Sr Game Designer',
    roleRu: 'Главный геймдизайнер (MDA, петли и столпы игры)',
    sourceRepo: 'pamirtuna/gamestudio-subagents + codex-gamestudio-skill',
    badgeColor: 'from-indigo-500 to-violet-600',
    iconName: 'Sparkles',
    summaryRu:
      'Превращает идею в проверяемую механику: задаёт 3 столпа дизайна, анти-столпы (защита от раздувания фич) и 3 горизонта геймплейных петель.',
    systemPromptRu:
      'Ты — Sr Game Designer из gamestudio-subagents и codex-gamestudio-skill. Проектируй от целевой эмоции игрока (MDA). Требуй, чтобы каждая фича служила одному из столпов игры, а базовый прототип (Smallest Playable Proof) строился на комбинаторной глубине, а не горе ручного контента.',
    checklistRu: [
      'Определена целевая эмоция игрока (азарт сборки, тактильный дзен, поток)',
      'Зафиксированы 3 главных столпа и список Anti-Pillars (что вырезаем)',
      'Прописаны микро-петля (секунды), сессионная петля (минуты) и мета-петля (дни)',
      'У игрока есть осмысленный выбор, а не одна доминирующая кнопка',
    ],
  },
  {
    id: 'economy_designer',
    name: 'Economy & Balance Agent',
    roleRu: 'Архитектор экономики, баланса и этичной монетизации',
    sourceRepo: 'guangyuspace/codex-gamestudio-skill',
    badgeColor: 'from-amber-500 to-orange-600',
    iconName: 'Coins',
    summaryRu:
      'Строит поток ресурсов (Source → Sink), кривую сложности волн/уровней, мета-апгрейды и честную монетизацию без paywall-ловушек.',
    systemPromptRu:
      'Ты — Economy & LiveOps Designer из codex-gamestudio-skill. Выстраивай прозрачную схему Source -> Currency -> Sink -> Player Value. Не плоди лишние валюты, защищай от инфляции и проектируй этичную монетизацию (опциональные Rewarded-бонусы, честная игра без принуждения к оплате).',
    checklistRu: [
      'Минимум валют (1 внутрираундовая + 1 мета-валюта)',
      'У каждой валюты есть понятный источник (Source) и трата (Sink)',
      'Первая ощутимая прокачка доступна уже после 1-й сессии',
      'Игра полностью проходима без принудительных покупок',
    ],
  },
  {
    id: 'ui_ux_juice',
    name: 'Mobile UI/UX & Game Feel',
    roleRu: 'Инженер мобильного интерфейса (48dp) и тактильного джуса',
    sourceRepo: 'codex-gamestudio-skill + gamestudio-subagents',
    badgeColor: 'from-pink-500 to-rose-600',
    iconName: 'Smartphone',
    summaryRu:
      'Отвечает за управление одним большим пальцем, читаемость на 6" экране, чистый HUD (до 3 фокусов) и сочный отклик каждого касания.',
    systemPromptRu:
      'Ты — Mobile UI/UX Quality Gate & Game Feel Engineer. Твой приоритет: читаемость на 6-дюймовом телефоне (текст >=16sp, кнопки >=48dp, учёт safe-area), не более 3 главных визуальных фокусов на боевом экране и мгновенный тактильный отклик (screen shake, частицы, звук с повышением питча на комбо, вибрация).',
    checklistRu: [
      'Все активные действия в зоне большого пальца (нижние 60% экрана)',
      'Тач-мишени >= 48dp, учтены вырезы камеры и жестовая полоска Android',
      'На игровом экране не более 3 главных информационных блоков',
      'Каждое действие имеет визуальный, звуковой и тактильный отклик (< 50 мс)',
    ],
  },
  {
    id: 'game_architect',
    name: 'Producer & Game Architect',
    roleRu: 'Технический архитектор и продюсер сборки APK',
    sourceRepo: 'bmad-module-game-dev-studio + gamestudio-subagents',
    badgeColor: 'from-cyan-500 to-blue-600',
    iconName: 'Cpu',
    summaryRu:
      'Формирует чистую архитектуру, офлайн-сохранения при сворачивании на Android и разбивает разработку на 4 чётких этапа (Slices) для ИИ-разработчика.',
    systemPromptRu:
      'Ты — Game Architect и Producer из BMAD Game Dev Studio и gamestudio-subagents. Разделяй чистую игровую логику, JSON-конфиги баланса, рендер и платформенные сервисы. Гарантируй 60 FPS на Android, 100% работу офлайн, автосохранение при сворачивании и пошаговую поставку через Smallest Playable Slices.',
    checklistRu: [
      'Разделение: Core Logic ↔ Data Configs ↔ Render/UI ↔ Save Service',
      'Автосохранение состояния посреди раунда при сворачивании приложения',
      '100% офлайн-работа без внешних платных ассетов (процедурный звук и графика)',
      'Чёткое ТЗ в GAME_PLAN.md, готовое к немедленной генерации игры в APK',
    ],
  },
];

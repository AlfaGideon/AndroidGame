import { GENRE_PRESETS } from '../data/genrePresets';
import type { GamePlanState, MonetizationId, TechStackId, VisualStyleId } from '../types';

const VISUAL_STYLE_LABELS: Record<VisualStyleId, string> = {
  clean_2d_vector: 'Чистый контрастный 2D Vector / Glossy Cards (идеальная читаемость на 6" экране)',
  juicy_cartoon: 'Сочный казуальный мультяшный стиль (мягкие контуры, пружинящие формы)',
  cozy_pastel: 'Уютный тёплый пастельно-фэнтезийный арт с золотыми акцентами',
  neon_cyber_arcade: 'Контрастный тёмный кибер-неон со свечением (Glow & Bloom)',
  stylized_pixel: 'Современный чёткий HD Pixel Art с плавными частицами',
};

const TECH_STACK_LABELS: Record<TechStackId, string> = {
  ts_canvas_capacitor: 'TypeScript + React UI + HTML5 Canvas 2D (60 FPS) + Capacitor Android APK',
  ts_phaser_capacitor: 'TypeScript + Phaser 3 Engine + Vite + Capacitor Android APK',
  godot_4_mobile: 'Godot 4.x (GDScript) Mobile Renderer + Android Export APK',
};

const MONETIZATION_LABELS: Record<MonetizationId, string> = {
  ethical_hybrid: 'Этичный Hybrid F2P: честный баланс без paywall + опциональный бонус удвоения награды за победу',
  rewarded_ads_only: 'Только добровольные Rewarded-бонусы по кнопке игрока (никаких принудительных баннеров)',
  premium_no_ads: 'Премиум-опыт без рекламы и доната (чистый геймплей и коллекционирование)',
  pure_free_hobby: '100% бесплатная инди-игра без монетизации (фокус на удовольствии и рекордах)',
};

const DIFFICULTY_LABELS: Record<GamePlanState['difficultyCurve'], string> = {
  relaxed: 'Расслабляющая (Cozy / Антистресс — прощает ошибки, мягкий рост сложности +8% за этап)',
  balanced: 'Сбалансированная (Flow — плавный разгон на первых 3 волнах, тактический вызов на боссах +14% за этап)',
  challenging: 'Хардкорно-рогаликовая (требует сильных синергий и грамотной сборки билда +20% за этап)',
};

export interface AuditScores {
  marketFit: number;
  coreLoopClarity: number;
  mobileUxSafety: number;
  scopeFeasibility: number;
  overall: number;
  warnings: string[];
}

export function evaluatePlanQuality(plan: GamePlanState): AuditScores {
  const preset = GENRE_PRESETS[plan.genreId];
  const warnings: string[] = [];

  let marketFit = Math.round(preset.opportunityScore * 10);
  if (plan.sessionMinutes > 8) {
    marketFit -= 10;
    warnings.push('Сессия длиннее 8 минут снижает удержание на мобильных — оптимально 2–5 минут.');
  }
  if (plan.orientation === 'landscape') {
    marketFit -= 6;
    warnings.push('Горизонтальная ориентация усложняет игру одной рукой в транспорте; Portrait даёт выше D1.');
  }

  let coreLoopClarity = 92;
  if (plan.pillars.filter(Boolean).length < 2) {
    coreLoopClarity -= 18;
    warnings.push('Добавьте минимум 2–3 дизайн-столпа (Pillars), чтобы игра не потеряла фокус.');
  }
  if (plan.selectedMechanics.length < 3) {
    coreLoopClarity -= 15;
    warnings.push('Выбрано мало базовых механик (рекомендуется 4–5 с хорошей комбинаторикой).');
  }
  if (plan.selectedMechanics.length > 8) {
    coreLoopClarity -= 10;
    warnings.push('Слишком много механик для старта (риск раздувания скоупа — Scope Creep).');
  }

  let mobileUxSafety = 95;
  if (!plan.oneHandThumbZone) {
    mobileUxSafety -= 15;
    warnings.push('Отключена эргономика одной руки (Thumb Zone) — на телефоне до верхних углов неудобно тянуться.');
  }
  if (plan.maxHudElements > 4) {
    mobileUxSafety -= 18;
    warnings.push('Более 4 постоянных блоков в HUD перегружают 6-дюймовый экран (риск жалоб «мелко и тесно»).');
  }
  if (plan.minTouchTargetDp < 44) {
    mobileUxSafety -= 20;
    warnings.push('Размер кнопок меньше 44–48dp вызывает промахи пальцем на Android.');
  }

  let scopeFeasibility = 94;
  if (!plan.offlineFirst) {
    scopeFeasibility -= 12;
    warnings.push('Для мобильной игры критично работать на 100% офлайн без ожидания сети.');
  }
  if (plan.juiceFeatures.length < 3) {
    scopeFeasibility -= 8;
    warnings.push('Добавьте больше эффектов отклика (Juice), чтобы игра ощущалась тактильно живой.');
  }

  marketFit = Math.max(40, Math.min(100, marketFit));
  coreLoopClarity = Math.max(40, Math.min(100, coreLoopClarity));
  mobileUxSafety = Math.max(40, Math.min(100, mobileUxSafety));
  scopeFeasibility = Math.max(40, Math.min(100, scopeFeasibility));

  const overall = Math.round((marketFit + coreLoopClarity + mobileUxSafety + scopeFeasibility) / 4);

  return {
    marketFit,
    coreLoopClarity,
    mobileUxSafety,
    scopeFeasibility,
    overall,
    warnings,
  };
}

export function generateGamePlanMarkdown(plan: GamePlanState): string {
  const preset = GENRE_PRESETS[plan.genreId];
  const audit = evaluatePlanQuality(plan);
  const generatedDate = new Date().toISOString().split('T')[0];

  const pillarsMd = plan.pillars
    .filter((p) => p.trim().length > 0)
    .map((p, i) => `${i + 1}. **Столп ${i + 1}:** ${p.trim()}`)
    .join('\n');

  const antiPillarsMd = plan.antiPillars
    .filter((p) => p.trim().length > 0)
    .map((p) => `- 🚫 ${p.trim()}`)
    .join('\n');

  const mechanicsMd = plan.selectedMechanics
    .filter((m) => m.trim().length > 0)
    .map((m, i) => `${i + 1}. ${m.trim()}`)
    .join('\n');

  const metaUpgradesMd = plan.metaUpgrades
    .filter((u) => u.trim().length > 0)
    .map((u) => `- **${u.trim()}** — повышает долгосрочную выживаемость/эффективность игрока без поломки базового баланса`)
    .join('\n');

  const juiceMd = plan.juiceFeatures
    .filter((j) => j.trim().length > 0)
    .map((j) => `- [x] ${j.trim()}`)
    .join('\n');

  const slicesMd = plan.slicePriorities
    .filter((s) => s.trim().length > 0)
    .map((s, i) => `### Этап ${i + 1}: ${s.trim()}`)
    .join('\n\n');

  const growthMultiplier =
    plan.difficultyCurve === 'relaxed' ? '1.08' : plan.difficultyCurve === 'balanced' ? '1.14' : '1.20';

  return `# GAME_PLAN.md — Полная спецификация мобильной игры «${plan.projectName}»

> **Сгенерировано в:** GameDev Agent Studio APK (на базе агентных методологий \`pamirtuna/gamestudio-subagents\`, \`guangyuspace/codex-gamestudio-skill\` и \`bmad-module-game-dev-studio\`)
> **Дата генерации:** ${generatedDate}
> **Целевая платформа:** Android APK + Мобильный Web Preview
> **Итоговый балл готовности плана (Agent Quality Gate):** **${audit.overall}/100** (Market: ${audit.marketFit} | Core Loop: ${audit.coreLoopClarity} | Mobile UX: ${audit.mobileUxSafety} | Tech Feasibility: ${audit.scopeFeasibility})

---

## 1. Паспорт проекта и рыночное обоснование (Market Analyst Agent)

- **Название игры:** \`${plan.projectName}\`
- **Короткий слоган (High Concept):** ${plan.tagline}
- **Базовый жанр (Hybrid-Casual 2026):** ${preset.titleRu} — *${preset.subtitleRu}*
- **Рыночный вердикт агента:** **${preset.verdict}** (Оценка ниши: **${preset.opportunityScore}/10**)
- **Рыночный тренд (Sensor Tower / AppMagic):** ${preset.revenueTrend2026}
- **Ключевые игры-ориентиры (только по принципам, без копирования IP):** ${preset.benchmarkGames.join(', ')}
- **Уникальная фишка проекта (USP / Twist):** ${plan.customTwist}
- **Целевая аудитория:** ${plan.targetAudience}
- **Формат сессии и экрана:** ${plan.orientation === 'portrait' ? 'Вертикальный (Portrait 9:16 — управление одной рукой)' : 'Горизонтальный (Landscape 16:9)'}, средняя сессия **${plan.sessionMinutes} мин.**

### Почему это интересно мобильным игрокам:
${preset.whyPlayersLoveIt}

---

## 2. Геймдизайн, столпы и игровые петли (Sr Game Designer — MDA)

### Целевая эмоция игрока (Aesthetics):
${plan.targetEmotion}

### Главные дизайн-столпы (Core Pillars):
${pillarsMd || '1. Мгновенный отклик и понятные правила с первой секунды'}

### Анти-столпы (Anti-Pillars — жёсткая защита от раздувания фич):
${antiPillarsMd || '- 🚫 Никаких перегруженных меню и нечитаемого мелкого текста'}

### Три горизонта геймплейного цикла (Core Loops):
1. **Микро-петля (каждые 3–5 секунд):**
   ${plan.microLoop}
2. **Сессионная петля (${plan.sessionMinutes} мин.):**
   ${plan.sessionLoop}
3. **Мета-петля (долгосрочное удержание):**
   ${plan.metaLoop}

### Утверждённый набор игровых механик (Smallest Playable + Combinatorial Depth):
${mechanicsMd}

---

## 3. Экономика, баланс и прогрессия (Economy & Data Scientist Agent)

### Схема потока ресурсов (\`Source -> Currency -> Sink -> Player Value\`):
- **Внутрираундовая валюта (Primary):** ${plan.primaryCurrency}
  - *Источник (Source):* Успешные действия в раунде, комбо-цепочки, победа над волнами/заказами.
  - *Трата (Sink):* Тактические решения внутри текущей сессии (покупка/улучшение предметов, навыков или бустеров).
- **Постоянная мета-валюта (Meta):** ${plan.metaCurrency}
  - *Источник (Source):* Завершение раунда (даже при поражении игрок получает утешительную долю за пройденный прогресс!), победа над боссами и достижения.
  - *Трата (Sink):* Вечная прокачка аккаунта между забегами и разблокировка нового контента.

### Математическая модель баланса v1.0:
- **Количество волн / этапов в базовом забеге:** \`${plan.startingWaveOrLevelCount}\`
- **Профиль сложности:** ${DIFFICULTY_LABELS[plan.difficultyCurve]}
- **Формула масштабирования сложности этапа \`N\`:** \`TargetPower(N) = BaseValue * (${growthMultiplier} ^ (N - 1))\`
- **Правило первой сессии:** Игрок гарантированно накапливает достаточно мета-валюты в 1-м забеге, чтобы купить свой **первый постоянный апгрейд** сразу после боя.

### Список постоянных мета-улучшений (Meta Shop):
${metaUpgradesMd}

### Модель монетизации и этический гейт:
- **Выбранная модель:** ${MONETIZATION_LABELS[plan.monetizationId]}
- **Жёсткое правило честности:** Никаких искусственных непроходимых стен (paywalls) и скрытых списаний. Полная проходимость через мастерство и игровую мета-прокачку.

---

## 4. Мобильный UI/UX и тактильный отклик (UI/UX Quality Gate & Game Feel)

### Визуальный стиль и палитра:
- **Визуальное направление:** ${VISUAL_STYLE_LABELS[plan.visualStyleId]}
- **Цветовая палитра:** ${plan.colorPalette}

### Строгие требования Mobile UI/UX Quality Gate (под 6-дюймовый экран):
- **Ориентация:** \`${plan.orientation}\` с корректными отступами \`env(safe-area-inset-top)\` и \`env(safe-area-inset-bottom)\`.
- **Эргономика одной руки (Thumb Zone):** ${plan.oneHandThumbZone ? 'ДА — все интерактивные кнопки, перетаскивания и выборы расположены в нижней и центральной зоне экрана.' : 'Стандартное расположение элементов.'}
- **Лимит информационной нагрузки боевого HUD:** Не более **${plan.maxHudElements}** постоянных смысловых блоков на экране во время игры (например: Здоровье/Цель, Счёт/Волна, Валюта). Второстепенная статистика скрыта в паузу/детали.
- **Минимальный размер тач-целей:** **\`${plan.minTouchTargetDp}dp × ${plan.minTouchTargetDp}dp\`** (защита от случайных промахов пальцем), основной шрифт не менее \`16px\`, акцентные кнопки \`18px+\`.
- **Первые 30 секунд (FTUE / Онбординг):** ${plan.onboardingRule}

### Обязательный чек-лист «Джуса» (Game Feel & Polish):
${juiceMd}

---

## 5. Техническая архитектура и сборка APK (Game Architect & Producer)

- **Рекомендуемый стек реализации:** ${TECH_STACK_LABELS[plan.techStackId]}
- **Целевая производительность:** Стабильные **${plan.targetFps} FPS** на мобильных Android-устройствах без утечек памяти (использовать переиспользование объектов/частиц и \`requestAnimationFrame\` с \`deltaTime\`).
- **Аудио-движок:** \`${plan.soundMode === 'procedural_web_audio' ? 'Процедурный Web Audio API синтезатор (приятные аккорды, щелчки, комбо-питч и взрывы без тяжёлых внешних mp3-файлов и проблем с авторскими правами)' : plan.soundMode}\`
- **Офлайн-режим:** ${plan.offlineFirst ? '100% автономная работа без интернета и внешних API.' : 'Гибридный режим.'}
- **Система сохранений (Save Contract):** ${plan.autoSaveOnPause ? 'Версионируемый JSON в localStorage (`save_v1`) с мгновенным автосохранением прогресса и текущего раунда при сворачивании приложения (`visibilitychange` / `pagehide`).' : 'Сохранение между раундами в localStorage.'}

### Архитектурное разделение модулей:
1. \`src/game/config/\` — все таблицы баланса, предметов, врагов, уровней и цен апгрейдов в чистых типизированных структурах.
2. \`src/game/core/\` — детерминированное ядро правил, расчёта синергий/комбо и состояния игры.
3. \`src/game/audio/\` — процедурный звуковой движок + обёртка тактильной вибрации (\`navigator.vibrate\`) с кнопкой Mute в HUD.
4. \`src/game/ui/\` — главный экран, игровой экран (Canvas/Interactive Grid), окно выбора наград, мета-магазин прокачки, настройки и экран итогов забега.
5. \`android/\` + \`.github/workflows/\` — нативная обёртка Capacitor Android и автоматический пайплайн сборки установочного \`.apk\`.

---

## 6. План поэтапной реализации (Implementation Slices)

${slicesMd}

---

## 7. Прямая инструкция для ИИ-разработчика (Prompt-to-Build APK)

> **Задача для агента-разработчика при передаче этого файла:**
> Реализуй полноценную, завершённую и отполированную мобильную игру **«${plan.projectName}»** строго по спецификации этого документа \`GAME_PLAN.md\`.
>
> **Обязательные критерии приёмки (Definition of Done):**
> 1. Полностью рабочий геймплей всех 3 циклов (микро-ход, полный раунд/волны с боссом, постоянный мета-магазин улучшений с сохранением прогресса).
> 2. Русскоязычный интерфейс, идеальная адаптация под мобильный портретный экран (\`>= ${plan.minTouchTargetDp}dp\` кнопки, чёткие шрифты, отсутствие горизонтального скролла).
> 3. Встроенный процедурный звук (Web Audio API) с повышением тона на комбо, частицы, плавные анимации и кнопка отключения звука/тряски.
> 4. Запуск живого превью (Live Preview \`0.0.0.0\`) И автоматическая сборка готового к установке **Android \`.apk\`** файла.
>
> **Дополнительные пожелания автора проекта:**
> ${plan.extraNotesForCoderAgent || 'Сделать максимально отзывчивое управление и приятный визуальный стиль с первой секунды запуска.'}
`;
}

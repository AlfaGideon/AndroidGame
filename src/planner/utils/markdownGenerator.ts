import {
  AI_ENEMY_SYSTEMS,
  ALL_GENRES,
  ART_STYLE_OPTIONS,
  AUDIO_OPTIONS,
  CAMERA_OPTIONS,
  COMBAT_MECHANICS,
  CONTROL_OPTIONS,
  CORE_MECHANICS,
  CURRENCY_OPTIONS,
  JUICE_FEATURES,
  LOOT_OPTIONS,
  META_RETENTION_SYSTEMS,
  MONETIZATION_OPTIONS,
  NARRATIVE_OPTIONS,
  PROGRESSION_SYSTEMS,
  SETTING_OPTIONS,
  SOCIAL_MODES,
  TECH_ARCHITECTURE_FEATURES,
  TECH_STACK_OPTIONS,
  UI_UX_RULES,
  WORLD_STRUCTURES,
} from '../data/megaCatalog';
import type { CatalogItem, GamePlanStateV2 } from '../types';

export interface PlanAuditV2 {
  genreSynergyScore: number;
  depthScore: number;
  mobileUxScore: number;
  architectureScore: number;
  overall: number;
  totalSelectedFeatures: number;
  complexityLabel: 'Лёгкий MVP (Быстрый старт)' | 'Сбалансированный Мидкор-Гибрид' | 'Масштабная Глубокая Система';
  synergyInsights: string[];
  warnings: string[];
}

function resolveItems<T extends CatalogItem>(catalog: T[], ids: string[]): T[] {
  const set = new Set(ids);
  return catalog.filter((item) => set.has(item.id));
}

export function evaluatePlanV2(plan: GamePlanStateV2): PlanAuditV2 {
  const genres = resolveItems(ALL_GENRES, plan.selectedGenreIds);
  const allGenreCount = genres.length + plan.customGenres.length;

  const totalSelectedFeatures =
    allGenreCount +
    plan.selectedSettingIds.length +
    plan.customSettings.length +
    plan.selectedNarrativeIds.length +
    plan.selectedCameraIds.length +
    plan.selectedControlIds.length +
    plan.customControls.length +
    plan.selectedCoreMechanicIds.length +
    plan.selectedCombatMechanicIds.length +
    plan.selectedProgressionIds.length +
    plan.selectedMetaSystemIds.length +
    plan.selectedWorldStructureIds.length +
    plan.selectedAiEnemyIds.length +
    plan.selectedSocialModeIds.length +
    plan.customMechanics.length +
    plan.selectedCurrencyTypes.length +
    plan.selectedLootSystemIds.length +
    plan.selectedMonetizationIds.length +
    plan.customEconomyItems.length +
    plan.selectedArtStyleIds.length +
    plan.selectedAudioIds.length +
    plan.selectedUiUxRuleIds.length +
    plan.selectedJuiceIds.length +
    plan.customVisualAudioItems.length +
    plan.selectedTechFeatureIds.length;

  const warnings: string[] = [];
  const synergyInsights: string[] = [];

  // Check genre blend
  let genreSynergyScore = 88;
  if (allGenreCount === 0) {
    genreSynergyScore = 35;
    warnings.push('Не выбран ни один жанр — отметьте хотя бы 1–4 жанра в разделе «Микс Жанров».');
  } else if (allGenreCount === 1) {
    genreSynergyScore = 84;
    synergyInsights.push(`Чистый фокус на жанре «${genres[0]?.title || plan.customGenres[0]}» — легко читается игроками.`);
  } else if (allGenreCount >= 2 && allGenreCount <= 5) {
    genreSynergyScore = 96;
    // Check natural synergies
    const selectedSet = new Set(plan.selectedGenreIds);
    let naturalPairs = 0;
    for (const g of genres) {
      for (const hint of g.synergyHints) {
        if (selectedSet.has(hint)) naturalPairs++;
      }
    }
    if (naturalPairs > 0) {
      genreSynergyScore = 99;
      synergyInsights.push(
        `Обнаружена мощная природная синергия между выбранными жанрами (${genres.map((g) => g.title.split('(')[0].trim()).join(' + ')})!`
      );
    } else {
      synergyInsights.push(
        `Оригинальный авторский мульти-жанровый микс (${allGenreCount} жанра) — выделит игру среди шаблонных клонов.`
      );
    }
  } else {
    genreSynergyScore = 82;
    warnings.push(
      `Выбрано ${allGenreCount} жанров одновременно — убедитесь, что выделили 1 главный ведущий жанр (Core), а остальные работают как поддержка.`
    );
  }

  // Check mechanics & progression depth
  const coreCount = plan.selectedCoreMechanicIds.length + plan.customMechanics.length;
  const progCount = plan.selectedProgressionIds.length + plan.selectedMetaSystemIds.length;
  let depthScore = 92;
  if (coreCount === 0) {
    depthScore -= 35;
    warnings.push('Выберите хотя бы 2–4 базовые механики ядра в разделе «Механики и Боёвка».');
  }
  if (progCount === 0) {
    depthScore -= 20;
    warnings.push('Добавьте элементы прогрессии и мета-игры, чтобы игроку было ради чего возвращаться.');
  }
  if (
    plan.selectedGenreIds.includes('idle_rpg') &&
    !plan.selectedCoreMechanicIds.includes('idle_offline_production') &&
    !plan.selectedTechFeatureIds.includes('autosave_offline_progress')
  ) {
    synergyInsights.push('Совет для Idle RPG: включите «Фоновую и офлайн-добычу ресурсов», чтобы игроки получали награду при входе.');
  }

  // Mobile UX score
  let mobileUxScore = 94;
  if (plan.selectedControlIds.length === 0 && plan.customControls.length === 0) {
    mobileUxScore -= 25;
    warnings.push('Укажите хотя бы 1 способ управления на тачскрине в разделе «Камера и Управление».');
  }
  if (!plan.selectedUiUxRuleIds.includes('touch_targets_48dp')) {
    mobileUxScore -= 8;
  }
  if (plan.selectedJuiceIds.length < 2) {
    mobileUxScore -= 10;
    warnings.push('Добавьте 3–4 эффекта «Джуса» (цифры урона, частицы, пружинящие кнопки) для тактильного удовольствия.');
  }

  // Architecture score
  let architectureScore = 95;
  if (plan.selectedTechFeatureIds.length < 2) {
    architectureScore -= 12;
  }

  const mechTotal =
    plan.selectedCoreMechanicIds.length +
    plan.selectedCombatMechanicIds.length +
    plan.selectedProgressionIds.length +
    plan.selectedMetaSystemIds.length +
    plan.customMechanics.length;

  const complexityLabel: PlanAuditV2['complexityLabel'] =
    mechTotal <= 8
      ? 'Лёгкий MVP (Быстрый старт)'
      : mechTotal <= 18
        ? 'Сбалансированный Мидкор-Гибрид'
        : 'Масштабная Глубокая Система';

  const overall = Math.max(
    30,
    Math.min(100, Math.round((genreSynergyScore + depthScore + mobileUxScore + architectureScore) / 4))
  );

  return {
    genreSynergyScore,
    depthScore,
    mobileUxScore,
    architectureScore,
    overall,
    totalSelectedFeatures,
    complexityLabel,
    synergyInsights,
    warnings,
  };
}

function formatBulletSection(items: CatalogItem[], customItems: string[] = []): string {
  const lines: string[] = [];
  for (const item of items) {
    lines.push(`- **${item.title}** — ${item.desc}`);
  }
  for (const custom of customItems) {
    if (custom.trim()) {
      lines.push(`- **[Авторский модуль] ${custom.trim()}**`);
    }
  }
  return lines.length > 0 ? lines.join('\n') : '- *(Не выбрано — на усмотрение архитектора под основной жанр)*';
}

export function generateGamePlanMarkdown(plan: GamePlanStateV2): string {
  const audit = evaluatePlanV2(plan);
  const dateStr = new Date().toISOString().split('T')[0];

  const genres = resolveItems(ALL_GENRES, plan.selectedGenreIds);
  const primaryGenre = ALL_GENRES.find((g) => g.id === plan.primaryGenreId) ?? genres[0];

  const settings = resolveItems(SETTING_OPTIONS, plan.selectedSettingIds);
  const narratives = resolveItems(NARRATIVE_OPTIONS, plan.selectedNarrativeIds);
  const cameras = resolveItems(CAMERA_OPTIONS, plan.selectedCameraIds);
  const controls = resolveItems(CONTROL_OPTIONS, plan.selectedControlIds);

  const coreMechs = resolveItems(CORE_MECHANICS, plan.selectedCoreMechanicIds);
  const combatMechs = resolveItems(COMBAT_MECHANICS, plan.selectedCombatMechanicIds);
  const progressions = resolveItems(PROGRESSION_SYSTEMS, plan.selectedProgressionIds);
  const metaSystems = resolveItems(META_RETENTION_SYSTEMS, plan.selectedMetaSystemIds);
  const worldStructures = resolveItems(WORLD_STRUCTURES, plan.selectedWorldStructureIds);
  const aiEnemies = resolveItems(AI_ENEMY_SYSTEMS, plan.selectedAiEnemyIds);
  const socialModes = resolveItems(SOCIAL_MODES, plan.selectedSocialModeIds);

  const currencies = resolveItems(CURRENCY_OPTIONS, plan.selectedCurrencyTypes);
  const loots = resolveItems(LOOT_OPTIONS, plan.selectedLootSystemIds);
  const monetizations = resolveItems(MONETIZATION_OPTIONS, plan.selectedMonetizationIds);

  const artStyles = resolveItems(ART_STYLE_OPTIONS, plan.selectedArtStyleIds);
  const audios = resolveItems(AUDIO_OPTIONS, plan.selectedAudioIds);
  const uiRules = resolveItems(UI_UX_RULES, plan.selectedUiUxRuleIds);
  const juices = resolveItems(JUICE_FEATURES, plan.selectedJuiceIds);

  const techStack =
    TECH_STACK_OPTIONS.find((t) => t.id === plan.targetTechStackId) ?? TECH_STACK_OPTIONS[0];
  const techFeatures = resolveItems(TECH_ARCHITECTURE_FEATURES, plan.selectedTechFeatureIds);

  const difficultyMap: Record<GamePlanStateV2['difficultyProfile'], string> = {
    cozy_relaxed: 'Расслабляющий / Cozy (+8% роста характеристик врагов за этап, щедрые ресурсы)',
    adaptive_flow: 'Адаптивный Поток / Flow (+13% роста за этап, плавный баланс фана и тактики)',
    tactical_midcore: 'Тактический Мидкор (+18% роста за этап, требует грамотных синергий отряда/билда)',
    hardcore_roguelike: 'Хардкорный Рогалик (+24% роста за этап, высокая цена ошибки и эпичные боссы)',
  };

  const dimensionMap: Record<GamePlanStateV2['dimensionMode'], string> = {
    '2d': '2D Графика высокой чёткости (Canvas / Спрайты / Векторные карточки)',
    '2.5d_isometric': '2.5D Изометрия / Псевдо-3D с глубиной, высотой и тенями',
    '3d_lowpoly': '3D Low-Poly / Стилизованное 3D (WebGL / Three.js)',
    '3d_stylized': 'Стилизованное 3D с шейдерами свечения и частицами',
    text_ui_cards: 'Тактический карточный / интерфейсный формат (UI + Иллюстрации + Анимации)',
  };

  const genresListMd = [
    ...genres.map(
      (g) =>
        `- ${g.id === primaryGenre?.id ? '⭐ **[ЯДРО / PRIMARY]** ' : '🔹 **[ГИБРИД-СЛОЙ]** '}**${g.title}** *(${g.category})* — ${g.desc}`
    ),
    ...plan.customGenres
      .filter((c) => c.trim())
      .map((c) => `- ✨ **[АВТОРСКИЙ ЖАНР]** **${c.trim()}**`),
  ].join('\n');

  return `# GAME_PLAN.md — Мастер-спецификация мобильной игры «${plan.projectName}»

> **Собрано в конструкторе:** GameDev Agent Studio v2.0 PRO (Мульти-жанровый модульный планировщик на базе \`gamestudio-subagents\` + \`codex-gamestudio-skill\` + \`BMAD Game Dev Studio\`)
> **Дата:** ${dateStr}
> **Масштаб проекта:** ${audit.complexityLabel} (Выбрано модулей и систем: **${audit.totalSelectedFeatures}**)
> **Оценка целостности (Agent Quality Gate):** **${audit.overall}/100** (Синергия жанров: ${audit.genreSynergyScore} | Глубина систем: ${audit.depthScore} | Mobile UX: ${audit.mobileUxScore} | Архитектура: ${audit.architectureScore})

---

## 1. Паспорт игры и концепция (Vision & Pitch)

- **Название проекта:** \`${plan.projectName}\`
- **Слоган (Tagline):** ${plan.tagline}
- **Описание сути игры (Elevator Pitch):**
  ${plan.elevatorPitch || 'Уникальный мобильный гибрид на стыке выбранных жанров с глубокой прогрессией и отзывчивым управлением.'}
- **Референсы и ориентиры по духу (без копирования чужого IP):** ${plan.inspirationGames || 'Оригинальный концепт'}

---

## 2. Мульти-жанровая формула (Multi-Genre Blender)

### Выбранная комбинация жанров (${genres.length + plan.customGenres.length}):
${genresListMd || '- Свободный гибридный жанр'}

### Как жанры работают вместе (Формула синтеза):
${plan.genreBlendFormulaNote || 'Ведущий жанр задаёт базовый экран и ежесекундные действия игрока, а дополнительные жанры обеспечивают тактическую глубину, экономику базы и долгосрочную прокачку.'}

---

## 3. Сеттинг, Мир и Подача истории

### Выбранные сеттинги и атмосфера мира:
${formatBulletSection(settings, plan.customSettings)}

### Нарративная подача и структура лора:
${formatBulletSection(narratives)}

---

## 4. Измерение, Камера, Экран и Мобильное управление

- **Формат графики и измерения:** ${dimensionMap[plan.dimensionMode]}
- **Ориентация экрана на смартфоне:** \`${plan.orientation === 'portrait' ? 'Portrait (Вертикальная 9:16 — игра одной рукой)' : plan.orientation === 'landscape' ? 'Landscape (Горизонтальная 16:9)' : 'Универсальная адаптивная (Portrait + Landscape)'}\`
- **Целевая длительность активной сессии:** **~${plan.sessionLengthMin} мин.** (плюс возможность быстрых заходов за офлайн-добычей)

### Выбранная работа камеры и компоновка экрана:
${formatBulletSection(cameras)}

### Схемы управления под сенсорный экран:
${formatBulletSection(controls, plan.customControls)}

---

## 5. Матрица геймплейных механик, Боёвки и Прогрессии

### 5.1. Механики ядра (Core Gameplay Systems):
${formatBulletSection(coreMechs, plan.customMechanics)}

### 5.2. Боевая система, стихии и взаимодействия (Combat & Synergies):
${formatBulletSection(combatMechs)}

### 5.3. Система прокачки и развития (RPG & Base Progression):
${formatBulletSection(progressions)}

### 5.4. Мета-игра и долгосрочное удержание (Meta & Endgame):
${formatBulletSection(metaSystems)}

### 5.5. Структура мира, карт и уровней (World & Stage Flow):
${formatBulletSection(worldStructures)}

### 5.6. ИИ врагов, Элитники и Боссы (Enemy & Boss Design):
${formatBulletSection(aiEnemies)}

### 5.7. Игровые режимы и статистика (Modes & Analytics):
${formatBulletSection(socialModes)}

---

## 6. Экономика, Ресурсы, Лут и Баланс

- **Профиль математического баланса:** ${difficultyMap[plan.difficultyProfile]}
- **Стартовый объём контента кампании (глав / волн / стадий до 1-го финала):** \`${plan.startingContentScale}\` (+ бесконечный режим / престиж)

### Валюты и ресурсы (\`Source -> Sink\`):
${formatBulletSection(currencies, plan.customEconomyItems)}

### Система лута, наград и экипировки:
${formatBulletSection(loots)}

### Модель монетизации и внутриигрового магазина:
${formatBulletSection(monetizations)}

---

## 7. Визуальный стиль, Аудио, UI/UX и «Джус» (Game Feel)

- **Цветовая палитра и акценты:** ${plan.colorPaletteNote}

### Визуальное направление (Art Style):
${formatBulletSection(artStyles, plan.customVisualAudioItems)}

### Звуковой движок и тактильная отдача (Audio & Haptics):
${formatBulletSection(audios)}

### Стандарты мобильного интерфейса (Mobile UI/UX Quality Gate):
${formatBulletSection(uiRules)}

### Эффекты отклика и полировки (Game Juice Checklist):
${formatBulletSection(juices)}

---

## 8. Техническая архитектура и сборка готового Android APK

- **Целевой стек реализации:** **${techStack.title}**
  *(${techStack.desc})*
- **Целевой фреймрейт:** **${plan.targetFps} FPS**

### Обязательные системные и архитектурные модули:
${formatBulletSection(techFeatures)}

### Модульная структура проекта при генерации кода игры:
1. \`src/game/data/\` — все справочники героев, юнитов, предметов, рецептов слияния, врагов, боссов, зданий базы и формул баланса.
2. \`src/game/engine/\` — игровое ядро (цикл симуляции, расчёт синергий, боёвка, ИИ врагов, генерация волн/карт, расчёт офлайн-дохода).
3. \`src/game/save/\` — надёжный менеджер сохранений (\`localStorage\` с версионированием, автосейвом при сворачивании на Android и экспортом/импортом JSON).
4. \`src/game/audio/\` — встроенный генератор звуковых эффектов, комбо-питча и вибрации без внешних платных файлов.
5. \`src/game/ui/\` — полноценный многовкладочный мобильный интерфейс (Игровой экран / Поле боя, Управление Отрядом/Сеткой/Экипировкой, База/Древо Прокачки, Кодекс/Статистика DPS, Настройки).
6. \`android/\` + \`.github/workflows/\` — конфигурация Capacitor и автосборка установочного **\`.apk\`** файла через GitHub Actions + живое превью (\`0.0.0.0\`).

---

## 9. Прямое техническое задание для ИИ-разработчика (Build Prompt)

> **Инструкция для реализации:**
> Создай полноценную, глубокую и полностью играбельную мобильную игру **«${plan.projectName}»**, объединяющую **ВСЕ выбранные выше жанры и модули** из этого документа \`GAME_PLAN.md\`.
>
> **Строгие правила при разработке:**
> 1. Никаких «заглушек» вместо геймплея: каждый выбранный блок (основной бой, выбранные механики сетки/слияния/перков, прокачка героев/базы, расчёт офлайн-дохода, боссы, звук и сохранения) должен реально работать и влиять на игру.
> 2. Полностью русскоязычный, отзывчивый и удобный мобильный интерфейс (крупные кнопки \`>= 48dp\`, учёт \`safe-area\`, сворачиваемые подсказки характеристик и синергий).
> 3. Запусти живое веб-превью игры И собери готовый установочный Android **\`.apk\`** файл в релиз репозитория.
>
> **Особые указания автора проекта:**
> ${plan.extraInstructionsForBuilder || 'Реализовать все выбранные системы цельно, чтобы переходы между боем, тактической настройкой и мета-прокачкой ощущались как единая увлекательная игра.'}
`;
}

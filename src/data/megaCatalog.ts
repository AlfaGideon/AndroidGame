import type { CatalogItem, GamePlanStateV2, GenreItem } from '../types';

export const GENRE_CATEGORIES = [
  'Все категории',
  'RPG и Прокачка',
  'Стратегии и Тактика',
  'Idle / Магнаты / Симуляторы',
  'Экшен и Шутеры',
  'Рогалики и Карточные',
  'Головоломки и Merge',
  'Приключения и Выживание',
  'Спорт, Гонки и Аркады',
];

export const ALL_GENRES: GenreItem[] = [
  // RPG & Progression
  {
    id: 'idle_rpg',
    title: 'Idle / AFK RPG',
    category: 'RPG и Прокачка',
    desc: 'Герои сражаются и фармят ресурсы даже офлайн, а игрок управляет прокачкой, экипировкой, формацией и боссами.',
    marketNote2026: 'Сверхвысокое долгосрочное удержание (D30+), отлично сочетается со стратегией и гачей/коллекцией.',
    synergyHints: ['strategy_rts_lite', 'auto_battler', 'gacha_collector', 'merge_evolution'],
    complexity: 2,
    popularityScore: 9,
  },
  {
    id: 'action_rpg',
    title: 'Action RPG / Hack & Slash',
    category: 'RPG и Прокачка',
    desc: 'Динамичные бои в реальном времени, уклонения, скиллы с кулдаунами, лут разной редкости и билды характеристик.',
    marketNote2026: 'Ядро мидкор-аудитории: игроки обожают ощущать импакт оружия и выпадение легендарного шмота.',
    synergyHints: ['roguelike_action', 'dungeon_crawler', 'survival_crafting'],
    complexity: 2,
    popularityScore: 9,
  },
  {
    id: 'tactical_turn_rpg',
    title: 'Пошаговая тактическая RPG (Turn-Based Tactics)',
    category: 'RPG и Прокачка',
    desc: 'Бои по клеткам/гексам или фазам хода, позиционирование отряда, комбинации стихий и уязвимостей.',
    marketNote2026: 'Идеальна для мобильных экранов — не требует реакции в миллисекунду, глубокая тактика одной рукой.',
    synergyHints: ['deckbuilder_roguelike', 'strategy_4x_lite', 'dungeon_crawler'],
    complexity: 2,
    popularityScore: 8,
  },
  {
    id: 'dungeon_crawler',
    title: 'Dungeon Crawler (Исследование подземелий)',
    category: 'RPG и Прокачка',
    desc: 'Спуск по этажам подземелий, ловушки, тайные комнаты, сундуки, элитные стражи и риск потери добычи.',
    marketNote2026: 'Отлично работает сессиями по 3–5 минут («ещё один этаж!»).',
    synergyHints: ['roguelike_action', 'backpack_inventory', 'action_rpg'],
    complexity: 2,
    popularityScore: 8,
  },
  {
    id: 'monster_tamer_collector',
    title: 'Коллекционирование существ / Героев (Squad & Pet Collector)',
    category: 'RPG и Прокачка',
    desc: 'Поимка, выведение, эволюция и сбор команды уникальных существ или героев с синергиями стихий.',
    marketNote2026: 'Мощнейший драйвер коллекционирования и мета-прогрессии.',
    synergyHints: ['idle_rpg', 'tactical_turn_rpg', 'merge_evolution'],
    complexity: 2,
    popularityScore: 9,
  },
  {
    id: 'text_choice_rpg',
    title: 'Нарративная / Текстово-карточная RPG (Reigns / DnD style)',
    category: 'RPG и Прокачка',
    desc: 'Выборы с последствиями, проверки характеристик (броски кубика D20), баланс фракций и ветвящиеся события.',
    marketNote2026: 'Низкая стоимость графики при огромной глубине историй и реиграбельности.',
    synergyHints: ['deckbuilder_roguelike', 'survival_crafting', 'strategy_kingdom'],
    complexity: 1,
    popularityScore: 7,
  },

  // Strategy & Tactics
  {
    id: 'tower_defense',
    title: 'Tower Defense (Оборона башен / бастиона)',
    category: 'Стратегии и Тактика',
    desc: 'Строительство и улучшение защитных турелей/стражей, контроль маршрутов врагов и комбинации аур.',
    marketNote2026: 'Переживает второе рождение на мобилках в гибридах с Roguelike, Idle и Merge (Lucky Defense, The Tower).',
    synergyHints: ['idle_rpg', 'merge_evolution', 'roguelike_action', 'base_builder'],
    complexity: 2,
    popularityScore: 9,
  },
  {
    id: 'auto_battler',
    title: 'Auto-Battler / Auto-Chess (Авто-баттлер отрядов)',
    category: 'Стратегии и Тактика',
    desc: 'Тактическая расстановка бойцов и экипировки до боя, слияние в 2★/3★ фигуры и зрелищное авто-сражение.',
    marketNote2026: 'Топовый формат для смартфонов: минимум суеты пальцами в бою, максимум стратегического ума.',
    synergyHints: ['backpack_inventory', 'idle_rpg', 'deckbuilder_roguelike'],
    complexity: 2,
    popularityScore: 9,
  },
  {
    id: 'strategy_rts_lite',
    title: 'Карманная RTS / Захват точек и баз (Tactical Conquest)',
    category: 'Стратегии и Тактика',
    desc: 'Переброска войск между узлами/базами в реальном времени, захват территорий, контроль ресурсов карты.',
    marketNote2026: 'Динамичные раунды по 2–4 минуты отлично заходят любителям быстрой стратегии.',
    synergyHints: ['tower_defense', 'base_builder', 'idle_rpg'],
    complexity: 2,
    popularityScore: 8,
  },
  {
    id: 'strategy_kingdom',
    title: 'Управление королевством / Цивилизацией (4X-Lite & Colony)',
    category: 'Стратегии и Тактика',
    desc: 'Развитие поселения, исследования технологий, дипломатия, экспедиции на глобальной карте и оборона стен.',
    marketNote2026: 'Жанр №1 по кассе на мобилках ($20B+), если облегчить вход и убрать перегруз таймерами.',
    synergyHints: ['base_builder', 'idle_tycoon', 'tower_defense', 'text_choice_rpg'],
    complexity: 3,
    popularityScore: 10,
  },
  {
    id: 'base_builder',
    title: 'Строительство и оборона базы (Base Builder & Siege)',
    category: 'Стратегии и Тактика',
    desc: 'Планировка зданий, стен, добывающих шахт и казарм с защитой от набегов или штурмом чужих укреплений.',
    marketNote2026: 'Даёт сильное чувство собственности («моя база — моя крепость»).',
    synergyHints: ['tower_defense', 'survival_crafting', 'idle_tycoon'],
    complexity: 2,
    popularityScore: 9,
  },

  // Idle / Tycoon / Simulation
  {
    id: 'idle_clicker_incremental',
    title: 'Idle / Incremental (Экспоненциальный инкрементал с престижем)',
    category: 'Idle / Магнаты / Симуляторы',
    desc: 'Автоматизация цепочек производства, множители, перерождение (Prestige/Ascension) с открытием новых слоёв механик.',
    marketNote2026: 'Неубиваемая классика мобильного удержания; шикарно работает как экономический фундамент любой RPG/Стратегии.',
    synergyHints: ['idle_rpg', 'idle_tycoon', 'tower_defense'],
    complexity: 1,
    popularityScore: 8,
  },
  {
    id: 'idle_tycoon',
    title: 'Экономический магнат (Idle / Hybrid Tycoon)',
    category: 'Idle / Магнаты / Симуляторы',
    desc: 'Управление фабрикой, таверной, кузницей, космической станцией или гильдией: персонал, логистика, клиенты и апгрейды.',
    marketNote2026: 'Симуляторы — №1 по общему числу наигранных часов на смартфонах.',
    synergyHints: ['merge_evolution', 'action_rpg', 'cozy_life_sim'],
    complexity: 2,
    popularityScore: 9,
  },
  {
    id: 'cozy_life_sim',
    title: 'Уютный симулятор / Ферма / Мастерская (Cozy Sim & Crafting)',
    category: 'Idle / Магнаты / Симуляторы',
    desc: 'Выращивание ресурсов, крафт предметов по заказам, декор комнаты/острова и добрые персонажи без стресса.',
    marketNote2026: 'Огромная платёжеспособная и лояльная аудитория, низкий отток игроков.',
    synergyHints: ['merge_evolution', 'idle_tycoon', 'monster_tamer_collector'],
    complexity: 2,
    popularityScore: 8,
  },
  {
    id: 'god_sandbox_sim',
    title: 'Песочница / Симулятор бога и физики (Sandbox & World Sim)',
    category: 'Idle / Магнаты / Симуляторы',
    desc: 'Эксперименты с миром, клеточными автоматами, физикой разрушений, экосистемой или эволюцией поселений.',
    marketNote2026: 'Высокая виральность в соцсетях благодаря необычным ситуациям.',
    synergyHints: ['strategy_kingdom', 'physics_destruction'],
    complexity: 3,
    popularityScore: 8,
  },

  // Roguelikes & Card / Inventory
  {
    id: 'roguelike_survivor',
    title: 'Bullet Heaven / Arena Survivor (Экшен-рогалик одной рукой)',
    category: 'Рогалики и Карточные',
    desc: 'Герой маневрирует среди сотен врагов, авто-оружие эволюционирует каждые 20–30 секунд в безумные синергии.',
    marketNote2026: 'Эталон быстрого дофамина на мобилках при длительности забега 3–5 минут.',
    synergyHints: ['action_rpg', 'tower_defense', 'backpack_inventory'],
    complexity: 2,
    popularityScore: 9,
  },
  {
    id: 'backpack_inventory',
    title: 'Backpack / Grid Inventory Battler (Тактический рюкзак)',
    category: 'Рогалики и Карточные',
    desc: 'Укладка фигур оружия, брони и реликвий в сетку инвентаря: соседние клетки усиливают друг друга.',
    marketNote2026: 'Главный прорыв Hybrid-Casual 2025–2026 (Backpack Brawl, Bag Fight).',
    synergyHints: ['auto_battler', 'merge_evolution', 'dungeon_crawler'],
    complexity: 2,
    popularityScore: 10,
  },
  {
    id: 'deckbuilder_roguelike',
    title: 'Карточный рогалик (Roguelike Deckbuilder)',
    category: 'Рогалики и Карточные',
    desc: 'Сборка колоды карт навыков, артефакты-реликвии, карта развилок с элитниками, кострами и боссами актов.',
    marketNote2026: 'Бесконечная глубина комбинаций при идеальном управлении свайпами одной рукой.',
    synergyHints: ['tactical_turn_rpg', 'dungeon_crawler', 'dice_luck_roguelike'],
    complexity: 2,
    popularityScore: 8,
  },
  {
    id: 'dice_luck_roguelike',
    title: 'Кубиковый / Слот-синергийный рогалик (Dice & Luck Builder)',
    category: 'Рогалики и Карточные',
    desc: 'Кастомизация граней кубиков или барабана символов, перебросы и взрывные комбо-множители (Balatro / Slice & Dice вайб).',
    marketNote2026: 'Взрывной инди-тренд: азарт без казино за счёт умного построения матожидания и реликвий.',
    synergyHints: ['deckbuilder_roguelike', 'tactical_turn_rpg', 'idle_rpg'],
    complexity: 2,
    popularityScore: 9,
  },

  // Action & Shooters
  {
    id: 'roguelike_action',
    title: 'Аркадный экшен-шутер с укрытиями / комнатами (Archero-like)',
    category: 'Экшен и Шутеры',
    desc: 'Зачистка коротких комнат: двигайся для уворота, остановись для точного залпа, выбирай перки после комнаты.',
    marketNote2026: 'Проверенная формула мобильного экшена с понятным ритмом.',
    synergyHints: ['action_rpg', 'dungeon_crawler'],
    complexity: 2,
    popularityScore: 8,
  },
  {
    id: 'topdown_twin_shooter',
    title: 'Top-Down Тактический Шутер / Меха-экшен',
    category: 'Экшен и Шутеры',
    desc: 'Вид сверху/изометрия, модульное оружие (лазеры, дробовики, ракеты), разрушаемые объекты и спецоперации.',
    marketNote2026: 'Стабильный мидкор-сегмент с отличным ощущением стрельбы.',
    synergyHints: ['survival_crafting', 'roguelike_survivor', 'action_rpg'],
    complexity: 2,
    popularityScore: 8,
  },
  {
    id: 'platformer_metroidvania',
    title: '2D Экшен-Платформер / Карманная Метроидвания',
    category: 'Экшен и Шутеры',
    desc: 'Прыжки, рывки (Dash), секретные зоны, открытие новых способностей передвижения и битвы с боссами.',
    marketNote2026: 'Любим кор-игроками; на тачскрине требует отзывчивого буфера прыжка (Coyote Time).',
    synergyHints: ['action_rpg', 'dungeon_crawler'],
    complexity: 2,
    popularityScore: 7,
  },

  // Puzzles & Merge
  {
    id: 'merge_evolution',
    title: 'Merge-2 / Слияние и эволюция предметов',
    category: 'Головоломки и Merge',
    desc: 'Соединение одинаковых предметов/юнитов на сетке для получения высокоуровневых форм, выполнения заказов или усиления армии.',
    marketNote2026: 'Рост почти x2 по выручке ($1.91B за полгода); идеальный «клей» для гибрида со стратегией или RPG.',
    synergyHints: ['idle_tycoon', 'tower_defense', 'backpack_inventory', 'cozy_life_sim'],
    complexity: 1,
    popularityScore: 10,
  },
  {
    id: 'block_spatial_puzzle',
    title: 'Пространственный блочный пазл (Block Blast / Grid Fit)',
    category: 'Головоломки и Merge',
    desc: 'Размещение геометрических фигур на поле для сжигания линий, зарядки способностей героев или добычи ресурсов.',
    marketNote2026: 'Лидер по скачиваниям и времени в игре среди всех головоломок.',
    synergyHints: ['action_rpg', 'backpack_inventory', 'sort_cascade_puzzle'],
    complexity: 1,
    popularityScore: 10,
  },
  {
    id: 'sort_cascade_puzzle',
    title: 'Каскадная сортировка и разбор (Sort / Jam / Unscrew)',
    category: 'Головоломки и Merge',
    desc: 'Умная перестановка стопок цветов, гексов или деталей с цепными авто-слияниями и расчисткой поля.',
    marketNote2026: '+229% роста в 2026 году благодаря ASMR-эффекту наведения порядка.',
    synergyHints: ['cozy_life_sim', 'idle_tycoon'],
    complexity: 1,
    popularityScore: 10,
  },
  {
    id: 'match_rpg_combat',
    title: 'Тактический Match / Link-пазл с боевой RPG-системой',
    category: 'Головоломки и Merge',
    desc: 'Соединение цепочек одноцветных рун/камней пальцем заряжает ману героев и наносит комбо-удары монстрам.',
    marketNote2026: 'Гораздо свежее обычного Match-3 за счёт RPG-боссов, классов и экипировки.',
    synergyHints: ['monster_tamer_collector', 'idle_rpg', 'dungeon_crawler'],
    complexity: 2,
    popularityScore: 8,
  },
  {
    id: 'logic_detective_escape',
    title: 'Логический квест / Хакерский или Детективный пазл',
    category: 'Головоломки и Merge',
    desc: 'Взлом узлов, дедукция, поиск улик, механизмы-шкатулки (The Room / Cyberpunk Hacking style).',
    marketNote2026: 'Высокая вовлечённость и отличные оценки в сторах за интеллектуальный челлендж.',
    synergyHints: ['text_choice_rpg', 'adventure_exploration'],
    complexity: 2,
    popularityScore: 7,
  },

  // Survival & Adventure
  {
    id: 'survival_crafting',
    title: 'Выживание, добыча и крафт (Pocket Survival & Forager)',
    category: 'Приключения и Выживание',
    desc: 'Сбор дерева/руды, верстаки, расширение безопасной зоны, смена дня и ночи с отражением ночных волн.',
    marketNote2026: 'Топовый гибрид: днём уютный фарм и стройка (Idle Arcade), ночью — напряжённая оборона.',
    synergyHints: ['base_builder', 'tower_defense', 'action_rpg', 'idle_tycoon'],
    complexity: 2,
    popularityScore: 9,
  },
  {
    id: 'adventure_exploration',
    title: 'Исследование островов / Открытых биомов (Exploration)',
    category: 'Приключения и Выживание',
    desc: 'Открытие тумана войны, поиск древних алтарей, починка мостов/кораблей и открытие новых земель.',
    marketNote2026: 'Удовлетворяет мотивацию Исследователя (Explorer по Бартлу).',
    synergyHints: ['survival_crafting', 'cozy_life_sim', 'monster_tamer_collector'],
    complexity: 2,
    popularityScore: 8,
  },

  // Arcade, Physics, Racing, Sports
  {
    id: 'physics_destruction',
    title: 'Физическая аркада / Рикошеты / Разрушения (Slingshot & Bounce)',
    category: 'Спорт, Гонки и Аркады',
    desc: 'Запуск снарядов/героев с расчётом угла отскоков (PunBall / Peglin / Angry-физика) и каскадным уроном.',
    marketNote2026: 'Невероятно залипательный геймплей в гибриде с рогалик-перками (Peglin / PunBall).',
    synergyHints: ['roguelike_action', 'dice_luck_roguelike', 'tower_defense'],
    complexity: 2,
    popularityScore: 9,
  },
  {
    id: 'arcade_racing_vehicular',
    title: 'Боевые машины / Конструктор транспорта и заездов',
    category: 'Спорт, Гонки и Аркады',
    desc: 'Сборка боевой машины/поезда/корабля из модулей (пушки, колёса, реакторы) и прорыв через трассу с врагами.',
    marketNote2026: 'Отлично сочетается с конструктором сетки и физикой (Earn to Die / CATS вайб).',
    synergyHints: ['backpack_inventory', 'tower_defense', 'physics_destruction'],
    complexity: 2,
    popularityScore: 8,
  },
  {
    id: 'rhythm_reflex_arcade',
    title: 'Ритм / Тайминг-экшен и Парирования',
    category: 'Спорт, Гонки и Аркады',
    desc: 'Удары, блоки и комбо в такт пульсу музыки или точным тайминг-окнам вражеских атак.',
    marketNote2026: 'Даёт яркое чувство мастерства при минималистичном управлении.',
    synergyHints: ['action_rpg', 'roguelike_action'],
    complexity: 2,
    popularityScore: 7,
  },
];

// ==================== 2. SETTINGS, WORLDS & NARRATIVE ====================
export const SETTING_OPTIONS: CatalogItem[] = [
  { id: 'dark_fantasy', title: 'Тёмное фэнтези и руины древних', desc: 'Подземелья, некромантия, проклятые реликвии, костры и готика', category: 'Фэнтези' },
  { id: 'high_magic_fantasy', title: 'Яркое героическое фэнтези и магия стихий', desc: 'Магические академии, парящие острова, драконы, руны и гильдии', category: 'Фэнтези' },
  { id: 'cyberpunk_neon', title: 'Киберпанк / Неоновая сеть / ИИ-синдикаты', desc: 'Импланты, дроны, взлом протоколов, мегаполис будущего', category: 'Sci-Fi' },
  { id: 'space_scifi_colony', title: 'Космос, экзопланеты и звёздный флот', desc: 'Орбитальные станции, ксено-рои, лазерные турели, добыча кристаллов', category: 'Sci-Fi' },
  { id: 'post_apoc_survival', title: 'Постапокалипсис / Выживание последнего бастиона', desc: 'Пустоши, бронепоезда, мутанты, дефицит энергии и укрепление убежища', category: 'Постапок' },
  { id: 'steampunk_clockwork', title: 'Стимпанк и алхимические механизмы', desc: 'Шестерёнки, паровые автоматоны, дирижабли и медные пушки', category: 'Стимпанк' },
  { id: 'mythology_slavic_norse', title: 'Мифология (Славянская / Скандинавская / Античная)', desc: 'Древние боги, обереги, руны, духи леса и мифические чудовища', category: 'Мифология' },
  { id: 'cozy_guild_tavern', title: 'Уютная фэнтези-мастерская / Таверна героев', desc: 'Тёплый свет очага, кузница, зелья и забавные приключенцы', category: 'Уютный' },
  { id: 'eastern_martial_wuxia', title: 'Восточное фэнтези / Самураи / Культивация духа', desc: 'Техники меча, духовные сферы, демоны они и цветущая сакура', category: 'Восток' },
  { id: 'abstract_minimal_geo', title: 'Стильный геометрический минимализм / Чистая энергия', desc: 'Читаемые формы, контрастные ядра, световые импульсы без лишнего лора', category: 'Абстракция' },
  { id: 'humor_goblin_chaos', title: 'Ироничный юмор / Безумные гоблины и изобретения', desc: 'Самодельные катапульты, смешные описания предметов и весёлый хаос', category: 'Юмор' },
];

export const NARRATIVE_OPTIONS: CatalogItem[] = [
  { id: 'instant_gameplay_no_text', title: 'Ноль воды: сразу в геймплей (Лор через иконки и боссов)', desc: 'Никаких длинных диалогов — мир раскрывается через названия предметов, врагов и биомов', category: 'Подача' },
  { id: 'roguelike_event_cards', title: 'Случайные текстовые события с выбором (Риск / Награда)', desc: 'Между боями встречаются алтари, странники и торговцы с 2–3 вариантами решения', category: 'Подача' },
  { id: 'camp_npc_hub', title: 'Лагерь / Хаб с колоритными NPC-мастерами', desc: 'Кузнец, Алхимик и Хранитель в базе комментируют успехи и открывают функции', category: 'Подача' },
  { id: 'codex_lore_collection', title: 'Бестиарий и Энциклопедия артефактов', desc: 'За открытие новых врагов и вещей игрок получает заметки лора и кристаллы', category: 'Подача' },
  { id: 'chapter_comic_panels', title: 'Короткие иллюстрированные заставки глав', desc: 'Лаконичный мотив цели при переходе в новый биом / акт', category: 'Подача' },
];

// ==================== 3. CAMERA & CONTROLS ====================
export const CAMERA_OPTIONS: CatalogItem[] = [
  { id: 'fixed_single_screen', title: 'Фиксированный единый экран арены / доски', desc: 'Вся тактическая картина видна сразу без скролла камеры', category: 'Камера' },
  { id: 'top_down_follow', title: 'Вид сверху с плавным следованием за героем (Top-Down)', desc: 'Классика Action-RPG, Survivor и исследования локаций', category: 'Камера' },
  { id: 'isometric_tactical', title: 'Изометрическая / 2.5D проекция с объёмом', desc: 'Отлично подходит для баз, стратегий, подземелий и тактики', category: 'Камера' },
  { id: 'split_dual_zone', title: 'Двухзонный портретный экран (Сверху бой/мир, снизу сетка/пульт)', desc: 'Золотой стандарт мобильных гибридов: сверху экшен, снизу под пальцем — рюкзак/пазл/карты', category: 'Камера' },
  { id: 'side_view_battle', title: 'Вид сбоку (Стенка на стенку / Штурм бастиона / Поезд)', desc: 'Отряды, башни или боевая машина движутся слева направо', category: 'Камера' },
];

export const CONTROL_OPTIONS: CatalogItem[] = [
  { id: 'one_tap_decision', title: 'Тапы по крупным кнопкам и карточкам (One-Tap Tactical)', desc: 'Идеально для игры одной рукой в метро без усталости', category: 'Управление' },
  { id: 'drag_drop_grid', title: 'Перетаскивание и слияние предметов пальцем (Drag & Drop)', desc: 'Тактильная раскладка фигур по сетке, картам или слотам башен', category: 'Управление' },
  { id: 'floating_thumb_joystick', title: 'Плавающий виртуальный джойстик в любой точке экрана', desc: 'Появляется прямо под большим пальцем для плавного манёвра героя', category: 'Управление' },
  { id: 'swipe_aim_slingshot', title: 'Оттягивание и прицеливание с линией рикошета (Slingshot / Swipe)', desc: 'Наглядная траектория броска, рывка или выстрела', category: 'Управление' },
  { id: 'auto_combat_manual_ult', title: 'Авто-бой + ручное прожимание ультимейтов и тактики', desc: 'Герои бьются сами, а игрок вовремя активирует решающие способности', category: 'Управление' },
  { id: 'speed_pause_toggles', title: 'Управление временем: Пауза-тактика + Ускорение x1 / x2 / x3', desc: 'Must-have для Idle, RPG и Стратегий — экономит время игрока', category: 'Управление' },
];

// ==================== 4. DEEP GAMEPLAY MECHANICS MATRIX ====================
export const CORE_MECHANICS: CatalogItem[] = [
  { id: 'grid_synergy_placement', title: 'Сетка инвентаря / базы с бонусами соседства (Adjacency Synergies)', desc: 'Предметы или здания усиливают соседей по горизонтали/диагонали', category: 'Ядро' },
  { id: 'merge_tier_upgrade', title: 'Система слияния (Merge Tier 1 → Tier 5+)', desc: 'Два одинаковых предмета/юнита объединяются в более мощную форму', category: 'Ядро' },
  { id: 'roguelike_draft_3', title: 'Выбор 1 из 3 перков/карт при повышении уровня с рероллом', desc: 'Каждый забег складывается в уникальную комбинацию навыков', category: 'Ядро' },
  { id: 'idle_offline_production', title: 'Фоновая и офлайн-добыча ресурсов (Idle Generator)', desc: 'Шахты/отряды копят золото и опыт, пока приложение закрыто (с отчётом при входе)', category: 'Ядро' },
  { id: 'resource_gathering_nodes', title: 'Добыча ресурсов и расчистка территории', desc: 'Рубка, шахты, разбор завалов и открытие новых функциональных построек', category: 'Ядро' },
  { id: 'crafting_recipes', title: 'Крафт и эволюция рецептов (Оружие A + Руна B = Эволюция AB)', desc: 'Секретные и открытые комбинации двух прокачанных предметов в супер-форму', category: 'Ядро' },
  { id: 'deck_hand_cycling', title: 'Колода тактических карт и мана/энергия на ход', desc: 'Ротация руки карт, сброс, добор и комбо-розыгрыши за ход', category: 'Ядро' },
  { id: 'line_cluster_clear', title: 'Сбор линий / цветовых кластеров для зарядки действий', desc: 'Пазл-поле напрямую питает атаки, щиты и экономику героя', category: 'Ядро' },
  { id: 'squad_formation_roles', title: 'Отряд героев с ролями (Танк, ДД, Поддержка, Контроль)', desc: 'Первая и задняя линия отряда, агро-механика и командные связки', category: 'Ядро' },
  { id: 'dice_symbol_spinning', title: 'Бросок кастомных кубиков / тактического рунного колеса', desc: 'Управление вероятностями, модификаторы удачи и мультипликаторы', category: 'Ядро' },
];

export const COMBAT_MECHANICS: CatalogItem[] = [
  { id: 'elemental_reactions', title: 'Стихийные реакции (Огонь + Лёд / Молния + Вода / Яд)', desc: 'Комбинация двух статусов на враге вызывает взрывной дополнительный эффект', category: 'Боёвка' },
  { id: 'auto_projectiles_homing', title: 'Физические снаряды, рикошеты, цепные молнии и орбиты', desc: 'Визуально читаемые пули, бумеранги и вращающиеся вокруг героя клинки', category: 'Боёвка' },
  { id: 'status_effects_stack', title: 'Стекающиеся эффекты: Ожог, Заморозка, Кровотечение, Оглушение, Раскол брони', desc: 'Позволяет строить специализированные билды через периодический урон (DoT) или контроль', category: 'Боёвка' },
  { id: 'shields_parry_barrier', title: 'Энергетические щиты, блок, уклонение и возврат урона (Thorns)', desc: 'Защитные архетипы и танкование урона с контратакой', category: 'Боёвка' },
  { id: 'crit_combo_escalation', title: 'Шкала Комбо / Ярости и критические овердрайв-удары', desc: 'Непрерывная серия попаданий разгоняет скорость атаки и множитель урона', category: 'Боёвка' },
  { id: 'summons_drones_turrets', title: 'Призыв дронов, турелей, скелетов и боевых питомцев', desc: 'Архетип призывателя: миньоны отвлекают врагов и наносят урон', category: 'Боёвка' },
  { id: 'telegraphed_boss_aoe', title: 'Телеграфируемые атаки боссов и разрушаемые щиты фаз', desc: 'Честные красные зоны предупреждения перед мощным ударом босса', category: 'Боёвка' },
];

export const PROGRESSION_SYSTEMS: CatalogItem[] = [
  { id: 'hero_classes_unlock', title: 'Несколько уникальных классов / героев с разным стилем игры', desc: 'Например: Инженер турелей, Берсерк, Маг стихий, Призыватель', category: 'Прогрессия' },
  { id: 'skill_tree_constellation', title: 'Разветвлённое Древо Талантов / Созвездий', desc: 'Постоянные пассивные узлы с ключевыми вехами, меняющими правила игры', category: 'Прогрессия' },
  { id: 'equipment_slots_rarity', title: 'Экипировка героя по слотам с редкостью (Common → Mythic)', desc: 'Оружие, Броня, Амулет, Кольцо со случайными аффиксами и заточкой', category: 'Прогрессия' },
  { id: 'relic_artifact_museum', title: 'Коллекция древних реликвий с глобальными бонусами', desc: 'Собранные наборы реликвий дают постоянные эффекты всем героям', category: 'Прогрессия' },
  { id: 'prestige_rebirth_loop', title: 'Система Престижа / Перерождения (Ascension)', desc: 'Сброс текущего этапа в обмен на редкие камни возвышения и мощный вечный множитель', category: 'Прогрессия' },
  { id: 'town_hub_buildings', title: 'Отстройка зданий своей Базы / Цитадели / Деревни', desc: 'Кузница, Шахта, Алтарь, Библиотека — каждое здание открывает новые механики', category: 'Прогрессия' },
];

export const META_RETENTION_SYSTEMS: CatalogItem[] = [
  { id: 'quests_daily_milestones', title: 'Система миссий, контрактов и цепочки достижений с наградами', desc: 'Всегда показывает игроку 2–3 понятные ближайшие цели', category: 'Мета' },
  { id: 'codex_collection_rewards', title: 'Кодекс открытий (Награда за каждый новый открытый предмет/врага)', desc: 'Мотивирует экспериментировать с новыми сборками ради закрытия коллекции на 100%', category: 'Мета' },
  { id: 'endless_survival_tower', title: 'Бесконечный режим / Башня испытаний для проверки топ-билдов', desc: 'Эндгейм-режим с таблицей личных рекордов после прохождения основной кампании', category: 'Мета' },
  { id: 'mutators_challenge_runs', title: 'Модификаторы сложности (Heat / Проклятия за удвоенную награду)', desc: 'Игрок сам включает усложнения ради редкого лута', category: 'Мета' },
  { id: 'expeditions_dispatch', title: 'Фоновые экспедиции свободных героев за трофеями', desc: 'Свободные персонажи отправляются на задания и приносят сундуки', category: 'Мета' },
];

export const WORLD_STRUCTURES: CatalogItem[] = [
  { id: 'wave_escalation_boss', title: 'Нарастающие волны с элитниками и Боссом в финале главы', desc: 'Чёткий ритм напряжения и передышек для апгрейда между волнами', category: 'Структура' },
  { id: 'branching_node_map', title: 'Разветвлённая карта пути (Бой → Магазин → Событие → Элита → Босс)', desc: 'Как в Slay the Spire: игрок сам выбирает рискованный или безопасный маршрут', category: 'Структура' },
  { id: 'biomes_chapters_unlock', title: 'Смена биомов / глав с уникальными правилами среды', desc: 'Лес, Ледяной пик, Лавовая кузня, Кибер-ядро — каждый со своими врагами', category: 'Структура' },
  { id: 'seamless_idle_stage_push', title: 'Непрерывное продвижение по стадиям 1-1 → 1-10 → 2-1 (Idle Stage Push)', desc: 'Автоматический переход дальше + кнопка «Вызвать Босса стадии!»', category: 'Структура' },
  { id: 'expandable_territory_grid', title: 'Постепенно расширяемый остров / база по клеткам', desc: 'Покупка соседних участков земли открывает новые ресурсы и данжи', category: 'Структура' },
];

export const AI_ENEMY_SYSTEMS: CatalogItem[] = [
  { id: 'enemy_archetype_mix', title: 'Контрастные архетипы врагов (Рой, Танк со щитом, Снайпер, Хилер, Камикадзе)', desc: 'Заставляют игрока менять приоритеты и собирать разносторонний билд', category: 'ИИ и Враги' },
  { id: 'multi_phase_bosses', title: 'Многофазные Боссы с уникальными паттернами и сменой тактики на 50% HP', desc: 'Запоминающаяся кульминация каждой главы', category: 'ИИ и Враги' },
  { id: 'elite_affix_modifiers', title: 'Элитные враги со случайными аурами (Вампиризм, Разделение, Ускорение, Броня)', desc: 'Делают даже знакомые волны непредсказуемыми', category: 'ИИ и Враги' },
  { id: 'loot_goblin_bonus', title: 'Редкий Золотой Гоблин / Дрон-сундук посреди боя', desc: 'Если успеть разбить за 10 секунд — высыпает гору кристаллов и редкий предмет', category: 'ИИ и Враги' },
];

export const SOCIAL_MODES: CatalogItem[] = [
  { id: 'pure_solo_offline', title: '100% Одиночная игра (комфортный темп без серверов и ожидания)', desc: 'Мгновенный старт в самолёте, метро и без зависимости от онлайна', category: 'Режимы' },
  { id: 'local_leaderboard_stats', title: 'Зал Славы: локальные рекорды, история лучших сборок и детальная статистика урона (DPS Meter)', desc: 'Графики вклада каждого оружия/героя после боя — игроки обожают анализировать свой билд!', category: 'Режимы' },
  { id: 'build_seed_sharing', title: 'Экспорт кода сборки / сида забега (Share Build & Seed Code)', desc: 'Можно скопировать текстовый код своего крутого забега и отправить другу', category: 'Режимы' },
  { id: 'async_ghost_arena', title: 'Асинхронная Арена против сохранённых/сгенерированных отрядов соперников', desc: 'Дуэли авто-сборок по лигам (Бронза → Алмаз) даже в офлайн-симуляции', category: 'Режимы' },
];

// ==================== 5. ECONOMY, LOOT & MONETIZATION ====================
export const CURRENCY_OPTIONS: CatalogItem[] = [
  { id: 'gold_soft', title: 'Золото / Монеты (базовая тактическая и прокачиваемая валюта)', desc: 'Добывается в каждом бою и офлайн, тратится постоянно', category: 'Валюты' },
  { id: 'gems_crystals', title: 'Звёздные кристаллы / Рубины (ценная мета-валюта за боссов и достижения)', desc: 'Для открытия героев, сундуков и редких улучшений', category: 'Валюты' },
  { id: 'run_energy_mana', title: 'Тактическая энергия / Мана внутри боя', desc: 'Восстанавливается в бою для розыгрыша карт и навыков (не путать с блокирующей стаминой!)', category: 'Валюты' },
  { id: 'crafting_essences', title: 'Стихийные эссенции / Чертежи / Осколки реликвий', desc: 'Целевой ресурс для возвышения экипировки и зданий базы', category: 'Валюты' },
  { id: 'prestige_shards', title: 'Камни Вечности (Валюта Престижа / Перерождения)', desc: 'Открывается в мидгейме для глобальных множителей', category: 'Валюты' },
];

export const LOOT_OPTIONS: CatalogItem[] = [
  { id: 'chest_pity_system', title: 'Сундуки с честной системой гаранта (Pity Counter до Легендарки)', desc: 'Прозрачные шансы и гарантированный эпик/легендарный дроп каждые N открытий', category: 'Лут' },
  { id: 'boss_choice_drop', title: 'Выбор трофея после победы над Боссом (1 из 3 редких реликвий)', desc: 'Исключает обидный рандом — игрок сам берёт то, что подходит его билду', category: 'Лут' },
  { id: 'salvage_auto_merge', title: 'Авто-разборка лишнего шмота в пыль улучшения / Авто-слияние', desc: 'Никакой возни с забитым мусором инвентарём на телефоне', category: 'Лут' },
  { id: 'random_stats_reroll', title: 'Перековка бонусных характеристик предмета у Кузнеца', desc: 'Глубокая кастомизация для любителей мин-максинга', category: 'Лут' },
];

export const MONETIZATION_OPTIONS: CatalogItem[] = [
  { id: 'zero_ads_pure_game', title: 'Чистая игра без рекламы и платных окон (100% внутриигровая экономика)', desc: 'Максимальное удовольствие и доверие игрока в нашей сборке', category: 'Монетизация' },
  { id: 'optional_reward_boosts', title: 'Добровольные бонусные кнопки (например «Удвоить добычу x2» / «Бесплатный реролл» с кулдауном)', desc: 'Готовая точка под Rewarded Ads при желании публикации в стор, без принудительных показов', category: 'Монетизация' },
  { id: 'cosmetic_skins_pass', title: 'Боевой пропуск прогрессии (Season Track) за внутриигровые задания', desc: 'Шкала наград за активность с открытием визуальных тем и титулов', category: 'Монетизация' },
  { id: 'shop_architecture_ready', title: 'Готовый UI внутриигрового Магазина (ежедневные скидки за золото/кристаллы)', desc: 'Приятный магазин с бесплатным ежедневным подарком', category: 'Монетизация' },
];

// ==================== 6. ART, AUDIO, UI/UX & GAME FEEL ====================
export const ART_STYLE_OPTIONS: CatalogItem[] = [
  { id: 'crisp_vector_cards', title: 'Контрастный 2D Vector & Glossy Badges', desc: 'Чёткие силуэты, градиенты, свечение редкости — идеально читается на любом экране', category: 'Арт' },
  { id: 'neon_cyber_bloom', title: 'Тёмный Неон + Световые шлейфы и свечение (Glow)', desc: 'Сверхзрелищные спецэффекты снарядов и взрывов при 60 FPS', category: 'Арт' },
  { id: 'stylized_hd_pixel', title: 'Стилизованный чёткий Pixel Art / Retro-Modern', desc: 'Харизматичные пиксельные спрайты в сочетании с современным плавным светом и частицами', category: 'Арт' },
  { id: 'handdrawn_dark_ink', title: 'Тёмное фэнтези с выразительным контуром (Dark Ink / Comic)', desc: 'Атмосферный контрастный рисунок как в лучших рогаликах', category: 'Арт' },
  { id: 'cozy_soft_fantasy', title: 'Тёплый мягкий казуальный арт (Cozy & Vibrant)', desc: 'Дружелюбные формы, тёплое золото, приятные цвета без усталости глаз', category: 'Арт' },
  { id: 'isometric_pseudo3d', title: 'Псевдо-3D / Изометрия с тенями и высотой тайлов', desc: 'Ощущение тактического настольного макета прямо в телефоне', category: 'Арт' },
];

export const AUDIO_OPTIONS: CatalogItem[] = [
  { id: 'procedural_webaudio_sfx', title: 'Процедурный Web Audio синтезатор SFX (щелчки, удары, магия, взрывы, монеты)', desc: 'Мгновенный сочный звук без внешних тяжёлых файлов и проблем с лицензиями', category: 'Аудио' },
  { id: 'combo_pitch_scaling', title: 'Динамическое повышение тона (Pitch Escalation) при сериях комбо и слияний', desc: 'Каждое следующее звено комбо звучит на ноту выше — чистый дофамин!', category: 'Аудио' },
  { id: 'procedural_ambient_ost', title: 'Ненавязчивый генеративный фоновый эмбиент / чиптюн-ритм с кнопкой Mute', desc: 'Создаёт атмосферу и переключается в более быстрый темп на Боссе', category: 'Аудио' },
  { id: 'haptic_vibration', title: 'Тактильная виброотдача Android (лёгкий импульс на слияние/крит)', desc: 'Делает каждое действие физически ощутимым в руке (с тумблером в настройках)', category: 'Аудио' },
];

export const UI_UX_RULES: CatalogItem[] = [
  { id: 'thumb_zone_ergonomics', title: 'Эргономика одной руки (все частые кнопки в нижних 60% экрана)', desc: 'Не нужно перехватывать телефон второй рукой', category: 'UI/UX' },
  { id: 'touch_targets_48dp', title: 'Крупные тач-зоны (>= 48dp) и читаемые шрифты (>= 16px) с контрастной подложкой', desc: 'Защита от мелкого текста и случайных промахов на 6-дюймовом экране', category: 'UI/UX' },
  { id: 'clean_hud_collapsible', title: 'Чистый боевой экран + сворачиваемые панели деталей и DPS-статистики', desc: 'Бой не закрыт десятком окон, но вся глубокая математика доступна в 1 тап', category: 'UI/UX' },
  { id: 'interactive_tooltip_inspect', title: 'Быстрый осмотр любого предмета / врага / статуса по нажатию', desc: 'Понятные всплывающие карточки синергий и характеристик на русском языке', category: 'UI/UX' },
  { id: 'action_onboarding_ftue', title: 'Интерактивный онбординг за 5 секунд через подсветку первого действия', desc: 'Без скучных текстовых простыней — учим через игру', category: 'UI/UX' },
];

export const JUICE_FEATURES: CatalogItem[] = [
  { id: 'damage_numbers_crit', title: 'Всплывающие цифры урона (обычные + крупные золотые КРИТЫ!)', desc: 'Мгновенно показывают рост мощи твоей сборки', category: 'Джус' },
  { id: 'screen_shake_hitstop', title: 'Настраиваемая микро-тряска камеры (Screen Shake) + Hit-Stop на боссах', desc: 'Придаёт вес мощным взрывам и ультимейтам', category: 'Джус' },
  { id: 'particle_bursts_trails', title: 'Система частиц (искры слияния, шлейфы снарядов, разлёт осколков)', desc: 'Оживляет каждое касание и столкновение', category: 'Джус' },
  { id: 'elastic_scale_tweens', title: 'Пружинящие анимации карточек и кнопок (Squash & Stretch / Bounce)', desc: 'Интерфейс ощущается отзывчивым и дорогим', category: 'Джус' },
  { id: 'flying_coins_xp_magnet', title: 'Физический разлёт и притягивание монет/кристаллов дугой прямо в счётчик', desc: 'Невероятно приятный сбор наград после волны', category: 'Джус' },
];

// ==================== 7. TECH STACK & ARCHITECTURE ====================
export const TECH_STACK_OPTIONS: CatalogItem[] = [
  {
    id: 'ts_react_canvas_capacitor',
    title: 'TypeScript + HTML5 Canvas 2D (60 FPS) + React UI + Capacitor Android APK (Рекомендуется)',
    desc: 'Лучший выбор для нашей связки: даёт и сверхплавный рендер боя/частиц на Canvas, и удобные окна инвентаря/деревьев прокачки на React, и живое превью прямо тут + сборку настоящего .apk!',
    category: 'Стек',
  },
  {
    id: 'ts_phaser3_capacitor',
    title: 'TypeScript + Phaser 3 Game Engine + Capacitor Android APK',
    desc: 'Полноценный игровой 2D-движок со встроенными сценами, физикой, камерами и твинами + сборка в .apk и превью.',
    category: 'Стек',
  },
  {
    id: 'ts_threejs_3d_capacitor',
    title: 'TypeScript + Three.js (Low-Poly / Stylized 3D) + React HUD + Capacitor APK',
    desc: 'Настоящая 3D-графика и изометрическая 3D-камера прямо в WebGL и Android APK.',
    category: 'Стек',
  },
];

export const TECH_ARCHITECTURE_FEATURES: CatalogItem[] = [
  { id: 'autosave_offline_progress', title: 'Версионируемое автосохранение + расчёт офлайн-дохода по таймстампу (Idle Offline Earnings)', desc: 'При возвращении в игру считает, сколько времени прошло, и выдаёт сундук офлайн-добычи!', category: 'Архитектура' },
  { id: 'pause_lifecycle_guard', title: 'Защита при сворачивании на Android (visibilitychange / авто-пауза и сейв)', desc: 'Прогресс текущего боя никогда не теряется при звонке или переключении приложений', category: 'Архитектура' },
  { id: 'data_driven_configs', title: 'Data-Driven таблицы баланса (предметы, герои, враги, формулы в отдельном конфиге)', desc: 'Легко добавлять десятки новых предметов и править баланс без поломок логики', category: 'Архитектура' },
  { id: 'object_pooling_60fps', title: 'Оптимизация под смартфоны (пулинг частиц/снарядов, deltaTime, контроль памяти)', desc: 'Стабильные 60 FPS даже когда на экране сотни эффектов и цифр урона', category: 'Архитектура' },
  { id: 'save_import_export_json', title: 'Резервный экспорт / импорт сохранения в настройках + сброс прогресса', desc: 'Удобно переносить прогресс между браузером и телефоном', category: 'Архитектура' },
  { id: 'debug_sandbox_toggle', title: 'Опциональная панель теста баланса (Sandbox / Тест волн в настройках)', desc: 'Позволяет быстро протестировать лейтгейм-боссов и синергии', category: 'Архитектура' },
];

// ==================== QUICK TEMPLATES FOR INSPIRATION (NOT LOCKED!) ====================
export interface StarterMixTemplate {
  id: string;
  title: string;
  badge: string;
  desc: string;
  apply: () => Partial<GamePlanStateV2>;
}

export function createDefaultStateV2(): GamePlanStateV2 {
  return {
    projectName: 'Bastion Chronicles: Idle Tactical RPG',
    tagline: 'Гибрид Idle RPG, тактической сетки отряда и стратегии обороны цитадели!',
    elevatorPitch:
      'Игрок развивает свою цитадель, расставляет героев и реликвии на тактической сетке с синергиями, отражает волны монстров и боссов (включая офлайн-фарм ресурсов), крафтит легендарную экипировку и штурмует новые биомы.',
    inspirationGames: 'AFK Journey, Backpack Brawl, Lucky Defense, Loop Hero',

    selectedGenreIds: ['idle_rpg', 'tower_defense', 'backpack_inventory', 'strategy_kingdom'],
    primaryGenreId: 'idle_rpg',
    customGenres: [],
    genreBlendFormulaNote:
      '40% Idle RPG (прокачка героев, шмот, офлайн-доход) + 30% Тактическая сетка и синергии (расстановка и слияние) + 30% Стратегия базы и обороны волн.',

    selectedSettingIds: ['dark_fantasy', 'high_magic_fantasy'],
    selectedNarrativeIds: ['instant_gameplay_no_text', 'camp_npc_hub', 'codex_lore_collection'],
    customSettings: [],

    dimensionMode: '2d',
    orientation: 'portrait',
    sessionLengthMin: 4,
    selectedCameraIds: ['split_dual_zone'],
    selectedControlIds: ['drag_drop_grid', 'auto_combat_manual_ult', 'speed_pause_toggles'],
    customControls: [],

    selectedCoreMechanicIds: [
      'grid_synergy_placement',
      'merge_tier_upgrade',
      'roguelike_draft_3',
      'idle_offline_production',
      'squad_formation_roles',
    ],
    selectedCombatMechanicIds: [
      'elemental_reactions',
      'auto_projectiles_homing',
      'status_effects_stack',
      'crit_combo_escalation',
      'telegraphed_boss_aoe',
    ],
    selectedProgressionIds: [
      'hero_classes_unlock',
      'skill_tree_constellation',
      'equipment_slots_rarity',
      'town_hub_buildings',
    ],
    selectedMetaSystemIds: [
      'quests_daily_milestones',
      'codex_collection_rewards',
      'endless_survival_tower',
    ],
    selectedWorldStructureIds: [
      'wave_escalation_boss',
      'biomes_chapters_unlock',
      'seamless_idle_stage_push',
    ],
    selectedAiEnemyIds: ['enemy_archetype_mix', 'multi_phase_bosses', 'loot_goblin_bonus'],
    selectedSocialModeIds: ['pure_solo_offline', 'local_leaderboard_stats'],
    customMechanics: [],

    selectedCurrencyTypes: ['gold_soft', 'gems_crystals', 'crafting_essences'],
    selectedLootSystemIds: ['boss_choice_drop', 'chest_pity_system', 'salvage_auto_merge'],
    selectedMonetizationIds: ['zero_ads_pure_game', 'shop_architecture_ready'],
    difficultyProfile: 'adaptive_flow',
    startingContentScale: 15,
    customEconomyItems: [],

    selectedArtStyleIds: ['crisp_vector_cards', 'neon_cyber_bloom'],
    selectedAudioIds: ['procedural_webaudio_sfx', 'combo_pitch_scaling', 'haptic_vibration'],
    selectedUiUxRuleIds: [
      'thumb_zone_ergonomics',
      'touch_targets_48dp',
      'clean_hud_collapsible',
      'interactive_tooltip_inspect',
    ],
    selectedJuiceIds: [
      'damage_numbers_crit',
      'screen_shake_hitstop',
      'particle_bursts_trails',
      'elastic_scale_tweens',
      'flying_coins_xp_magnet',
    ],
    colorPaletteNote:
      'Глубокий обсидианово-синий фон (#0b1020), золотые легендарные рамки (#f59e0b), изумрудные апгрейды (#10b981) и яркие цвета стихий.',
    customVisualAudioItems: [],

    targetTechStackId: 'ts_react_canvas_capacitor',
    selectedTechFeatureIds: [
      'autosave_offline_progress',
      'pause_lifecycle_guard',
      'data_driven_configs',
      'object_pooling_60fps',
      'save_import_export_json',
    ],
    selectedQaGateIds: [],
    targetFps: 60,
    extraInstructionsForBuilder:
      'Сделать полноценную глубокую игру строго по всем выбранным мной модулям, с русским языком, вкладками Боя, Отряда/Сетки, Цитадели/Прокачки и Кодекса, сочным откликом и сборкой в Android APK.',
  };
}

export const QUICK_MIX_TEMPLATES: StarterMixTemplate[] = [
  {
    id: 'idle_rpg_strategy_mix',
    title: 'Микс: Idle RPG + Стратегия Цитадели + Тактический Отряд',
    badge: '4 жанра в 1',
    desc: 'Офлайн-добыча, строительство зданий базы, прокачка героев с экипировкой и оборона волн с ускорением x2/x3.',
    apply: () => ({
      projectName: 'Bastion Chronicles: Idle Tactical RPG',
      tagline: 'Строй цитадель, прокачивай отряд героев и сокрушай легионы тьмы даже офлайн!',
      selectedGenreIds: ['idle_rpg', 'strategy_kingdom', 'tower_defense', 'auto_battler'],
      primaryGenreId: 'idle_rpg',
      genreBlendFormulaNote: 'Idle RPG прокачка и офлайн-фарм + строительство зданий цитадели + тактический авто-баттлер обороны стен.',
    }),
  },
  {
    id: 'roguelike_deck_dice_dungeon',
    title: 'Микс: Карточно-Кубиковый Рогалик + Dungeon Crawler + RPG',
    badge: '3 жанра в 1',
    desc: 'Спуск по ветвящимся подземельям, синергии карт, кастомных кубиков и древних реликвий против многофазных боссов.',
    apply: () => ({
      projectName: 'Runic Dice & Blade Dungeon',
      tagline: 'Спускайся в бездну, комбинируй рунные кубики и карты навыков в разрушительные комбо!',
      selectedGenreIds: ['deckbuilder_roguelike', 'dice_luck_roguelike', 'dungeon_crawler', 'tactical_turn_rpg'],
      primaryGenreId: 'deckbuilder_roguelike',
      selectedSettingIds: ['dark_fantasy', 'mythology_slavic_norse'],
      selectedCoreMechanicIds: ['roguelike_draft_3', 'deck_hand_cycling', 'dice_symbol_spinning', 'crafting_recipes'],
      selectedWorldStructureIds: ['branching_node_map', 'biomes_chapters_unlock'],
    }),
  },
  {
    id: 'survival_craft_action_base',
    title: 'Микс: Выживание и Крафт + Action-Survivor + База с турелями',
    badge: '4 жанра в 1',
    desc: 'Днём исследуй биом, руби ресурсы и строй турели вокруг ядра, а ночью выживай под натиском роя мутантов.',
    apply: () => ({
      projectName: 'Outpost Zero: Craft & Survive',
      tagline: 'Добывай ресурсы, строй оборонительный периметр и переживи ночной шторм ксено-роя!',
      selectedGenreIds: ['survival_crafting', 'roguelike_survivor', 'base_builder', 'tower_defense'],
      primaryGenreId: 'survival_crafting',
      selectedSettingIds: ['space_scifi_colony', 'post_apoc_survival'],
      selectedCameraIds: ['top_down_follow'],
      selectedControlIds: ['floating_thumb_joystick', 'auto_combat_manual_ult'],
      selectedCoreMechanicIds: ['resource_gathering_nodes', 'crafting_recipes', 'roguelike_draft_3', 'grid_synergy_placement'],
    }),
  },
  {
    id: 'tycoon_merge_rpg_guild',
    title: 'Микс: Магнат Гильдии (Tycoon) + Merge Крафт + Экспедиции RPG',
    badge: '3 жанра в 1',
    desc: 'Управляй кузницей и таверной, куй легендарные мечи слиянием и отправляй героев на рейды с боссами.',
    apply: () => ({
      projectName: 'Guildmaster Forge: Merge & Raid RPG',
      tagline: 'Куй легендарное оружие в мастерской, снаряжай героев гильдии и отправляй их в рейды за сокровищами!',
      selectedGenreIds: ['idle_tycoon', 'merge_evolution', 'idle_rpg', 'cozy_life_sim'],
      primaryGenreId: 'idle_tycoon',
      selectedSettingIds: ['cozy_guild_tavern', 'high_magic_fantasy'],
      selectedCoreMechanicIds: ['merge_tier_upgrade', 'idle_offline_production', 'crafting_recipes', 'squad_formation_roles'],
    }),
  },
  {
    id: 'blank_clean_canvas',
    title: 'Чистый лист (Выбрать всё с нуля самому)',
    badge: 'Свободный конструктор',
    desc: 'Снимает предвыбранные галочки жанров и механик, чтобы ты собрал 100% уникальную комбинацию с чистого листа.',
    apply: () => ({
      projectName: 'Моя Уникальная Игра',
      tagline: 'Авторский гибрид жанров и механик под Android',
      elevatorPitch: '',
      inspirationGames: '',
      selectedGenreIds: [],
      primaryGenreId: '',
      customGenres: [],
      genreBlendFormulaNote: '',
      selectedSettingIds: [],
      selectedNarrativeIds: [],
      selectedCoreMechanicIds: [],
      selectedCombatMechanicIds: [],
      selectedProgressionIds: [],
      selectedMetaSystemIds: [],
      selectedWorldStructureIds: [],
      selectedAiEnemyIds: [],
    }),
  },
];

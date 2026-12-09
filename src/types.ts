export interface CatalogItem {
  id: string;
  title: string;
  desc: string;
  category: string;
  tags?: string[];
  complexity?: 1 | 2 | 3; // 1 = light, 2 = medium, 3 = heavy
  popularityScore?: number; // 1-10
}

export interface GenreItem extends CatalogItem {
  marketNote2026: string;
  synergyHints: string[];
}

export interface CustomBlockNote {
  sectionId: string;
  customItems: string[];
  notes: string;
}

export interface GamePlanStateV2 {
  // Meta identity
  projectName: string;
  tagline: string;
  elevatorPitch: string;
  inspirationGames: string;

  // 1. Multi-Genre Blender (Select 1 to 6+ genres, primary + hybrid mix)
  selectedGenreIds: string[];
  primaryGenreId: string;
  customGenres: string[];
  genreBlendFormulaNote: string;

  // 2. World, Setting, Narrative & Tone (Multi-select)
  selectedSettingIds: string[];
  selectedNarrativeIds: string[];
  customSettings: string[];

  // 3. Camera, Dimension, Orientation & Controls (Multi-select)
  dimensionMode: '2d' | '2.5d_isometric' | '3d_lowpoly' | '3d_stylized' | 'text_ui_cards';
  orientation: 'portrait' | 'landscape' | 'auto_universal';
  sessionLengthMin: number;
  selectedCameraIds: string[];
  selectedControlIds: string[];
  customControls: string[];

  // 4. Core Gameplay Systems & Mechanics Matrix (Deep Multi-select across 7 sub-domains)
  selectedCoreMechanicIds: string[];
  selectedCombatMechanicIds: string[];
  selectedProgressionIds: string[];
  selectedMetaSystemIds: string[];
  selectedWorldStructureIds: string[];
  selectedAiEnemyIds: string[];
  selectedSocialModeIds: string[];
  customMechanics: string[];

  // 5. Economy, Resources, Loot & Monetization (Multi-select)
  selectedCurrencyTypes: string[];
  selectedLootSystemIds: string[];
  selectedMonetizationIds: string[];
  difficultyProfile: 'cozy_relaxed' | 'adaptive_flow' | 'tactical_midcore' | 'hardcore_roguelike';
  startingContentScale: number; // e.g. waves/chapters/biomes count
  customEconomyItems: string[];

  // 6. Art Style, Audio, UI/UX & Game Feel Juice (Multi-select)
  selectedArtStyleIds: string[];
  selectedAudioIds: string[];
  selectedUiUxRuleIds: string[];
  selectedJuiceIds: string[];
  colorPaletteNote: string;
  customVisualAudioItems: string[];

  // 7. Tech Architecture, Engine, Save, Optimization & Delivery Slices (Multi-select)
  targetTechStackId: string;
  selectedTechFeatureIds: string[];
  selectedQaGateIds: string[];
  targetFps: 30 | 60 | 120;
  extraInstructionsForBuilder: string;
}

export interface AISettings {
  provider: 'openrouter' | 'openai' | 'gemini_openai' | 'groq';
  apiKey: string;
  model: string;
  customBaseUrl: string;
}

export interface ChatMessage {
  id: string;
  sender: 'user' | 'agent';
  agentId: string;
  text: string;
  timestamp: string;
  isOfflineAdvisor?: boolean;
}

export interface AgentProfile {
  id: string;
  name: string;
  roleRu: string;
  sourceRepo: string;
  badgeColor: string;
  iconName: string;
  summaryRu: string;
  systemPromptRu: string;
  checklistRu: string[];
}

export interface SavedPresetSlot {
  id: string;
  name: string;
  updatedAt: string;
  state: GamePlanStateV2;
}

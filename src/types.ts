export type GenreId =
  | 'backpack_roguelite'
  | 'hybrid_block_puzzle'
  | 'arena_survivor'
  | 'merge_tycoon'
  | 'sort_spatial_puzzle'
  | 'idle_tower_defense';

export type VisualStyleId =
  | 'clean_2d_vector'
  | 'juicy_cartoon'
  | 'cozy_pastel'
  | 'neon_cyber_arcade'
  | 'stylized_pixel';

export type TechStackId =
  | 'ts_canvas_capacitor'
  | 'ts_phaser_capacitor'
  | 'godot_4_mobile';

export type MonetizationId =
  | 'ethical_hybrid'
  | 'rewarded_ads_only'
  | 'premium_no_ads'
  | 'pure_free_hobby';

export interface GamePlanState {
  // Phase 1: Market Analyst & Concept
  projectName: string;
  tagline: string;
  genreId: GenreId;
  customTwist: string;
  targetAudience: string;
  orientation: 'portrait' | 'landscape';
  sessionMinutes: number;

  // Phase 2: Sr Game Designer (MDA, Pillars & Core Loops)
  targetEmotion: string;
  pillars: string[];
  antiPillars: string[];
  microLoop: string;
  sessionLoop: string;
  metaLoop: string;
  selectedMechanics: string[];

  // Phase 3: Economy & Balance (Data Scientist / Economy Designer)
  monetizationId: MonetizationId;
  primaryCurrency: string;
  metaCurrency: string;
  startingWaveOrLevelCount: number;
  difficultyCurve: 'relaxed' | 'balanced' | 'challenging';
  metaUpgrades: string[];

  // Phase 4: Mobile UI/UX & Game Feel (UI/UX Agent + Game Feel Dev)
  visualStyleId: VisualStyleId;
  colorPalette: string;
  oneHandThumbZone: boolean;
  maxHudElements: number;
  minTouchTargetDp: number;
  juiceFeatures: string[];
  onboardingRule: string;

  // Phase 5: Technical Architecture & Slices (Game Architect + Producer)
  techStackId: TechStackId;
  offlineFirst: boolean;
  autoSaveOnPause: boolean;
  targetFps: number;
  soundMode: 'procedural_web_audio' | 'mixed_sfx' | 'minimal_ui_sfx';
  slicePriorities: string[];
  extraNotesForCoderAgent: string;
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

export interface GenrePreset {
  id: GenreId;
  titleRu: string;
  subtitleRu: string;
  verdict: 'GO' | 'HOT GO' | 'NICHE GO';
  opportunityScore: number;
  revenueTrend2026: string;
  benchmarkGames: string[];
  whyPlayersLoveIt: string;
  whyBuildableToday: string;
  defaultProjectName: string;
  defaultTagline: string;
  defaultTwist: string;
  defaultEmotion: string;
  defaultPillars: string[];
  defaultAntiPillars: string[];
  defaultMicroLoop: string;
  defaultSessionLoop: string;
  defaultMetaLoop: string;
  recommendedMechanics: string[];
  recommendedMetaUpgrades: string[];
  recommendedPalette: string;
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

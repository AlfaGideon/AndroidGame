import React, { useEffect, useRef } from 'react';
import * as THREE from 'three';
import { soundEngine } from '../audio/soundEngine';
import { BIOMES, ELEMENT_META, ENEMY_BLUEPRINTS, HERO_CATALOG } from '../data/catalogs';
import { computeEmpireBonuses, computeHeroCombatStats } from '../save/saveManager';
import type { ElementType, EliteAffix, EnemyBlueprint, GameSaveData } from '../types';

export interface FloatingCombatText {
  id: number;
  xPct: number;
  yPct: number;
  text: string;
  color: string;
  isBig: boolean;
}

export interface HeroHudSnapshot {
  id: string;
  name: string;
  element: ElementType;
  colorHex: string;
  hp: number;
  maxHp: number;
  shield: number;
  ultChargePct: number;
  ultName: string;
  totalDamage: number;
}

export interface BattleSnapshot {
  waveInStage: number; // 1..4 (wave 4 = Stage Boss / Mini-Boss)
  enemiesAlive: number;
  bossName: string | null;
  bossHpPct: number | null;
  bossEnraged: boolean;
  goblinActive: boolean;
  comboCount: number;
  currentDps: number;
  heroesHud: HeroHudSnapshot[];
  floatingTexts: FloatingCombatText[];
}

interface BattleArena3DProps {
  save: GameSaveData;
  manualUltTriggerRef: React.MutableRefObject<string | null>;
  onEnemyKilled: (enemyId: string, goldReward: number, essenceReward: number, gemReward: number, isBoss: boolean) => void;
  onStageWaveCleared: (isStageComplete: boolean, wasBossStage: boolean) => void;
  onSquadWiped: () => void;
  onSnapshotUpdate: (snap: BattleSnapshot) => void;
}

interface SimUnit {
  uid: string;
  isAlly: boolean;
  isSummon?: boolean;
  heroId?: string;
  blueprint?: EnemyBlueprint;
  eliteAffix?: EliteAffix;
  name: string;
  element: ElementType;
  hp: number;
  maxHp: number;
  shield: number;
  atk: number;
  attackSpeed: number;
  range: number;
  moveSpeed: number;
  critChance: number;
  critMult: number;
  cooldownTimer: number;
  ultCooldownMax: number;
  ultTimer: number;
  totalDamageDealt: number;
  summonLifeTimer?: number;
  bossPhase2Triggered?: boolean;
  bossTelegraphTimer?: number;

  // Status effects
  burnStacks: number;
  burnTimer: number;
  freezeTimer: number;
  poisonStacks: number;
  poisonTimer: number;
  stunTimer: number;
  armorBreakTimer: number;
  atkSpeedBuffTimer: number;

  // 3D Object references
  meshGroup: THREE.Group;
  hpFillMesh: THREE.Mesh;
  hitFlashTimer: number;
}

interface SimProjectile {
  mesh: THREE.Mesh;
  fromAlly: boolean;
  sourceHeroId?: string;
  targetUid: string;
  element: ElementType;
  damage: number;
  isCrit: boolean;
  speed: number;
}

interface SimParticle {
  mesh: THREE.Mesh;
  vx: number;
  vy: number;
  vz: number;
  life: number;
  maxLife: number;
  flyToTopHud?: boolean;
}

const AFFIX_NAMES: Record<EliteAffix, string> = {
  vampiric: 'Вампир',
  haste: 'Стремительный',
  armored: 'Бронированный',
  splitter: 'Фантомный',
};

export const BattleArena3D: React.FC<BattleArena3DProps> = ({
  save,
  manualUltTriggerRef,
  onEnemyKilled,
  onStageWaveCleared,
  onSquadWiped,
  onSnapshotUpdate,
}) => {
  const containerRef = useRef<HTMLDivElement | null>(null);
  const saveRef = useRef<GameSaveData>(save);
  saveRef.current = save;

  const callbacksRef = useRef({
    onEnemyKilled,
    onStageWaveCleared,
    onSquadWiped,
    onSnapshotUpdate,
  });
  callbacksRef.current = {
    onEnemyKilled,
    onStageWaveCleared,
    onSquadWiped,
    onSnapshotUpdate,
  };

  useEffect(() => {
    const container = containerRef.current;
    if (!container) return;

    // Initialize Three.js Scene
    const scene = new THREE.Scene();
    const renderer = new THREE.WebGLRenderer({ antialias: true, powerPreference: 'high-performance' });
    renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
    renderer.setSize(container.clientWidth || 360, container.clientHeight || 320);
    container.innerHTML = '';
    container.appendChild(renderer.domElement);

    const camera = new THREE.PerspectiveCamera(
      44,
      (container.clientWidth || 360) / (container.clientHeight || 320),
      0.1,
      100
    );

    // Lighting
    const ambientLight = new THREE.AmbientLight(0xffffff, 0.82);
    scene.add(ambientLight);

    const dirLight = new THREE.DirectionalLight(0xfff4d6, 1.35);
    dirLight.position.set(-6, 14, 9);
    scene.add(dirLight);

    const pointGlow = new THREE.PointLight(0x38bdf8, 1.6, 22);
    pointGlow.position.set(0, 3.5, 0);
    scene.add(pointGlow);

    // Ground & Tactical Grid Visuals
    const groundGeo = new THREE.BoxGeometry(16, 0.5, 9.5);
    const groundMat = new THREE.MeshStandardMaterial({
      color: 0x131d33,
      roughness: 0.75,
      metalness: 0.15,
    });
    const groundMesh = new THREE.Mesh(groundGeo, groundMat);
    groundMesh.position.y = -0.26;
    scene.add(groundMesh);

    const gridHelper = new THREE.GridHelper(15.5, 14, 0x38bdf8, 0x1e293b);
    gridHelper.position.y = 0.01;
    scene.add(gridHelper);

    // Bastion Wall & Turret on left side
    const bastionGroup = new THREE.Group();
    const wallMat = new THREE.MeshStandardMaterial({ color: 0x334155, metalness: 0.4, roughness: 0.5 });
    const goldTrimMat = new THREE.MeshStandardMaterial({
      color: 0xf59e0b,
      emissive: 0x78350f,
      emissiveIntensity: 0.45,
    });
    const wallMesh = new THREE.Mesh(new THREE.BoxGeometry(0.9, 1.8, 8.2), wallMat);
    wallMesh.position.set(-6.8, 0.9, 0);
    bastionGroup.add(wallMesh);

    const turretTower = new THREE.Mesh(new THREE.CylinderGeometry(0.55, 0.7, 2.5, 8), wallMat);
    turretTower.position.set(-6.8, 1.25, 0);
    bastionGroup.add(turretTower);

    const turretCrystal = new THREE.Mesh(new THREE.OctahedronGeometry(0.45), goldTrimMat);
    turretCrystal.position.set(-6.8, 2.85, 0);
    bastionGroup.add(turretCrystal);
    scene.add(bastionGroup);

    // Boss AoE Telegraph Ring
    const telegraphGeo = new THREE.RingGeometry(0.3, 2.9, 32);
    const telegraphMat = new THREE.MeshBasicMaterial({
      color: 0xf43f5e,
      side: THREE.DoubleSide,
      transparent: true,
      opacity: 0.0,
    });
    const telegraphMesh = new THREE.Mesh(telegraphGeo, telegraphMat);
    telegraphMesh.rotation.x = -Math.PI / 2;
    telegraphMesh.position.set(-2.8, 0.04, 0);
    scene.add(telegraphMesh);

    // Simulation state
    let allies: SimUnit[] = [];
    let enemies: SimUnit[] = [];
    let projectiles: SimProjectile[] = [];
    let particles: SimParticle[] = [];
    let floatingTexts: FloatingCombatText[] = [];
    let floatIdSeq = 1;

    let waveInStage = 1;
    let trackedStage = saveRef.current.activeMode === 'tower' ? saveRef.current.towerFloor : saveRef.current.currentStage;
    let trackedMode = saveRef.current.activeMode;
    let bastionBallistaTimer = 2.5;
    let shakeTimer = 0;
    let shakeIntensity = 0;
    let hitStopTimer = 0;
    let comboCount = 0;
    let comboDecayTimer = 0;
    let damageWindowAccum = 0;
    let damageWindowTimer = 0;
    let currentDps = 0;
    let uiSyncTimer = 0;
    let waveTransitionTimer = 0;

    const getActiveStageNumber = () =>
      saveRef.current.activeMode === 'tower'
        ? saveRef.current.towerFloor
        : saveRef.current.currentStage;

    const updateBiomeColors = () => {
      const stg = getActiveStageNumber();
      const biome =
        BIOMES.find((b) => stg >= b.stageStart && stg <= b.stageEnd) || BIOMES[BIOMES.length - 1];
      scene.background = new THREE.Color(biome.fogColor);
      scene.fog = new THREE.FogExp2(biome.fogColor, 0.032);
      groundMat.color.set(biome.groundColor);
      pointGlow.color.set(biome.accentColor);
    };

    const pushFloatingText = (worldPos: THREE.Vector3, text: string, color: string, isBig = false) => {
      const projected = worldPos.clone();
      projected.y += 1.3;
      projected.project(camera);
      const xPct = Math.max(8, Math.min(92, (projected.x * 0.5 + 0.5) * 100 + (Math.random() - 0.5) * 5));
      const yPct = Math.max(10, Math.min(86, (-projected.y * 0.5 + 0.5) * 100 + (Math.random() - 0.5) * 4));
      floatingTexts = [
        ...floatingTexts.slice(-11),
        { id: floatIdSeq++, xPct, yPct, text, color, isBig },
      ];
    };

    const spawnBurstParticles = (pos: THREE.Vector3, colorHex: string, count = 8, flyToHud = false) => {
      const color = new THREE.Color(colorHex);
      for (let i = 0; i < count; i++) {
        if (particles.length > 90) break;
        const geo = flyToHud
          ? new THREE.OctahedronGeometry(0.16)
          : new THREE.BoxGeometry(0.14, 0.14, 0.14);
        const mat = new THREE.MeshBasicMaterial({ color });
        const mesh = new THREE.Mesh(geo, mat);
        mesh.position.copy(pos);
        mesh.position.y += 0.6;
        scene.add(mesh);
        particles.push({
          mesh,
          vx: (Math.random() - 0.5) * 4.5,
          vy: 2.2 + Math.random() * 3.2,
          vz: (Math.random() - 0.5) * 4.5,
          life: flyToHud ? 0.85 : 0.45,
          maxLife: flyToHud ? 0.85 : 0.45,
          flyToTopHud: flyToHud,
        });
      }
    };

    const createUnitMesh = (
      colorHex: string,
      scale: number,
      shape: 'knight' | 'mage' | 'turret' | 'monster' | 'boss' | 'goblin'
    ): { group: THREE.Group; hpFill: THREE.Mesh } => {
      const group = new THREE.Group();
      const baseColor = new THREE.Color(colorHex);
      const bodyMat = new THREE.MeshStandardMaterial({
        color: baseColor,
        roughness: 0.35,
        metalness: 0.25,
        emissive: baseColor,
        emissiveIntensity: 0.18,
      });

      let bodyMesh: THREE.Mesh;
      if (shape === 'knight') {
        bodyMesh = new THREE.Mesh(new THREE.CylinderGeometry(0.42 * scale, 0.5 * scale, 1.25 * scale, 6), bodyMat);
      } else if (shape === 'mage') {
        bodyMesh = new THREE.Mesh(new THREE.ConeGeometry(0.48 * scale, 1.4 * scale, 7), bodyMat);
      } else if (shape === 'turret') {
        bodyMesh = new THREE.Mesh(new THREE.BoxGeometry(0.65 * scale, 0.85 * scale, 0.65 * scale), bodyMat);
      } else if (shape === 'boss') {
        bodyMesh = new THREE.Mesh(new THREE.DodecahedronGeometry(0.85 * scale), bodyMat);
      } else if (shape === 'goblin') {
        bodyMesh = new THREE.Mesh(new THREE.OctahedronGeometry(0.62 * scale), bodyMat);
      } else {
        bodyMesh = new THREE.Mesh(new THREE.BoxGeometry(0.75 * scale, 1.05 * scale, 0.75 * scale), bodyMat);
      }
      bodyMesh.position.y = 0.65 * scale;
      bodyMesh.name = 'unitBody';
      group.add(bodyMesh);

      // Head / Crown crystal
      const headMat = new THREE.MeshStandardMaterial({
        color: shape === 'boss' ? 0xfbbf24 : 0xffffff,
        emissive: baseColor,
        emissiveIntensity: 0.5,
      });
      const head = new THREE.Mesh(new THREE.SphereGeometry(0.24 * scale, 8, 8), headMat);
      head.position.y = 1.42 * scale;
      group.add(head);

      // Floating HP bar
      const hpBg = new THREE.Mesh(
        new THREE.PlaneGeometry(1.1 * scale, 0.13),
        new THREE.MeshBasicMaterial({ color: 0x0f172a, side: THREE.DoubleSide })
      );
      hpBg.position.y = 1.9 * scale;
      group.add(hpBg);

      const hpFill = new THREE.Mesh(
        new THREE.PlaneGeometry(1.06 * scale, 0.09),
        new THREE.MeshBasicMaterial({
          color: shape === 'monster' || shape === 'boss' ? 0xf43f5e : 0x10b981,
          side: THREE.DoubleSide,
        })
      );
      hpFill.position.set(0, 1.9 * scale, 0.01);
      group.add(hpFill);

      scene.add(group);
      return { group, hpFill };
    };

    const clearUnitsList = (list: SimUnit[]) => {
      list.forEach((u) => scene.remove(u.meshGroup));
    };

    const spawnAlliesFromSave = () => {
      clearUnitsList(allies);
      allies = [];
      const sv = saveRef.current;
      const empire = computeEmpireBonuses(sv);

      // 2x3 Tactical Formation Slots:
      // Front Row (slots 0, 1, 2) at x = -2.3, z = -2.2, 0, +2.2
      // Back Row (slots 3, 4, 5) at x = -4.6, z = -2.2, 0, +2.2
      const activeHeroes = sv.heroes.filter((h) => h.unlocked && h.gridSlot !== null);
      const fallbackHeroes =
        activeHeroes.length > 0 ? activeHeroes : sv.heroes.filter((h) => h.unlocked).slice(0, 2);

      fallbackHeroes.forEach((hState, idx) => {
        const def = HERO_CATALOG.find((d) => d.id === hState.id);
        if (!def) return;
        const slot = hState.gridSlot !== null ? hState.gridSlot : idx;
        const isFront = slot < 3;
        const rowZIndex = slot % 3;
        const x = isFront ? -2.3 : -4.5;
        const z = (rowZIndex - 1) * 2.2;

        const stats = computeHeroCombatStats(def.id, sv, empire);
        const shape = def.role === 'tank' || def.role === 'dps' ? 'knight' : 'mage';
        const { group, hpFill } = createUnitMesh(def.colorHex, 1.0, shape);
        group.position.set(x, 0, z);

        allies.push({
          uid: `hero-${def.id}`,
          isAlly: true,
          heroId: def.id,
          name: def.name,
          element: def.element,
          hp: stats.maxHp,
          maxHp: stats.maxHp,
          shield: 0,
          atk: stats.atk,
          attackSpeed: def.attackSpeed,
          range: def.range,
          moveSpeed: def.role === 'tank' || def.role === 'dps' ? 1.85 : 1.15,
          critChance: stats.critChance,
          critMult: stats.critMult,
          cooldownTimer: Math.random() * 0.4,
          ultCooldownMax: def.ultCooldown,
          ultTimer: def.ultCooldown * 0.65,
          totalDamageDealt: 0,
          burnStacks: 0,
          burnTimer: 0,
          freezeTimer: 0,
          poisonStacks: 0,
          poisonTimer: 0,
          stunTimer: 0,
          armorBreakTimer: 0,
          atkSpeedBuffTimer: 0,
          meshGroup: group,
          hpFillMesh: hpFill,
          hitFlashTimer: 0,
        });
      });
    };

    const spawnEnemyWave = (waveNum: number) => {
      clearUnitsList(enemies);
      enemies = [];
      const sv = saveRef.current;
      const stageNum = getActiveStageNumber();
      const heatMult = Math.pow(1.28, sv.heatCurseLevel);
      // Adaptive Flow +13% per stage from GAME_PLAN.md!
      const stageScale = Math.pow(1.13, Math.max(0, stageNum - 1)) * heatMult;

      const isBossWave = waveNum >= 4;
      const regularPool = ENEMY_BLUEPRINTS.filter(
        (e) => e.archetype !== 'boss' && e.archetype !== 'golden_goblin'
      );

      const count = isBossWave ? 3 : Math.min(7, 3 + waveNum);

      for (let i = 0; i < count; i++) {
        const bp =
          isBossWave && i === 0
            ? ENEMY_BLUEPRINTS.find((b) => b.archetype === 'boss')!
            : regularPool[(stageNum + waveNum + i) % regularPool.length];

        const isElite = !isBossWave && i === 0 && waveNum >= 2;
        const affixes: EliteAffix[] = ['vampiric', 'haste', 'armored', 'splitter'];
        const eliteAffix = isElite ? affixes[(stageNum + waveNum) % affixes.length] : undefined;

        const baseHp = Math.round(210 * bp.hpMult * stageScale * (isElite ? 1.85 : 1));
        const baseAtk = Math.round(24 * bp.atkMult * stageScale * (isElite ? 1.3 : 1));

        const shape = bp.archetype === 'boss' ? 'boss' : 'monster';
        const { group, hpFill } = createUnitMesh(
          bp.colorHex,
          bp.scale * (isElite ? 1.2 : 1),
          shape
        );
        const spawnX = 5.4 + Math.random() * 1.6;
        const spawnZ = ((i % 3) - 1) * 2.1 + (Math.random() - 0.5) * 0.7;
        group.position.set(spawnX, 0, spawnZ);

        enemies.push({
          uid: `enemy-${Date.now()}-${i}`,
          isAlly: false,
          blueprint: bp,
          eliteAffix,
          name: eliteAffix ? `[${AFFIX_NAMES[eliteAffix]}] ${bp.name}` : bp.name,
          element: bp.element,
          hp: baseHp,
          maxHp: baseHp,
          shield: bp.archetype === 'shield_tank' || eliteAffix === 'armored' ? Math.round(baseHp * 0.3) : 0,
          atk: baseAtk,
          attackSpeed: eliteAffix === 'haste' ? 1.45 : 0.95,
          range: bp.archetype === 'sniper' || bp.archetype === 'healer' ? 5.2 : 1.75,
          moveSpeed: bp.speed * (eliteAffix === 'haste' ? 1.35 : 1),
          critChance: 5,
          critMult: 1.5,
          cooldownTimer: 0.5 + Math.random() * 0.6,
          ultCooldownMax: 10,
          ultTimer: 0,
          totalDamageDealt: 0,
          burnStacks: 0,
          burnTimer: 0,
          freezeTimer: 0,
          poisonStacks: 0,
          poisonTimer: 0,
          stunTimer: 0,
          armorBreakTimer: 0,
          atkSpeedBuffTimer: 0,
          meshGroup: group,
          hpFillMesh: hpFill,
          hitFlashTimer: 0,
        });
      }

      // 22% chance (+ talent bonus) to spawn rare Golden Loot Goblin!
      const goblinTalent = sv.talents['prosp_treasure_hunter'] || 0;
      if (Math.random() < 0.22 + goblinTalent * 0.02) {
        const gobBp = ENEMY_BLUEPRINTS.find((b) => b.archetype === 'golden_goblin')!;
        const gobHp = Math.round(240 * stageScale);
        const { group, hpFill } = createUnitMesh('#fbbf24', 0.95, 'goblin');
        group.position.set(4.8, 0, 2.8);
        enemies.push({
          uid: `goblin-${Date.now()}`,
          isAlly: false,
          blueprint: gobBp,
          name: gobBp.name,
          element: 'lightning',
          hp: gobHp,
          maxHp: gobHp,
          shield: 0,
          atk: 2,
          attackSpeed: 0.5,
          range: 1.5,
          moveSpeed: 1.2,
          critChance: 0,
          critMult: 1,
          cooldownTimer: 1,
          ultCooldownMax: 99,
          ultTimer: 0,
          totalDamageDealt: 0,
          summonLifeTimer: 11, // Escapes after 11 seconds if not killed!
          burnStacks: 0,
          burnTimer: 0,
          freezeTimer: 0,
          poisonStacks: 0,
          poisonTimer: 0,
          stunTimer: 0,
          armorBreakTimer: 0,
          atkSpeedBuffTimer: 0,
          meshGroup: group,
          hpFillMesh: hpFill,
          hitFlashTimer: 0,
        });
        pushFloatingText(group.position, '💰 ЗОЛОТОЙ ГОБЛИН!', '#fbbf24', true);
      }
    };

    const applyDamageAndStatus = (
      target: SimUnit,
      rawDamage: number,
      element: ElementType,
      isCrit: boolean,
      sourceHeroId?: string
    ) => {
      if (target.hp <= 0) return;

      const empire = computeEmpireBonuses(saveRef.current);
      let dmg = rawDamage;
      if (target.armorBreakTimer > 0) dmg *= 1.35;

      // Elemental Reactions (Melt: Fire+Ice, Superconduct: Ice+Lightning, Venom Overload: Poison+Lightning/Fire)
      let reactionTriggered = '';
      if (element === 'ice' && target.burnTimer > 0) {
        dmg *= 2.1 * empire.reactionDamageMult;
        target.burnTimer = 0;
        reactionTriggered = '💥 ТАЯНИЕ!';
      } else if (element === 'fire' && target.freezeTimer > 0) {
        dmg *= 2.1 * empire.reactionDamageMult;
        target.freezeTimer = 0;
        reactionTriggered = '🔥 РАСКОЛ ЛЬДА!';
      } else if (element === 'lightning' && target.freezeTimer > 0) {
        dmg *= 1.95 * empire.reactionDamageMult;
        target.armorBreakTimer = 5;
        reactionTriggered = '⚡ СВЕРХПРОВОДИМОСТЬ!';
      } else if (element === 'poison' && (target.burnTimer > 0 || target.stunTimer > 0)) {
        dmg *= 1.85 * empire.reactionDamageMult;
        reactionTriggered = '☠️ ТОКСИЧНЫЙ ВЗРЫВ!';
      }

      // Apply elemental status
      if (element === 'fire') {
        target.burnStacks = Math.min(5, target.burnStacks + 1);
        target.burnTimer = 4.5;
      } else if (element === 'ice') {
        target.freezeTimer = 2.6;
      } else if (element === 'poison') {
        target.poisonStacks = Math.min(6, target.poisonStacks + 1);
        target.poisonTimer = 5.0;
        target.armorBreakTimer = 4.0;
      } else if (element === 'lightning' && Math.random() < 0.25) {
        target.stunTimer = 0.85;
      } else if (element === 'arcane' && Math.random() < 0.22) {
        target.stunTimer = 1.0;
      }

      dmg = Math.max(1, Math.round(dmg));

      if (!target.isAlly) {
        damageWindowAccum += dmg;
        comboCount++;
        comboDecayTimer = 2.6;
        if (sourceHeroId) {
          const heroUnit = allies.find((a) => a.heroId === sourceHeroId);
          if (heroUnit) heroUnit.totalDamageDealt += dmg;
        }
      }

      // Shield absorption
      if (target.shield > 0) {
        const absorbed = Math.min(target.shield, dmg);
        target.shield -= absorbed;
        dmg -= absorbed;
      }

      target.hp = Math.max(0, target.hp - dmg);
      target.hitFlashTimer = 0.11;

      if (reactionTriggered) {
        soundEngine.playReactionExplosion();
        pushFloatingText(target.meshGroup.position, `${reactionTriggered} ${dmg}`, '#fde047', true);
        spawnBurstParticles(target.meshGroup.position, ELEMENT_META[element].color, 10);
        if (saveRef.current.settings.screenShakeEnabled) {
          shakeTimer = 0.22;
          shakeIntensity = 0.22;
        }
      } else if (isCrit) {
        soundEngine.playHit(true, comboCount);
        pushFloatingText(target.meshGroup.position, `КРИТ ${dmg}!`, '#fbbf24', true);
        spawnBurstParticles(target.meshGroup.position, '#fbbf24', 6);
      } else {
        soundEngine.playHit(false, comboCount);
        pushFloatingText(
          target.meshGroup.position,
          `-${dmg}`,
          target.isAlly ? '#fda4af' : '#f8fafc',
          false
        );
      }

      // Check Boss 50% HP Phase 2 Transition!
      if (
        !target.isAlly &&
        target.blueprint?.archetype === 'boss' &&
        !target.bossPhase2Triggered &&
        target.hp > 0 &&
        target.hp <= target.maxHp * 0.5
      ) {
        target.bossPhase2Triggered = true;
        target.bossTelegraphTimer = 1.6; // Red zone warning before slam!
        target.shield += Math.round(target.maxHp * 0.18);
        pushFloatingText(target.meshGroup.position, '⚠️ ФАЗА II: ЯРОСТЬ БОССА!', '#f43f5e', true);
      }

      // Handle enemy death
      if (!target.isAlly && target.hp <= 0) {
        const stg = getActiveStageNumber();
        const isBoss = target.blueprint?.archetype === 'boss';
        const isGoblin = target.blueprint?.archetype === 'golden_goblin';
        const goldBase = Math.round(
          (isBoss ? 140 : isGoblin ? 210 : 22) *
            Math.pow(1.13, Math.max(0, stg - 1)) *
            empire.goldDropMult
        );
        const essenceReward = isBoss ? 6 + Math.floor(stg / 2) : isGoblin ? 8 : Math.random() < 0.32 ? 1 : 0;
        const gemReward = isBoss ? 18 : isGoblin ? 28 : 0;

        spawnBurstParticles(target.meshGroup.position, '#fbbf24', isBoss || isGoblin ? 16 : 7, true);
        soundEngine.playCoinCollect();

        if (isBoss && saveRef.current.settings.screenShakeEnabled) {
          hitStopTimer = 0.055;
          shakeTimer = 0.35;
          shakeIntensity = 0.32;
        }

        // Phoenix Heart Boss Trophy heal on elite/boss kill
        if ((isBoss || target.eliteAffix) && saveRef.current.bossTrophies.includes('trophy_phoenix_heart')) {
          allies.forEach((a) => {
            a.hp = Math.min(a.maxHp, a.hp + Math.round(a.maxHp * 0.1));
          });
        }

        scene.remove(target.meshGroup);
        callbacksRef.current.onEnemyKilled(
          target.blueprint?.id || 'goblin_scavenger',
          goldBase,
          essenceReward,
          gemReward,
          Boolean(isBoss)
        );
      } else if (target.isAlly && target.hp <= 0) {
        spawnBurstParticles(target.meshGroup.position, '#f43f5e', 8);
        scene.remove(target.meshGroup);
      }
    };

    const castHeroUltimate = (heroUnit: SimUnit) => {
      const def = HERO_CATALOG.find((h) => h.id === heroUnit.heroId);
      if (!def) return;
      heroUnit.ultTimer = 0;
      soundEngine.playUltimate();
      pushFloatingText(heroUnit.meshGroup.position, `⚡ ${def.ultName}!`, def.colorHex, true);
      spawnBurstParticles(heroUnit.meshGroup.position, def.colorHex, 12);

      const empire = computeEmpireBonuses(saveRef.current);

      if (def.id === 'ratibor_bastion') {
        allies.forEach((a) => {
          a.shield += Math.round(a.maxHp * 0.35);
        });
        enemies.forEach((e) => {
          if (e.hp > 0) applyDamageAndStatus(e, heroUnit.atk * 1.9, 'fire', true, def.id);
        });
      } else if (def.id === 'veleslava_frost') {
        enemies.forEach((e) => {
          if (e.hp > 0) applyDamageAndStatus(e, heroUnit.atk * 2.25, 'ice', true, def.id);
        });
      } else if (def.id === 'goblin_engineer_zhorzh') {
        // Summon 2 auto-turrets!
        for (let t = 0; t < 2; t++) {
          const { group, hpFill } = createUnitMesh('#eab308', 0.78, 'turret');
          group.position.set(-1.3, 0, (t === 0 ? -1 : 1) * 1.8);
          allies.push({
            uid: `summon-turret-${Date.now()}-${t}`,
            isAlly: true,
            isSummon: true,
            heroId: def.id,
            name: 'Мега-Турель Жоржа',
            element: 'lightning',
            hp: Math.round(heroUnit.maxHp * 0.55),
            maxHp: Math.round(heroUnit.maxHp * 0.55),
            shield: 0,
            atk: Math.round(heroUnit.atk * 0.72 * empire.summonDamageMult),
            attackSpeed: 1.9,
            range: 6.5,
            moveSpeed: 0,
            critChance: heroUnit.critChance,
            critMult: heroUnit.critMult,
            cooldownTimer: 0.2,
            ultCooldownMax: 99,
            ultTimer: 0,
            totalDamageDealt: 0,
            summonLifeTimer: 12,
            burnStacks: 0,
            burnTimer: 0,
            freezeTimer: 0,
            poisonStacks: 0,
            poisonTimer: 0,
            stunTimer: 0,
            armorBreakTimer: 0,
            atkSpeedBuffTimer: 0,
            meshGroup: group,
            hpFillMesh: hpFill,
            hitFlashTimer: 0,
          });
        }
      } else if (def.id === 'morana_shadowblade') {
        enemies.slice(0, 4).forEach((e) => {
          if (e.hp > 0) applyDamageAndStatus(e, heroUnit.atk * 2.8, 'poison', true, def.id);
        });
      } else if (def.id === 'lumina_starweaver') {
        allies.forEach((a) => {
          a.hp = Math.min(a.maxHp, a.hp + Math.round(a.maxHp * 0.42));
          a.atkSpeedBuffTimer = 6.0;
          pushFloatingText(a.meshGroup.position, '+ИСЦЕЛЕНИЕ!', '#34d399', false);
        });
      } else if (def.id === 'perun_berserker') {
        enemies.forEach((e) => {
          if (e.hp > 0) applyDamageAndStatus(e, heroUnit.atk * 2.5, 'lightning', true, def.id);
        });
      }
    };

    // Initial wave start
    updateBiomeColors();
    spawnAlliesFromSave();
    spawnEnemyWave(1);

    // Resize observer
    const handleResize = () => {
      if (!container) return;
      const w = container.clientWidth || 360;
      const h = container.clientHeight || 320;
      camera.aspect = w / h;
      camera.updateProjectionMatrix();
      renderer.setSize(w, h);
    };
    window.addEventListener('resize', handleResize);

    // Main 60 FPS Animation Loop
    let lastTime = performance.now();
    let animFrameId = 0;

    const tick = (now: number) => {
      animFrameId = requestAnimationFrame(tick);
      const rawDt = Math.min(0.05, Math.max(0.001, (now - lastTime) / 1000));
      lastTime = now;

      const sv = saveRef.current;

      // Detect stage or mode switch from UI
      const desiredStage = getActiveStageNumber();
      if (desiredStage !== trackedStage || sv.activeMode !== trackedMode) {
        trackedStage = desiredStage;
        trackedMode = sv.activeMode;
        waveInStage = 1;
        updateBiomeColors();
        spawnAlliesFromSave();
        spawnEnemyWave(1);
      }

      // Camera positioning (Isometric 2.5D / Top-Down / Arena Close)
      let baseCamPos = new THREE.Vector3(0, 10.6, 12.2);
      if (sv.settings.cameraAngle === 'topdown') {
        baseCamPos = new THREE.Vector3(0, 15.8, 3.2);
      } else if (sv.settings.cameraAngle === 'arena') {
        baseCamPos = new THREE.Vector3(0.4, 7.2, 10.8);
      }

      if (shakeTimer > 0) {
        shakeTimer -= rawDt;
        baseCamPos.x += (Math.random() - 0.5) * shakeIntensity;
        baseCamPos.y += (Math.random() - 0.5) * shakeIntensity;
      }
      camera.position.lerp(baseCamPos, 0.14);
      camera.lookAt(0, 0.4, 0);

      // Rotate bastion crystal
      turretCrystal.rotation.y += rawDt * 1.8;

      if (hitStopTimer > 0) {
        hitStopTimer -= rawDt;
        renderer.render(scene, camera);
        return;
      }

      const dt = rawDt * sv.settings.battleSpeed;

      // Decay combo & calculate rolling DPS
      if (comboDecayTimer > 0) {
        comboDecayTimer -= rawDt;
        if (comboDecayTimer <= 0) comboCount = 0;
      }
      damageWindowTimer += rawDt;
      if (damageWindowTimer >= 1.0) {
        currentDps = Math.round(damageWindowAccum / damageWindowTimer);
        damageWindowAccum = 0;
        damageWindowTimer = 0;
      }

      // Manual Ultimate trigger from HUD button
      if (manualUltTriggerRef.current) {
        const heroToCast = allies.find(
          (a) => a.heroId === manualUltTriggerRef.current && a.hp > 0 && !a.isSummon
        );
        if (heroToCast && heroToCast.ultTimer >= heroToCast.ultCooldownMax) {
          castHeroUltimate(heroToCast);
        }
        manualUltTriggerRef.current = null;
      }

      // Bastion Citadel Wall Ballista auto-fire!
      const wallsLv = sv.buildings['bastion_walls'] || 0;
      if (wallsLv > 0 && enemies.length > 0) {
        bastionBallistaTimer -= dt;
        if (bastionBallistaTimer <= 0) {
          bastionBallistaTimer = Math.max(1.4, 3.2 - wallsLv * 0.12);
          const target = enemies.find((e) => e.hp > 0);
          if (target) {
            const empire = computeEmpireBonuses(sv);
            const boltMesh = new THREE.Mesh(
              new THREE.SphereGeometry(0.22, 8, 8),
              new THREE.MeshBasicMaterial({ color: 0xfbbf24 })
            );
            boltMesh.position.set(-6.5, 2.6, 0);
            scene.add(boltMesh);
            projectiles.push({
              mesh: boltMesh,
              fromAlly: true,
              targetUid: target.uid,
              element: 'fire',
              damage: Math.round((32 + wallsLv * 24) * empire.atkMultiplier),
              isCrit: false,
              speed: 14,
            });
          }
        }
      }

      // Update Units (Allies + Enemies)
      const allActive = [...allies, ...enemies];
      for (const u of allActive) {
        if (u.hp <= 0) continue;

        // Summon / Goblin lifetime timer
        if (u.summonLifeTimer !== undefined) {
          u.summonLifeTimer -= dt;
          if (u.summonLifeTimer <= 0) {
            if (!u.isAlly && u.blueprint?.archetype === 'golden_goblin') {
              pushFloatingText(u.meshGroup.position, 'Гоблин сбежал!', '#94a3b8', false);
            }
            u.hp = 0;
            scene.remove(u.meshGroup);
            continue;
          }
        }

        // Periodic DoT ticks (Burn & Poison)
        if (u.burnTimer > 0) {
          u.burnTimer -= dt;
          u.hp = Math.max(0, u.hp - u.maxHp * 0.014 * u.burnStacks * dt);
          if (u.hp <= 0 && !u.isAlly) {
            applyDamageAndStatus(u, 1, 'fire', false);
            continue;
          }
        }
        if (u.poisonTimer > 0) {
          u.poisonTimer -= dt;
          u.hp = Math.max(0, u.hp - u.maxHp * 0.016 * u.poisonStacks * dt);
          if (u.hp <= 0 && !u.isAlly) {
            applyDamageAndStatus(u, 1, 'poison', false);
            continue;
          }
        }
        if (u.freezeTimer > 0) u.freezeTimer = Math.max(0, u.freezeTimer - dt);
        if (u.stunTimer > 0) u.stunTimer = Math.max(0, u.stunTimer - dt);
        if (u.armorBreakTimer > 0) u.armorBreakTimer = Math.max(0, u.armorBreakTimer - dt);
        if (u.atkSpeedBuffTimer > 0) u.atkSpeedBuffTimer = Math.max(0, u.atkSpeedBuffTimer - dt);

        // Boss Telegraph Slam execution
        if (!u.isAlly && u.bossTelegraphTimer !== undefined && u.bossTelegraphTimer > 0) {
          u.bossTelegraphTimer -= dt;
          telegraphMat.opacity = 0.45 + Math.sin(now * 0.02) * 0.2;
          if (u.bossTelegraphTimer <= 0) {
            telegraphMat.opacity = 0;
            soundEngine.playReactionExplosion();
            allies.forEach((al) => {
              if (al.hp > 0) applyDamageAndStatus(al, u.atk * 1.65, 'fire', true);
            });
          }
        }

        // Hit flash visual
        const body = u.meshGroup.getObjectByName('unitBody') as THREE.Mesh | undefined;
        if (body && body.material instanceof THREE.MeshStandardMaterial) {
          if (u.hitFlashTimer > 0) {
            u.hitFlashTimer -= rawDt;
            body.material.emissiveIntensity = 0.95;
          } else {
            body.material.emissiveIntensity = u.freezeTimer > 0 ? 0.45 : 0.18;
          }
        }

        // Update HP bar scale & billboard toward camera
        const hpRatio = Math.max(0.01, u.hp / u.maxHp);
        u.hpFillMesh.scale.x = hpRatio;

        if (u.stunTimer > 0) continue;

        // Charge Ultimate for heroes
        if (u.isAlly && !u.isSummon) {
          const astralSpeedBoost = getActiveStageNumber() >= 41 ? 1.2 : 1;
          const odinBoost = sv.bossTrophies.includes('trophy_odin_eye') ? 1.15 : 1;
          u.ultTimer = Math.min(u.ultCooldownMax, u.ultTimer + dt * astralSpeedBoost * odinBoost);
          if (sv.settings.autoUlt && u.ultTimer >= u.ultCooldownMax && enemies.some((e) => e.hp > 0)) {
            castHeroUltimate(u);
          }
        }

        // Target selection
        const opponents = u.isAlly
          ? enemies.filter((e) => e.hp > 0)
          : allies.filter((a) => a.hp > 0);
        if (opponents.length === 0) continue;

        let nearest = opponents[0];
        let minDist = u.meshGroup.position.distanceTo(nearest.meshGroup.position);
        for (const op of opponents) {
          const d = u.meshGroup.position.distanceTo(op.meshGroup.position);
          if (d < minDist) {
            minDist = d;
            nearest = op;
          }
        }

        const slowMult = u.freezeTimer > 0 ? 0.55 : 1.0;

        // Move into range or attack
        if (minDist > u.range && u.moveSpeed > 0) {
          const dir = nearest.meshGroup.position
            .clone()
            .sub(u.meshGroup.position)
            .normalize();
          u.meshGroup.position.addScaledVector(dir, u.moveSpeed * slowMult * dt);
          // Subtle bounce walk animation
          u.meshGroup.position.y = Math.abs(Math.sin(now * 0.012)) * 0.14;
        } else {
          u.meshGroup.position.y = 0;
          const speedBuff = u.atkSpeedBuffTimer > 0 ? 1.35 : 1.0;
          u.cooldownTimer -= dt * u.attackSpeed * slowMult * speedBuff;
          if (u.cooldownTimer <= 0) {
            u.cooldownTimer = 1.0;

            // Enemy Shaman Healer heals wounded allies
            if (!u.isAlly && u.blueprint?.archetype === 'healer') {
              const wounded = enemies.find((e) => e.hp > 0 && e.hp < e.maxHp * 0.85);
              if (wounded) {
                wounded.hp = Math.min(wounded.maxHp, wounded.hp + Math.round(wounded.maxHp * 0.12));
                pushFloatingText(wounded.meshGroup.position, '+ХИЛ', '#c084fc', false);
                continue;
              }
            }

            // Enemy Kamikaze explodes on contact!
            if (!u.isAlly && u.blueprint?.archetype === 'kamikaze') {
              applyDamageAndStatus(nearest, u.atk * 1.9, 'lightning', true);
              u.hp = 0;
              scene.remove(u.meshGroup);
              continue;
            }

            const isCrit = Math.random() * 100 < u.critChance;
            const dmg = isCrit ? u.atk * u.critMult : u.atk;

            // Vampiric elite heals on attack
            if (!u.isAlly && u.eliteAffix === 'vampiric') {
              u.hp = Math.min(u.maxHp, u.hp + Math.round(dmg * 0.25));
            }

            // Spawn glowing projectile or melee strike
            if (u.range > 2.6) {
              const projColor = new THREE.Color(ELEMENT_META[u.element].color);
              const projMesh = new THREE.Mesh(
                new THREE.SphereGeometry(0.18, 8, 8),
                new THREE.MeshBasicMaterial({ color: projColor })
              );
              projMesh.position.copy(u.meshGroup.position);
              projMesh.position.y = 0.9;
              scene.add(projMesh);
              projectiles.push({
                mesh: projMesh,
                fromAlly: u.isAlly,
                sourceHeroId: u.heroId,
                targetUid: nearest.uid,
                element: u.element,
                damage: dmg,
                isCrit,
                speed: 13.5,
              });
            } else {
              // Quick lunge punch animation
              applyDamageAndStatus(nearest, dmg, u.element, isCrit, u.heroId);
            }
          }
        }
      }

      // Clean dead units from arrays
      allies = allies.filter((a) => a.hp > 0);
      enemies = enemies.filter((e) => e.hp > 0);

      // Update Projectiles
      const remainingProj: SimProjectile[] = [];
      for (const p of projectiles) {
        const pool = p.fromAlly ? enemies : allies;
        const target = pool.find((t) => t.uid === p.targetUid && t.hp > 0) || pool[0];
        if (!target) {
          scene.remove(p.mesh);
          continue;
        }
        const targetPos = target.meshGroup.position.clone();
        targetPos.y = 0.85;
        const dist = p.mesh.position.distanceTo(targetPos);
        if (dist < 0.45) {
          applyDamageAndStatus(target, p.damage, p.element, p.isCrit, p.sourceHeroId);
          scene.remove(p.mesh);
        } else {
          const dir = targetPos.sub(p.mesh.position).normalize();
          p.mesh.position.addScaledVector(dir, p.speed * dt);
          remainingProj.push(p);
        }
      }
      projectiles = remainingProj;

      // Update Particles
      const remainingParticles: SimParticle[] = [];
      for (const pt of particles) {
        pt.life -= rawDt;
        if (pt.life <= 0) {
          scene.remove(pt.mesh);
          continue;
        }
        if (pt.flyToTopHud) {
          // Arc upward toward resource counter!
          pt.mesh.position.x += (-3.5 - pt.mesh.position.x) * rawDt * 2.8;
          pt.mesh.position.y += rawDt * 5.2;
          pt.mesh.position.z += (-3.5 - pt.mesh.position.z) * rawDt * 2.8;
        } else {
          pt.vy -= 9.8 * rawDt;
          pt.mesh.position.x += pt.vx * rawDt;
          pt.mesh.position.y = Math.max(0.05, pt.mesh.position.y + pt.vy * rawDt);
          pt.mesh.position.z += pt.vz * rawDt;
        }
        remainingParticles.push(pt);
      }
      particles = remainingParticles;

      // Wave / Squad Wipe Progression Check
      if (allies.filter((a) => !a.isSummon).length === 0) {
        waveTransitionTimer += rawDt;
        if (waveTransitionTimer > 1.1) {
          waveTransitionTimer = 0;
          waveInStage = 1;
          callbacksRef.current.onSquadWiped();
          spawnAlliesFromSave();
          spawnEnemyWave(1);
        }
      } else if (enemies.length === 0) {
        waveTransitionTimer += rawDt;
        if (waveTransitionTimer > 0.75) {
          waveTransitionTimer = 0;
          // Biome 1 campfire heal +3% HP
          allies.forEach((a) => {
            a.hp = Math.min(a.maxHp, a.hp + Math.round(a.maxHp * 0.06));
          });

          if (waveInStage < 4) {
            waveInStage++;
            callbacksRef.current.onStageWaveCleared(false, false);
            spawnEnemyWave(waveInStage);
          } else {
            const wasMajorBoss = getActiveStageNumber() % 5 === 0;
            waveInStage = 1;
            callbacksRef.current.onStageWaveCleared(true, wasMajorBoss);
            updateBiomeColors();
            spawnAlliesFromSave();
            spawnEnemyWave(1);
          }
        }
      }

      // Push HUD Snapshot every ~140ms
      uiSyncTimer += rawDt;
      if (uiSyncTimer >= 0.14) {
        uiSyncTimer = 0;
        const bossUnit = enemies.find((e) => e.blueprint?.archetype === 'boss');
        const goblinUnit = enemies.find((e) => e.blueprint?.archetype === 'golden_goblin');
        const heroesHud: HeroHudSnapshot[] = allies
          .filter((a) => !a.isSummon && a.heroId)
          .map((a) => {
            const def = HERO_CATALOG.find((h) => h.id === a.heroId)!;
            return {
              id: def.id,
              name: def.name,
              element: def.element,
              colorHex: def.colorHex,
              hp: Math.round(a.hp),
              maxHp: a.maxHp,
              shield: Math.round(a.shield),
              ultChargePct: Math.min(100, Math.round((a.ultTimer / a.ultCooldownMax) * 100)),
              ultName: def.ultName,
              totalDamage: Math.round(a.totalDamageDealt),
            };
          });

        callbacksRef.current.onSnapshotUpdate({
          waveInStage,
          enemiesAlive: enemies.length,
          bossName: bossUnit ? bossUnit.name : null,
          bossHpPct: bossUnit ? Math.max(0, Math.round((bossUnit.hp / bossUnit.maxHp) * 100)) : null,
          bossEnraged: Boolean(bossUnit?.bossPhase2Triggered),
          goblinActive: Boolean(goblinUnit),
          comboCount,
          currentDps,
          heroesHud,
          floatingTexts: [...floatingTexts],
        });
        // Expire oldest floating text gradually
        if (floatingTexts.length > 0) {
          floatingTexts = floatingTexts.slice(1);
        }
      }

      renderer.render(scene, camera);
    };

    animFrameId = requestAnimationFrame(tick);

    return () => {
      cancelAnimationFrame(animFrameId);
      window.removeEventListener('resize', handleResize);
      renderer.dispose();
    };
  }, []);

  return <div ref={containerRef} className="w-full h-full relative select-none overflow-hidden" />;
};

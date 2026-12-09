import React, { useEffect, useRef } from 'react';
import * as THREE from 'three';
import { soundEngine } from '../audio/soundEngine';
import {
  BIOMES,
  COMPANION_PETS,
  ELEMENT_META,
  ENEMY_BLUEPRINTS,
  HERO_STANCES,
} from '../data/catalogs';
import { computeHeroCombatProfile } from '../save/saveManager';
import type { ElementType, EliteAffix, EnemyBlueprint, GameSaveData } from '../types';

export interface FloatingCombatText {
  id: number;
  xPct: number;
  yPct: number;
  text: string;
  color: string;
  isBig: boolean;
}

export interface HeroBattleHudState {
  name: string;
  stanceName: string;
  element: ElementType;
  colorHex: string;
  hp: number;
  maxHp: number;
  shield: number;
  dashChargePct: number;
  activeSkillName: string;
  activeSkillChargePct: number;
  ultName: string;
  ultChargePct: number;
  heroDamage: number;
  summonDamage: number;
  bastionDamage: number;
  activeSummonsCount: number;
}

export interface BattleSnapshot {
  waveInStage: number; // 1..4 (wave 4 = Stage Boss / Mini-Boss)
  enemiesAlive: number;
  bossName: string | null;
  bossHpPct: number | null;
  bossEnraged: boolean;
  bossSlamWarning: boolean;
  goblinActive: boolean;
  comboCount: number;
  currentDps: number;
  heroHud: HeroBattleHudState;
  floatingTexts: FloatingCombatText[];
}

export interface ManualActionQueue {
  dash: boolean;
  activeSkill: boolean;
  ultimate: boolean;
}

interface BattleArena3DProps {
  save: GameSaveData;
  manualActionsRef: React.MutableRefObject<ManualActionQueue>;
  eliteHuntBonusWaveRef: React.MutableRefObject<boolean>;
  onEnemyKilled: (
    enemyId: string,
    goldReward: number,
    essenceReward: number,
    gemReward: number,
    isBoss: boolean
  ) => void;
  onStageWaveCleared: (isStageComplete: boolean, wasBossStage: boolean) => void;
  onHeroDefeated: () => void;
  onSnapshotUpdate: (snap: BattleSnapshot) => void;
}

interface SimUnit {
  uid: string;
  isAlly: boolean;
  isMainHero?: boolean;
  isPet?: boolean;
  isSummonTurret?: boolean;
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
  attackCount: number;

  // Hero cooldowns
  dashTimer: number;
  dashCooldownMax: number;
  invulnTimer: number;
  activeSkillTimer: number;
  activeSkillCooldownMax: number;
  ultTimer: number;
  ultCooldownMax: number;

  summonLifeTimer?: number;
  bossPhase2Triggered?: boolean;
  bossTelegraphTimer?: number;
  bossSlamTargetPos?: THREE.Vector3;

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
  shieldRingMesh?: THREE.Mesh;
  hitFlashTimer: number;
}

interface SimProjectile {
  mesh: THREE.Mesh;
  fromAlly: boolean;
  sourceCategory: 'hero' | 'summon' | 'bastion' | 'enemy';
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
  splitter: 'Раздваивающийся',
};

export const BattleArena3D: React.FC<BattleArena3DProps> = ({
  save,
  manualActionsRef,
  eliteHuntBonusWaveRef,
  onEnemyKilled,
  onStageWaveCleared,
  onHeroDefeated,
  onSnapshotUpdate,
}) => {
  const containerRef = useRef<HTMLDivElement | null>(null);
  const saveRef = useRef<GameSaveData>(save);
  saveRef.current = save;

  const callbacksRef = useRef({
    onEnemyKilled,
    onStageWaveCleared,
    onHeroDefeated,
    onSnapshotUpdate,
  });
  callbacksRef.current = {
    onEnemyKilled,
    onStageWaveCleared,
    onHeroDefeated,
    onSnapshotUpdate,
  };

  useEffect(() => {
    const container = containerRef.current;
    if (!container) return;

    // Initialize Three.js Scene
    const scene = new THREE.Scene();
    const renderer = new THREE.WebGLRenderer({
      antialias: true,
      powerPreference: 'high-performance',
    });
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
    const ambientLight = new THREE.AmbientLight(0xffffff, 0.85);
    scene.add(ambientLight);

    const dirLight = new THREE.DirectionalLight(0xfff4d6, 1.4);
    dirLight.position.set(-6, 14, 9);
    scene.add(dirLight);

    const pointGlow = new THREE.PointLight(0x38bdf8, 1.7, 24);
    pointGlow.position.set(0, 3.5, 0);
    scene.add(pointGlow);

    // Ground & Tactical Grid Visuals
    const groundGeo = new THREE.BoxGeometry(16.5, 0.5, 9.6);
    const groundMat = new THREE.MeshStandardMaterial({
      color: 0x131d33,
      roughness: 0.72,
      metalness: 0.16,
    });
    const groundMesh = new THREE.Mesh(groundGeo, groundMat);
    groundMesh.position.y = -0.26;
    scene.add(groundMesh);

    const gridHelper = new THREE.GridHelper(16, 14, 0x38bdf8, 0x1e293b);
    gridHelper.position.y = 0.01;
    scene.add(gridHelper);

    // Bastion Wall & Crystal Ballista on left side
    const bastionGroup = new THREE.Group();
    const wallMat = new THREE.MeshStandardMaterial({
      color: 0x334155,
      metalness: 0.4,
      roughness: 0.5,
    });
    const goldTrimMat = new THREE.MeshStandardMaterial({
      color: 0xf59e0b,
      emissive: 0x78350f,
      emissiveIntensity: 0.5,
    });
    const wallMesh = new THREE.Mesh(new THREE.BoxGeometry(0.95, 1.9, 8.4), wallMat);
    wallMesh.position.set(-6.9, 0.95, 0);
    bastionGroup.add(wallMesh);

    const turretTower = new THREE.Mesh(new THREE.CylinderGeometry(0.58, 0.72, 2.6, 8), wallMat);
    turretTower.position.set(-6.9, 1.3, 0);
    bastionGroup.add(turretTower);

    const turretCrystal = new THREE.Mesh(new THREE.OctahedronGeometry(0.48), goldTrimMat);
    turretCrystal.position.set(-6.9, 2.95, 0);
    bastionGroup.add(turretCrystal);
    scene.add(bastionGroup);

    // Boss AoE Telegraph Ring
    const telegraphGeo = new THREE.RingGeometry(0.35, 3.1, 36);
    const telegraphMat = new THREE.MeshBasicMaterial({
      color: 0xf43f5e,
      side: THREE.DoubleSide,
      transparent: true,
      opacity: 0.0,
    });
    const telegraphMesh = new THREE.Mesh(telegraphGeo, telegraphMat);
    telegraphMesh.rotation.x = -Math.PI / 2;
    telegraphMesh.position.set(-2.2, 0.05, 0);
    scene.add(telegraphMesh);

    // Simulation state
    let allies: SimUnit[] = [];
    let enemies: SimUnit[] = [];
    let projectiles: SimProjectile[] = [];
    let particles: SimParticle[] = [];
    let floatingTexts: FloatingCombatText[] = [];
    let floatIdSeq = 1;

    let waveInStage = 1;
    let trackedStage =
      saveRef.current.activeMode === 'tower'
        ? saveRef.current.towerFloor
        : saveRef.current.currentStage;
    let trackedMode = saveRef.current.activeMode;
    let trackedStance = saveRef.current.hero.activeStance;
    let trackedPet = saveRef.current.hero.activePetId;
    let trackedHeroLv = saveRef.current.hero.level;
    let trackedHeroStars = saveRef.current.hero.rankStars;

    let bastionBallistaTimer = 2.4;
    let petHealTickTimer = 3.0;
    let shakeTimer = 0;
    let shakeIntensity = 0;
    let hitStopTimer = 0;
    let comboCount = 0;
    let comboDecayTimer = 0;
    let damageWindowAccum = 0;
    let damageWindowTimer = 0;
    let currentDps = 0;
    let heroTotalDmg = 0;
    let summonTotalDmg = 0;
    let bastionTotalDmg = 0;
    let uiSyncTimer = 0;
    let waveTransitionTimer = 0;

    const getActiveStageNumber = () =>
      saveRef.current.activeMode === 'tower'
        ? saveRef.current.towerFloor
        : saveRef.current.currentStage;

    const updateBiomeColors = () => {
      const stg = getActiveStageNumber();
      const biome =
        BIOMES.find((b) => stg >= b.stageStart && stg <= b.stageEnd) ||
        BIOMES[BIOMES.length - 1];
      scene.background = new THREE.Color(biome.fogColor);
      scene.fog = new THREE.FogExp2(biome.fogColor, 0.03);
      groundMat.color.set(biome.groundColor);
      pointGlow.color.set(biome.accentColor);
    };

    const pushFloatingText = (
      worldPos: THREE.Vector3,
      text: string,
      color: string,
      isBig = false
    ) => {
      const projected = worldPos.clone();
      projected.y += 1.4;
      projected.project(camera);
      const xPct = Math.max(
        8,
        Math.min(92, (projected.x * 0.5 + 0.5) * 100 + (Math.random() - 0.5) * 5)
      );
      const yPct = Math.max(
        10,
        Math.min(86, (-projected.y * 0.5 + 0.5) * 100 + (Math.random() - 0.5) * 4)
      );
      floatingTexts = [
        ...floatingTexts.slice(-11),
        { id: floatIdSeq++, xPct, yPct, text, color, isBig },
      ];
    };

    const spawnBurstParticles = (
      pos: THREE.Vector3,
      colorHex: string,
      count = 8,
      flyToHud = false
    ) => {
      const color = new THREE.Color(colorHex);
      for (let i = 0; i < count; i++) {
        if (particles.length > 95) break;
        const geo = flyToHud
          ? new THREE.OctahedronGeometry(0.16)
          : new THREE.BoxGeometry(0.14, 0.14, 0.14);
        const mat = new THREE.MeshBasicMaterial({ color });
        const mesh = new THREE.Mesh(geo, mat);
        mesh.position.copy(pos);
        mesh.position.y += 0.65;
        scene.add(mesh);
        particles.push({
          mesh,
          vx: (Math.random() - 0.5) * 4.6,
          vy: 2.3 + Math.random() * 3.3,
          vz: (Math.random() - 0.5) * 4.6,
          life: flyToHud ? 0.85 : 0.45,
          maxLife: flyToHud ? 0.85 : 0.45,
          flyToTopHud: flyToHud,
        });
      }
    };

    const createUnitMesh = (
      colorHex: string,
      scale: number,
      shape: 'hero_knight' | 'hero_mage' | 'hero_berserker' | 'pet' | 'turret' | 'monster' | 'boss' | 'goblin'
    ): { group: THREE.Group; hpFill: THREE.Mesh; shieldRing?: THREE.Mesh } => {
      const group = new THREE.Group();
      const baseColor = new THREE.Color(colorHex);
      const bodyMat = new THREE.MeshStandardMaterial({
        color: baseColor,
        roughness: 0.32,
        metalness: 0.28,
        emissive: baseColor,
        emissiveIntensity: 0.22,
      });

      const isMainHeroShape =
        shape === 'hero_knight' || shape === 'hero_mage' || shape === 'hero_berserker';

      let bodyMesh: THREE.Mesh;
      if (shape === 'hero_knight') {
        bodyMesh = new THREE.Mesh(
          new THREE.CylinderGeometry(0.48 * scale, 0.56 * scale, 1.38 * scale, 6),
          bodyMat
        );
      } else if (shape === 'hero_mage') {
        bodyMesh = new THREE.Mesh(
          new THREE.ConeGeometry(0.54 * scale, 1.5 * scale, 7),
          bodyMat
        );
      } else if (shape === 'hero_berserker') {
        bodyMesh = new THREE.Mesh(
          new THREE.OctahedronGeometry(0.68 * scale),
          bodyMat
        );
      } else if (shape === 'pet') {
        bodyMesh = new THREE.Mesh(new THREE.OctahedronGeometry(0.36 * scale), bodyMat);
      } else if (shape === 'turret') {
        bodyMesh = new THREE.Mesh(
          new THREE.BoxGeometry(0.62 * scale, 0.85 * scale, 0.62 * scale),
          bodyMat
        );
      } else if (shape === 'boss') {
        bodyMesh = new THREE.Mesh(new THREE.DodecahedronGeometry(0.86 * scale), bodyMat);
      } else if (shape === 'goblin') {
        bodyMesh = new THREE.Mesh(new THREE.OctahedronGeometry(0.62 * scale), bodyMat);
      } else {
        bodyMesh = new THREE.Mesh(
          new THREE.BoxGeometry(0.74 * scale, 1.04 * scale, 0.74 * scale),
          bodyMat
        );
      }
      bodyMesh.position.y = shape === 'pet' ? 1.35 : 0.7 * scale;
      bodyMesh.name = 'unitBody';
      group.add(bodyMesh);

      if (shape !== 'pet') {
        const headMat = new THREE.MeshStandardMaterial({
          color: isMainHeroShape || shape === 'boss' ? 0xfbbf24 : 0xffffff,
          emissive: baseColor,
          emissiveIntensity: 0.55,
        });
        const head = new THREE.Mesh(new THREE.SphereGeometry(0.26 * scale, 10, 10), headMat);
        head.position.y = 1.52 * scale;
        group.add(head);
      }

      let shieldRing: THREE.Mesh | undefined;
      if (isMainHeroShape) {
        // Golden Hero Aura Ring underneath the Champion!
        const auraRing = new THREE.Mesh(
          new THREE.RingGeometry(0.65, 0.88, 28),
          new THREE.MeshBasicMaterial({
            color: baseColor,
            side: THREE.DoubleSide,
            transparent: true,
            opacity: 0.65,
          })
        );
        auraRing.rotation.x = -Math.PI / 2;
        auraRing.position.y = 0.03;
        group.add(auraRing);

        // Energy Shield Bubble / Ring when shielded
        shieldRing = new THREE.Mesh(
          new THREE.RingGeometry(0.95, 1.12, 28),
          new THREE.MeshBasicMaterial({
            color: 0x38bdf8,
            side: THREE.DoubleSide,
            transparent: true,
            opacity: 0.0,
          })
        );
        shieldRing.rotation.x = -Math.PI / 2;
        shieldRing.position.y = 0.06;
        group.add(shieldRing);
      }

      // Floating HP bar (skip for pet since pet is immortal familiar)
      const hpBg = new THREE.Mesh(
        new THREE.PlaneGeometry(1.15 * scale, 0.14),
        new THREE.MeshBasicMaterial({
          color: 0x0f172a,
          side: THREE.DoubleSide,
          visible: shape !== 'pet',
        })
      );
      hpBg.position.y = 1.98 * scale;
      group.add(hpBg);

      const hpFill = new THREE.Mesh(
        new THREE.PlaneGeometry(1.1 * scale, 0.095),
        new THREE.MeshBasicMaterial({
          color: shape === 'monster' || shape === 'boss' ? 0xf43f5e : 0x10b981,
          side: THREE.DoubleSide,
          visible: shape !== 'pet',
        })
      );
      hpFill.position.set(0, 1.98 * scale, 0.01);
      group.add(hpFill);

      scene.add(group);
      return { group, hpFill, shieldRing };
    };

    const clearUnitsList = (list: SimUnit[]) => {
      list.forEach((u) => scene.remove(u.meshGroup));
    };

    const spawnSingleChampionAndPet = (preserveHpRatio = false) => {
      const prevHero = allies.find((a) => a.isMainHero);
      const hpRatio = prevHero && prevHero.maxHp > 0 ? prevHero.hp / prevHero.maxHp : 1;

      clearUnitsList(allies);
      allies = [];

      const sv = saveRef.current;
      const stance =
        HERO_STANCES.find((s) => s.id === sv.hero.activeStance) || HERO_STANCES[0];
      const profile = computeHeroCombatProfile(sv);

      const shapeKey =
        stance.shape === 'knight'
          ? 'hero_knight'
          : stance.shape === 'mage'
            ? 'hero_mage'
            : 'hero_berserker';

      const { group, hpFill, shieldRing } = createUnitMesh(stance.colorHex, 1.22, shapeKey);
      group.position.set(-2.6, 0, 0);

      allies.push({
        uid: 'champion-hero',
        isAlly: true,
        isMainHero: true,
        name: sv.hero.customName || 'Чемпион Бастиона',
        element: stance.element,
        hp: preserveHpRatio ? Math.max(1, Math.round(profile.maxHp * hpRatio)) : profile.maxHp,
        maxHp: profile.maxHp,
        shield: 0,
        atk: profile.atk,
        attackSpeed: profile.attackSpeed,
        range: stance.range,
        moveSpeed: stance.moveSpeed,
        critChance: profile.critChancePct,
        critMult: profile.critDamageMult,
        cooldownTimer: 0.25,
        attackCount: 0,
        dashTimer: 4.5,
        dashCooldownMax: 4.5,
        invulnTimer: 0,
        activeSkillTimer: stance.activeCooldown * 0.75,
        activeSkillCooldownMax: stance.activeCooldown,
        ultTimer: stance.ultCooldown * 0.65,
        ultCooldownMax: stance.ultCooldown,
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
        shieldRingMesh: shieldRing,
        hitFlashTimer: 0,
      });

      // Spawn Floating Companion Pet if equipped!
      const petDef = COMPANION_PETS.find((p) => p.id === sv.hero.activePetId);
      if (petDef) {
        const petMesh = createUnitMesh(petDef.colorHex, 1.0, 'pet');
        petMesh.group.position.set(-3.4, 0, -1.2);
        allies.push({
          uid: `pet-${petDef.id}`,
          isAlly: true,
          isPet: true,
          name: petDef.name,
          element: petDef.element,
          hp: 999999,
          maxHp: 999999,
          shield: 0,
          atk: Math.max(5, Math.round(profile.atk * petDef.atkRatio * profile.summonDamageMult)),
          attackSpeed: petDef.attackSpeed,
          range: 7.5,
          moveSpeed: 3.5,
          critChance: profile.critChancePct,
          critMult: profile.critDamageMult,
          cooldownTimer: 0.4,
          attackCount: 0,
          dashTimer: 0,
          dashCooldownMax: 99,
          invulnTimer: 999999,
          activeSkillTimer: 0,
          activeSkillCooldownMax: 99,
          ultTimer: 0,
          ultCooldownMax: 99,
          burnStacks: 0,
          burnTimer: 0,
          freezeTimer: 0,
          poisonStacks: 0,
          poisonTimer: 0,
          stunTimer: 0,
          armorBreakTimer: 0,
          atkSpeedBuffTimer: 0,
          meshGroup: petMesh.group,
          hpFillMesh: petMesh.hpFill,
          hitFlashTimer: 0,
        });
      }
    };

    const spawnSingleEnemy = (
      bp: EnemyBlueprint,
      spawnPos: THREE.Vector3,
      stageScale: number,
      eliteAffix?: EliteAffix,
      isSplitClone = false
    ) => {
      const hpScale = isSplitClone ? 0.42 : eliteAffix ? 1.75 : 1;
      const atkScale = isSplitClone ? 0.65 : eliteAffix ? 1.25 : 1;

      const baseHp = Math.max(20, Math.round(190 * bp.hpMult * stageScale * hpScale));
      const baseAtk = Math.max(4, Math.round(22 * bp.atkMult * stageScale * atkScale));

      const shape = bp.archetype === 'boss' ? 'boss' : 'monster';
      const unitScale = bp.scale * (isSplitClone ? 0.72 : eliteAffix ? 1.18 : 1);
      const { group, hpFill } = createUnitMesh(bp.colorHex, unitScale, shape);
      group.position.copy(spawnPos);

      enemies.push({
        uid: `enemy-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
        isAlly: false,
        blueprint: bp,
        eliteAffix: isSplitClone ? undefined : eliteAffix,
        name: isSplitClone
          ? `Осколок: ${bp.name}`
          : eliteAffix
            ? `[${AFFIX_NAMES[eliteAffix]}] ${bp.name}`
            : bp.name,
        element: bp.element,
        hp: baseHp,
        maxHp: baseHp,
        shield:
          bp.archetype === 'shield_tank' || eliteAffix === 'armored'
            ? Math.round(baseHp * 0.3)
            : 0,
        atk: baseAtk,
        attackSpeed: eliteAffix === 'haste' ? 1.4 : 0.92,
        range: bp.archetype === 'sniper' || bp.archetype === 'healer' ? 5.3 : 1.75,
        moveSpeed: bp.speed * (eliteAffix === 'haste' ? 1.3 : 1),
        critChance: 5,
        critMult: 1.5,
        cooldownTimer: 0.5 + Math.random() * 0.5,
        attackCount: 0,
        dashTimer: 0,
        dashCooldownMax: 99,
        invulnTimer: 0,
        activeSkillTimer: 0,
        activeSkillCooldownMax: 99,
        ultTimer: 0,
        ultCooldownMax: 99,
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
    };

    const spawnEnemyWave = (waveNum: number) => {
      clearUnitsList(enemies);
      enemies = [];
      telegraphMat.opacity = 0;

      const sv = saveRef.current;
      const stageNum = getActiveStageNumber();
      const heatMult = Math.pow(1.26, sv.heatCurseLevel);
      const stageScale = Math.pow(1.13, Math.max(0, stageNum - 1)) * heatMult;

      const isBossWave = waveNum >= 4;
      soundEngine.setBossMode(isBossWave);

      const isEliteHuntBonus = eliteHuntBonusWaveRef.current;
      if (isEliteHuntBonus) {
        eliteHuntBonusWaveRef.current = false;
      }

      const regularPool = ENEMY_BLUEPRINTS.filter(
        (e) => e.archetype !== 'boss' && e.archetype !== 'golden_goblin'
      );

      const count = isBossWave ? 3 : Math.min(6, 2 + waveNum + (isEliteHuntBonus ? 1 : 0));

      for (let i = 0; i < count; i++) {
        const bp =
          isBossWave && i === 0
            ? ENEMY_BLUEPRINTS.find((b) => b.archetype === 'boss')!
            : regularPool[(stageNum + waveNum + i) % regularPool.length];

        const isElite =
          !isBossWave && ((i === 0 && waveNum >= 2) || (isEliteHuntBonus && i <= 1));
        const affixes: EliteAffix[] = ['vampiric', 'haste', 'armored', 'splitter'];
        const eliteAffix = isElite ? affixes[(stageNum + waveNum + i) % affixes.length] : undefined;

        // Chapter 3 Biome rule: enemies move +10% faster in Goblin Lava Foundry (stages 21..30)
        const spawnX = 5.3 + Math.random() * 1.7;
        const spawnZ = ((i % 3) - 1) * 2.1 + (Math.random() - 0.5) * 0.7;
        spawnSingleEnemy(bp, new THREE.Vector3(spawnX, 0, spawnZ), stageScale, eliteAffix, false);
      }

      if (stageNum >= 21 && stageNum <= 30) {
        enemies.forEach((e) => {
          e.moveSpeed *= 1.1;
        });
      }

      // Rare Golden Loot Goblin spawn!
      const goblinTalent = sv.talents['prosp_treasure_hunter'] || 0;
      if (Math.random() < 0.22 + goblinTalent * 0.025) {
        const gobBp = ENEMY_BLUEPRINTS.find((b) => b.archetype === 'golden_goblin')!;
        const gobHp = Math.round(220 * stageScale);
        const { group, hpFill } = createUnitMesh('#fbbf24', 0.95, 'goblin');
        group.position.set(4.8, 0, 2.7);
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
          moveSpeed: 1.25,
          critChance: 0,
          critMult: 1,
          cooldownTimer: 1,
          attackCount: 0,
          dashTimer: 0,
          dashCooldownMax: 99,
          invulnTimer: 0,
          activeSkillTimer: 0,
          activeSkillCooldownMax: 99,
          ultTimer: 0,
          ultCooldownMax: 99,
          summonLifeTimer: 11,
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

    const spawnEngineerTurret = (heroUnit: SimUnit, offsetZ: number, durationSec: number) => {
      const profile = computeHeroCombatProfile(saveRef.current);
      const { group, hpFill } = createUnitMesh('#eab308', 0.82, 'turret');
      group.position.set(
        Math.max(-5.2, Math.min(2.5, heroUnit.meshGroup.position.x + 0.9)),
        0,
        Math.max(-3.4, Math.min(3.4, heroUnit.meshGroup.position.z + offsetZ))
      );
      allies.push({
        uid: `turret-${Date.now()}-${Math.random().toString(36).slice(2, 5)}`,
        isAlly: true,
        isSummonTurret: true,
        name: 'Рунная Турель',
        element: 'lightning',
        hp: Math.round(heroUnit.maxHp * 0.48),
        maxHp: Math.round(heroUnit.maxHp * 0.48),
        shield: 0,
        atk: Math.round(heroUnit.atk * 0.65 * profile.summonDamageMult),
        attackSpeed: 1.85,
        range: 6.8,
        moveSpeed: 0,
        critChance: heroUnit.critChance,
        critMult: heroUnit.critMult,
        cooldownTimer: 0.2,
        attackCount: 0,
        dashTimer: 0,
        dashCooldownMax: 99,
        invulnTimer: 0,
        activeSkillTimer: 0,
        activeSkillCooldownMax: 99,
        ultTimer: 0,
        ultCooldownMax: 99,
        summonLifeTimer: durationSec,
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
    };

    const applyDamageAndStatus = (
      target: SimUnit,
      rawDamage: number,
      element: ElementType,
      isCrit: boolean,
      sourceCategory: 'hero' | 'summon' | 'bastion' | 'enemy'
    ) => {
      if (target.hp <= 0 || target.isPet) return;

      // Hero invulnerability frames during Dash/Dodge!
      if (target.isMainHero && target.invulnTimer > 0) {
        pushFloatingText(target.meshGroup.position, '💨 УКЛОНЕНИЕ!', '#38bdf8', true);
        return;
      }

      const sv = saveRef.current;
      const stg = getActiveStageNumber();
      const profile = computeHeroCombatProfile(sv);
      let dmg = rawDamage;

      if (target.armorBreakTimer > 0) dmg *= 1.35;

      // Biome elemental modifiers (Chapter II, III, IV, V — zero dead rules!)
      if (!target.isAlly) {
        if (stg >= 11 && stg <= 20 && (element === 'ice' || element === 'lightning')) {
          dmg *= 1.25;
        } else if (stg >= 31 && stg <= 40 && (element === 'poison' || element === 'arcane')) {
          dmg *= 1.25;
        }
        // Thunder Warlord passive: up to +45% berserk damage at low HP
        const heroUnit = allies.find((a) => a.isMainHero);
        if (
          heroUnit &&
          sv.hero.activeStance === 'thunder_warlord' &&
          sourceCategory === 'hero'
        ) {
          const missingRatio = 1 - heroUnit.hp / heroUnit.maxHp;
          dmg *= 1 + missingRatio * 0.45;
        }
      }

      // Elemental Reactions
      let reactionTriggered = '';
      if (!target.isAlly) {
        if (element === 'ice' && target.burnTimer > 0) {
          dmg *= 2.1 * profile.reactionDamageMult;
          target.burnTimer = 0;
          reactionTriggered = '💥 ТАЯНИЕ!';
        } else if (element === 'fire' && target.freezeTimer > 0) {
          dmg *= 2.1 * profile.reactionDamageMult;
          target.freezeTimer = 0;
          reactionTriggered = '🔥 РАСКОЛ ЛЬДА!';
        } else if (element === 'lightning' && target.freezeTimer > 0) {
          dmg *= 1.95 * profile.reactionDamageMult;
          target.armorBreakTimer = 5;
          reactionTriggered = '⚡ СВЕРХПРОВОДИМОСТЬ!';
        } else if (element === 'poison' && (target.burnTimer > 0 || target.stunTimer > 0)) {
          dmg *= 1.85 * profile.reactionDamageMult;
          reactionTriggered = '☠️ ТОКСИЧНЫЙ ВЗРЫВ!';
        }
      }

      // Apply elemental status
      if (element === 'fire') {
        target.burnStacks = Math.min(5, target.burnStacks + 1);
        target.burnTimer = 4.5;
      } else if (element === 'ice') {
        target.freezeTimer = 2.5;
      } else if (element === 'poison') {
        target.poisonStacks = Math.min(6, target.poisonStacks + 1);
        target.poisonTimer = 5.0;
        target.armorBreakTimer = 4.0;
      } else if (element === 'lightning' && Math.random() < 0.25) {
        target.stunTimer = 0.85;
      } else if (element === 'arcane' && Math.random() < 0.24) {
        target.stunTimer = 1.0;
      }

      dmg = Math.max(1, Math.round(dmg));

      if (!target.isAlly) {
        damageWindowAccum += dmg;
        comboCount++;
        comboDecayTimer = 2.6;
        if (sourceCategory === 'hero') heroTotalDmg += dmg;
        else if (sourceCategory === 'summon') summonTotalDmg += dmg;
        else if (sourceCategory === 'bastion') bastionTotalDmg += dmg;

        // Lifesteal from Run Cards
        if (sourceCategory === 'hero' && profile.lifestealPct > 0) {
          const heroUnit = allies.find((a) => a.isMainHero);
          if (heroUnit && heroUnit.hp > 0) {
            heroUnit.hp = Math.min(
              heroUnit.maxHp,
              heroUnit.hp + Math.max(1, Math.round((dmg * profile.lifestealPct) / 100))
            );
          }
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
        if (sv.settings.screenShakeEnabled) {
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
        target.bossTelegraphTimer = 1.9;
        const heroUnit = allies.find((a) => a.isMainHero);
        const lockPos = heroUnit
          ? heroUnit.meshGroup.position.clone()
          : new THREE.Vector3(-2.4, 0, 0);
        target.bossSlamTargetPos = lockPos;
        telegraphMesh.position.set(lockPos.x, 0.05, lockPos.z);
        target.shield += Math.round(target.maxHp * 0.16);
        pushFloatingText(
          target.meshGroup.position,
          '⚠️ ФАЗА II: УДАР РАЗЛОМА! ЖМИ РЫВОК!',
          '#f43f5e',
          true
        );
      }

      // Handle enemy death
      if (!target.isAlly && target.hp <= 0) {
        const isBoss = target.blueprint?.archetype === 'boss';
        const isGoblin = target.blueprint?.archetype === 'golden_goblin';
        const astralBossBonus = isBoss && stg >= 41 ? 1.3 : 1.0;

        // Splitter Elite Affix spawns 2 mini-clones!
        if (target.eliteAffix === 'splitter' && target.blueprint) {
          const heatMult = Math.pow(1.26, sv.heatCurseLevel);
          const stageScale = Math.pow(1.13, Math.max(0, stg - 1)) * heatMult;
          for (let s = -1; s <= 1; s += 2) {
            const clonePos = target.meshGroup.position.clone();
            clonePos.z = Math.max(-3.5, Math.min(3.5, clonePos.z + s * 0.9));
            spawnSingleEnemy(target.blueprint, clonePos, stageScale, undefined, true);
          }
          pushFloatingText(target.meshGroup.position, '👥 РАЗДЕЛЕНИЕ!', '#c084fc', true);
        }

        const goldBase = Math.round(
          (isBoss ? 150 : isGoblin ? 220 : 24) *
            Math.pow(1.13, Math.max(0, stg - 1)) *
            profile.goldDropMult *
            astralBossBonus
        );
        const rawEssence = isBoss
          ? 6 + Math.floor(stg / 2)
          : isGoblin
            ? 8
            : Math.random() < 0.34
              ? 1
              : 0;
        const essenceReward = Math.round(rawEssence * profile.essenceDropMult * astralBossBonus);
        const gemReward = isBoss ? Math.round(20 * astralBossBonus) : isGoblin ? 28 : 0;

        spawnBurstParticles(
          target.meshGroup.position,
          '#fbbf24',
          isBoss || isGoblin ? 16 : 7,
          true
        );
        soundEngine.playCoinCollect();

        if (isBoss && sv.settings.screenShakeEnabled) {
          hitStopTimer = 0.055;
          shakeTimer = 0.35;
          shakeIntensity = 0.32;
        }

        // Phoenix Heart Boss Trophy heal on elite/boss kill
        if ((isBoss || target.eliteAffix) && sv.bossTrophies.includes('trophy_phoenix_heart')) {
          const heroUnit = allies.find((a) => a.isMainHero);
          if (heroUnit && heroUnit.hp > 0) {
            heroUnit.hp = Math.min(
              heroUnit.maxHp,
              heroUnit.hp + Math.round(heroUnit.maxHp * 0.12)
            );
            pushFloatingText(heroUnit.meshGroup.position, '+ФЕНИКС ХИЛ!', '#34d399', false);
          }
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
        spawnBurstParticles(target.meshGroup.position, '#f43f5e', 10);
        scene.remove(target.meshGroup);
      }
    };

    // Execute Hero Tactical Dash / Dodge!
    const executeHeroDash = (heroUnit: SimUnit) => {
      heroUnit.dashTimer = 0;
      heroUnit.invulnTimer = 0.95; // 0.95s invulnerability!
      soundEngine.playDash();
      spawnBurstParticles(heroUnit.meshGroup.position, '#38bdf8', 10);

      // Reposition away from danger or Boss Slam zone!
      const targetZ = heroUnit.meshGroup.position.z >= 0 ? -2.3 : 2.3;
      const targetX = Math.max(-4.5, heroUnit.meshGroup.position.x - 1.6);
      heroUnit.meshGroup.position.set(targetX, 0, targetZ);
      pushFloatingText(heroUnit.meshGroup.position, '💨 РЫВОК-УКЛОНЕНИЕ!', '#38bdf8', true);
    };

    // Execute Hero Stance Active Skill!
    const executeHeroActiveSkill = (heroUnit: SimUnit) => {
      const sv = saveRef.current;
      const stance =
        HERO_STANCES.find((s) => s.id === sv.hero.activeStance) || HERO_STANCES[0];
      heroUnit.activeSkillTimer = 0;
      soundEngine.playMerge(2);
      pushFloatingText(
        heroUnit.meshGroup.position,
        `⚔️ ${stance.activeSkillName}!`,
        stance.colorHex,
        true
      );
      spawnBurstParticles(heroUnit.meshGroup.position, stance.colorHex, 9);

      const aliveEnemies = enemies.filter((e) => e.hp > 0);
      if (stance.id === 'bastion_guard') {
        heroUnit.shield += Math.round(heroUnit.maxHp * 0.18);
        aliveEnemies.slice(0, 4).forEach((e) => {
          applyDamageAndStatus(e, heroUnit.atk * 1.9, 'fire', false, 'hero');
        });
      } else if (stance.id === 'frost_arcanist') {
        aliveEnemies.slice(0, 3).forEach((e) => {
          applyDamageAndStatus(e, heroUnit.atk * 1.65, 'ice', false, 'hero');
        });
      } else if (stance.id === 'goblin_machinist') {
        spawnEngineerTurret(heroUnit, (Math.random() - 0.5) * 3.0, 14);
      } else if (stance.id === 'shadow_reaper') {
        let totalDealt = 0;
        aliveEnemies.slice(0, 4).forEach((e) => {
          totalDealt += heroUnit.atk * 1.75;
          applyDamageAndStatus(e, heroUnit.atk * 1.75, 'poison', true, 'hero');
        });
        heroUnit.hp = Math.min(heroUnit.maxHp, heroUnit.hp + Math.round(totalDealt * 0.12));
      } else if (stance.id === 'thunder_warlord') {
        aliveEnemies.slice(0, 3).forEach((e) => {
          applyDamageAndStatus(e, heroUnit.atk * 2.1, 'arcane', true, 'hero');
        });
      }
    };

    // Execute Hero Stance Ultimate!
    const executeHeroUltimate = (heroUnit: SimUnit) => {
      const sv = saveRef.current;
      const stance =
        HERO_STANCES.find((s) => s.id === sv.hero.activeStance) || HERO_STANCES[0];
      heroUnit.ultTimer = 0;
      soundEngine.playUltimate();
      pushFloatingText(heroUnit.meshGroup.position, `⚡ ${stance.ultName}!`, stance.colorHex, true);
      spawnBurstParticles(heroUnit.meshGroup.position, stance.colorHex, 14);

      const aliveEnemies = enemies.filter((e) => e.hp > 0);
      if (stance.id === 'bastion_guard') {
        heroUnit.shield += Math.round(heroUnit.maxHp * 0.45);
        heroUnit.hp = Math.min(heroUnit.maxHp, heroUnit.hp + Math.round(heroUnit.maxHp * 0.15));
        aliveEnemies.forEach((e) => {
          applyDamageAndStatus(e, heroUnit.atk * 2.2, 'fire', true, 'hero');
        });
      } else if (stance.id === 'frost_arcanist') {
        aliveEnemies.forEach((e) => {
          applyDamageAndStatus(e, heroUnit.atk * 2.6, 'ice', true, 'hero');
        });
      } else if (stance.id === 'goblin_machinist') {
        spawnEngineerTurret(heroUnit, -1.7, 15);
        spawnEngineerTurret(heroUnit, 1.7, 15);
        aliveEnemies.forEach((e) => {
          e.stunTimer = 1.4;
          applyDamageAndStatus(e, heroUnit.atk * 1.6, 'lightning', true, 'hero');
        });
      } else if (stance.id === 'shadow_reaper') {
        aliveEnemies.slice(0, 5).forEach((e) => {
          applyDamageAndStatus(e, heroUnit.atk * 3.2, 'poison', true, 'hero');
        });
      } else if (stance.id === 'thunder_warlord') {
        heroUnit.atkSpeedBuffTimer = 6.0;
        aliveEnemies.forEach((e) => {
          applyDamageAndStatus(e, heroUnit.atk * 2.85, 'arcane', true, 'hero');
        });
      }
    };

    // Initial wave start
    updateBiomeColors();
    spawnSingleChampionAndPet(false);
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
      const stg = getActiveStageNumber();
      const profile = computeHeroCombatProfile(sv);

      // Detect stage/mode switch
      if (stg !== trackedStage || sv.activeMode !== trackedMode) {
        trackedStage = stg;
        trackedMode = sv.activeMode;
        waveInStage = 1;
        updateBiomeColors();
        spawnSingleChampionAndPet(false);
        spawnEnemyWave(1);
      }

      // Detect live Hero Stance, Pet, Level, or Star upgrade — refresh hero mesh/stats live!
      if (
        sv.hero.activeStance !== trackedStance ||
        sv.hero.activePetId !== trackedPet
      ) {
        trackedStance = sv.hero.activeStance;
        trackedPet = sv.hero.activePetId;
        spawnSingleChampionAndPet(true);
      } else if (
        sv.hero.level !== trackedHeroLv ||
        sv.hero.rankStars !== trackedHeroStars
      ) {
        trackedHeroLv = sv.hero.level;
        trackedHeroStars = sv.hero.rankStars;
        const heroUnit = allies.find((a) => a.isMainHero);
        if (heroUnit) {
          const ratio = heroUnit.hp / heroUnit.maxHp;
          heroUnit.maxHp = profile.maxHp;
          heroUnit.hp = Math.max(1, Math.round(profile.maxHp * ratio));
          heroUnit.atk = profile.atk;
          heroUnit.attackSpeed = profile.attackSpeed;
          heroUnit.critChance = profile.critChancePct;
          heroUnit.critMult = profile.critDamageMult;
        }
      }

      const mainHero = allies.find((a) => a.isMainHero);
      const heroFocusX = mainHero ? mainHero.meshGroup.position.x * 0.35 : 0;
      const heroFocusZ = mainHero ? mainHero.meshGroup.position.z * 0.35 : 0;

      // Camera positioning (Isometric 2.5D / Top-Down Hero Follow / Arena Close)
      let baseCamPos = new THREE.Vector3(0, 10.6, 12.2);
      let lookTarget = new THREE.Vector3(0, 0.4, 0);
      if (sv.settings.cameraAngle === 'topdown') {
        baseCamPos = new THREE.Vector3(heroFocusX, 15.6, 3.4 + heroFocusZ);
        lookTarget = new THREE.Vector3(heroFocusX, 0.3, heroFocusZ);
      } else if (sv.settings.cameraAngle === 'arena') {
        baseCamPos = new THREE.Vector3(0.4 + heroFocusX * 0.5, 7.0, 10.6);
        lookTarget = new THREE.Vector3(heroFocusX * 0.5, 0.5, 0);
      }

      if (shakeTimer > 0) {
        shakeTimer -= rawDt;
        baseCamPos.x += (Math.random() - 0.5) * shakeIntensity;
        baseCamPos.y += (Math.random() - 0.5) * shakeIntensity;
      }
      camera.position.lerp(baseCamPos, 0.14);
      camera.lookAt(lookTarget);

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

      // Astral Spirit Pet & Chapter IV Forest Regen
      if (mainHero && mainHero.hp > 0) {
        if (stg >= 31 && stg <= 40) {
          mainHero.hp = Math.min(mainHero.maxHp, mainHero.hp + mainHero.maxHp * 0.02 * dt);
        }
        if (sv.hero.activePetId === 'pet_astral_spirit') {
          petHealTickTimer -= dt;
          if (petHealTickTimer <= 0) {
            petHealTickTimer = 3.0;
            mainHero.hp = Math.min(
              mainHero.maxHp,
              mainHero.hp + Math.round(mainHero.maxHp * 0.035)
            );
            pushFloatingText(mainHero.meshGroup.position, '+ДУХ ЛИСА!', '#34d399', false);
          }
        }
      }

      // Process Manual Hero Actions from HUD (Dash / Active Skill / Ultimate)
      if (mainHero && mainHero.hp > 0) {
        if (manualActionsRef.current.dash) {
          if (mainHero.dashTimer >= mainHero.dashCooldownMax) {
            executeHeroDash(mainHero);
          }
          manualActionsRef.current.dash = false;
        }
        if (manualActionsRef.current.activeSkill) {
          if (mainHero.activeSkillTimer >= mainHero.activeSkillCooldownMax) {
            executeHeroActiveSkill(mainHero);
          }
          manualActionsRef.current.activeSkill = false;
        }
        if (manualActionsRef.current.ultimate) {
          if (mainHero.ultTimer >= mainHero.ultCooldownMax) {
            executeHeroUltimate(mainHero);
          }
          manualActionsRef.current.ultimate = false;
        }
      }

      // Bastion Citadel Wall Ballista auto-fire!
      const wallsLv = sv.buildings['bastion_walls'] || 0;
      if (wallsLv > 0 && enemies.length > 0) {
        bastionBallistaTimer -= dt;
        if (bastionBallistaTimer <= 0) {
          bastionBallistaTimer = Math.max(1.3, 3.1 - wallsLv * 0.12);
          const target = enemies.find((e) => e.hp > 0);
          if (target) {
            const boltMesh = new THREE.Mesh(
              new THREE.SphereGeometry(0.22, 8, 8),
              new THREE.MeshBasicMaterial({ color: 0xfbbf24 })
            );
            boltMesh.position.set(-6.5, 2.7, 0);
            scene.add(boltMesh);
            projectiles.push({
              mesh: boltMesh,
              fromAlly: true,
              sourceCategory: 'bastion',
              targetUid: target.uid,
              element: 'fire',
              damage: Math.round(profile.atk * (0.45 + wallsLv * 0.12)),
              isCrit: false,
              speed: 14.5,
            });
          }
        }
      }

      // Update Units (Hero + Pet + Turrets + Enemies)
      const allActive = [...allies, ...enemies];
      for (const u of allActive) {
        if (u.hp <= 0) continue;

        // Pet orbits gracefully near the Champion!
        if (u.isPet && mainHero) {
          const orbitX = mainHero.meshGroup.position.x - 0.85 + Math.cos(now * 0.003) * 0.45;
          const orbitZ = mainHero.meshGroup.position.z - 0.95 + Math.sin(now * 0.003) * 0.45;
          u.meshGroup.position.lerp(new THREE.Vector3(orbitX, 0, orbitZ), 0.12);
          const body = u.meshGroup.getObjectByName('unitBody');
          if (body) {
            body.position.y = 1.45 + Math.sin(now * 0.006) * 0.18;
            body.rotation.y += rawDt * 2.4;
          }
        }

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

        // Invulnerability decay & Shield visual ring on Hero
        if (u.isMainHero) {
          if (u.invulnTimer > 0) u.invulnTimer = Math.max(0, u.invulnTimer - dt);
          if (u.shieldRingMesh && u.shieldRingMesh.material instanceof THREE.MeshBasicMaterial) {
            u.shieldRingMesh.material.opacity =
              u.invulnTimer > 0 ? 0.85 : u.shield > 0 ? 0.45 : 0.0;
          }
        }

        // Periodic DoT ticks (Burn & Poison)
        if (!u.isPet && u.burnTimer > 0) {
          u.burnTimer -= dt;
          u.hp = Math.max(0, u.hp - u.maxHp * 0.015 * u.burnStacks * dt);
          if (u.hp <= 0 && !u.isAlly) {
            applyDamageAndStatus(u, 1, 'fire', false, 'hero');
            continue;
          }
        }
        if (!u.isPet && u.poisonTimer > 0) {
          u.poisonTimer -= dt;
          u.hp = Math.max(0, u.hp - u.maxHp * 0.017 * u.poisonStacks * dt);
          if (u.hp <= 0 && !u.isAlly) {
            applyDamageAndStatus(u, 1, 'poison', false, 'hero');
            continue;
          }
        }
        if (u.freezeTimer > 0) u.freezeTimer = Math.max(0, u.freezeTimer - dt);
        if (u.stunTimer > 0) u.stunTimer = Math.max(0, u.stunTimer - dt);
        if (u.armorBreakTimer > 0) u.armorBreakTimer = Math.max(0, u.armorBreakTimer - dt);
        if (u.atkSpeedBuffTimer > 0) u.atkSpeedBuffTimer = Math.max(0, u.atkSpeedBuffTimer - dt);

        // Boss Telegraph Slam execution (Dodgeable by moving/Dashing out of red zone!)
        if (!u.isAlly && u.bossTelegraphTimer !== undefined && u.bossTelegraphTimer > 0) {
          u.bossTelegraphTimer -= dt;
          telegraphMat.opacity = 0.48 + Math.sin(now * 0.025) * 0.22;
          if (u.bossTelegraphTimer <= 0) {
            telegraphMat.opacity = 0;
            soundEngine.playReactionExplosion();
            const slamCenter = u.bossSlamTargetPos || telegraphMesh.position;
            spawnBurstParticles(slamCenter, '#f43f5e', 16);
            allies.forEach((al) => {
              if (al.hp > 0 && !al.isPet) {
                const distToSlam = al.meshGroup.position.distanceTo(slamCenter);
                if (distToSlam <= 3.15) {
                  applyDamageAndStatus(al, u.atk * 1.85, 'fire', true, 'enemy');
                } else if (al.isMainHero) {
                  pushFloatingText(al.meshGroup.position, '✨ ВЫШЕЛ ИЗ ЗОНЫ УДАРА!', '#34d399', true);
                }
              }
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
            body.material.emissiveIntensity = u.freezeTimer > 0 ? 0.5 : 0.22;
          }
        }

        if (!u.isPet) {
          const hpRatio = Math.max(0.01, u.hp / u.maxHp);
          u.hpFillMesh.scale.x = hpRatio;
        }

        if (u.stunTimer > 0) continue;

        // Charge Cooldowns for Main Hero
        if (u.isMainHero) {
          const astralCdMult = stg >= 41 ? 1.2 : 1.0;
          const cdGain = dt * profile.cooldownSpeedMult * astralCdMult;
          u.dashTimer = Math.min(u.dashCooldownMax, u.dashTimer + dt);
          u.activeSkillTimer = Math.min(u.activeSkillCooldownMax, u.activeSkillTimer + cdGain);
          u.ultTimer = Math.min(u.ultCooldownMax, u.ultTimer + cdGain);

          if (sv.settings.autoCastSkills && enemies.some((e) => e.hp > 0)) {
            if (u.ultTimer >= u.ultCooldownMax) {
              executeHeroUltimate(u);
            } else if (u.activeSkillTimer >= u.activeSkillCooldownMax) {
              executeHeroActiveSkill(u);
            }
          }
        }

        // Target selection (Enemies never target the immortal floating Pet)
        const opponents = u.isAlly
          ? enemies.filter((e) => e.hp > 0)
          : allies.filter((a) => a.hp > 0 && !a.isPet);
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

        // Move into range (except stationary turrets & orbiting pet)
        if (!u.isPet && minDist > u.range && u.moveSpeed > 0) {
          const dir = nearest.meshGroup.position.clone().sub(u.meshGroup.position).normalize();
          u.meshGroup.position.addScaledVector(dir, u.moveSpeed * slowMult * dt);
          u.meshGroup.position.x = Math.max(-5.6, Math.min(6.8, u.meshGroup.position.x));
          u.meshGroup.position.z = Math.max(-3.8, Math.min(3.8, u.meshGroup.position.z));
          u.meshGroup.position.y = Math.abs(Math.sin(now * 0.013)) * 0.14;
        } else {
          if (!u.isPet) u.meshGroup.position.y = 0;
          const speedBuff = u.atkSpeedBuffTimer > 0 ? 1.45 : 1.0;
          u.cooldownTimer -= dt * u.attackSpeed * slowMult * speedBuff;
          if (u.cooldownTimer <= 0) {
            u.cooldownTimer = 1.0;
            u.attackCount++;

            // Enemy Shaman Healer
            if (!u.isAlly && u.blueprint?.archetype === 'healer') {
              const wounded = enemies.find((e) => e.hp > 0 && e.hp < e.maxHp * 0.85);
              if (wounded) {
                wounded.hp = Math.min(
                  wounded.maxHp,
                  wounded.hp + Math.round(wounded.maxHp * 0.12)
                );
                pushFloatingText(wounded.meshGroup.position, '+ХИЛ', '#c084fc', false);
                continue;
              }
            }

            // Enemy Kamikaze explodes on contact!
            if (!u.isAlly && u.blueprint?.archetype === 'kamikaze') {
              applyDamageAndStatus(nearest, u.atk * 1.85, 'lightning', true, 'enemy');
              u.hp = 0;
              scene.remove(u.meshGroup);
              continue;
            }

            // Chapter III Forge Overheat (+15% crit chance on stages 21..30)
            const biomeCritBonus = u.isAlly && stg >= 21 && stg <= 30 ? 15 : 0;
            const isCrit = Math.random() * 100 < u.critChance + biomeCritBonus;
            const dmg = isCrit ? u.atk * u.critMult : u.atk;

            if (!u.isAlly && u.eliteAffix === 'vampiric') {
              u.hp = Math.min(u.maxHp, u.hp + Math.round(dmg * 0.25));
            }

            const srcCat: 'hero' | 'summon' | 'enemy' = !u.isAlly
              ? 'enemy'
              : u.isMainHero
                ? 'hero'
                : 'summon';

            if (u.range > 2.6 || u.isPet) {
              const projColor = new THREE.Color(ELEMENT_META[u.element].color);
              const projMesh = new THREE.Mesh(
                new THREE.SphereGeometry(u.isPet ? 0.15 : 0.19, 8, 8),
                new THREE.MeshBasicMaterial({ color: projColor })
              );
              projMesh.position.copy(u.meshGroup.position);
              projMesh.position.y = u.isPet ? 1.4 : 0.95;
              scene.add(projMesh);
              projectiles.push({
                mesh: projMesh,
                fromAlly: u.isAlly,
                sourceCategory: srcCat,
                targetUid: nearest.uid,
                element: u.element,
                damage: dmg,
                isCrit,
                speed: 14,
              });
            } else {
              applyDamageAndStatus(nearest, dmg, u.element, isCrit, srcCat);

              // Bastion Guard Stance Thorns reflection when enemy hits melee!
              if (!u.isAlly && nearest.isMainHero && profile.thornsReflectPct > 0) {
                applyDamageAndStatus(
                  u,
                  Math.max(2, Math.round((dmg * profile.thornsReflectPct) / 100)),
                  'fire',
                  false,
                  'hero'
                );
              }
            }

            // Boss Trophy `trophy_tesla_coil` (every 4th hero attack fires chain lightning at 3 foes!)
            if (
              u.isMainHero &&
              u.attackCount % 4 === 0 &&
              sv.bossTrophies.includes('trophy_tesla_coil')
            ) {
              enemies
                .filter((e) => e.hp > 0)
                .slice(0, 3)
                .forEach((chainTarget) => {
                  applyDamageAndStatus(
                    chainTarget,
                    Math.round(u.atk * 0.85),
                    'lightning',
                    true,
                    'hero'
                  );
                });
              pushFloatingText(u.meshGroup.position, '⚡ ЦЕПНОЙ РЕЗОНАТОР!', '#fde047', false);
            }
          }
        }
      }

      // Clean dead units
      allies = allies.filter((a) => a.hp > 0);
      enemies = enemies.filter((e) => e.hp > 0);

      // Update Projectiles
      const remainingProj: SimProjectile[] = [];
      for (const p of projectiles) {
        const pool = p.fromAlly
          ? enemies
          : allies.filter((a) => !a.isPet);
        const target = pool.find((t) => t.uid === p.targetUid && t.hp > 0) || pool[0];
        if (!target) {
          scene.remove(p.mesh);
          continue;
        }
        const targetPos = target.meshGroup.position.clone();
        targetPos.y = 0.85;
        const dist = p.mesh.position.distanceTo(targetPos);
        if (dist < 0.48) {
          applyDamageAndStatus(
            target,
            p.damage,
            p.element,
            p.isCrit,
            p.sourceCategory
          );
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

      // Wave / Hero Defeat Progression Check
      const championAlive = allies.some((a) => a.isMainHero && a.hp > 0);
      if (!championAlive) {
        waveTransitionTimer += rawDt;
        if (waveTransitionTimer > 1.05) {
          waveTransitionTimer = 0;
          waveInStage = 1;
          callbacksRef.current.onHeroDefeated();
          spawnSingleChampionAndPet(false);
          spawnEnemyWave(1);
        }
      } else if (enemies.length === 0) {
        waveTransitionTimer += rawDt;
        if (waveTransitionTimer > 0.72) {
          waveTransitionTimer = 0;
          const heroAfterWave = allies.find((a) => a.isMainHero);
          if (heroAfterWave) {
            const healPct = stg <= 10 ? 0.1 : 0.06;
            heroAfterWave.hp = Math.min(
              heroAfterWave.maxHp,
              heroAfterWave.hp + Math.round(heroAfterWave.maxHp * healPct)
            );
          }

          if (waveInStage < 4) {
            waveInStage++;
            callbacksRef.current.onStageWaveCleared(false, false);
            spawnEnemyWave(waveInStage);
          } else {
            const wasMajorBoss = stg % 5 === 0;
            waveInStage = 1;
            callbacksRef.current.onStageWaveCleared(true, wasMajorBoss);
            updateBiomeColors();
            spawnSingleChampionAndPet(false);
            spawnEnemyWave(1);
          }
        }
      }

      // Push HUD Snapshot every ~130ms
      uiSyncTimer += rawDt;
      if (uiSyncTimer >= 0.13) {
        uiSyncTimer = 0;
        const bossUnit = enemies.find((e) => e.blueprint?.archetype === 'boss');
        const goblinUnit = enemies.find((e) => e.blueprint?.archetype === 'golden_goblin');
        const stance =
          HERO_STANCES.find((s) => s.id === sv.hero.activeStance) || HERO_STANCES[0];
        const hUnit = allies.find((a) => a.isMainHero);
        const activeTurrets = allies.filter((a) => a.isSummonTurret && a.hp > 0).length;

        callbacksRef.current.onSnapshotUpdate({
          waveInStage,
          enemiesAlive: enemies.length,
          bossName: bossUnit ? bossUnit.name : null,
          bossHpPct: bossUnit
            ? Math.max(0, Math.round((bossUnit.hp / bossUnit.maxHp) * 100))
            : null,
          bossEnraged: Boolean(bossUnit?.bossPhase2Triggered),
          bossSlamWarning: Boolean(
            bossUnit?.bossTelegraphTimer && bossUnit.bossTelegraphTimer > 0
          ),
          goblinActive: Boolean(goblinUnit),
          comboCount,
          currentDps,
          heroHud: {
            name: sv.hero.customName || 'Чемпион Бастиона',
            stanceName: stance.name,
            element: stance.element,
            colorHex: stance.colorHex,
            hp: hUnit ? Math.round(hUnit.hp) : 0,
            maxHp: hUnit ? hUnit.maxHp : profile.maxHp,
            shield: hUnit ? Math.round(hUnit.shield) : 0,
            dashChargePct: hUnit
              ? Math.min(100, Math.round((hUnit.dashTimer / hUnit.dashCooldownMax) * 100))
              : 100,
            activeSkillName: stance.activeSkillName,
            activeSkillChargePct: hUnit
              ? Math.min(
                  100,
                  Math.round((hUnit.activeSkillTimer / hUnit.activeSkillCooldownMax) * 100)
                )
              : 0,
            ultName: stance.ultName,
            ultChargePct: hUnit
              ? Math.min(100, Math.round((hUnit.ultTimer / hUnit.ultCooldownMax) * 100))
              : 0,
            heroDamage: Math.round(heroTotalDmg),
            summonDamage: Math.round(summonTotalDmg),
            bastionDamage: Math.round(bastionTotalDmg),
            activeSummonsCount: activeTurrets + (sv.hero.activePetId ? 1 : 0),
          },
          floatingTexts: [...floatingTexts],
        });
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

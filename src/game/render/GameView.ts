// 3D 畫面：每幀推進遊戲邏輯，再把法師、魔物、飛彈、晶石、特效畫出來。
import * as THREE from "three";
import { mergeGeometries } from "three/examples/jsm/utils/BufferGeometryUtils.js";
import type { EnemyKind } from "../data/enemies";
import { MAP_HALF, Sim, type SimEvent, type SwordTier } from "../core/sim";
import { buildGraveyard, type MapScene } from "./graveyard";
import { buildForest } from "./forest";
import { buildTundra } from "./tundra";
import { buildInferno } from "./inferno";
import type { ChapterId } from "../data/chapters";

const MAP_BUILDERS: Record<ChapterId, () => MapScene> = { graveyard: buildGraveyard, forest: buildForest, tundra: buildTundra, inferno: buildInferno };
import { AVATAR_LOOK, Character, HERO_LOOK, SHEN_LOOK, bossLook, charactersReady, loadCharacters } from "./characters";
import { HEROES } from "../data/heroes";
import { ball, build, cyl, box } from "./geo";
import { makeMonsterStyles, type MonsterStyle, ProcBoss, SMALL_KINDS, type SmallKind } from "./monsters";
import { Bolts, Particles, Rings } from "./fx";
import type { Sfx } from "../../audio/sfx";
import { LAW_BY_ID, type SpellId, type TimeLawId } from "../data/magic";

export interface HudSnapshot {
  hp: number;
  maxHp: number;
  xp: number;
  nextXp: number;
  level: number;
  time: number;
  kills: number;
  dashCd: number;
  dashMax: number;
  boss: { name: string; hp: number; maxHp: number; final: boolean } | null;
  weapons: { id: string; level: number }[];
  enemies: number;
  fps: number;
  quality: QualityLevel;
  spells: { id: SpellId; cd: number; max: number }[];
  combo: { id: SpellId; left: number; window: number } | null;
  sand: number;
  law: TimeLawId;
  laws: TimeLawId[];
  activeLaw: { id: TimeLawId; left: number; dur: number } | null;
  /** 有青霄劍陣時：幾把、現在環繞幾把 */
  swords: { tier: number; ready: number } | null;
}

export interface ViewCallbacks {
  onHud: (h: HudSnapshot) => void;
  onEvent: (e: SimEvent) => void;
  /** 小提示（例如自動降低畫質） */
  onNotice?: (text: string) => void;
}

export type Quality = "auto" | "high" | "medium" | "low";
export type QualityLevel = "high" | "medium" | "low";
export const QUALITY_NAME: Record<QualityLevel, string> = { high: "高", medium: "中", low: "低" };

/** 自動畫質的起點：手機小螢幕從「中」開始 */
function guessQuality(): QualityLevel {
  const coarse = typeof matchMedia !== "undefined" && matchMedia("(pointer: coarse)").matches;
  const small = Math.min(window.screen?.width ?? 1200, window.screen?.height ?? 800) < 900;
  return coarse && small ? "medium" : "high";
}

const MAX_ENEMY = 380;
const MAX_MISSILE = 320;
const MAX_BULLET = 420;
const MAX_GEM = 700;
const PITCH = 0.86; // 鏡頭俯角（弧度）

interface BossFig {
  char: Character | ProcBoss;
  rune: THREE.Mesh;
  light: THREE.PointLight;
  dying: number;
}

export class GameView {
  readonly renderer: THREE.WebGLRenderer;
  readonly scene = new THREE.Scene();
  readonly camera = new THREE.PerspectiveCamera(42, 1, 0.5, 260);
  sim: Sim;
  paused = false;
  /** 鏡頭水平角度 */
  camYaw = 0;
  zoom = 1;

  private map: MapScene;
  private hero: Character;
  private heroLight: THREE.PointLight;
  private staffOrb: THREE.Mesh;
  private aura: THREE.Group;
  private auraDisc: THREE.Mesh;
  private auraPulse = 0;
  private moon: THREE.DirectionalLight;
  private styles: Record<SmallKind, MonsterStyle>;
  private enemyMeshes = {} as Record<SmallKind, THREE.InstancedMesh>;
  private shadows: THREE.InstancedMesh;
  private bosses = new Map<number, BossFig>();
  private missileCore: THREE.InstancedMesh;
  private missileGlow: THREE.InstancedMesh;
  private blades: THREE.InstancedMesh;
  private bombs: THREE.InstancedMesh;
  private bulletCore: THREE.InstancedMesh;
  private bulletGlow: THREE.InstancedMesh;
  private gems: THREE.InstancedMesh;
  readonly particles = new Particles();
  private rings = new Rings();
  private bolts = new Bolts();
  private chains = new Bolts(200, 0x47d7ff, 0xe8fbff);
  private fireCore: THREE.InstancedMesh;
  private fireGlow: THREE.InstancedMesh;
  private zoneMeshes: THREE.Mesh[] = [];
  private zoneTex: THREE.Texture;
  private meteorRocks: { mesh: THREE.Mesh; warn: THREE.Mesh; fill: THREE.Mesh; x: number; z: number; delay: number; total: number; on: boolean }[] = [];
  private clock: THREE.Group;
  private clockHand: THREE.Mesh;
  private hitStop = 0;
  private hemi: THREE.HemisphereLight;
  private ambient: THREE.AmbientLight;
  private mapChapter: ChapterId = "graveyard";
  private auraRing!: THREE.Mesh;
  private orbitSwords: THREE.InstancedMesh;
  private swordShots: THREE.InstancedMesh;
  private feathers: THREE.InstancedMesh;
  private ghostHeads: THREE.InstancedMesh;
  private talismanCards: THREE.InstancedMesh;
  private pillarPool: { mesh: THREE.Mesh; t: number }[] = [];
  private formationTex: THREE.Texture;
  private shieldBubble: THREE.Mesh;
  private avatar: { char: Character; t: number } | null = null;
  private slowField: THREE.Group;
  private chestMeshes: THREE.InstancedMesh;
  private chestBeams: THREE.InstancedMesh;
  private slowFieldTicks: THREE.Mesh;
  private numbers: HTMLDivElement;
  private numPool: { el: HTMLSpanElement; x: number; y: number; z: number; t: number; life: number }[] = [];
  private numNext = 0;

  private camTarget = new THREE.Vector3();
  private shake = 0;
  private time = 0;
  private raf = 0;
  private last = 0;
  private hudTimer = 0;
  private fpsFrames = 0;
  private fpsTime = 0;
  private fps = 60;
  private qualitySetting: Quality = "auto";
  quality: QualityLevel = "high";
  private slowWindows = 0;
  private fpsWarmup = 4;
  private keys = new Set<string>();
  private stick = { x: 0, y: 0 };
  private resizeObs: ResizeObserver;
  private tmp = new THREE.Object3D();
  private col = new THREE.Color();
  private lastShootAnim = 0;
  private hitSoundCd = 0;
  private dead = false;
  private disposed = false;
  private drag: { id: number; x: number; y: number; yaw: number; pitch: number } | null = null;
  /** 鏡頭俯角（弧度）：上下拖曳可以調 */
  camPitch = PITCH;

  constructor(
    private container: HTMLElement,
    sim: Sim,
    private cb: ViewCallbacks,
    private sfx: Sfx,
    quality: Quality = "auto",
  ) {
    this.sim = sim;
    const renderer = new THREE.WebGLRenderer({ antialias: true, powerPreference: "high-performance" });
    this.renderer = renderer;
    renderer.shadowMap.enabled = true;
    renderer.shadowMap.type = THREE.PCFShadowMap;
    renderer.toneMapping = THREE.ACESFilmicToneMapping;
    renderer.toneMappingExposure = 1.4;
    renderer.outputColorSpace = THREE.SRGBColorSpace;
    renderer.domElement.className = "game-canvas";
    container.appendChild(renderer.domElement);

    // 地圖、燈光、霧
    this.hemi = new THREE.HemisphereLight(0xa8b0ee, 0x3a3226, 1.7);
    this.ambient = new THREE.AmbientLight(0x5a5680, 0.8);
    this.scene.add(this.hemi, this.ambient);
    const moon = new THREE.DirectionalLight(0xc6d0ff, 1.7);
    moon.castShadow = true;
    const sc = moon.shadow.camera;
    sc.left = -26;
    sc.right = 26;
    sc.top = 26;
    sc.bottom = -26;
    sc.near = 1;
    sc.far = 80;
    moon.shadow.bias = -0.0008;
    this.moon = moon;
    this.scene.add(moon, moon.target);
    this.qualitySetting = quality;
    this.applyQuality(quality === "auto" ? guessQuality() : quality, true);
    this.map = this.loadMap(sim.chapter);

    // 法師
    this.hero = new Character(this.heroLook());
    this.scene.add(this.hero.root);
    this.heroLight = new THREE.PointLight(0xa58bff, 7, 11, 1.6);
    this.scene.add(this.heroLight);
    this.staffOrb = new THREE.Mesh(new THREE.SphereGeometry(0.09, 10, 8), new THREE.MeshBasicMaterial({ color: 0xe0d4ff }));
    const orbGlow = new THREE.Mesh(
      new THREE.SphereGeometry(0.26, 10, 8),
      new THREE.MeshBasicMaterial({ color: 0x9b7bff, transparent: true, opacity: 0.35, blending: THREE.AdditiveBlending, depthWrite: false }),
    );
    this.staffOrb.add(orbGlow);
    this.scene.add(this.staffOrb);
    loadCharacters().then(() => {
      if (this.disposed || !charactersReady()) return;
      this.scene.remove(this.hero.root);
      this.hero.dispose();
      this.hero = new Character(this.heroLook());
      this.scene.add(this.hero.root);
      for (const [id, f] of this.bosses) {
        if (!f.char.placeholder) continue;
        const e = this.sim.enemies.find((x) => x.id === id);
        if (e && e.kind !== "lord") continue;
        this.scene.remove(f.char.root);
        f.char = new Character(bossLook(!!e?.boss?.final));
        this.scene.add(f.char.root);
      }
    });

    // 守護光環
    this.aura = new THREE.Group();
    const auraTex = radialTexture("rgba(255,255,255,0.55)", "rgba(255,255,255,0)");
    this.auraDisc = new THREE.Mesh(
      new THREE.CircleGeometry(1, 40),
      new THREE.MeshBasicMaterial({ map: auraTex, transparent: true, opacity: 0.5, blending: THREE.AdditiveBlending, depthWrite: false }),
    );
    this.auraDisc.rotation.x = -Math.PI / 2;
    const auraRing = new THREE.Mesh(
      new THREE.RingGeometry(0.95, 1, 64),
      new THREE.MeshBasicMaterial({ color: 0xffe08a, transparent: true, opacity: 0.6, blending: THREE.AdditiveBlending, depthWrite: false }),
    );
    auraRing.rotation.x = -Math.PI / 2;
    // 光環圈永遠畫在最上層：法師被樹或墓碑擋住時也看得到位置
    (auraRing.material as THREE.MeshBasicMaterial).depthTest = false;
    auraRing.renderOrder = 20;
    this.auraRing = auraRing;
    this.aura.add(this.auraDisc, auraRing);
    this.aura.position.y = 0.05;
    this.scene.add(this.aura);

    // 小怪
    this.styles = makeMonsterStyles();
    const mk = (s: MonsterStyle) => {
      const m = new THREE.InstancedMesh(s.geo, s.material, MAX_ENEMY);
      m.instanceColor = new THREE.InstancedBufferAttribute(new Float32Array(MAX_ENEMY * 3).fill(1), 3);
      m.count = 0;
      m.castShadow = false;
      m.frustumCulled = false;
      this.scene.add(m);
      return m;
    };
    for (const k of SMALL_KINDS) this.enemyMeshes[k] = mk(this.styles[k]);
    this.shadows = new THREE.InstancedMesh(
      new THREE.CircleGeometry(1, 16),
      new THREE.MeshBasicMaterial({ map: radialTexture("rgba(0,0,0,0.55)", "rgba(0,0,0,0)"), transparent: true, depthWrite: false }),
      MAX_ENEMY + 8,
    );
    this.shadows.rotation.x = 0;
    this.shadows.frustumCulled = false;
    this.shadows.count = 0;
    this.scene.add(this.shadows);

    // 法術與子彈
    const additive = (color: number, opacity = 1) =>
      new THREE.MeshBasicMaterial({ color, transparent: opacity < 1, opacity, blending: opacity < 1 ? THREE.AdditiveBlending : THREE.NormalBlending, depthWrite: opacity >= 1 });
    const sphere = new THREE.SphereGeometry(1, 10, 8);
    this.missileCore = new THREE.InstancedMesh(sphere, additive(0xe6f8ff), MAX_MISSILE);
    this.missileGlow = new THREE.InstancedMesh(sphere, additive(0x38bdf8, 0.45), MAX_MISSILE);
    const crescent = new THREE.TorusGeometry(0.42, 0.07, 6, 18, Math.PI * 1.35);
    crescent.rotateX(Math.PI / 2);
    this.blades = new THREE.InstancedMesh(crescent, additive(0x5eead4), 60);
    this.bombs = new THREE.InstancedMesh(new THREE.IcosahedronGeometry(0.28, 1), new THREE.MeshLambertMaterial({ color: 0x3a2a24, emissive: 0xff7a1a }), 40);
    this.bombs.instanceColor = new THREE.InstancedBufferAttribute(new Float32Array(40 * 3).fill(1), 3);
    this.bulletCore = new THREE.InstancedMesh(sphere, additive(0xfff4f0), MAX_BULLET);
    this.bulletGlow = new THREE.InstancedMesh(sphere, additive(0xffffff, 0.6), MAX_BULLET);
    this.bulletGlow.instanceColor = new THREE.InstancedBufferAttribute(new Float32Array(MAX_BULLET * 3).fill(1), 3);
    this.gems = new THREE.InstancedMesh(new THREE.OctahedronGeometry(0.2, 0), new THREE.MeshBasicMaterial({ color: 0xffffff }), MAX_GEM);
    this.gems.instanceColor = new THREE.InstancedBufferAttribute(new Float32Array(MAX_GEM * 3).fill(1), 3);
    for (const m of [this.missileCore, this.missileGlow, this.blades, this.bombs, this.bulletCore, this.bulletGlow, this.gems]) {
      m.count = 0;
      m.frustumCulled = false;
      this.scene.add(m);
    }
    this.scene.add(this.particles.points, this.rings.group, this.bolts.core, this.bolts.glow, this.chains.core, this.chains.glow);

    // 火球
    this.fireCore = new THREE.InstancedMesh(sphere, additive(0xfff0c8), 40);
    this.fireGlow = new THREE.InstancedMesh(sphere, additive(0xff6a1a, 0.55), 40);
    for (const m of [this.fireCore, this.fireGlow]) {
      m.count = 0;
      m.frustumCulled = false;
      this.scene.add(m);
    }
    this.zoneTex = radialTexture("rgba(255,140,50,0.75)", "rgba(255,60,20,0)");

    // 時間法則的金色時鐘盤
    this.clock = new THREE.Group();
    const dialMat = new THREE.MeshBasicMaterial({ color: 0xf3d38f, transparent: true, opacity: 0.42, blending: THREE.AdditiveBlending, depthWrite: false, side: THREE.DoubleSide });
    const dial = new THREE.Mesh(new THREE.RingGeometry(2.6, 2.75, 64), dialMat);
    const dial2 = new THREE.Mesh(new THREE.RingGeometry(1.9, 1.96, 64), dialMat);
    this.clock.add(dial, dial2);
    for (let i = 0; i < 12; i++) {
      const tick = new THREE.Mesh(new THREE.PlaneGeometry(0.08, i % 3 === 0 ? 0.55 : 0.3), dialMat);
      const a = (i / 12) * Math.PI * 2;
      tick.position.set(Math.sin(a) * 2.35, Math.cos(a) * 2.35, 0);
      tick.rotation.z = -a;
      this.clock.add(tick);
    }
    this.clockHand = new THREE.Mesh(new THREE.PlaneGeometry(0.1, 1.8), dialMat);
    this.clockHand.geometry.translate(0, 0.9, 0);
    this.clock.add(this.clockHand);
    this.clock.rotation.x = -Math.PI / 2;
    this.clock.visible = false;
    this.scene.add(this.clock);

    // 沈青川：環身飛劍、齊射飛劍、天鵬金羽、幽冥鬼首、定神符
    const swordGeo = build([
      { geo: box(0.07, 0.03, 0.9), color: 0xe8fbff, pos: [0, 0, 0.25] },
      { geo: cyl(0, 0.05, 0.18, 4), color: 0xe8fbff, pos: [0, 0, 0.78], rot: [Math.PI / 2, 0, 0] },
      { geo: box(0.26, 0.05, 0.06), color: 0x8fd8ff, pos: [0, 0, -0.22] },
      { geo: box(0.05, 0.05, 0.22), color: 0x4a6ad8, pos: [0, 0, -0.36] },
    ]);
    const swordMat = new THREE.MeshBasicMaterial({ vertexColors: true });
    this.orbitSwords = new THREE.InstancedMesh(swordGeo, swordMat, 120);
    this.swordShots = new THREE.InstancedMesh(swordGeo, swordMat, 60);
    const featherGeo = build([{ geo: cyl(0, 0.12, 0.7, 4), color: 0xffe9a0, rot: [Math.PI / 2, 0, 0], scale: [1, 1, 0.35] }]);
    this.feathers = new THREE.InstancedMesh(featherGeo, new THREE.MeshBasicMaterial({ vertexColors: true }), 160);
    const skullGeo = build([
      { geo: ball(0.55, 12, 10), color: 0x2a3a2a, scale: [1, 0.95, 1.1] },
      { geo: box(0.5, 0.22, 0.4), color: 0x1a2a1a, pos: [0, -0.42, 0.25] },
      { geo: ball(0.13, 8, 6), color: 0x8bff9a, pos: [-0.2, 0.08, 0.48] },
      { geo: ball(0.13, 8, 6), color: 0x8bff9a, pos: [0.2, 0.08, 0.48] },
      { geo: cyl(0.02, 0.1, 0.5, 5), color: 0x2a3a2a, pos: [-0.38, 0.45, -0.1], rot: [-0.5, 0, 0.6] },
      { geo: cyl(0.02, 0.1, 0.5, 5), color: 0x2a3a2a, pos: [0.38, 0.45, -0.1], rot: [-0.5, 0, -0.6] },
    ]);
    this.ghostHeads = new THREE.InstancedMesh(skullGeo, new THREE.MeshLambertMaterial({ vertexColors: true, emissive: 0x1a6a2a }), 12);
    this.talismanCards = new THREE.InstancedMesh(
      new THREE.PlaneGeometry(0.28, 0.5),
      new THREE.MeshBasicMaterial({ map: talismanTexture(), side: THREE.DoubleSide, transparent: true }),
      20,
    );
    for (const m of [this.orbitSwords, this.swordShots, this.feathers, this.ghostHeads, this.talismanCards]) {
      m.count = 0;
      m.frustumCulled = false;
      this.scene.add(m);
    }
    this.formationTex = formationTexture();
    this.shieldBubble = new THREE.Mesh(
      new THREE.SphereGeometry(1.1, 24, 16),
      new THREE.MeshBasicMaterial({ color: 0xd8c4ff, transparent: true, opacity: 0.16, blending: THREE.AdditiveBlending, depthWrite: false }),
    );
    this.shieldBubble.visible = false;
    this.scene.add(this.shieldBubble);

    // 遲滯領域：腳下一圈像錶盤的金藍光圈
    this.slowField = new THREE.Group();
    const sfMat = new THREE.MeshBasicMaterial({ color: 0x9fd8ff, transparent: true, opacity: 0.5, blending: THREE.AdditiveBlending, depthWrite: false });
    const sfRing = new THREE.Mesh(new THREE.RingGeometry(0.97, 1, 72), sfMat);
    sfRing.rotation.x = -Math.PI / 2;
    const sfDisc = new THREE.Mesh(
      new THREE.CircleGeometry(1, 48),
      new THREE.MeshBasicMaterial({ color: 0x5aa8ff, transparent: true, opacity: 0.07, blending: THREE.AdditiveBlending, depthWrite: false }),
    );
    sfDisc.rotation.x = -Math.PI / 2;
    const tickGeos: THREE.BufferGeometry[] = [];
    for (let i = 0; i < 12; i++) {
      const g = new THREE.PlaneGeometry(0.03, i % 3 === 0 ? 0.14 : 0.07);
      g.translate(0, 0.93, 0);
      g.rotateZ((i / 12) * Math.PI * 2);
      tickGeos.push(g);
    }
    this.slowFieldTicks = new THREE.Mesh(
      mergeGeometries(tickGeos)!,
      new THREE.MeshBasicMaterial({ color: 0xffe3a0, transparent: true, opacity: 0.7, blending: THREE.AdditiveBlending, depthWrite: false, side: THREE.DoubleSide }),
    );
    this.slowFieldTicks.rotation.x = -Math.PI / 2;
    this.slowField.add(sfDisc, sfRing, this.slowFieldTicks);
    this.slowField.visible = false;
    this.scene.add(this.slowField);

    // 寶箱：金邊木箱＋一道光柱，遠遠就看得到
    const chestGeo = build([
      { geo: box(0.9, 0.5, 0.6), color: 0x7a4a24, pos: [0, 0.25, 0] },
      { geo: box(0.94, 0.22, 0.64), color: 0x8a5a2a, pos: [0, 0.62, 0] },
      { geo: box(0.96, 0.06, 0.66), color: 0xffcf4a, pos: [0, 0.5, 0] },
      { geo: box(0.08, 0.74, 0.66), color: 0xffcf4a, pos: [-0.3, 0.37, 0] },
      { geo: box(0.08, 0.74, 0.66), color: 0xffcf4a, pos: [0.3, 0.37, 0] },
      { geo: box(0.16, 0.16, 0.06), color: 0xfff0a0, pos: [0, 0.45, 0.33] },
    ]);
    this.chestMeshes = new THREE.InstancedMesh(chestGeo, new THREE.MeshLambertMaterial({ vertexColors: true, emissive: 0x3a2400 }), 16);
    const beamGeo = new THREE.CylinderGeometry(0.35, 0.6, 7, 12, 1, true);
    beamGeo.translate(0, 3.5, 0);
    this.chestBeams = new THREE.InstancedMesh(
      beamGeo,
      new THREE.MeshBasicMaterial({ color: 0xffd36a, transparent: true, opacity: 0.25, blending: THREE.AdditiveBlending, depthWrite: false, side: THREE.DoubleSide }),
      16,
    );
    for (const m of [this.chestMeshes, this.chestBeams]) {
      m.count = 0;
      m.frustumCulled = false;
      this.scene.add(m);
    }
    this.applyHeroStyle();

    // 傷害數字（HTML 疊在畫面上）
    this.numbers = document.createElement("div");
    this.numbers.className = "dmg-layer";
    container.appendChild(this.numbers);
    for (let i = 0; i < 40; i++) {
      const el = document.createElement("span");
      el.className = "dmg";
      this.numbers.appendChild(el);
      this.numPool.push({ el, x: 0, y: 0, z: 0, t: 1, life: 1 });
    }

    // 輸入
    window.addEventListener("keydown", this.onKeyDown);
    window.addEventListener("keyup", this.onKeyUp);
    window.addEventListener("blur", this.onBlur);
    renderer.domElement.addEventListener("wheel", this.onWheel, { passive: false });
    container.addEventListener("pointerdown", this.onPointerDown);
    window.addEventListener("pointermove", this.onPointerMove);
    window.addEventListener("pointerup", this.onPointerUp);
    window.addEventListener("pointercancel", this.onPointerUp);
    renderer.domElement.addEventListener("contextmenu", (e) => e.preventDefault());

    this.resizeObs = new ResizeObserver(() => this.resize());
    this.resizeObs.observe(container);
    this.resize();
    this.snapCamera();
    this.last = performance.now();
    this.raf = requestAnimationFrame(this.frame);
  }

  // ───────── 公開操作 ─────────
  setStick(x: number, y: number): void {
    this.stick.x = x;
    this.stick.y = y;
  }

  private heroLook() {
    return this.sim.player.hero === "shen" ? SHEN_LOOK : HERO_LOOK;
  }

  /** 光環顏色跟著主角 */
  private applyHeroStyle(): void {
    const c = HEROES[this.sim.player.hero].aura.color;
    (this.auraDisc.material as THREE.MeshBasicMaterial).color.set(c);
    (this.auraRing.material as THREE.MeshBasicMaterial).color.set(c);
  }

  /** 第幾格的招式（1／2／3 鍵） */
  castSlot(i: number): void {
    this.castSpell(HEROES[this.sim.player.hero].skills[i]);
  }

  /** 換飛劍把數：12 → 36 → 108 → 12 */
  cycleSwordTier(): SwordTier {
    const order: SwordTier[] = [12, 36, 108];
    const next = order[(order.indexOf(this.sim.swordTier) + 1) % 3];
    this.sim.setSwordTier(next);
    this.rings.spawn(this.sim.player.x, this.sim.player.z, 0x8fd8ff, 3.5, 0.5);
    return next;
  }

  castSpell(id: SpellId): void {
    if (!this.paused) this.sim.castSpell(id);
  }

  castLaw(): void {
    if (!this.paused) this.sim.castLaw();
  }

  cycleLaw(): void {
    this.sim.cycleLaw();
  }

  rotate(delta: number): void {
    this.camYaw += delta;
  }

  dash(): void {
    if (!this.paused) this.sim.dash();
  }

  /** 依章節蓋地圖、換燈光和霧 */
  private loadMap(chapter: ChapterId): MapScene {
    const map = MAP_BUILDERS[chapter]();
    this.mapChapter = chapter;
    this.scene.add(map.group);
    this.sim.setColliders(map.colliders);
    this.scene.background = new THREE.Color(map.fogColor);
    this.scene.fog = new THREE.FogExp2(map.fogColor, map.fogDensity ?? 0.017);
    const l = map.lights ?? { sky: 0xa8b0ee, ground: 0x3a3226, hemi: 1.7, ambient: 0x5a5680, ambientI: 0.8, sun: 0xc6d0ff, sunI: 1.7 };
    this.hemi.color.setHex(l.sky);
    this.hemi.groundColor.setHex(l.ground);
    this.hemi.intensity = l.hemi;
    this.ambient.color.setHex(l.ambient);
    this.ambient.intensity = l.ambientI;
    this.moon.color.setHex(l.sun);
    this.moon.intensity = l.sunI;
    return map;
  }

  private unloadMap(): void {
    this.scene.remove(this.map.group);
    this.map.group.traverse((o) => {
      const m = o as THREE.Mesh;
      if (m.geometry) m.geometry.dispose();
      const mat = m.material as THREE.Material | THREE.Material[] | undefined;
      if (Array.isArray(mat)) mat.forEach((x) => x.dispose());
      else mat?.dispose();
    });
  }

  /** 換一場新的遊戲 */
  reset(sim: Sim): void {
    this.sim = sim;
    if (sim.chapter !== this.mapChapter) {
      this.unloadMap();
      this.map = this.loadMap(sim.chapter);
    }
    sim.setColliders(this.map.colliders);
    this.dead = false;
    for (const f of this.bosses.values()) {
      this.scene.remove(f.char.root, f.rune, f.light);
      f.char.dispose();
    }
    this.bosses.clear();
    this.scene.remove(this.hero.root);
    this.hero.dispose();
    this.hero = new Character(this.heroLook());
    this.scene.add(this.hero.root);
    this.applyHeroStyle();
    if (this.avatar) {
      this.scene.remove(this.avatar.char.root);
      this.avatar = null;
    }
    this.snapCamera();
    this.resize();
  }

  dispose(): void {
    this.disposed = true;
    cancelAnimationFrame(this.raf);
    this.resizeObs.disconnect();
    window.removeEventListener("keydown", this.onKeyDown);
    window.removeEventListener("keyup", this.onKeyUp);
    window.removeEventListener("blur", this.onBlur);
    window.removeEventListener("pointermove", this.onPointerMove);
    window.removeEventListener("pointerup", this.onPointerUp);
    window.removeEventListener("pointercancel", this.onPointerUp);
    this.container.removeEventListener("pointerdown", this.onPointerDown);
    this.scene.traverse((o) => {
      const m = o as THREE.Mesh;
      if (m.geometry) m.geometry.dispose();
      const mat = m.material as THREE.Material | THREE.Material[] | undefined;
      if (Array.isArray(mat)) mat.forEach((x) => x.dispose());
      else mat?.dispose();
    });
    this.renderer.dispose();
    this.renderer.domElement.remove();
    this.numbers.remove();
  }

  // ───────── 輸入 ─────────
  private onKeyDown = (e: KeyboardEvent) => {
    const k = e.key.toLowerCase();
    if (["arrowup", "arrowdown", "arrowleft", "arrowright", " "].includes(k)) e.preventDefault();
    if (e.repeat) return;
    this.keys.add(k);
    if (k === " " || k === "shift") this.dash();
    if (k === "1" || k === "j") this.castSlot(0);
    if (k === "2" || k === "k") this.castSlot(1);
    if (k === "3" || k === "l") this.castSlot(2);
    if (k === "t") this.castLaw();
    if (k === "r" || k === "tab") {
      e.preventDefault();
      this.cycleLaw();
    }

  };
  private onKeyUp = (e: KeyboardEvent) => this.keys.delete(e.key.toLowerCase());
  private onBlur = () => this.keys.clear();
  private onWheel = (e: WheelEvent) => {
    e.preventDefault();
    this.zoom = THREE.MathUtils.clamp(this.zoom * (e.deltaY > 0 ? 1.08 : 0.92), 0.7, 1.45);
    this.updateSpawnDist();
  };
  /** 螢幕座標 → 地面上的點 */
  private groundAt(clientX: number, clientY: number): THREE.Vector3 | null {
    const r = this.container.getBoundingClientRect();
    const v = new THREE.Vector2(((clientX - r.left) / r.width) * 2 - 1, -((clientY - r.top) / r.height) * 2 + 1);
    const ray = new THREE.Raycaster();
    ray.setFromCamera(v, this.camera);
    const hit = new THREE.Vector3();
    return ray.ray.intersectPlane(new THREE.Plane(new THREE.Vector3(0, 1, 0), 0), hit) ? hit : null;
  }

  /** 朝螢幕上那一點射出飛劍 */
  private aimSwords(clientX: number, clientY: number): void {
    if (this.paused) return;
    const g = this.groundAt(clientX, clientY);
    if (!g) return;
    if (this.sim.launchSwords(g.x, g.z)) {
      this.rings.spawn(g.x, g.z, 0x8fd8ff, 1.2, 0.35);
    }
  }

  /** 按住滑鼠左鍵：一直朝游標射 */
  private aim: { id: number; x: number; y: number } | null = null;
  /** 手機右半邊：輕點是射劍，拖曳是轉鏡頭 */
  private tap: { id: number; x: number; y: number; t: number } | null = null;

  // 滑鼠：左鍵射飛劍（沒有飛劍時左鍵拖曳轉鏡頭）；右鍵、中鍵或 Shift＋左鍵拖曳轉鏡頭
  // 手機：右半邊輕點射飛劍、拖曳轉鏡頭（左半邊是搖桿）
  private onPointerDown = (e: PointerEvent) => {
    if (e.pointerType === "mouse") {
      const swords = this.sim.player.stats.swordLevel > 0;
      if (e.button === 0 && !e.shiftKey && swords) {
        this.aim = { id: e.pointerId, x: e.clientX, y: e.clientY };
        this.aimSwords(e.clientX, e.clientY);
        e.preventDefault();
        return;
      }
      if (this.drag) return;
      this.drag = { id: e.pointerId, x: e.clientX, y: e.clientY, yaw: this.camYaw, pitch: this.camPitch };
      e.preventDefault();
      return;
    }
    const r = this.container.getBoundingClientRect();
    if (e.clientX - r.left < r.width * 0.5) return;
    if (this.drag) return;
    this.tap = { id: e.pointerId, x: e.clientX, y: e.clientY, t: performance.now() };
    this.drag = { id: e.pointerId, x: e.clientX, y: e.clientY, yaw: this.camYaw, pitch: this.camPitch };
  };
  private onPointerMove = (e: PointerEvent) => {
    if (this.aim && e.pointerId === this.aim.id) {
      this.aim.x = e.clientX;
      this.aim.y = e.clientY;
      return;
    }
    if (!this.drag || e.pointerId !== this.drag.id) return;
    // 手機：移動超過一點點才算拖曳（輕點不轉鏡頭）
    if (this.tap && this.tap.id === e.pointerId && Math.hypot(e.clientX - this.tap.x, e.clientY - this.tap.y) < 12) return;
    const k = e.pointerType === "mouse" ? 0.006 : 0.009;
    this.camYaw = this.drag.yaw - (e.clientX - this.drag.x) * k;
    this.camPitch = THREE.MathUtils.clamp(this.drag.pitch + (e.clientY - this.drag.y) * k * 0.6, 0.38, 1.3);
  };
  private onPointerUp = (e: PointerEvent) => {
    if (this.aim && e.pointerId === this.aim.id) this.aim = null;
    if (this.tap && e.pointerId === this.tap.id) {
      const quick = performance.now() - this.tap.t < 350 && Math.hypot(e.clientX - this.tap.x, e.clientY - this.tap.y) < 12;
      if (quick && e.type === "pointerup") {
        this.camYaw = this.drag?.yaw ?? this.camYaw;
        this.aimSwords(e.clientX, e.clientY);
      }
      this.tap = null;
    }
    if (this.drag && e.pointerId === this.drag.id) this.drag = null;
  };

  /** 按住左鍵時持續朝游標射劍（每幀叫，冷卻由 sim 控制） */
  private holdAim(): void {
    if (this.aim) this.aimSwords(this.aim.x, this.aim.y);
  }

  private readMove(): [number, number] {
    let x = this.stick.x;
    let y = this.stick.y;
    const k = this.keys;
    if (k.has("w") || k.has("arrowup")) y += 1;
    if (k.has("s") || k.has("arrowdown")) y -= 1;
    if (k.has("a") || k.has("arrowleft")) x -= 1;
    if (k.has("d") || k.has("arrowright")) x += 1;
    const len = Math.hypot(x, y);
    if (len > 1) {
      x /= len;
      y /= len;
    }
    // 螢幕方向 → 地面方向（依鏡頭角度）
    const fx = Math.sin(this.camYaw);
    const fz = Math.cos(this.camYaw);
    const rx = -fz;
    const rz = fx;
    return [x * rx + y * fx, x * rz + y * fz];
  }

  // ───────── 畫質 ─────────
  setQuality(q: Quality): void {
    this.qualitySetting = q;
    this.slowWindows = 0;
    this.fpsWarmup = 3;
    this.applyQuality(q === "auto" ? guessQuality() : q);
  }

  private applyQuality(level: QualityLevel, first = false): void {
    const prevShadow = this.renderer.shadowMap.enabled;
    this.quality = level;
    const dpr = window.devicePixelRatio || 1;
    this.renderer.setPixelRatio(level === "high" ? Math.min(dpr, 2) : level === "medium" ? Math.min(dpr, 1.5) : 1);
    const shadows = level !== "low";
    this.renderer.shadowMap.enabled = shadows;
    this.moon.castShadow = shadows;
    const size = level === "high" ? 2048 : 1024;
    if (this.moon.shadow.mapSize.x !== size) {
      this.moon.shadow.mapSize.set(size, size);
      this.moon.shadow.map?.dispose();
      this.moon.shadow.map = null;
    }
    // 開關陰影後材質要重新編譯
    if (!first && prevShadow !== shadows) {
      this.scene.traverse((o) => {
        const m = (o as THREE.Mesh).material;
        if (!m) return;
        (Array.isArray(m) ? m : [m]).forEach((x) => (x.needsUpdate = true));
      });
    }
    this.particles.scale = level === "high" ? 1 : level === "medium" ? 0.7 : 0.4;
    if (!first) this.resize();
  }

  /** 每 2 秒看一次每秒格數；自動畫質時連續太卡就往下調一級 */
  private checkSlow(): void {
    if (document.hidden) return;
    if (this.fpsWarmup > 0) {
      this.fpsWarmup -= 2;
      return;
    }
    if (this.qualitySetting !== "auto" || this.paused || this.sim.status !== "running" || this.quality === "low") return;
    if (this.fps < 38) this.slowWindows += 1;
    else this.slowWindows = 0;
    if (this.slowWindows >= 2) {
      this.slowWindows = 0;
      this.fpsWarmup = 4;
      const next: QualityLevel = this.quality === "high" ? "medium" : "low";
      this.applyQuality(next);
      this.cb.onNotice?.(`畫面有點卡，已自動把畫質調到「${QUALITY_NAME[next]}」`);
    }
  }

  // ───────── 版面 ─────────
  private resize(): void {
    const w = this.container.clientWidth || 1;
    const h = this.container.clientHeight || 1;
    this.renderer.setSize(w, h, false);
    this.camera.aspect = w / h;
    this.camera.updateProjectionMatrix();
    this.particles.mat.uniforms.uScale.value = h * this.renderer.getPixelRatio() * 0.9;
    this.updateSpawnDist();
  }

  private camDistance(): number {
    const a = this.camera.aspect;
    // 直放手機視野窄，鏡頭拉遠一點
    let k = a < 1 ? THREE.MathUtils.clamp(0.8 / a, 1, 1.45) : 1;
    // 手機橫放：畫面矮，拉遠一點才看得到四周
    if (a > 1.5 && this.container.clientHeight < 500) k = 1.18;
    return 19 * this.zoom * k;
  }

  /** 魔物要在畫面外出現：算出畫面四角到法師的最遠距離 */
  private updateSpawnDist(): void {
    this.placeCamera(this.camTarget);
    this.camera.updateMatrixWorld();
    const ray = new THREE.Raycaster();
    const plane = new THREE.Plane(new THREE.Vector3(0, 1, 0), 0);
    const hit = new THREE.Vector3();
    let far = 0;
    for (const [x, y] of [
      [-1, -1],
      [1, -1],
      [-1, 1],
      [1, 1],
    ]) {
      ray.setFromCamera(new THREE.Vector2(x, y), this.camera);
      if (ray.ray.intersectPlane(plane, hit)) far = Math.max(far, Math.hypot(hit.x - this.camTarget.x, hit.z - this.camTarget.z));
      else far = Math.max(far, 30);
    }
    this.sim.spawnDist = THREE.MathUtils.clamp(far + 2.5, 16, 34);
  }

  private placeCamera(target: THREE.Vector3): void {
    const d = this.camDistance();
    const fx = Math.sin(this.camYaw);
    const fz = Math.cos(this.camYaw);
    const pt = this.camPitch;
    this.camera.position.set(target.x - fx * d * Math.cos(pt), d * Math.sin(pt), target.z - fz * d * Math.cos(pt));
    this.camera.lookAt(target.x, 0.8, target.z);
  }

  private snapCamera(): void {
    this.camTarget.set(this.sim.player.x, 0, this.sim.player.z);
    this.placeCamera(this.camTarget);
  }

  // ───────── 每幀 ─────────
  private frame = (now: number) => {
    this.raf = requestAnimationFrame(this.frame);
    const real = Math.max(0, (now - this.last) / 1000);
    const raw = Math.min(0.1, real);
    this.last = now;
    const dt = Math.min(raw, 0.05);
    this.time += raw;
    this.fpsFrames++;
    // 量每秒格數要用真實時間（切到背景回來的大空檔不算）
    if (real < 1) this.fpsTime += real;
    if (this.fpsTime >= 2) {
      this.fps = Math.round(this.fpsFrames / this.fpsTime);
      this.fpsFrames = 0;
      this.fpsTime = 0;
      this.checkSlow();
    }

    const sim = this.sim;
    // 按住 Q／E 連續轉鏡頭
    if (this.keys.has("q")) this.camYaw += raw * 2.2;
    if (this.keys.has("e")) this.camYaw -= raw * 2.2;
    if (this.keys.has("q") || this.keys.has("e") || this.drag) this.updateSpawnDist();
    this.holdAim();
    const [mx, mz] = this.readMove();
    sim.inputX = mx;
    sim.inputZ = mz;
    const running = !this.paused && sim.status === "running";
    if (this.hitStop > 0) this.hitStop -= raw;
    else if (running) sim.update(dt);
    this.handleEvents();
    const vdt = this.paused || sim.status === "levelup" ? 0 : dt;
    this.updateVisuals(vdt, dt);
    this.renderer.render(this.scene, this.camera);

    this.hudTimer -= raw;
    if (this.hudTimer <= 0) {
      this.hudTimer = 0.1;
      this.cb.onHud(this.snapshot());
    }
  };

  snapshot(): HudSnapshot {
    const p = this.sim.player;
    const boss = this.sim.activeBoss;
    const s = p.stats;
    const weapons: { id: string; level: number }[] = [];
    if (s.missileLevel) weapons.push({ id: s.evoMissile ? "evo_missile" : "missile", level: 1 + (p.levels.multishot ?? 0) });
    if (s.swordLevel) weapons.push({ id: s.evoSword ? "evo_sword" : "sword", level: s.swordLevel });
    weapons.push({ id: s.evoAura ? "evo_aura" : p.hero === "shen" ? "aura_shen" : "aura", level: 1 + (p.levels.aura ?? 0) });
    if (s.bladeLevel) weapons.push({ id: s.evoBlade ? "evo_blade" : "blade", level: s.bladeLevel });
    if (s.bombLevel) weapons.push({ id: "bomb", level: s.bombLevel });
    if (s.boltLevel) weapons.push({ id: s.evoBolt ? "evo_bolt" : "bolt", level: s.boltLevel });
    if (s.formationLevel) weapons.push({ id: "formation", level: s.formationLevel });
    if (s.shieldLevel) weapons.push({ id: "shield", level: s.shieldLevel });
    if (s.talismanLevel) weapons.push({ id: "talisman", level: s.talismanLevel });
    if (s.slowFieldLevel) weapons.push({ id: "slowfield", level: s.slowFieldLevel });
    const cdMax: Record<SpellId, number> = { fire: s.fireCooldown, chain: s.chainCooldown, meteor: s.meteorCooldown, ghost: s.ghostCooldown, press: s.pressCooldown, quake: s.quakeCooldown };
    return {
      hp: p.hp,
      maxHp: s.maxHp,
      xp: p.xp,
      nextXp: p.nextXp,
      level: p.level,
      time: this.sim.time,
      kills: this.sim.stats.kills,
      dashCd: p.dashCd,
      dashMax: s.dashCooldown,
      boss: boss ? { name: boss.name, hp: Math.max(0, boss.hp), maxHp: boss.maxHp, final: !!boss.boss?.final } : null,
      weapons,
      enemies: this.sim.enemies.length,
      fps: this.fps,
      quality: this.quality,
      spells: HEROES[p.hero].skills.map((id) => ({ id, cd: p.spellCd[id], max: cdMax[id] })),
      combo: p.lastSpell && this.sim.time - p.lastSpell.at < s.fusionWindow ? { id: p.lastSpell.id, left: s.fusionWindow - (this.sim.time - p.lastSpell.at), window: s.fusionWindow } : null,
      sand: p.sand,
      law: p.law,
      laws: [...p.laws],
      activeLaw: this.sim.activeLaw ? { id: this.sim.activeLaw.id, left: this.sim.activeLaw.dur - this.sim.activeLaw.t, dur: this.sim.activeLaw.dur } : null,
      swords: s.swordLevel > 0 ? { tier: this.sim.swordTier, ready: this.sim.swords.filter((w) => w.state === 0).length } : null,
    };
  }

  private handleEvents(): void {
    const ev = this.sim.events;
    if (ev.length === 0) return;
    const p = this.sim.player;
    for (const e of ev) {
      switch (e.t) {
        case "hit":
          if (e.big || e.amount >= 20 || Math.random() < 0.35) this.number(e.x, 1.6, e.z, Math.round(e.amount), e.color, e.big);
          this.particles.burst(e.x, 1.0, e.z, parseInt(e.color.slice(1), 16), 3, 2.5, 0.28, 0.35);
          if (this.hitSoundCd <= 0) {
            this.sfx.play("hit");
            this.hitSoundCd = 0.06;
          }
          break;
        case "kill": {
          const style = e.kind === "lord" || e.boss ? null : this.styles[e.kind];
          if (e.boss) {
            this.particles.burst(e.x, 1.5, e.z, 0xff5a3a, 90, 7, 0.6, 1.2, -3);
            this.particles.burst(e.x, 1.5, e.z, 0xffd27a, 60, 5, 0.5, 1.4, 1);
            this.rings.spawn(e.x, e.z, 0xff8a4a, 9, 0.8);
            this.shake = Math.max(this.shake, 0.9);
            this.sfx.play("boss");
          } else if (style) {
            this.particles.burst(e.x, 0.8, e.z, style.glow, 9, 3.2, 0.36, 0.6);
            this.particles.burst(e.x, 0.9, e.z, 0xe8e0ff, 2, 1, 0.5, 1.1, 1.4, 0.2);
          }
          break;
        }
        case "shoot": {
          this.sfx.play("shoot");
          if (this.time - this.lastShootAnim > 0.9 && !this.hero.busy) {
            this.lastShootAnim = this.time;
            if (!p.moving) this.hero.play("Spellcast_Shoot", true, 0, 1.6);
          }
          this.particles.burst(this.staffOrb.position.x, this.staffOrb.position.y, this.staffOrb.position.z, 0x9fdcff, 4, 1.6, 0.3, 0.3, 0);
          break;
        }
        case "aura":
          this.auraPulse = 1;
          break;
        case "blade":
          this.sfx.play("boomerang");
          break;
        case "boom":
          this.sfx.play("explosion");
          this.rings.spawn(e.x, e.z, 0xff8a2a, e.radius, 0.38);
          this.rings.spawn(e.x, e.z, 0xffe08a, e.radius * 0.7, 0.3);
          this.particles.burst(e.x, 0.4, e.z, 0xff7a1a, 26, 6, 0.5, 0.45, -4, 0.8);
          this.particles.burst(e.x, 0.4, e.z, 0xffe08a, 14, 4, 0.4, 0.4, -2, 0.6);
          this.shake = Math.max(this.shake, 0.35);
          break;
        case "bolt":
          this.sfx.play("thunder");
          this.bolts.strike(e.x, e.z);
          this.rings.spawn(e.x, e.z, 0xc084fc, 1.4, 0.3);
          this.particles.burst(e.x, 0.3, e.z, 0xd8b4fe, 10, 4, 0.35, 0.35, -3, 0.6);
          break;
        case "gem":
          this.sfx.play("gem");
          break;
        case "spell":
          if (e.id === "fire") this.sfx.play("shoot");
          if (e.id === "chain") this.sfx.play("thunder");
          if (!this.hero.busy) this.hero.play("Spellcast_Shoot", true, 0, 1.8);
          this.particles.burst(this.staffOrb.position.x, this.staffOrb.position.y, this.staffOrb.position.z, e.id === "fire" ? 0xff8a3a : e.id === "chain" ? 0x7fe3ff : 0xff4a5a, 14, 2.5, 0.4, 0.4, 0);
          break;
        case "fireboom":
          this.sfx.play("explosion");
          this.rings.spawn(e.x, e.z, 0xff8a2a, e.radius, 0.4);
          this.rings.spawn(e.x, e.z, 0xffe0a0, e.radius * 0.6, 0.3);
          this.particles.burst(e.x, 0.6, e.z, 0xff6a1a, 30, 6, 0.55, 0.5, -3, 1);
          this.particles.burst(e.x, 0.6, e.z, 0xffd27a, 16, 4, 0.4, 0.45, -1, 1);
          this.shake = Math.max(this.shake, 0.3);
          break;
        case "chain":
          for (let i = 0; i < e.pts.length - 1; i++) {
            const [ax, az] = e.pts[i];
            const [bx, bz] = e.pts[i + 1];
            this.chains.arc(new THREE.Vector3(ax, i === 0 ? 1.6 : 1.0, az), new THREE.Vector3(bx, 1.0, bz), 0.25);
            this.particles.burst(bx, 1.0, bz, 0x9fe8ff, 6, 3, 0.3, 0.3, -2, 0.8);
          }
          break;
        case "meteorWarn":
          this.addMeteor(e.x, e.z, e.radius, e.delay);
          break;
        case "meteorHit":
          this.sfx.play("explosion");
          this.rings.spawn(e.x, e.z, 0xff3a4a, e.radius * 1.4, 0.45);
          this.particles.burst(e.x, 0.4, e.z, 0xff5a3a, 28, 7, 0.6, 0.6, -6, 1.2);
          this.particles.burst(e.x, 0.3, e.z, 0x6b5a50, 14, 3, 0.7, 0.9, -2, 0.6);
          this.shake = Math.max(this.shake, 0.45);
          break;
        case "fusion":
          this.hitStop = 0.14;
          this.sfx.play("boss");
          this.rings.spawn(e.x, e.z, 0xffffff, 7, 0.6);
          this.rings.spawn(e.x, e.z, e.key === "fire+chain" ? 0xffb84d : e.key === "chain+meteor" ? 0x7fe3ff : 0xff5a3a, 10, 0.8);
          this.particles.burst(e.x, 1.2, e.z, e.key === "chain+meteor" ? 0x9fe8ff : 0xffa040, 80, 9, 0.7, 0.9, -2, 1.5);
          this.shake = Math.max(this.shake, 0.8);
          break;
        case "law":
          if (e.on) {
            this.sfx.play("levelup");
            this.rings.spawn(p.x, p.z, parseInt(LAW_BY_ID[e.id].color.slice(1), 16), 12, 0.9);
          }
          break;
        case "rewind": {
          const n = 24;
          for (let i = 0; i <= n; i++) {
            const t = i / n;
            this.particles.burst(e.fromX + (e.toX - e.fromX) * t, 1.0, e.fromZ + (e.toZ - e.fromZ) * t, 0xc4a6ff, 2, 0.8, 0.5, 0.7, 0.5);
          }
          this.rings.spawn(e.toX, e.toZ, 0xc4a6ff, 7, 0.6);
          this.camTarget.set(e.toX, 0, e.toZ);
          break;
        }
        case "ghostboom":
          this.sfx.play("explosion");
          this.rings.spawn(e.x, e.z, 0x6dff9a, e.radius, 0.4);
          this.particles.burst(e.x, 0.8, e.z, 0x6dff9a, 34, 6, 0.55, 0.6, -1, 1);
          this.particles.burst(e.x, 0.8, e.z, 0x1a3a1a, 14, 3, 0.8, 0.8, 0.5, 1);
          this.shake = Math.max(this.shake, 0.3);
          break;
        case "press":
          this.sfx.play(e.big ? "boss" : "explosion");
          this.rings.spawn(e.x, e.z, e.big ? 0xff3a5a : 0xffd36a, e.radius, 0.45, 0.3);
          this.rings.spawn(e.x, e.z, e.big ? 0xff9aaa : 0xfff0b0, e.radius * 0.7, 0.35, 0.6);
          this.particles.burst(e.x, 0.5, e.z, e.big ? 0xff2a4a : 0xffd36a, e.big ? 90 : 36, e.big ? 9 : 7, 0.5, 0.6, 0, 0.5);
          this.shake = Math.max(this.shake, e.big ? 0.7 : 0.35);
          break;
        case "pillar":
          this.sfx.play("thunder");
          this.spawnPillar(e.x, e.z);
          this.particles.burst(e.x, 0.3, e.z, 0xffc04a, 14, 4, 0.45, 0.5, 2, 1.5);
          this.rings.spawn(e.x, e.z, 0xffb02e, 1.8, 0.35);
          this.shake = Math.max(this.shake, 0.15);
          break;
        case "shield":
          this.sfx.play("dash");
          this.rings.spawn(e.x, e.z, 0xe0c8ff, 2.2, 0.4, 1.0);
          this.particles.burst(e.x, 1, e.z, 0xe0c8ff, 24, 4, 0.4, 0.5, 0, 1);
          break;
        case "talismanHit":
          this.particles.burst(e.x, 1.4, e.z, 0xffe066, 12, 2, 0.4, 0.6, 0.5, 1);
          this.number(e.x, 2.2, e.z, 0, "#ffe066", true, "定");
          break;
        case "volley":
          this.sfx.play("boomerang");
          break;
        case "heal":
          this.particles.burst(p.x, 1, p.z, 0x6dff8a, 26, 2.5, 0.4, 0.9, 1.5, 1);
          this.number(p.x, 2.4, p.z, Math.round(e.amount), "#6dff8a", true, `+${Math.round(e.amount)}`);
          break;
        case "avatar":
          this.spawnAvatar();
          break;
        case "echo":
          this.rings.spawn(p.x, p.z, 0xf0a6ff, 14, 0.8);
          this.shake = Math.max(this.shake, 0.4);
          break;
        case "levelup":
          this.sfx.play("levelup");
          this.rings.spawn(p.x, p.z, 0x9b7bff, 3, 0.6);
          this.particles.burst(p.x, 1, p.z, 0xc4b5fd, 40, 4, 0.45, 0.9, 1.5);
          break;
        case "boss":
          this.sfx.play("boss");
          this.shake = Math.max(this.shake, 0.6);
          break;
        case "chest":
          this.sfx.play("levelup");
          this.rings.spawn(e.x, e.z, 0xffd36a, 4, 0.6);
          this.particles.burst(e.x, 0.8, e.z, 0xffd36a, 60, 6, 0.5, 1, 1);
          break;
        case "revive":
          this.sfx.play("levelup");
          this.rings.spawn(e.x, e.z, 0xff8a3a, 9, 0.8);
          this.particles.burst(e.x, 1, e.z, 0xff8a3a, 120, 8, 0.6, 1.2, 2);
          this.particles.burst(e.x, 1, e.z, 0xffe08a, 60, 5, 0.5, 1.2, 3);
          this.shake = Math.max(this.shake, 0.6);
          break;
        case "warn":
          this.rings.spawn(e.x, e.z, e.color, e.radius, 0.7, 0.6);
          break;
        case "elite":
          this.sfx.play("boss");
          break;
        case "spit":
          if (this.hitSoundCd <= 0) this.sfx.play("shoot");
          break;
        case "barrage": {
          this.sfx.play("barrage");
          const f = [...this.bosses.values()][0];
          f?.char.play("Spellcast_Shoot", true, 0, 1.4);
          this.rings.spawn(e.x, e.z, 0xff4a4a, 3.2, 0.35);
          break;
        }
        case "hurt":
          this.hero.hurt();
          this.shake = Math.max(this.shake, Math.min(0.5, e.amount / 40));
          break;
        case "dash":
          this.sfx.play("dash");
          this.rings.spawn(p.x, p.z, 0x7dd3fc, 1.6, 0.25);
          break;
        case "gameover":
          this.sfx.play("gameover");
          this.hero.die();
          this.dead = true;
          break;
        case "victory":
          this.hero.play("Cheer", true, 0, 1);
          break;
      }
      this.cb.onEvent(e);
    }
    ev.length = 0;
  }

  private number(x: number, y: number, z: number, v: number, color: string, big = false, label?: string): void {
    const n = this.numPool[this.numNext];
    this.numNext = (this.numNext + 1) % this.numPool.length;
    n.x = x + (Math.random() - 0.5) * 0.4;
    n.y = y;
    n.z = z + (Math.random() - 0.5) * 0.4;
    n.t = 0;
    n.life = big ? 0.85 : 0.6;
    n.el.textContent = label ?? String(v);
    n.el.style.color = color;
    n.el.classList.toggle("big", big);
    n.el.style.display = "block";
  }

  private updateVisuals(dt: number, realDt: number): void {
    const sim = this.sim;
    const p = sim.player;
    this.hitSoundCd -= realDt;
    this.map.update(this.time, realDt, p.x, p.z);

    // 法師
    const h = this.hero;
    h.root.position.set(p.x, 0, p.z);
    const cur = h.root.rotation.y;
    let diff = p.yaw - cur;
    diff = Math.atan2(Math.sin(diff), Math.cos(diff));
    h.root.rotation.y = cur + diff * Math.min(1, dt * 14);
    h.root.rotation.z = p.dashing > 0 ? Math.sin(p.yaw) * 0.0 : 0;
    if (!this.dead) {
      if (p.moving || p.dashing > 0) h.loop("Running_A", p.dashing > 0 ? 1.8 : Math.max(0.8, p.stats.speed / 6));
      else h.loop("Idle");
    }
    h.update(dt);
    if (p.dashing > 0 && dt > 0) {
      for (let i = 0; i < 3; i++) this.particles.emit(p.x + (Math.random() - 0.5) * 0.5, 0.4 + Math.random() * 1.2, p.z + (Math.random() - 0.5) * 0.5, -p.dirX * 2, 0.3, -p.dirZ * 2, 0x7dd3fc, 0.45, 0.3);
    }
    const yaw = h.root.rotation.y;
    this.staffOrb.position.set(p.x + Math.sin(yaw) * 0.32 + Math.cos(yaw) * 0.38, 1.72 + Math.sin(this.time * 3) * 0.04, p.z + Math.cos(yaw) * 0.32 - Math.sin(yaw) * 0.38);
    this.heroLight.position.set(p.x, 2.4, p.z);
    if (dt > 0 && Math.random() < 0.3) this.particles.emit(this.staffOrb.position.x, this.staffOrb.position.y, this.staffOrb.position.z, (Math.random() - 0.5) * 0.3, 0.5, (Math.random() - 0.5) * 0.3, 0xb8a6ff, 0.22, 0.5);

    // 光環
    this.auraPulse = Math.max(0, this.auraPulse - realDt * 3);
    const ar = p.stats.auraRadius;
    this.aura.position.set(p.x, 0.05, p.z);
    this.aura.scale.setScalar(ar * (1 + this.auraPulse * 0.06));
    (this.auraDisc.material as THREE.MeshBasicMaterial).opacity = 0.35 + this.auraPulse * 0.35;
    this.aura.rotation.y = this.time * 0.6;
    this.aura.visible = !this.dead;

    // 月光陰影跟著法師
    this.moon.position.set(p.x + 14, 30, p.z + 8);
    this.moon.target.position.set(p.x, 0, p.z);

    // 小怪（時間法則：定格時泛藍灰、緩時泛金）
    const lawId = sim.activeLaw?.id;
    const lawTint = new THREE.Color(1, 1, 1);
    if (lawId === "stop") lawTint.setRGB(0.55, 0.65, 0.95);
    else if (lawId === "slow") lawTint.setRGB(1.1, 0.95, 0.6);
    const counts = {} as Record<SmallKind, number>;
    for (const k of SMALL_KINDS) counts[k] = 0;
    let sh = 0;
    for (const e of sim.enemies) {
      if (e.boss || e.kind === "lord") {
        this.syncBoss(e.id, e.kind, e.x, e.z, e.yaw, e.flash, !!e.boss?.final, dt);
        this.setShadow(sh++, e.x, e.z, e.radius * 1.3);
        continue;
      }
      const style = this.styles[e.kind];
      const mesh = this.enemyMeshes[e.kind];
      const i = counts[e.kind]++;
      if (i >= MAX_ENEMY) continue;
      const t = this.tmp;
      const ph = e.phase;
      let y = 0;
      let rz = 0;
      let rx = 0;
      if (style.gait === "walk") {
        y = Math.abs(Math.sin(ph)) * 0.08;
        rz = Math.sin(ph) * 0.12;
      } else if (style.gait === "float") {
        y = 0.25 + Math.sin(ph * 0.6) * 0.12;
        rx = 0.25;
      } else if (style.gait === "fly") {
        y = 1.5 + Math.sin(ph * 0.5) * 0.25;
        rz = Math.sin(ph * 0.9) * 0.25;
        rx = e.mode === 2 ? 0.5 : 0.1;
      } else if (style.gait === "quad") {
        y = Math.abs(Math.sin(ph * 1.2)) * 0.1;
        rx = Math.sin(ph * 1.2) * 0.06 + (e.mode === 1 ? -0.25 : e.mode === 2 ? 0.12 : 0);
      } else {
        y = Math.abs(Math.sin(ph * 0.7)) * 0.06;
        rz = Math.sin(ph * 0.7) * 0.18;
        rx = 0.12;
      }
      t.position.set(e.x, y, e.z);
      t.rotation.set(rx, e.yaw, rz, "YXZ");
      t.scale.setScalar(style.scale * (e.elite ? 1.5 : 1) * (e.mode === 1 ? 1.08 + Math.sin(this.time * 30) * 0.04 : 1));
      t.updateMatrix();
      mesh.setMatrixAt(i, t.matrix);
      if (e.flash > 0) this.col.setRGB(3, 3, 3);
      else if (e.stun > 0) this.col.setRGB(0.8, 1.6, 2.2);
      else if (e.mode === 1) this.col.setRGB(2.2, 1.2, 0.8);
      else if (e.elite) this.col.setRGB(1.7 * lawTint.r, 1.35 * lawTint.g, 0.55 * lawTint.b);
      else this.col.copy(lawTint);
      if (e.elite && dt > 0 && Math.random() < 0.3) this.particles.emit(e.x + (Math.random() - 0.5), 0.3 + Math.random() * 1.5, e.z + (Math.random() - 0.5), 0, 1.2, 0, 0xffd36a, 0.35, 0.6);
      mesh.setColorAt(i, this.col);
      if (sh < MAX_ENEMY + 8) this.setShadow(sh++, e.x, e.z, e.radius * 1.4);
    }
    for (const k of SMALL_KINDS) {
      const m = this.enemyMeshes[k];
      m.count = Math.min(MAX_ENEMY, counts[k]);
      m.instanceMatrix.needsUpdate = true;
      if (m.instanceColor) m.instanceColor.needsUpdate = true;
    }
    this.setShadow(sh++, p.x, p.z, 0.7);
    this.shadows.count = sh;
    this.shadows.instanceMatrix.needsUpdate = true;
    // 已經消失的首領
    for (const [id, f] of this.bosses) {
      if (!sim.enemies.some((e) => e.id === id)) {
        if (f.dying === 0) {
          f.dying = 0.001;
          f.char.die();
        }
        f.dying += realDt;
        f.char.update(realDt);
        f.rune.scale.multiplyScalar(0.96);
        f.light.intensity *= 0.95;
        if (f.dying > 2.2) {
          this.scene.remove(f.char.root, f.rune, f.light);
          f.char.dispose();
          this.bosses.delete(id);
        }
      }
    }

    // 飛彈
    const t = this.tmp;
    t.rotation.set(0, 0, 0);
    let n = 0;
    let ns = 0;
    let nf = 0;
    for (const m of sim.missiles) {
      if (m.kind === "sword") {
        if (ns >= 60) continue;
        t.position.set(m.x, 1.1, m.z);
        t.rotation.set(0, Math.atan2(m.vx, m.vz), 0);
        t.scale.setScalar(1);
        t.updateMatrix();
        this.swordShots.setMatrixAt(ns++, t.matrix);
        t.rotation.set(0, 0, 0);
        if (dt > 0 && Math.random() < 0.5) this.particles.emit(m.x, 1.1, m.z, 0, 0, 0, 0x8fd8ff, 0.35, 0.2);
        continue;
      }
      if (m.kind === "feather") {
        if (nf >= 160) continue;
        t.position.set(m.x, 1.0, m.z);
        t.rotation.set(0, Math.atan2(m.vx, m.vz), 0);
        t.scale.setScalar(1);
        t.updateMatrix();
        this.feathers.setMatrixAt(nf++, t.matrix);
        t.rotation.set(0, 0, 0);
        continue;
      }
      if (n >= MAX_MISSILE) break;
      t.position.set(m.x, 1.1, m.z);
      t.scale.setScalar(0.11);
      t.updateMatrix();
      this.missileCore.setMatrixAt(n, t.matrix);
      t.scale.setScalar(0.3);
      t.updateMatrix();
      this.missileGlow.setMatrixAt(n, t.matrix);
      if (dt > 0 && Math.random() < 0.5) this.particles.emit(m.x, 1.1, m.z, 0, 0.1, 0, 0x38bdf8, 0.3, 0.22);
      n++;
    }
    this.missileCore.count = this.missileGlow.count = n;
    this.missileCore.instanceMatrix.needsUpdate = this.missileGlow.instanceMatrix.needsUpdate = true;
    this.swordShots.count = ns;
    this.feathers.count = nf;
    this.swordShots.instanceMatrix.needsUpdate = this.feathers.instanceMatrix.needsUpdate = true;

    // 青霄劍陣：環繞的劍沿圓周轉，射出和飛回的劍劍尖朝飛行方向
    const st = p.stats;
    n = 0;
    if (st.swordLevel > 0) {
      for (const w of sim.swords) {
        if (n >= 120) break;
        let yaw: number;
        let y = 1.15 + Math.sin(this.time * 3 + w.slot) * 0.08;
        if (w.state === 0) {
          yaw = sim.swordOrbitPos(w.slot)[2];
          y += Math.floor(w.slot / 40) * 0.12;
        } else {
          yaw = Math.atan2(w.vx, w.vz);
          y = w.state === 1 ? 0.95 : 1.3;
          if (w.state === 1 && dt > 0 && Math.random() < 0.35) this.particles.emit(w.x, y, w.z, 0, 0, 0, 0x8fd8ff, 0.35, 0.18);
        }
        t.position.set(w.x, y, w.z);
        t.rotation.set(0, yaw, 0);
        t.scale.setScalar(this.sim.swordTier === 108 ? 0.72 : this.sim.swordTier === 36 ? 0.82 : 0.92);
        t.updateMatrix();
        this.orbitSwords.setMatrixAt(n++, t.matrix);
      }
    }
    this.orbitSwords.count = n;
    this.orbitSwords.instanceMatrix.needsUpdate = true;
    t.rotation.set(0, 0, 0);

    // 幽冥鬼首
    n = 0;
    for (const g of sim.ghosts) {
      if (n >= 12) break;
      t.position.set(g.x, 1.2 + Math.sin(this.time * 12) * 0.08, g.z);
      t.rotation.set(0, Math.atan2(g.vx, g.vz), 0);
      t.scale.setScalar(1.1);
      t.updateMatrix();
      this.ghostHeads.setMatrixAt(n++, t.matrix);
      if (dt > 0) for (let k = 0; k < 3; k++) this.particles.emit(g.x + (Math.random() - 0.5) * 0.8, 1.2 + (Math.random() - 0.5) * 0.6, g.z + (Math.random() - 0.5) * 0.8, -g.vx * 0.05, 0.6, -g.vz * 0.05, Math.random() < 0.6 ? 0x6dff9a : 0x2a8a3a, 0.55, 0.45);
    }
    this.ghostHeads.count = n;
    this.ghostHeads.instanceMatrix.needsUpdate = true;
    t.rotation.set(0, 0, 0);

    // 定神符
    n = 0;
    for (const c of sim.talismans) {
      if (n >= 20) break;
      t.position.set(c.x, 1.3, c.z);
      t.rotation.set(0, this.time * 8, 0.3);
      t.scale.setScalar(1);
      t.updateMatrix();
      this.talismanCards.setMatrixAt(n++, t.matrix);
    }
    this.talismanCards.count = n;
    this.talismanCards.instanceMatrix.needsUpdate = true;
    t.rotation.set(0, 0, 0);

    // 寶箱
    n = 0;
    for (const c of sim.chests) {
      if (n >= 16) break;
      t.position.set(c.x, Math.abs(Math.sin(this.time * 3 + c.id)) * 0.15, c.z);
      t.rotation.set(0, this.time * 0.8 + c.id, 0);
      t.scale.setScalar(Math.min(1, c.age * 3 + 0.2) * 1.2);
      t.updateMatrix();
      this.chestMeshes.setMatrixAt(n, t.matrix);
      t.position.y = 0;
      t.scale.set(1, 0.85 + Math.sin(this.time * 4 + c.id) * 0.15, 1);
      t.updateMatrix();
      this.chestBeams.setMatrixAt(n, t.matrix);
      n++;
      if (dt > 0 && Math.random() < 0.4) this.particles.emit(c.x + (Math.random() - 0.5) * 0.8, 0.3, c.z + (Math.random() - 0.5) * 0.8, 0, 2, 0, 0xffd36a, 0.4, 0.8);
    }
    this.chestMeshes.count = this.chestBeams.count = n;
    this.chestMeshes.instanceMatrix.needsUpdate = this.chestBeams.instanceMatrix.needsUpdate = true;
    t.rotation.set(0, 0, 0);
    t.scale.setScalar(1);

    // 遲滯領域
    this.slowField.visible = st.slowFieldLevel > 0 && !this.dead;
    if (this.slowField.visible) {
      this.slowField.position.set(p.x, 0.07, p.z);
      this.slowField.scale.setScalar(st.slowFieldRadius);
      this.slowFieldTicks.rotation.z = -this.time * 0.5;
    }

    // 神光護罩
    this.shieldBubble.visible = st.shieldLevel > 0 && p.shieldReady && !this.dead;
    if (this.shieldBubble.visible) {
      this.shieldBubble.position.set(p.x, 0.9, p.z);
      this.shieldBubble.scale.setScalar(1 + Math.sin(this.time * 3) * 0.04);
    }

    // 光柱
    for (const pl of this.pillarPool) {
      if (pl.t >= 0.7) {
        pl.mesh.visible = false;
        continue;
      }
      pl.t += realDt;
      const k = pl.t / 0.7;
      pl.mesh.scale.set(1 - k * 0.6, Math.min(1, pl.t * 8), 1 - k * 0.6);
      (pl.mesh.material as THREE.MeshBasicMaterial).opacity = (1 - k) * 0.85;
    }

    // 金剛明王法相
    if (this.avatar) {
      const a = this.avatar;
      a.t += realDt;
      // 站在主角身後（離鏡頭較遠的一側），面向鏡頭
      a.char.root.position.set(p.x + Math.sin(this.camYaw) * 3.2, 0, p.z + Math.cos(this.camYaw) * 3.2);
      a.char.root.rotation.y = this.camYaw + Math.PI;
      a.char.update(dt);
      a.char.ghostly(Math.max(0, Math.min(0.38, (2.2 - a.t) * 0.5, a.t * 1.5)));
      if (a.t > 2.3) {
        this.scene.remove(a.char.root);
        a.char.dispose();
        this.avatar = null;
      }
    }

    n = 0;
    for (const b of sim.blades) {
      if (n >= 60) break;
      t.position.set(b.x, 0.9, b.z);
      t.rotation.set(0, b.spin, 0);
      t.scale.setScalar(p.stats.evoBlade ? 1.7 : 1);
      t.updateMatrix();
      this.blades.setMatrixAt(n++, t.matrix);
      if (dt > 0) this.particles.emit(b.x, 0.9, b.z, 0, 0, 0, 0x2dd4bf, 0.35, 0.25);
    }
    this.blades.count = n;
    this.blades.instanceMatrix.needsUpdate = true;

    n = 0;
    for (const b of sim.bombs) {
      if (n >= 40) break;
      t.position.set(b.x, 0.28, b.z);
      t.rotation.set(b.spin, 0, b.spin * 0.6);
      t.scale.setScalar(1 + Math.max(0, 0.5 - b.fuse) * 0.6);
      t.updateMatrix();
      this.bombs.setMatrixAt(n, t.matrix);
      const blink = b.fuse < 0.5 ? (Math.sin(this.time * 40) > 0 ? 2.2 : 1) : 1;
      this.col.setRGB(blink, blink, blink);
      this.bombs.setColorAt(n, this.col);
      n++;
    }
    this.bombs.count = n;
    this.bombs.instanceMatrix.needsUpdate = true;
    if (this.bombs.instanceColor) this.bombs.instanceColor.needsUpdate = true;

    t.rotation.set(0, 0, 0);
    n = 0;
    for (const b of sim.bullets) {
      if (n >= MAX_BULLET) break;
      t.position.set(b.x, 1.0, b.z);
      t.scale.setScalar(b.radius * 0.7);
      t.updateMatrix();
      this.bulletCore.setMatrixAt(n, t.matrix);
      t.scale.setScalar(b.radius * 1.6);
      t.updateMatrix();
      this.bulletGlow.setMatrixAt(n, t.matrix);
      this.col.set(b.color);
      this.bulletGlow.setColorAt(n, this.col);
      n++;
    }
    this.bulletCore.count = this.bulletGlow.count = n;
    this.bulletCore.instanceMatrix.needsUpdate = this.bulletGlow.instanceMatrix.needsUpdate = true;
    if (this.bulletGlow.instanceColor) this.bulletGlow.instanceColor.needsUpdate = true;

    // 晶石
    n = 0;
    const gemColors = [0x22ff8a, 0x3a9bff, 0xffc22e];
    for (const g of sim.gems) {
      if (n >= MAX_GEM) break;
      t.position.set(g.x, 0.35 + Math.sin(this.time * 3 + g.id) * 0.08, g.z);
      t.rotation.set(0, this.time * 2 + g.id, 0);
      t.scale.setScalar(g.tier === 2 ? 1.6 : g.tier === 1 ? 1.2 : 1);
      t.updateMatrix();
      this.gems.setMatrixAt(n, t.matrix);
      this.col.set(gemColors[g.tier]);
      this.gems.setColorAt(n, this.col);
      n++;
    }
    this.gems.count = n;
    this.gems.instanceMatrix.needsUpdate = true;
    if (this.gems.instanceColor) this.gems.instanceColor.needsUpdate = true;

    // 火球
    n = 0;
    for (const f of sim.fireballs) {
      if (n >= 40) break;
      t.rotation.set(0, 0, 0);
      t.position.set(f.x, 1.2, f.z);
      t.scale.setScalar(0.22);
      t.updateMatrix();
      this.fireCore.setMatrixAt(n, t.matrix);
      t.scale.setScalar(0.55 + Math.sin(this.time * 30) * 0.05);
      t.updateMatrix();
      this.fireGlow.setMatrixAt(n, t.matrix);
      if (dt > 0) for (let k = 0; k < 2; k++) this.particles.emit(f.x, 1.2, f.z, (Math.random() - 0.5) * 0.8, 0.6, (Math.random() - 0.5) * 0.8, Math.random() < 0.5 ? 0xff6a1a : 0xffc26a, 0.5, 0.35);
      n++;
    }
    this.fireCore.count = this.fireGlow.count = n;
    this.fireCore.instanceMatrix.needsUpdate = this.fireGlow.instanceMatrix.needsUpdate = true;
    // 焦土、熔岩
    sim.zones.forEach((z, i) => {
      let m = this.zoneMeshes[i];
      if (!m) {
        m = new THREE.Mesh(new THREE.CircleGeometry(1, 32), new THREE.MeshBasicMaterial({ map: this.zoneTex, transparent: true, blending: THREE.AdditiveBlending, depthWrite: false }));
        m.rotation.x = -Math.PI / 2;
        this.scene.add(m);
        this.zoneMeshes.push(m);
      }
      m.visible = true;
      (m.material as THREE.MeshBasicMaterial).map = z.kind === "formation" ? this.formationTex : this.zoneTex;
      m.rotation.z = z.kind === "formation" ? this.time * 0.6 : 0;
      m.position.set(z.x, 0.06 + i * 0.002, z.z);
      m.scale.setScalar(z.r * (z.kind === "lava" ? 1.1 + Math.sin(this.time * 4) * 0.04 : 1));
      const mat = m.material as THREE.MeshBasicMaterial;
      mat.opacity = Math.min(1, z.life / z.max * 1.5) * (z.kind === "lava" ? 1 : 0.7);
      mat.color.setHex(z.kind === "lava" ? 0xff7a40 : 0xffffff);
      if (z.kind === "formation") mat.opacity = Math.min(1, z.life / z.max * 3) * 0.9;
      if (z.kind !== "formation" && dt > 0 && Math.random() < (z.kind === "lava" ? 0.8 : 0.25)) {
        const a = Math.random() * Math.PI * 2;
        const r = Math.random() * z.r;
        this.particles.emit(z.x + Math.cos(a) * r, 0.1, z.z + Math.sin(a) * r, 0, 1.2 + Math.random(), 0, z.kind === "lava" ? 0xff5a1a : 0xff9a3a, 0.4, 0.6);
      }
    });
    for (let i = sim.zones.length; i < this.zoneMeshes.length; i++) this.zoneMeshes[i].visible = false;
    // 隕石：地上的警示圈＋從天落下的火石
    for (const m of this.meteorRocks) {
      if (!m.on) continue;
      m.delay -= dt;
      const k = 1 - Math.max(0, m.delay) / m.total;
      m.fill.scale.setScalar(Math.max(0.01, k));
      if (m.delay <= 0) {
        m.on = false;
        m.mesh.visible = m.warn.visible = m.fill.visible = false;
        continue;
      }
      const h = 16 * (1 - k);
      m.mesh.position.set(m.x + h * 0.45, 0.4 + h, m.z + h * 0.25);
      m.mesh.rotation.x += dt * 6;
      if (dt > 0) this.particles.emit(m.mesh.position.x, m.mesh.position.y, m.mesh.position.z, 0, 0.5, 0, Math.random() < 0.5 ? 0xff4a2a : 0xffb060, 0.9, 0.4);
    }
    // 時間法則的時鐘盤
    const al = sim.activeLaw;
    this.clock.visible = !!al && al.id !== "rewind";
    if (al) {
      this.clock.position.set(p.x, 0.08, p.z);
      this.clockHand.rotation.z = -(al.t / al.dur) * Math.PI * 2;
      this.clock.rotation.z = al.id === "haste" ? -this.time * 2 : this.time * 0.15;
      const c = LAW_BY_ID[al.id].color;
      ((this.clock.children[0] as THREE.Mesh).material as THREE.MeshBasicMaterial).color.set(c);
      // 出現時從小放大
      this.clock.scale.setScalar(0.4 + Math.min(1, al.t * 4) * 0.6);
    }

    this.particles.update(dt > 0 ? dt : realDt * 0.0);
    this.rings.update(realDt);
    this.bolts.update(realDt);
    this.chains.update(realDt);

    // 鏡頭：平滑跟隨＋震動
    const follow = 1 - Math.exp(-realDt * 7);
    this.camTarget.x += (p.x - this.camTarget.x) * follow;
    this.camTarget.z += (p.z - this.camTarget.z) * follow;
    this.placeCamera(this.camTarget);
    if (this.shake > 0) {
      const s = this.shake * 0.35;
      this.camera.position.x += (Math.random() - 0.5) * s;
      this.camera.position.y += (Math.random() - 0.5) * s;
      this.camera.position.z += (Math.random() - 0.5) * s;
      this.shake = Math.max(0, this.shake - realDt * 2.2);
    }
    this.camera.updateMatrixWorld();

    // 傷害數字跟著 3D 位置
    const w = this.container.clientWidth;
    const hh = this.container.clientHeight;
    const v = new THREE.Vector3();
    for (const num of this.numPool) {
      if (num.t >= num.life) {
        if (num.el.style.display !== "none") num.el.style.display = "none";
        continue;
      }
      num.t += realDt;
      v.set(num.x, num.y + num.t * 1.4, num.z).project(this.camera);
      const k = num.t / num.life;
      num.el.style.transform = `translate(${((v.x + 1) / 2) * w}px, ${((1 - v.y) / 2) * hh}px) translate(-50%, -50%) scale(${k < 0.15 ? 0.7 + k * 3 : 1})`;
      num.el.style.opacity = String(k > 0.6 ? 1 - (k - 0.6) / 0.4 : 1);
    }
  }

  private spawnPillar(x: number, z: number): void {
    let pl = this.pillarPool.find((q) => q.t >= 0.7);
    if (!pl) {
      const g = new THREE.CylinderGeometry(0.55, 0.75, 9, 12, 1, true);
      g.translate(0, 4.5, 0);
      const mesh = new THREE.Mesh(g, new THREE.MeshBasicMaterial({ color: 0xffc04a, transparent: true, blending: THREE.AdditiveBlending, depthWrite: false, side: THREE.DoubleSide }));
      this.scene.add(mesh);
      pl = { mesh, t: 0 };
      this.pillarPool.push(pl);
    }
    pl.t = 0;
    pl.mesh.visible = true;
    pl.mesh.position.set(x, 0, z);
  }

  private spawnAvatar(): void {
    if (this.avatar) {
      this.scene.remove(this.avatar.char.root);
      this.avatar.char.dispose();
    }
    const char = new Character(AVATAR_LOOK);
    char.ghostly(0);
    char.play("1H_Melee_Attack_Chop", true, 0, 0.9);
    this.scene.add(char.root);
    this.avatar = { char, t: 0 };
    this.rings.spawn(this.sim.player.x, this.sim.player.z, 0xffd36a, 9, 0.9);
  }

  private addMeteor(x: number, z: number, radius: number, delay: number): void {
    let m = this.meteorRocks.find((r) => !r.on);
    if (!m) {
      const mesh = new THREE.Mesh(new THREE.DodecahedronGeometry(0.55, 0), new THREE.MeshLambertMaterial({ color: 0x3a2622, emissive: 0xff3a10, emissiveIntensity: 0.9 }));
      const warn = new THREE.Mesh(new THREE.RingGeometry(0.9, 1, 40), new THREE.MeshBasicMaterial({ color: 0xff3a4a, transparent: true, opacity: 0.8, depthWrite: false }));
      const fill = new THREE.Mesh(new THREE.CircleGeometry(1, 40), new THREE.MeshBasicMaterial({ color: 0xff3a4a, transparent: true, opacity: 0.25, depthWrite: false }));
      warn.rotation.x = fill.rotation.x = -Math.PI / 2;
      this.scene.add(mesh, warn, fill);
      m = { mesh, warn, fill, x: 0, z: 0, delay: 0, total: 1, on: false };
      this.meteorRocks.push(m);
    }
    m.on = true;
    m.x = x;
    m.z = z;
    m.delay = m.total = delay;
    m.mesh.visible = m.warn.visible = m.fill.visible = true;
    m.warn.position.set(x, 0.07, z);
    m.warn.scale.setScalar(radius);
    m.fill.position.set(x, 0.065, z);
    m.fill.scale.setScalar(0.01);
    (m.fill.geometry as THREE.BufferGeometry).computeBoundingSphere();
    m.fill.userData.r = radius;
    m.fill.scale.setScalar(0.01);
    m.fill.parent?.remove(m.fill);
    m.warn.add(m.fill);
    m.fill.position.set(0, 0, -0.001);
    m.fill.rotation.set(0, 0, 0);
  }

  private setShadow(i: number, x: number, z: number, r: number): void {
    const t = this.tmp;
    t.position.set(x, 0.03, z);
    t.rotation.set(-Math.PI / 2, 0, 0);
    t.scale.set(r, r, r);
    t.updateMatrix();
    this.shadows.setMatrixAt(i, t.matrix);
  }

  private syncBoss(id: number, kind: EnemyKind, x: number, z: number, yaw: number, flash: number, final: boolean, dt: number): void {
    let f = this.bosses.get(id);
    if (!f) {
      const char = kind === "lord" ? new Character(bossLook(final)) : new ProcBoss(this.styles[kind], final ? 3.6 : 2.8, final ? 0x2a0a40 : 0x3a0a0a);
      const rune = new THREE.Mesh(
        new THREE.RingGeometry(1.9, 2.2, 6),
        new THREE.MeshBasicMaterial({ color: final ? 0xa46bff : 0xff3a3a, transparent: true, opacity: 0.7, blending: THREE.AdditiveBlending, depthWrite: false }),
      );
      rune.rotation.x = -Math.PI / 2;
      const light = new THREE.PointLight(final ? 0xa46bff : 0xff3a2a, 8, 12, 1.6);
      this.scene.add(char.root, rune, light);
      f = { char, rune, light, dying: 0 };
      this.bosses.set(id, f);
      this.rings.spawn(x, z, final ? 0xa46bff : 0xff3a3a, 8, 0.9);
      this.particles.burst(x, 0.5, z, final ? 0xa46bff : 0xff3a3a, 60, 6, 0.6, 1, 2);
      char.play("Spawn_Ground_Skeletons", true, 0, 2.2);
    }
    f.char.root.position.set(x, 0, z);
    f.char.root.rotation.y = yaw;
    f.char.loop("Walking_A", 0.9);
    if (flash > 0.1) f.char.hurt(0xffffff);
    f.char.update(dt);
    f.rune.position.set(x, 0.06, z);
    f.rune.rotation.z += dt * 1.4;
    f.light.position.set(x, 3, z);
  }
}

/** 定神符：黃紙紅字 */
function talismanTexture(): THREE.CanvasTexture {
  const c = document.createElement("canvas");
  c.width = 64;
  c.height = 128;
  const g = c.getContext("2d")!;
  g.fillStyle = "#f3d35a";
  g.fillRect(0, 0, 64, 128);
  g.strokeStyle = "#b31a1a";
  g.lineWidth = 4;
  g.strokeRect(5, 5, 54, 118);
  g.fillStyle = "#b31a1a";
  g.font = "bold 40px serif";
  g.textAlign = "center";
  g.fillText("定", 32, 52);
  g.fillText("神", 32, 100);
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  return t;
}

/** 逆轉五行陣：五色圓點連成的星形法陣 */
function formationTexture(): THREE.CanvasTexture {
  const c = document.createElement("canvas");
  c.width = c.height = 256;
  const g = c.getContext("2d")!;
  const cx = 128;
  const r = 118;
  g.strokeStyle = "rgba(190,255,210,0.9)";
  g.lineWidth = 4;
  g.beginPath();
  g.arc(cx, cx, r, 0, Math.PI * 2);
  g.stroke();
  g.lineWidth = 2;
  g.beginPath();
  g.arc(cx, cx, r * 0.82, 0, Math.PI * 2);
  g.stroke();
  const colors = ["#4ade80", "#f87171", "#facc15", "#e5e7eb", "#60a5fa"];
  const pts: [number, number][] = [];
  for (let i = 0; i < 5; i++) {
    const a = -Math.PI / 2 + (i / 5) * Math.PI * 2;
    pts.push([cx + Math.cos(a) * r * 0.82, cx + Math.sin(a) * r * 0.82]);
  }
  g.strokeStyle = "rgba(220,255,230,0.85)";
  g.lineWidth = 3;
  g.beginPath();
  for (let i = 0; i <= 5; i++) {
    const [x, y] = pts[(i * 2) % 5];
    if (i === 0) g.moveTo(x, y);
    else g.lineTo(x, y);
  }
  g.stroke();
  pts.forEach(([x, y], i) => {
    g.fillStyle = colors[i];
    g.beginPath();
    g.arc(x, y, 14, 0, Math.PI * 2);
    g.fill();
  });
  const grd = g.createRadialGradient(cx, cx, 0, cx, cx, r);
  grd.addColorStop(0, "rgba(120,255,170,0.25)");
  grd.addColorStop(1, "rgba(120,255,170,0.05)");
  g.fillStyle = grd;
  g.beginPath();
  g.arc(cx, cx, r, 0, Math.PI * 2);
  g.fill();
  return new THREE.CanvasTexture(c);
}

function radialTexture(inner: string, outer: string): THREE.CanvasTexture {
  const c = document.createElement("canvas");
  c.width = c.height = 128;
  const g = c.getContext("2d")!;
  const grd = g.createRadialGradient(64, 64, 0, 64, 64, 64);
  grd.addColorStop(0, inner);
  grd.addColorStop(1, outer);
  g.fillStyle = grd;
  g.fillRect(0, 0, 128, 128);
  return new THREE.CanvasTexture(c);
}

export { MAP_HALF };

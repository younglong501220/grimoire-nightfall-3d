// 3D 畫面：每幀推進遊戲邏輯，再把法師、魔物、飛彈、晶石、特效畫出來。
import * as THREE from "three";
import { MAP_HALF, Sim, type SimEvent } from "../core/sim";
import { buildGraveyard, type MapScene } from "./graveyard";
import { Character, HERO_LOOK, bossLook, charactersReady, loadCharacters } from "./characters";
import { makeMonsterStyles, type MonsterStyle } from "./monsters";
import { Bolts, Particles, Rings } from "./fx";
import type { Sfx } from "../../audio/sfx";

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
}

export interface ViewCallbacks {
  onHud: (h: HudSnapshot) => void;
  onEvent: (e: SimEvent) => void;
}

const MAX_ENEMY = 380;
const MAX_MISSILE = 320;
const MAX_BULLET = 420;
const MAX_GEM = 700;
const PITCH = 0.86; // 鏡頭俯角（弧度）

interface BossFig {
  char: Character;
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
  private styles: Record<"skeleton" | "wraith" | "ghoul", MonsterStyle>;
  private enemyMeshes: Record<"skeleton" | "wraith" | "ghoul", THREE.InstancedMesh>;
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
  private keys = new Set<string>();
  private stick = { x: 0, y: 0 };
  private resizeObs: ResizeObserver;
  private tmp = new THREE.Object3D();
  private col = new THREE.Color();
  private lastShootAnim = 0;
  private hitSoundCd = 0;
  private dead = false;
  private disposed = false;
  private drag: { id: number; x: number; yaw: number } | null = null;

  constructor(
    private container: HTMLElement,
    sim: Sim,
    private cb: ViewCallbacks,
    private sfx: Sfx,
  ) {
    this.sim = sim;
    const renderer = new THREE.WebGLRenderer({ antialias: true, powerPreference: "high-performance" });
    this.renderer = renderer;
    const mobile = matchMedia("(pointer: coarse)").matches;
    renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, mobile ? 1.6 : 2));
    renderer.shadowMap.enabled = true;
    renderer.shadowMap.type = THREE.PCFShadowMap;
    renderer.toneMapping = THREE.ACESFilmicToneMapping;
    renderer.toneMappingExposure = 1.4;
    renderer.outputColorSpace = THREE.SRGBColorSpace;
    renderer.domElement.className = "game-canvas";
    container.appendChild(renderer.domElement);

    // 地圖、燈光、霧
    this.map = buildGraveyard();
    this.scene.add(this.map.group);
    this.scene.background = new THREE.Color(this.map.fogColor);
    this.scene.fog = new THREE.FogExp2(this.map.fogColor, 0.017);
    this.scene.add(new THREE.HemisphereLight(0xa8b0ee, 0x3a3226, 1.7));
    this.scene.add(new THREE.AmbientLight(0x5a5680, 0.8));
    const moon = new THREE.DirectionalLight(0xc6d0ff, 1.7);
    moon.castShadow = true;
    moon.shadow.mapSize.set(mobile ? 1024 : 2048, mobile ? 1024 : 2048);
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

    // 法師
    this.hero = new Character(HERO_LOOK);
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
      this.hero = new Character(HERO_LOOK);
      this.scene.add(this.hero.root);
      for (const [id, f] of this.bosses) {
        if (!f.char.placeholder) continue;
        this.scene.remove(f.char.root);
        const e = this.sim.enemies.find((x) => x.id === id);
        f.char = new Character(bossLook(!!e?.boss?.final));
        this.scene.add(f.char.root);
      }
    });

    // 守護光環
    this.aura = new THREE.Group();
    const auraTex = radialTexture("rgba(255,230,140,0.55)", "rgba(255,200,80,0)");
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
    this.enemyMeshes = { skeleton: mk(this.styles.skeleton), wraith: mk(this.styles.wraith), ghoul: mk(this.styles.ghoul) };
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
    this.scene.add(this.particles.points, this.rings.group, this.bolts.core, this.bolts.glow);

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
    renderer.domElement.addEventListener("pointerdown", this.onPointerDown);
    window.addEventListener("pointermove", this.onPointerMove);
    window.addEventListener("pointerup", this.onPointerUp);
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

  rotate(delta: number): void {
    this.camYaw += delta;
  }

  dash(): void {
    if (!this.paused) this.sim.dash();
  }

  /** 換一場新的遊戲 */
  reset(sim: Sim): void {
    this.sim = sim;
    this.dead = false;
    for (const f of this.bosses.values()) {
      this.scene.remove(f.char.root, f.rune, f.light);
      f.char.dispose();
    }
    this.bosses.clear();
    this.scene.remove(this.hero.root);
    this.hero.dispose();
    this.hero = new Character(HERO_LOOK);
    this.scene.add(this.hero.root);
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
    if (k === "q") this.rotate(Math.PI / 4);
    if (k === "e") this.rotate(-Math.PI / 4);
  };
  private onKeyUp = (e: KeyboardEvent) => this.keys.delete(e.key.toLowerCase());
  private onBlur = () => this.keys.clear();
  private onWheel = (e: WheelEvent) => {
    e.preventDefault();
    this.zoom = THREE.MathUtils.clamp(this.zoom * (e.deltaY > 0 ? 1.08 : 0.92), 0.7, 1.45);
    this.updateSpawnDist();
  };
  private onPointerDown = (e: PointerEvent) => {
    if (e.pointerType !== "mouse") return;
    this.drag = { id: e.pointerId, x: e.clientX, yaw: this.camYaw };
  };
  private onPointerMove = (e: PointerEvent) => {
    if (!this.drag || e.pointerId !== this.drag.id) return;
    this.camYaw = this.drag.yaw - (e.clientX - this.drag.x) * 0.006;
  };
  private onPointerUp = (e: PointerEvent) => {
    if (this.drag && e.pointerId === this.drag.id) this.drag = null;
  };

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
    this.camera.position.set(target.x - fx * d * Math.cos(PITCH), d * Math.sin(PITCH), target.z - fz * d * Math.cos(PITCH));
    this.camera.lookAt(target.x, 0.8, target.z);
  }

  private snapCamera(): void {
    this.camTarget.set(this.sim.player.x, 0, this.sim.player.z);
    this.placeCamera(this.camTarget);
  }

  // ───────── 每幀 ─────────
  private frame = (now: number) => {
    this.raf = requestAnimationFrame(this.frame);
    const raw = Math.min(0.1, (now - this.last) / 1000);
    this.last = now;
    const dt = Math.min(raw, 0.05);
    this.time += raw;
    this.fpsFrames++;
    this.fpsTime += raw;
    if (this.fpsTime >= 1) {
      this.fps = Math.round(this.fpsFrames / this.fpsTime);
      this.fpsFrames = 0;
      this.fpsTime = 0;
    }

    const sim = this.sim;
    const [mx, mz] = this.readMove();
    sim.inputX = mx;
    sim.inputZ = mz;
    const running = !this.paused && sim.status === "running";
    if (running) sim.update(dt);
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
    const weapons = [
      { id: "missile", level: 1 + (p.levels.multishot ?? 0) },
      { id: "aura", level: 1 + (p.levels.aura ?? 0) },
    ];
    if (s.bladeLevel) weapons.push({ id: "blade", level: s.bladeLevel });
    if (s.bombLevel) weapons.push({ id: "bomb", level: s.bombLevel });
    if (s.boltLevel) weapons.push({ id: "bolt", level: s.boltLevel });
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
          const style = e.kind === "lord" ? null : this.styles[e.kind];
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
        case "levelup":
          this.sfx.play("levelup");
          this.rings.spawn(p.x, p.z, 0x9b7bff, 3, 0.6);
          this.particles.burst(p.x, 1, p.z, 0xc4b5fd, 40, 4, 0.45, 0.9, 1.5);
          break;
        case "boss":
          this.sfx.play("boss");
          this.shake = Math.max(this.shake, 0.6);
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

  private number(x: number, y: number, z: number, v: number, color: string, big = false): void {
    const n = this.numPool[this.numNext];
    this.numNext = (this.numNext + 1) % this.numPool.length;
    n.x = x + (Math.random() - 0.5) * 0.4;
    n.y = y;
    n.z = z + (Math.random() - 0.5) * 0.4;
    n.t = 0;
    n.life = big ? 0.85 : 0.6;
    n.el.textContent = String(v);
    n.el.style.color = color;
    n.el.classList.toggle("big", big);
    n.el.style.display = "block";
  }

  private updateVisuals(dt: number, realDt: number): void {
    const sim = this.sim;
    const p = sim.player;
    this.hitSoundCd -= realDt;
    this.map.update(this.time, realDt);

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

    // 小怪
    const counts = { skeleton: 0, wraith: 0, ghoul: 0 };
    let sh = 0;
    for (const e of sim.enemies) {
      if (e.kind === "lord") {
        this.syncBoss(e.id, e.x, e.z, e.yaw, e.flash, !!e.boss?.final, dt);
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
      } else {
        y = Math.abs(Math.sin(ph * 0.7)) * 0.06;
        rz = Math.sin(ph * 0.7) * 0.18;
        rx = 0.12;
      }
      t.position.set(e.x, y, e.z);
      t.rotation.set(rx, e.yaw, rz, "YXZ");
      t.scale.setScalar(style.scale);
      t.updateMatrix();
      mesh.setMatrixAt(i, t.matrix);
      if (e.flash > 0) this.col.setRGB(3, 3, 3);
      else this.col.setRGB(1, 1, 1);
      mesh.setColorAt(i, this.col);
      if (sh < MAX_ENEMY + 8) this.setShadow(sh++, e.x, e.z, e.radius * 1.4);
    }
    for (const k of ["skeleton", "wraith", "ghoul"] as const) {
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
    for (const m of sim.missiles) {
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

    n = 0;
    for (const b of sim.blades) {
      if (n >= 60) break;
      t.position.set(b.x, 0.9, b.z);
      t.rotation.set(0, b.spin, 0);
      t.scale.setScalar(1);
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

    this.particles.update(dt > 0 ? dt : realDt * 0.0);
    this.rings.update(realDt);
    this.bolts.update(realDt);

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

  private setShadow(i: number, x: number, z: number, r: number): void {
    const t = this.tmp;
    t.position.set(x, 0.03, z);
    t.rotation.set(-Math.PI / 2, 0, 0);
    t.scale.set(r, r, r);
    t.updateMatrix();
    this.shadows.setMatrixAt(i, t.matrix);
  }

  private syncBoss(id: number, x: number, z: number, yaw: number, flash: number, final: boolean, dt: number): void {
    let f = this.bosses.get(id);
    if (!f) {
      const char = new Character(bossLook(final));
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

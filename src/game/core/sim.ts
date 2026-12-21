// 遊戲邏輯（不碰畫面）：法師、魔物、飛彈、晶石、升級。座標是公尺，地面是 x/z 平面。
// 數值與節奏沿用 2D 極限倖存者；畫面那邊每幀讀這裡的狀態來畫。
import { BASE_STATS, UPGRADES, UPGRADE_BY_ID, type PlayerStats, type UpgradeDef, type UpgradeId } from "../data/upgrades";
import { BOSS_TIMES, CHAPTER_LENGTH, ENDLESS_BOSS_EVERY, ENEMIES, type EnemyKind } from "../data/enemies";
import { CHAPTERS, CHAPTER_ORDER, ENDLESS_SPAWNS, type BossDef, type BossMove, type ChapterId } from "../data/chapters";
import { FUSIONS, LAW_BY_ID, fusionKey, type FusionKey, type SpellId, type TimeLawId } from "../data/magic";
import { HEROES, type HeroId } from "../data/heroes";
import { applyShop, type ShopId } from "../data/meta";

export const MAP_HALF = 70;

export interface Player {
  hero: HeroId;
  x: number;
  z: number;
  hp: number;
  level: number;
  xp: number;
  nextXp: number;
  /** 面向（弧度，0 = +z） */
  yaw: number;
  moving: boolean;
  dashing: number;
  dashCd: number;
  dirX: number;
  dirZ: number;
  missileCd: number;
  auraCd: number;
  bladeCd: number;
  bombCd: number;
  boltCd: number;
  hurtFlash: number;
  stats: PlayerStats;
  levels: Partial<Record<UpgradeId, number>>;
  spellCd: Record<SpellId, number>;
  /** 上一招法術（判斷融合） */
  lastSpell: { id: SpellId; at: number } | null;
  /** 時之砂 0–100 */
  sand: number;
  laws: TimeLawId[];
  law: TimeLawId;
  /** 倒流之後短暫無敵 */
  invuln: number;
  swordCd: number;
  swordAngle: number;
  /** 齊射出去的飛劍數（環身的暫時少幾把） */
  swordsOut: number;
  swordOrbitCd: number;
  formationCd: number;
  talismanCd: number;
  shieldReady: boolean;
  shieldCd: number;
}

export interface ActiveLaw {
  id: TimeLawId;
  t: number;
  dur: number;
}

/** 地圖上擋路的東西：圓形（墓碑、樹、燈籠），或有旋轉的長方形（靈堂） */
export interface Collider {
  x: number;
  z: number;
  /** 圓形半徑；長方形時是外接圓半徑 */
  r: number;
  box?: { hx: number; hz: number; cos: number; sin: number };
}

export interface BossState {
  timer: number;
  pattern: number;
  angle: number;
  final: boolean;
  tier: number;
  moves: BossMove[];
  minion: EnemyKind;
  color: number;
  /** 衝撞中：剩幾秒 */
  charging: number;
}

export interface Enemy {
  id: number;
  kind: EnemyKind;
  name: string;
  x: number;
  z: number;
  radius: number;
  speed: number;
  hp: number;
  maxHp: number;
  damage: number;
  xp: number;
  flash: number;
  yaw: number;
  /** 走路動畫用的相位 */
  phase: number;
  /** 麻痺（不能動） */
  stun: number;
  boss?: BossState;
  /** 精英：體型大、血多、掉大晶石 */
  elite?: boolean;
  /** 行動計時（撲擊、衝撞、吐彈） */
  aiT: number;
  /** 0 一般；1 蓄力；2 衝刺中 */
  mode: number;
  /** 衝刺方向 */
  cvx: number;
  cvz: number;
  /** 飛行魔物繞圈的方向 */
  side: number;
}

export interface Missile {
  x: number;
  z: number;
  vx: number;
  vz: number;
  damage: number;
  life: number;
  pierce: number;
  hit: number[];
  /** arcane 奧術飛彈、sword 齊射的飛劍、feather 天鵬金羽 */
  kind: "arcane" | "sword" | "feather";
  home?: boolean;
  homeCd?: number;
}

export interface Ghost {
  x: number;
  z: number;
  vx: number;
  vz: number;
  damage: number;
  life: number;
  hit: number[];
}

export interface Pillar {
  x: number;
  z: number;
  delay: number;
  damage: number;
}

export interface Talisman {
  x: number;
  z: number;
  target: number;
  damage: number;
  stun: number;
  life: number;
}

export interface Blade {
  x: number;
  z: number;
  vx: number;
  vz: number;
  sx: number;
  sz: number;
  back: boolean;
  damage: number;
  life: number;
  spin: number;
  hit: number[];
}

export interface Bomb {
  x: number;
  z: number;
  vx: number;
  vz: number;
  damage: number;
  radius: number;
  fuse: number;
  spin: number;
}

export interface Fireball {
  x: number;
  z: number;
  vx: number;
  vz: number;
  tx: number;
  tz: number;
  damage: number;
  radius: number;
  life: number;
}

export interface Zone {
  x: number;
  z: number;
  r: number;
  dps: number;
  life: number;
  max: number;
  kind: "scorch" | "lava" | "formation";
  tick: number;
}

export interface Meteor {
  x: number;
  z: number;
  delay: number;
  total: number;
  damage: number;
  radius: number;
}

export interface EnemyBullet {
  x: number;
  z: number;
  vx: number;
  vz: number;
  damage: number;
  radius: number;
  life: number;
  color: number;
}

export interface Gem {
  id: number;
  x: number;
  z: number;
  value: number;
  tier: 0 | 1 | 2;
}

export type SimEvent =
  | { t: "hit"; x: number; z: number; amount: number; color: string; big?: boolean }
  | { t: "kill"; kind: EnemyKind; x: number; z: number; boss: boolean }
  | { t: "shoot"; x: number; z: number; tx: number; tz: number }
  | { t: "aura"; hits: number }
  | { t: "blade" }
  | { t: "boom"; x: number; z: number; radius: number }
  | { t: "bolt"; x: number; z: number }
  | { t: "gem" }
  | { t: "levelup" }
  | { t: "boss"; name: string; final: boolean }
  | { t: "warn"; x: number; z: number; radius: number; color: number }
  | { t: "elite"; name: string }
  | { t: "spit"; x: number; z: number }
  | { t: "chest"; x: number; z: number }
  | { t: "revive"; x: number; z: number }
  | { t: "barrage"; x: number; z: number }
  | { t: "hurt"; amount: number }
  | { t: "dash" }
  | { t: "spell"; id: SpellId; x: number; z: number }
  | { t: "fireboom"; x: number; z: number; radius: number }
  | { t: "chain"; pts: [number, number][]; color: number }
  | { t: "meteorWarn"; x: number; z: number; radius: number; delay: number }
  | { t: "meteorHit"; x: number; z: number; radius: number }
  | { t: "fusion"; key: FusionKey; name: string; sub: string; x: number; z: number }
  | { t: "law"; id: TimeLawId; on: boolean }
  | { t: "rewind"; fromX: number; fromZ: number; toX: number; toZ: number }
  | { t: "echo"; hits: number }
  | { t: "ghostboom"; x: number; z: number; radius: number }
  | { t: "press"; x: number; z: number; radius: number; big?: boolean }
  | { t: "pillar"; x: number; z: number }
  | { t: "shield"; x: number; z: number }
  | { t: "talismanHit"; x: number; z: number }
  | { t: "volley" }
  | { t: "heal"; amount: number }
  | { t: "avatar"; x: number; z: number }
  | { t: "victory" }
  | { t: "gameover" };

export type SimStatus = "running" | "levelup" | "chest" | "victory" | "over";

/** 青霄劍陣的一把飛劍：環繞、飛出去、飛回來 */
export interface FlySword {
  slot: number;
  /** 0 環繞；1 射出；2 飛回 */
  state: 0 | 1 | 2;
  x: number;
  z: number;
  vx: number;
  vz: number;
  dist: number;
  maxDist: number;
  hit: number[];
}

export type SwordTier = 12 | 36 | 108;

/** 每種把數的圈數：半徑、這圈幾把 */
export const SWORD_RINGS: Record<SwordTier, [number, number][]> = {
  12: [[1.7, 12]],
  36: [
    [1.6, 16],
    [2.5, 20],
  ],
  108: [
    [1.5, 24],
    [2.3, 36],
    [3.1, 48],
  ],
};
/** 一次射出幾把 */
export const SWORD_BATCH: Record<SwordTier, number> = { 12: 4, 36: 12, 108: 36 };

/** 地上的寶箱（首領、精英掉的） */
export interface Chest {
  id: number;
  x: number;
  z: number;
  /** 打開會拿到幾樣強化 */
  rolls: number;
  age: number;
}

export interface ChestReward {
  icon: string;
  name: string;
  desc: string;
  evolve?: boolean;
}

export interface UpgradeChoice {
  id: UpgradeId | "spring";
  name: string;
  desc: string;
  icon: string;
  kind: UpgradeDef["kind"];
  /** 拿了之後是第幾級 */
  nextLevel: number;
  /** 新學會的武器或時間法則 */
  isNew: boolean;
  evolve?: boolean;
  maxLevel: number;
}

export interface RunStats {
  kills: number;
  damage: number;
  gems: number;
  bosses: number;
  elites: number;
  chests: number;
}

const GRID = 2.5;
const MAX_ENEMIES = 360;

export class Sim {
  time = 0;
  status: SimStatus = "running";
  player: Player;
  enemies: Enemy[] = [];
  missiles: Missile[] = [];
  blades: Blade[] = [];
  bombs: Bomb[] = [];
  fireballs: Fireball[] = [];
  ghosts: Ghost[] = [];
  pillars: Pillar[] = [];
  talismans: Talisman[] = [];
  zones: Zone[] = [];
  meteors: Meteor[] = [];
  activeLaw: ActiveLaw | null = null;
  bullets: EnemyBullet[] = [];
  gems: Gem[] = [];
  events: SimEvent[] = [];
  stats: RunStats = { kills: 0, damage: 0, gems: 0, bosses: 0, elites: 0, chests: 0 };
  chests: Chest[] = [];
  /** 剛打開的寶箱給了什麼 */
  chestRewards: ChestReward[] = [];
  /** 這一場見過的魔物、觸發過的融合 */
  seen = new Set<string>();
  fusionsSeen = new Set<string>();
  /** 青霄劍陣的飛劍 */
  swords: FlySword[] = [];
  swordTier: SwordTier = 36;
  /** 上次手動射劍後過了幾秒（太久沒射就自動射） */
  private manualSwordT = 99;
  private swordLaunchCd = 0;
  /** 不死鳥之羽：還能復活幾次 */
  revives = 0;
  /** 命運骰子：還能重抽幾次 */
  rerolls = 0;
  private xpMult = 1;
  pendingLevels = 0;
  choices: UpgradeChoice[] = [];
  /** 魔物出現的距離（畫面那邊依視野設定） */
  spawnDist = 20;
  /** 輸入：移動方向（已依鏡頭轉好），長度 0–1 */
  inputX = 0;
  inputZ = 0;

  private nextId = 1;
  private spawnCd = 0.5;
  private bossIndex = 0;
  private finalSpawned = false;
  /** 第幾章；無盡模式也用它決定地圖 */
  readonly chapter: ChapterId;
  readonly endless: boolean;
  private endlessBossAt = ENDLESS_BOSS_EVERY;
  private rng: () => number;
  private grid = new Map<number, Enemy[]>();
  /** 倒流用：每 0.1 秒記一次位置與生命 */
  private history: { x: number; z: number; hp: number }[] = [];
  private histCd = 0;
  private colliders = new Map<number, Collider[]>();
  /** 時痕：記錄期間每隻魔物受到的傷害 */
  private echoLog: Map<number, number> | null = null;

  /** 金剛明王：還要砸幾下 */
  private avatarSlams: { x: number; z: number; t: number; left: number } | null = null;

  constructor(hero: HeroId = "eri", rng: () => number = Math.random, chapter: ChapterId = "graveyard", endless = false, shop: Partial<Record<ShopId, number>> = {}, swordTier: SwordTier = 36) {
    this.rng = rng;
    this.swordTier = swordTier;
    this.chapter = chapter;
    this.endless = endless;
    const stats = { ...BASE_STATS };
    const h = HEROES[hero];
    stats.maxHp = h.maxHp;
    stats.speed = h.speed;
    if (hero === "shen") {
      stats.missileLevel = 0;
      stats.swordLevel = 1;
    }
    const meta = applyShop(stats, shop);
    this.revives = meta.revives;
    this.rerolls = meta.rerolls;
    this.xpMult = meta.xpMult;
    this.player = {
      hero,
      x: 0,
      z: -9,
      hp: stats.maxHp,
      level: 1,
      xp: 0,
      nextXp: 10,
      yaw: 0,
      moving: false,
      dashing: 0,
      dashCd: 0,
      dirX: 0,
      dirZ: 1,
      missileCd: 0.4,
      auraCd: 0,
      bladeCd: 0.5,
      bombCd: 0.8,
      boltCd: 0.6,
      hurtFlash: 0,
      stats,
      levels: {},
      spellCd: { fire: 0, chain: 0.5, meteor: 1.5, ghost: 0, press: 0.5, quake: 1.5 },
      lastSpell: null,
      sand: 30 + meta.sand,
      laws: ["slow"],
      law: "slow",
      invuln: 0,
      swordCd: 1,
      swordAngle: 0,
      swordsOut: 0,
      swordOrbitCd: 0,
      formationCd: 2,
      talismanCd: 1,
      shieldReady: true,
      shieldCd: 0,
    };
  }

  get activeBoss(): Enemy | null {
    let best: Enemy | null = null;
    for (const e of this.enemies) if (e.boss && (!best || e.boss.final)) best = e;
    return best;
  }

  /** 按下衝刺 */
  dash(): boolean {
    const p = this.player;
    if (this.status !== "running" || p.dashCd > 0) return false;
    p.dashCd = p.stats.dashCooldown;
    p.dashing = p.stats.dashTime;
    this.events.push({ t: "dash" });
    return true;
  }

  /** 地圖的障礙物（畫面那邊建好地圖後設定） */
  setColliders(list: Collider[]): void {
    this.colliders.clear();
    for (const c of list) {
      const x0 = Math.floor((c.x - c.r) / 4);
      const x1 = Math.floor((c.x + c.r) / 4);
      const z0 = Math.floor((c.z - c.r) / 4);
      const z1 = Math.floor((c.z + c.r) / 4);
      for (let cx = x0; cx <= x1; cx++)
        for (let cz = z0; cz <= z1; cz++) {
          const k = cellKey(cx, cz);
          let arr = this.colliders.get(k);
          if (!arr) this.colliders.set(k, (arr = []));
          arr.push(c);
        }
    }
    // 起點如果卡在障礙物裡，推出來
    this.collide(this.player, this.player.stats.radius);
  }

  /** 把圓形的人推出障礙物 */
  private collide(o: { x: number; z: number }, r: number): void {
    if (this.colliders.size === 0) return;
    const arr = this.colliders.get(cellKey(Math.floor(o.x / 4), Math.floor(o.z / 4)));
    if (!arr) return;
    for (const c of arr) {
      const dx = o.x - c.x;
      const dz = o.z - c.z;
      if (Math.abs(dx) > c.r + r || Math.abs(dz) > c.r + r) continue;
      if (!c.box) {
        const d = Math.hypot(dx, dz);
        const min = c.r + r;
        if (d < min) {
          const nx = d > 1e-4 ? dx / d : 1;
          const nz = d > 1e-4 ? dz / d : 0;
          o.x = c.x + nx * min;
          o.z = c.z + nz * min;
        }
        continue;
      }
      const b = c.box;
      // 轉到長方形自己的座標
      const lx = dx * b.cos + dz * b.sin;
      const lz = -dx * b.sin + dz * b.cos;
      const qx = Math.max(-b.hx, Math.min(b.hx, lx));
      const qz = Math.max(-b.hz, Math.min(b.hz, lz));
      let ex = lx - qx;
      let ez = lz - qz;
      const d = Math.hypot(ex, ez);
      let nlx: number;
      let nlz: number;
      if (d > 1e-4) {
        if (d >= r) continue;
        ex /= d;
        ez /= d;
        nlx = qx + ex * r;
        nlz = qz + ez * r;
      } else {
        // 中心在長方形裡：往最近的邊推出去
        const px = b.hx - Math.abs(lx);
        const pz = b.hz - Math.abs(lz);
        if (px < pz) {
          nlx = Math.sign(lx || 1) * (b.hx + r);
          nlz = lz;
        } else {
          nlx = lx;
          nlz = Math.sign(lz || 1) * (b.hz + r);
        }
      }
      o.x = c.x + nlx * b.cos - nlz * b.sin;
      o.z = c.z + nlx * b.sin + nlz * b.cos;
    }
  }

  /** 魔物與彈幕的時間流速（時間法則） */
  get enemyScale(): number {
    const l = this.activeLaw;
    if (!l) return 1;
    if (l.id === "slow") return 0.25;
    if (l.id === "stop") return 0;
    return 1;
  }

  /** 遲滯領域裡的速度倍率（領域外是 1） */
  fieldScale(x: number, z: number): number {
    const st = this.player.stats;
    if (st.slowFieldLevel <= 0) return 1;
    const r = st.slowFieldRadius;
    const dx = x - this.player.x;
    const dz = z - this.player.z;
    return dx * dx + dz * dz < r * r ? st.slowFieldFactor : 1;
  }

  get hasted(): boolean {
    return this.activeLaw?.id === "haste";
  }

  // ───────── 主角的三招（艾璃：法術；沈青川：功法）─────────
  castSpell(id: SpellId): boolean {
    const p = this.player;
    if (this.status !== "running" || p.spellCd[id] > 0) return false;
    const s = p.stats;
    const m = s.damageMult;
    let tx = p.x + p.dirX * 6;
    let tz = p.z + p.dirZ * 6;
    if (id === "fire") {
      const t = this.nearestEnemy(p.x, p.z, 16);
      if (t) {
        tx = t.x;
        tz = t.z;
      }
      const d = Math.hypot(tx - p.x, tz - p.z) || 1;
      this.fireballs.push({ x: p.x, z: p.z, vx: ((tx - p.x) / d) * 15, vz: ((tz - p.z) / d) * 15, tx, tz, damage: s.fireDamage * m, radius: s.fireRadius, life: 2 });
      p.spellCd.fire = s.fireCooldown;
    } else if (id === "chain") {
      const first = this.nearestEnemy(p.x, p.z, 13);
      if (!first) return false;
      const pts = this.chainFrom(p.x, p.z, first, s.chainJumps, s.chainDamage * m, 5, "#7fe3ff");
      this.events.push({ t: "chain", pts, color: 0x47d7ff });
      tx = first.x;
      tz = first.z;
      p.spellCd.chain = s.chainCooldown;
    } else if (id === "meteor") {
      const c = this.densest(p.x, p.z, 14);
      if (c) {
        tx = c[0];
        tz = c[1];
      }
      for (let i = 0; i < s.meteorCount; i++) {
        const a = this.rng() * Math.PI * 2;
        const r = i === 0 ? 0 : 0.8 + this.rng() * 2.2;
        const delay = 0.6 + i * 0.16;
        const mx = tx + Math.sin(a) * r;
        const mz = tz + Math.cos(a) * r;
        this.meteors.push({ x: mx, z: mz, delay, total: delay, damage: s.meteorDamage * m, radius: 1.8 });
        this.events.push({ t: "meteorWarn", x: mx, z: mz, radius: 1.8, delay });
      }
      p.spellCd.meteor = s.meteorCooldown;
    } else if (id === "ghost") {
      const t = this.nearestEnemy(p.x, p.z, 16);
      const a = t ? Math.atan2(t.x - p.x, t.z - p.z) : p.yaw;
      this.ghosts.push({ x: p.x, z: p.z, vx: Math.sin(a) * 12, vz: Math.cos(a) * 12, damage: s.ghostDamage * m, life: 1.1, hit: [] });
      tx = p.x + Math.sin(a) * 13;
      tz = p.z + Math.cos(a) * 13;
      p.spellCd.ghost = s.ghostCooldown;
    } else if (id === "press") {
      this.pressWave(p.x, p.z, s.pressRadius, s.pressDamage * m, 0.4);
      tx = p.x;
      tz = p.z;
      p.spellCd.press = s.pressCooldown;
    } else if (id === "quake") {
      const near = this.enemies.filter((e) => Math.hypot(e.x - p.x, e.z - p.z) < 11).sort((a, b) => Math.hypot(a.x - p.x, a.z - p.z) - Math.hypot(b.x - p.x, b.z - p.z));
      for (let i = 0; i < s.quakeCount; i++) {
        const e = near[i];
        let px: number;
        let pz: number;
        if (e) {
          px = e.x;
          pz = e.z;
        } else {
          const a = p.yaw + (i - s.quakeCount / 2) * 0.35;
          px = p.x + Math.sin(a) * (3 + i * 0.6);
          pz = p.z + Math.cos(a) * (3 + i * 0.6);
        }
        this.pillars.push({ x: px, z: pz, delay: 0.15 + i * 0.08, damage: s.quakeDamage * m });
      }
      p.spellCd.quake = s.quakeCooldown;
    }
    this.events.push({ t: "spell", id, x: tx, z: tz });
    // 融合：兩種不同法術在時限內接著放
    const last = p.lastSpell;
    if (last && last.id !== id && this.time - last.at <= s.fusionWindow) {
      const key = fusionKey(last.id, id)!;
      this.fusion(key, tx, tz);
      p.lastSpell = null;
    } else p.lastSpell = { id, at: this.time };
    return true;
  }

  private fusion(key: FusionKey, x: number, z: number): void {
    const s = this.player.stats;
    const m = s.damageMult * s.fusionMult;
    const f = FUSIONS[key];
    this.events.push({ t: "fusion", key, name: f.name, sub: f.sub, x, z });
    this.fusionsSeen.add(key);
    if (key === "fire+chain") {
      // 烈焰雷暴：大爆炸，再向四周放電弧
      this.forNear(x, z, 6.5, (e) => {
        if (Math.hypot(e.x - x, e.z - z) < 5 + e.radius) this.damage(e, 110 * m, "#ffb84d", true);
      });
      const others = this.enemies.filter((e) => Math.hypot(e.x - x, e.z - z) < 10).slice(0, 8);
      for (const e of others) {
        this.events.push({ t: "chain", pts: [[x, z], [e.x, e.z]], color: 0xffaa33 });
        this.damage(e, 45 * m, "#ffd27a");
      }
      this.events.push({ t: "fireboom", x, z, radius: 5 });
    } else if (key === "chain+meteor") {
      // 天罰星隕：雷劈周圍 12 公尺內的魔物，並讓牠們麻痺
      const p = this.player;
      const targets = this.enemies.filter((e) => Math.hypot(e.x - p.x, e.z - p.z) < 12).slice(0, 14);
      for (const e of targets) {
        this.events.push({ t: "bolt", x: e.x, z: e.z });
        this.damage(e, 80 * m, "#9fe8ff", true);
        if (!e.boss) e.stun = Math.max(e.stun, 1.5);
      }
    } else if (key === "ghost+press") {
      // 魔道血祭：血霧爆開，吸回生命
      const p = this.player;
      let total = 0;
      this.forNear(p.x, p.z, 8, (e) => {
        if (Math.hypot(e.x - p.x, e.z - p.z) < 6.5 + e.radius) {
          const d = 120 * m;
          this.damage(e, d, "#ff4a6a", true);
          total += d;
        }
      });
      const heal = Math.min(p.stats.maxHp - p.hp, 10 + total * 0.03);
      if (heal > 0) {
        p.hp += heal;
        this.events.push({ t: "heal", amount: heal });
      }
      this.events.push({ t: "press", x: p.x, z: p.z, radius: 6.5, big: true });
    } else if (key === "press+quake") {
      // 金剛明王：法相現身，連砸三下
      const p = this.player;
      this.avatarSlams = { x: p.x, z: p.z, t: 0.35, left: 3 };
      this.events.push({ t: "avatar", x: p.x, z: p.z });
    } else if (key === "ghost+quake") {
      // 天鵬羽刃：72 片金羽
      const p = this.player;
      for (let i = 0; i < 72; i++) {
        const a = (i / 72) * Math.PI * 2;
        this.missiles.push({ x: p.x, z: p.z, vx: Math.sin(a) * 13, vz: Math.cos(a) * 13, damage: 40 * m, life: 1.2, pierce: 3, hit: [], kind: "feather" });
      }
    } else {
      // 熔岩風暴：一大片熔岩
      this.zones.push({ x, z, r: 4.5, dps: 45 * m, life: 4.5, max: 4.5, kind: "lava", tick: 0 });
      this.forNear(x, z, 6, (e) => {
        if (Math.hypot(e.x - x, e.z - z) < 4.5 + e.radius) this.damage(e, 80 * m, "#ff7a3a", true);
      });
      this.events.push({ t: "fireboom", x, z, radius: 4.5 });
    }
  }

  /** 震盪波：傷害並把魔物往外推 */
  private pressWave(x: number, z: number, radius: number, damage: number, stun: number): void {
    this.forNear(x, z, radius + 1.5, (e) => {
      const dx = e.x - x;
      const dz = e.z - z;
      const d = Math.hypot(dx, dz) || 0.01;
      if (d > radius + e.radius) return;
      this.damage(e, damage, "#ffd36a", true);
      if (e.boss) return;
      const push = Math.min(3.5, radius - d + 1.5);
      e.x += (dx / d) * push;
      e.z += (dz / d) * push;
      e.stun = Math.max(e.stun, stun);
    });
    this.events.push({ t: "press", x, z, radius });
  }

  /** 連鎖閃電：從起點打第一隻，再跳到附近還沒打過的 */
  private chainFrom(sx: number, sz: number, first: Enemy, jumps: number, damage: number, range: number, color: string): [number, number][] {
    const pts: [number, number][] = [[sx, sz]];
    const hit = new Set<number>();
    let cur: Enemy | null = first;
    let dmg = damage;
    for (let i = 0; i <= jumps && cur; i++) {
      hit.add(cur.id);
      pts.push([cur.x, cur.z]);
      this.damage(cur, dmg, color, i === 0);
      dmg *= 0.88;
      let next: Enemy | null = null;
      let bd = range;
      const from: Enemy = cur;
      this.forNear(from.x, from.z, range, (e) => {
        if (hit.has(e.id) || e.hp <= 0) return;
        const d = Math.hypot(e.x - from.x, e.z - from.z);
        if (d < bd) {
          bd = d;
          next = e;
        }
      });
      cur = next;
    }
    return pts;
  }

  /** 找魔物最密集的地方（附近 3 公尺內最多魔物的那一隻） */
  private densest(x: number, z: number, range: number): [number, number] | null {
    let best: Enemy | null = null;
    let bc = -1;
    let checked = 0;
    for (const e of this.enemies) {
      if (Math.hypot(e.x - x, e.z - z) > range) continue;
      if (checked++ > 80) break;
      let c = e.boss ? 6 : 0;
      this.forNear(e.x, e.z, 3, (o) => {
        if (Math.hypot(o.x - e.x, o.z - e.z) < 3) c++;
      });
      if (c > bc) {
        bc = c;
        best = e;
      }
    }
    return best ? [best.x, best.z] : null;
  }

  // ───────── 時間法則 ─────────
  /** 換下一個已學會的時間法則 */
  cycleLaw(): void {
    const p = this.player;
    const i = p.laws.indexOf(p.law);
    p.law = p.laws[(i + 1) % p.laws.length];
  }

  castLaw(id?: TimeLawId): boolean {
    const p = this.player;
    const lawId = id ?? p.law;
    const def = LAW_BY_ID[lawId];
    if (this.status !== "running" || !p.laws.includes(lawId) || p.sand < def.cost || this.activeLaw) return false;
    p.sand -= def.cost;
    if (lawId === "rewind") {
      const h = this.history[0];
      const fromX = p.x;
      const fromZ = p.z;
      if (h) {
        p.x = h.x;
        p.z = h.z;
        p.hp = Math.max(p.hp, h.hp);
      }
      p.invuln = 1;
      // 身邊 7 公尺的彈幕消失
      this.bullets = this.bullets.filter((b) => Math.hypot(b.x - p.x, b.z - p.z) > 7);
      this.events.push({ t: "rewind", fromX, fromZ, toX: p.x, toZ: p.z });
      this.events.push({ t: "law", id: lawId, on: true });
      this.history.length = 0;
      return true;
    }
    this.activeLaw = { id: lawId, t: 0, dur: def.duration * p.stats.lawDuration };
    if (lawId === "echo") this.echoLog = new Map();
    this.events.push({ t: "law", id: lawId, on: true });
    return true;
  }

  private updateLaw(dt: number): void {
    const p = this.player;
    p.sand = Math.min(100, p.sand + dt * 0.6 * p.stats.sandGain);
    if (p.invuln > 0) p.invuln -= dt;
    // 倒流的紀錄
    this.histCd -= dt;
    if (this.histCd <= 0) {
      this.histCd = 0.1;
      this.history.push({ x: p.x, z: p.z, hp: p.hp });
      if (this.history.length > 30) this.history.shift();
    }
    const l = this.activeLaw;
    if (!l) return;
    l.t += dt;
    if (l.t < l.dur) return;
    this.activeLaw = null;
    if (l.id === "echo" && this.echoLog) {
      const log = this.echoLog;
      this.echoLog = null;
      let hits = 0;
      for (const e of this.enemies) {
        const d = log.get(e.id);
        if (d) {
          this.damage(e, d, "#f0a6ff", true);
          hits++;
        }
      }
      this.events.push({ t: "echo", hits });
    }
    this.events.push({ t: "law", id: l.id, on: false });
  }

  update(dt: number): void {
    if (this.status !== "running") return;
    const p = this.player;
    this.time += dt;
    this.updateLaw(dt);
    for (const k of Object.keys(p.spellCd) as SpellId[]) if (p.spellCd[k] > 0) p.spellCd[k] = Math.max(0, p.spellCd[k] - dt);
    if (this.avatarSlams) {
      const a = this.avatarSlams;
      a.t -= dt;
      if (a.t <= 0) {
        const m = p.stats.damageMult * p.stats.fusionMult;
        this.pressWave(p.x, p.z, 7.5, 95 * m, 2);
        a.left--;
        a.t = 0.55;
        if (a.left <= 0) this.avatarSlams = null;
      }
    }

    // 無盡模式：每 2.5 分鐘一隻首領，四章的首領輪流，越來越硬；沒有章末魔王
    if (this.endless) {
      if (this.time >= this.endlessBossAt) {
        this.endlessBossAt += ENDLESS_BOSS_EVERY;
        this.bossIndex++;
        const ch = CHAPTERS[CHAPTER_ORDER[(this.bossIndex - 1) % 4]];
        const asFinal = this.bossIndex % 4 === 0;
        this.spawnBoss(this.bossIndex, false, asFinal ? ch.final : ch.boss);
      }
    }
    // 首領：第 3、6、9 分鐘；第 10 分鐘章末魔王
    else if (this.bossIndex < BOSS_TIMES.length && this.time >= BOSS_TIMES[this.bossIndex]) {
      this.bossIndex++;
      this.spawnBoss(this.bossIndex, false);
    }
    if (!this.endless && !this.finalSpawned && this.time >= CHAPTER_LENGTH) {
      this.finalSpawned = true;
      // 章末魔王現身：場上小怪化成晶石退散，只剩零星魔物，專心打魔王
      for (let i = this.enemies.length - 1; i >= 0; i--) {
        const e = this.enemies[i];
        if (e.boss) continue;
        this.enemies.splice(i, 1);
        this.events.push({ t: "kill", kind: e.kind, x: e.x, z: e.z, boss: false });
        if (i % 3 === 0) this.gems.push({ id: this.nextId++, x: e.x, z: e.z, value: e.xp, tier: e.xp >= 12 ? 1 : 0 });
      }
      this.spawnBoss(4, true);
    }

    this.movePlayer(dt);
    this.rebuildGrid();
    this.fireWeapons(dt);

    // 生怪
    this.spawnCd -= dt;
    if (this.spawnCd <= 0) {
      this.spawnCd = this.finalSpawned ? 1.6 : Math.max(this.endless ? 0.08 : 0.12, 0.75 - this.time * 0.005);
      if (this.enemies.length < MAX_ENEMIES) this.spawnEnemy();
    }

    this.updateMissiles(dt);
    this.updateBlades(dt);
    this.updateBombs(dt);
    this.updateSpells(dt);
    this.updateBullets(dt);
    if (this.status !== "running") return;
    this.updateEnemies(dt);
    if (this.status !== "running") return;
    this.updateGems(dt);
  }

  // ───────── 法師 ─────────
  private movePlayer(dt: number): void {
    const p = this.player;
    let dx = this.inputX;
    let dz = this.inputZ;
    const len = Math.hypot(dx, dz);
    p.moving = len > 0.05;
    if (len > 1) {
      dx /= len;
      dz /= len;
    }
    if (p.moving) {
      const n = Math.max(len, 1e-6);
      p.dirX = dx / n;
      p.dirZ = dz / n;
      p.yaw = Math.atan2(p.dirX, p.dirZ);
    }
    let speed = p.stats.speed * (this.hasted ? 1.6 : 1);
    if (p.dashing > 0) {
      p.dashing -= dt;
      speed *= p.stats.dashSpeedMult;
      // 衝刺時就算沒推搖桿也往面向衝
      dx = p.dirX;
      dz = p.dirZ;
    }
    if (p.dashCd > 0) p.dashCd = Math.max(0, p.dashCd - dt);
    if (p.hurtFlash > 0) p.hurtFlash -= dt;
    p.x = clamp(p.x + dx * speed * dt, -MAP_HALF + 1, MAP_HALF - 1);
    p.z = clamp(p.z + dz * speed * dt, -MAP_HALF + 1, MAP_HALF - 1);
    this.collide(p, p.stats.radius);
  }

  private fireWeapons(dt: number): void {
    if (this.hasted) dt *= 2;
    const p = this.player;
    const s = p.stats;
    // 奧術飛彈：瞄準 16 公尺內最近的魔物
    p.missileCd -= dt;
    if (s.missileLevel > 0 && p.missileCd <= 0) {
      const target = this.nearestEnemy(p.x, p.z, 16);
      if (target) {
        p.missileCd = s.missileCooldown;
        const base = Math.atan2(target.x - p.x, target.z - p.z);
        const spread = s.missileCount > 1 ? 0.22 : 0;
        for (let i = 0; i < s.missileCount; i++) {
          const a = base + (i - (s.missileCount - 1) / 2) * spread;
          this.missiles.push({
            x: p.x,
            z: p.z,
            vx: Math.sin(a) * s.missileSpeed,
            vz: Math.cos(a) * s.missileSpeed,
            damage: s.missileDamage * s.damageMult,
            life: 2.2,
            pierce: s.missilePierce,
            hit: [],
            kind: "arcane",
            home: s.evoMissile,
            homeCd: 0,
          });
        }
        this.events.push({ t: "shoot", x: p.x, z: p.z, tx: target.x, tz: target.z });
      } else {
        p.missileCd = 0.1;
      }
    }
    // 青霄劍陣：飛劍環繞身邊碰到就斬；手動朝指定地點射出一批，太久沒射就自動射向最近的魔物
    if (s.swordLevel > 0) this.updateSwords(dt);
    // 逆轉五行陣
    if (s.formationLevel > 0) {
      p.formationCd -= dt;
      if (p.formationCd <= 0) {
        p.formationCd = s.formationCooldown;
        const count = s.formationLevel >= 4 ? 2 : 1;
        for (let i = 0; i < count; i++) {
          const c = this.densest(p.x, p.z, 10) ?? [p.x + p.dirX * 3, p.z + p.dirZ * 3];
          const off = i === 0 ? 0 : 3.5;
          this.zones.push({ x: c[0] + off, z: c[1], r: s.formationRadius, dps: s.formationDps * s.damageMult, life: 4, max: 4, kind: "formation", tick: 0 });
        }
      }
    }
    // 定神符：射向附近血最多的魔物
    if (s.talismanLevel > 0) {
      p.talismanCd -= dt;
      if (p.talismanCd <= 0) {
        const near = this.enemies.filter((e) => Math.hypot(e.x - p.x, e.z - p.z) < 12 && e.stun <= 0).sort((a, b) => b.hp - a.hp);
        if (near.length > 0) {
          p.talismanCd = s.talismanCooldown;
          for (let i = 0; i < Math.min(s.talismanCount, near.length); i++) {
            this.talismans.push({ x: p.x, z: p.z, target: near[i].id, damage: s.talismanDamage * s.damageMult, stun: s.talismanStun, life: 2 });
          }
        } else p.talismanCd = 0.3;
      }
    }
    // 五蘊神光護罩再生
    if (s.shieldLevel > 0 && !p.shieldReady) {
      p.shieldCd -= dt;
      if (p.shieldCd <= 0) p.shieldReady = true;
    }
    // 迴旋飛刃
    if (s.bladeLevel > 0) {
      p.bladeCd -= dt;
      if (p.bladeCd <= 0) {
        p.bladeCd = s.bladeCooldown;
        const t = this.nearestEnemy(p.x, p.z, 12.5);
        const base = t ? Math.atan2(t.x - p.x, t.z - p.z) : p.yaw;
        for (let i = 0; i < s.bladeCount; i++) {
          const a = base + (i - (s.bladeCount - 1) / 2) * 0.2;
          this.blades.push({ x: p.x, z: p.z, vx: Math.sin(a) * 10, vz: Math.cos(a) * 10, sx: p.x, sz: p.z, back: false, damage: s.bladeDamage * s.damageMult, life: 4, spin: 0, hit: [] });
        }
        this.events.push({ t: "blade" });
      }
    }
    // 符文爆彈：朝前進方向滾出去
    if (s.bombLevel > 0) {
      p.bombCd -= dt;
      if (p.bombCd <= 0) {
        p.bombCd = s.bombCooldown;
        this.bombs.push({ x: p.x, z: p.z, vx: p.dirX * 6.5, vz: p.dirZ * 6.5, damage: s.bombDamage * s.damageMult, radius: s.bombRadius, fuse: 1.3, spin: 0 });
      }
    }
    // 天雷咒：15 公尺內隨機魔物
    if (s.boltLevel > 0) {
      p.boltCd -= dt;
      if (p.boltCd <= 0 && this.enemies.length > 0) {
        p.boltCd = s.boltCooldown;
        const near = this.enemies.filter((e) => Math.hypot(e.x - p.x, e.z - p.z) < 15);
        const pool = near.length > 0 ? near : [this.enemies[Math.floor(this.rng() * this.enemies.length)]];
        for (let i = 0; i < s.boltCount && pool.length > 0; i++) {
          const j = Math.floor(this.rng() * pool.length);
          const e = pool.splice(j, 1)[0];
          this.events.push({ t: "bolt", x: e.x, z: e.z });
          this.damage(e, s.boltDamage * s.damageMult, "#c084fc", true);
          if (s.evoBolt) {
            if (!e.boss) e.stun = Math.max(e.stun, 0.6);
            const pts = this.chainFrom(e.x, e.z, e, 3, s.boltDamage * s.damageMult * 0.5, 5, "#d8b4fe");
            this.events.push({ t: "chain", pts: pts.slice(1), color: 0xc084fc });
          }
        }
      }
    }
    // 守護光環
    p.auraCd -= dt;
    if (p.auraCd <= 0) {
      p.auraCd = s.auraTick;
      let hits = 0;
      const dmg = s.auraDamage * s.damageMult;
      this.forNear(p.x, p.z, s.auraRadius + 1.3, (e) => {
        if (Math.hypot(e.x - p.x, e.z - p.z) < s.auraRadius + e.radius) {
          this.damage(e, dmg, "#fde047");
          hits++;
        }
      });
      if (hits > 0) this.events.push({ t: "aura", hits });
    }
  }

  private updateMissiles(dt: number): void {
    for (let i = this.missiles.length - 1; i >= 0; i--) {
      const m = this.missiles[i];
      if (m.home) {
        m.homeCd = (m.homeCd ?? 0) - dt;
        if (m.homeCd <= 0) {
          m.homeCd = 0.1;
          let best: Enemy | null = null;
          let bd = 7;
          this.forNear(m.x, m.z, 7, (e) => {
            if (m.hit.includes(e.id)) return;
            const d = Math.hypot(e.x - m.x, e.z - m.z);
            if (d < bd) {
              bd = d;
              best = e;
            }
          });
          const t = best as Enemy | null;
          if (t) {
            const sp = Math.hypot(m.vx, m.vz);
            const dx = t.x - m.x;
            const dz = t.z - m.z;
            const d = Math.hypot(dx, dz) || 1;
            m.vx = m.vx * 0.5 + (dx / d) * sp * 0.5;
            m.vz = m.vz * 0.5 + (dz / d) * sp * 0.5;
            const k = sp / (Math.hypot(m.vx, m.vz) || 1);
            m.vx *= k;
            m.vz *= k;
          }
        }
      }
      m.x += m.vx * dt;
      m.z += m.vz * dt;
      m.life -= dt;
      let spent = false;
      this.forNear(m.x, m.z, 1.5, (e) => {
        if (spent || m.hit.includes(e.id)) return;
        if (Math.hypot(e.x - m.x, e.z - m.z) < e.radius + 0.15) {
          m.hit.push(e.id);
          this.damage(e, m.damage, m.kind === "sword" ? "#bfefff" : m.kind === "feather" ? "#ffe9a0" : "#7dd3fc", m.pierce > 1);
          m.pierce--;
          if (m.pierce <= 0) spent = true;
        }
      });
      if (spent || m.life <= 0) this.missiles.splice(i, 1);
    }
  }

  private updateBlades(dt: number): void {
    const p = this.player;
    for (let i = this.blades.length - 1; i >= 0; i--) {
      const b = this.blades[i];
      b.spin += dt * 22;
      b.life -= dt;
      if (!b.back) {
        b.x += b.vx * dt;
        b.z += b.vz * dt;
        if (Math.hypot(b.x - b.sx, b.z - b.sz) >= 9) {
          b.back = true;
          b.hit.length = 0; // 回程可以再打一次
        }
      } else {
        const dx = p.x - b.x;
        const dz = p.z - b.z;
        const d = Math.hypot(dx, dz) || 1;
        b.x += (dx / d) * 12 * dt;
        b.z += (dz / d) * 12 * dt;
        if (d < p.stats.radius + 0.6) {
          this.blades.splice(i, 1);
          continue;
        }
      }
      this.forNear(b.x, b.z, 1.6, (e) => {
        if (b.hit.includes(e.id)) return;
        if (Math.hypot(e.x - b.x, e.z - b.z) < e.radius + 0.35) {
          b.hit.push(e.id);
          this.damage(e, b.damage, "#2dd4bf", true);
        }
      });
      if (b.life <= 0) this.blades.splice(i, 1);
    }
  }

  private updateBombs(dt: number): void {
    const friction = Math.exp(-2.45 * dt);
    for (let i = this.bombs.length - 1; i >= 0; i--) {
      const b = this.bombs[i];
      b.fuse -= dt;
      b.spin += dt * 6;
      b.x += b.vx * dt;
      b.z += b.vz * dt;
      b.vx *= friction;
      b.vz *= friction;
      let boom = b.fuse <= 0;
      if (!boom) {
        this.forNear(b.x, b.z, 1.5, (e) => {
          if (!boom && Math.hypot(e.x - b.x, e.z - b.z) < e.radius + 0.25) boom = true;
        });
      }
      if (!boom) continue;
      this.forNear(b.x, b.z, b.radius + 1.5, (e) => {
        if (Math.hypot(e.x - b.x, e.z - b.z) < b.radius + e.radius) this.damage(e, b.damage, "#fb923c", true);
      });
      this.events.push({ t: "boom", x: b.x, z: b.z, radius: b.radius });
      this.bombs.splice(i, 1);
    }
  }

  private updateSpells(dt: number): void {
    // 火球
    for (let i = this.fireballs.length - 1; i >= 0; i--) {
      const f = this.fireballs[i];
      f.x += f.vx * dt;
      f.z += f.vz * dt;
      f.life -= dt;
      let boom = f.life <= 0 || Math.hypot(f.tx - f.x, f.tz - f.z) < 0.4;
      if (!boom) {
        this.forNear(f.x, f.z, 1.5, (e) => {
          if (!boom && Math.hypot(e.x - f.x, e.z - f.z) < e.radius + 0.3) boom = true;
        });
      }
      if (!boom) continue;
      this.forNear(f.x, f.z, f.radius + 1.5, (e) => {
        if (Math.hypot(e.x - f.x, e.z - f.z) < f.radius + e.radius) this.damage(e, f.damage, "#ff9a3a", true);
      });
      this.zones.push({ x: f.x, z: f.z, r: f.radius * 0.8, dps: f.damage * 0.25, life: 2.5, max: 2.5, kind: "scorch", tick: 0 });
      this.events.push({ t: "fireboom", x: f.x, z: f.z, radius: f.radius });
      this.fireballs.splice(i, 1);
    }
    // 幽冥鬼首：直線咬穿，最後炸開
    for (let i = this.ghosts.length - 1; i >= 0; i--) {
      const g = this.ghosts[i];
      g.x += g.vx * dt;
      g.z += g.vz * dt;
      g.life -= dt;
      this.forNear(g.x, g.z, 2, (e) => {
        if (g.hit.includes(e.id)) return;
        if (Math.hypot(e.x - g.x, e.z - g.z) < e.radius + 0.8) {
          g.hit.push(e.id);
          this.damage(e, g.damage * 0.6, "#6dff9a", true);
        }
      });
      if (g.life > 0) continue;
      this.forNear(g.x, g.z, 4.5, (e) => {
        if (Math.hypot(e.x - g.x, e.z - g.z) < 3 + e.radius) this.damage(e, g.damage, "#6dff9a", true);
      });
      this.events.push({ t: "ghostboom", x: g.x, z: g.z, radius: 3 });
      this.ghosts.splice(i, 1);
    }
    // 真龍地裂的光柱
    for (let i = this.pillars.length - 1; i >= 0; i--) {
      const pl = this.pillars[i];
      pl.delay -= dt;
      if (pl.delay > 0) continue;
      this.forNear(pl.x, pl.z, 2.5, (e) => {
        if (Math.hypot(e.x - pl.x, e.z - pl.z) < 1.3 + e.radius) this.damage(e, pl.damage, "#ffb02e", true);
      });
      this.events.push({ t: "pillar", x: pl.x, z: pl.z });
      this.pillars.splice(i, 1);
    }
    // 定神符
    for (let i = this.talismans.length - 1; i >= 0; i--) {
      const t = this.talismans[i];
      t.life -= dt;
      const e = this.enemies.find((x) => x.id === t.target);
      if (!e || t.life <= 0) {
        this.talismans.splice(i, 1);
        continue;
      }
      const dx = e.x - t.x;
      const dz = e.z - t.z;
      const d = Math.hypot(dx, dz);
      if (d < e.radius + 0.3) {
        this.damage(e, t.damage, "#ffe066", true);
        e.stun = Math.max(e.stun, e.boss ? t.stun * 0.3 : t.stun);
        this.events.push({ t: "talismanHit", x: e.x, z: e.z });
        this.talismans.splice(i, 1);
        continue;
      }
      t.x += (dx / d) * 16 * dt;
      t.z += (dz / d) * 16 * dt;
    }
    // 焦土與熔岩：每 0.5 秒燒一次
    for (let i = this.zones.length - 1; i >= 0; i--) {
      const z = this.zones[i];
      z.life -= dt;
      z.tick -= dt;
      if (z.tick <= 0) {
        z.tick = 0.5;
        this.forNear(z.x, z.z, z.r + 1.3, (e) => {
          if (Math.hypot(e.x - z.x, e.z - z.z) < z.r + e.radius) this.damage(e, z.dps * 0.5, z.kind === "formation" ? "#b6f5c8" : "#ff7a3a");
        });
      }
      if (z.life <= 0) this.zones.splice(i, 1);
    }
    // 隕石
    for (let i = this.meteors.length - 1; i >= 0; i--) {
      const m = this.meteors[i];
      m.delay -= dt;
      if (m.delay > 0) continue;
      this.forNear(m.x, m.z, m.radius + 1.5, (e) => {
        if (Math.hypot(e.x - m.x, e.z - m.z) < m.radius + e.radius) this.damage(e, m.damage, "#ff4a5a", true);
      });
      this.events.push({ t: "meteorHit", x: m.x, z: m.z, radius: m.radius });
      this.meteors.splice(i, 1);
    }
  }

  private updateBullets(dt: number): void {
    const p = this.player;
    const es = this.enemyScale;
    for (let i = this.bullets.length - 1; i >= 0; i--) {
      const b = this.bullets[i];
      const bs = es * this.fieldScale(b.x, b.z);
      b.x += b.vx * dt * bs;
      b.z += b.vz * dt * bs;
      b.life -= dt * bs;
      const bd = Math.hypot(p.x - b.x, p.z - b.z);
      if (p.stats.evoAura && bd < p.stats.auraRadius) {
        this.bullets.splice(i, 1);
        continue;
      }
      if (bd < p.stats.radius + b.radius && p.dashing <= 0 && p.invuln <= 0) {
        this.hurt(b.damage);
        this.bullets.splice(i, 1);
        if (this.status !== "running") return;
        continue;
      }
      if (b.life <= 0) this.bullets.splice(i, 1);
    }
  }

  private updateEnemies(dt: number): void {
    const p = this.player;
    const edt = dt * this.enemyScale;
    let contact = 0;
    for (let i = this.enemies.length - 1; i >= 0; i--) {
      const e = this.enemies[i];
      if (e.flash > 0) e.flash -= dt;
      if (e.hp <= 0) {
        this.killEnemy(i);
        if (this.status !== "running") return;
        continue;
      }
      if (e.boss) this.bossAttack(e, edt * this.fieldScale(e.x, e.z));
      const dx = p.x - e.x;
      const dz = p.z - e.z;
      const d = Math.hypot(dx, dz) || 1;
      if (e.stun > 0) e.stun -= dt;
      else {
        let sp = e.speed;
        for (const z of this.zones) if (z.kind === "formation" && Math.abs(e.x - z.x) < z.r && Math.abs(e.z - z.z) < z.r && Math.hypot(e.x - z.x, e.z - z.z) < z.r) sp *= 0.4;
        // 遲滯領域：靠近主角的魔物整個慢下來（走路、蓄力、吐彈都慢）
        const fs = this.fieldScale(e.x, e.z);
        this.moveEnemy(e, dx, dz, d, sp, edt * fs);
      }
      if (d < p.stats.radius + e.radius && p.dashing <= 0 && p.invuln <= 0 && e.stun <= 0) contact += e.damage * edt * this.fieldScale(e.x, e.z);
    }
    // 魔物之間互相推開，不疊成一團（時間停住時不推）
    if (edt > 0) for (const e of this.enemies) {
      if (e.boss) continue;
      this.forNear(e.x, e.z, e.radius + 1.3, (o) => {
        if (o === e) return;
        const dx = e.x - o.x;
        const dz = e.z - o.z;
        const min = e.radius + o.radius;
        const d2 = dx * dx + dz * dz;
        if (d2 > 0.0001 && d2 < min * min) {
          const d = Math.sqrt(d2);
          const push = ((min - d) / d) * (o.boss ? 0.9 : 0.45);
          e.x += dx * push;
          e.z += dz * push;
        }
      });
    }
    // 骷髏和憎惡會被障礙物擋住；幽魂會飄過去，首領太大直接踩過
    if (edt > 0 && this.colliders.size > 0) for (const e of this.enemies) if (!ENEMIES[e.kind].flying && !e.boss) this.collide(e, e.radius * 0.8);
    if (contact > 0) this.hurt(contact, true);
  }

  private updateGems(dt: number): void {
    const p = this.player;
    for (let i = this.gems.length - 1; i >= 0; i--) {
      const g = this.gems[i];
      const d = Math.hypot(p.x - g.x, p.z - g.z);
      if (d < p.stats.magnet) {
        const pull = Math.min(16, 6.5 + (p.stats.magnet - d) * 2.8);
        g.x += ((p.x - g.x) / (d || 1)) * pull * dt;
        g.z += ((p.z - g.z) / (d || 1)) * pull * dt;
      }
      if (d < p.stats.radius + 0.35) {
        p.xp += g.value * this.xpMult;
        this.stats.gems++;
        this.gems.splice(i, 1);
        this.events.push({ t: "gem" });
        while (p.xp >= p.nextXp) {
          p.xp -= p.nextXp;
          p.level++;
          p.nextXp = Math.floor(p.nextXp * 1.35);
          this.pendingLevels++;
        }
      }
    }
    // 寶箱：走過去就打開
    for (let i = this.chests.length - 1; i >= 0; i--) {
      const c = this.chests[i];
      c.age += dt;
      if (Math.hypot(p.x - c.x, p.z - c.z) < p.stats.radius + 0.9 && c.age > 0.6) {
        this.chests.splice(i, 1);
        this.openChest(c);
        return;
      }
    }
    if (this.pendingLevels > 0) this.openLevelUp();
  }

  // ───────── 青霄劍陣 ─────────
  /** 換把數（12／36／108）：全部飛劍收回來重新排 */
  setSwordTier(t: SwordTier): void {
    this.swordTier = t;
    this.swords = [];
  }

  /** 第 slot 把劍環繞時該在的位置 */
  swordOrbitPos(slot: number): [number, number, number] {
    const p = this.player;
    let k = slot;
    let ringIdx = 0;
    for (const [r, n] of SWORD_RINGS[this.swordTier]) {
      if (k < n) {
        const dir = ringIdx % 2 === 0 ? 1 : -1;
        const a = p.swordAngle * dir * (1 - ringIdx * 0.15) + (k / n) * Math.PI * 2 + ringIdx * 0.35;
        return [p.x + Math.sin(a) * r, p.z + Math.cos(a) * r, a + (dir > 0 ? Math.PI / 2 : -Math.PI / 2)];
      }
      k -= n;
      ringIdx++;
    }
    return [p.x, p.z, 0];
  }

  /** 朝 (tx, tz) 射出一批飛劍；manual 表示玩家自己按的 */
  launchSwords(tx: number, tz: number, manual = true): boolean {
    const p = this.player;
    if (this.status !== "running" || p.stats.swordLevel <= 0) return false;
    if (manual) this.manualSwordT = 0;
    if (this.swordLaunchCd > 0) return false;
    const orbiting = this.swords.filter((w) => w.state === 0);
    if (orbiting.length === 0) return false;
    orbiting.sort((a, b) => Math.hypot(a.x - tx, a.z - tz) - Math.hypot(b.x - tx, b.z - tz));
    const batch = Math.round(SWORD_BATCH[this.swordTier] * (p.stats.evoSword ? 1.5 : 1));
    const n = Math.min(batch, orbiting.length);
    let bx = tx - p.x;
    let bz = tz - p.z;
    const len = Math.hypot(bx, bz);
    if (len < 0.2) {
      bx = p.dirX;
      bz = p.dirZ;
    } else {
      bx /= len;
      bz /= len;
    }
    const dist = Math.max(len, 5);
    const spread = n > 12 ? 0.68 : n < 12 ? 0.32 : 0.46;
    for (let i = 0; i < n; i++) {
      const w = orbiting[i];
      const ang = (n > 1 ? i / (n - 1) - 0.5 : 0) * spread;
      const c = Math.cos(ang);
      const sn = Math.sin(ang);
      const ax = p.x + (bx * c - bz * sn) * dist;
      const az = p.z + (bx * sn + bz * c) * dist;
      const dx = ax - w.x;
      const dz = az - w.z;
      const d = Math.hypot(dx, dz) || 1;
      w.state = 1;
      w.vx = (dx / d) * 30;
      w.vz = (dz / d) * 30;
      w.dist = 0;
      w.maxDist = Math.max(dist + 4.5, 17.5);
      w.hit = [];
    }
    this.swordLaunchCd = 0.12;
    this.events.push({ t: "volley" });
    return true;
  }

  private updateSwords(dt: number): void {
    const p = this.player;
    const s = p.stats;
    const total = this.swordTier;
    if (this.swords.length !== total) {
      this.swords = [];
      for (let i = 0; i < total; i++) {
        const [x, z] = this.swordOrbitPos(i);
        this.swords.push({ slot: i, state: 0, x, z, vx: 0, vz: 0, dist: 0, maxDist: 0, hit: [] });
      }
    }
    p.swordAngle += dt * (s.evoSword ? 3.0 : 2.2);
    this.swordLaunchCd -= dt;
    this.manualSwordT += dt;
    const m = s.damageMult;
    // 環繞的劍：把數越多，每把碰到的傷害越輕
    p.swordOrbitCd -= dt;
    const orbitTick = p.swordOrbitCd <= 0;
    if (orbitTick) p.swordOrbitCd = 0.35;
    const orbitDmg = s.swordOrbitDamage * m * Math.sqrt(12 / total);
    const back = s.evoSword ? 38 : 26;
    for (const w of this.swords) {
      if (w.state === 0) {
        const [x, z] = this.swordOrbitPos(w.slot);
        w.x = x;
        w.z = z;
        if (orbitTick)
          this.forNear(x, z, 1.4, (e) => {
            if (Math.hypot(e.x - x, e.z - z) < e.radius + 0.35) this.damage(e, orbitDmg, "#bfefff");
          });
      } else if (w.state === 1) {
        const step = 30 * dt;
        w.x += w.vx * dt;
        w.z += w.vz * dt;
        w.dist += step;
        // 飛過去的路上：小魔物一碰就死，精英和首領受重傷
        this.forNear(w.x, w.z, 1.6, (e) => {
          if (e.hp <= 0 || w.hit.includes(e.id)) return;
          if (Math.hypot(e.x - w.x, e.z - w.z) > e.radius + 0.45) return;
          w.hit.push(e.id);
          if (e.boss) this.damage(e, s.swordDamage * 1.5 * m, "#bfefff", true);
          else if (e.elite) this.damage(e, s.swordDamage * 4 * m, "#bfefff", true);
          else this.damage(e, e.hp + 1, "#bfefff");
        });
        if (w.dist >= w.maxDist || Math.abs(w.x) > MAP_HALF + 4 || Math.abs(w.z) > MAP_HALF + 4) w.state = 2;
      } else {
        const [tx, tz] = this.swordOrbitPos(w.slot);
        const dx = tx - w.x;
        const dz = tz - w.z;
        const d = Math.hypot(dx, dz);
        const sp = back + s.speed;
        if (d < sp * dt + 0.3) {
          w.state = 0;
          w.x = tx;
          w.z = tz;
        } else {
          w.vx = (dx / d) * sp;
          w.vz = (dz / d) * sp;
          w.x += w.vx * dt;
          w.z += w.vz * dt;
        }
      }
    }
    // 4 秒沒自己射，就自動射向最近的魔物（手機不點也能打）
    p.swordCd -= dt;
    if (this.manualSwordT > 4 && p.swordCd <= 0) {
      const t = this.nearestEnemy(p.x, p.z, 13);
      if (t) {
        p.swordCd = s.swordCooldown;
        this.launchSwords(t.x, t.z, false);
      } else p.swordCd = 0.2;
    }
  }

  // ───────── 升級 ─────────
  private openLevelUp(): void {
    this.status = "levelup";
    this.choices = this.rollChoices();
    this.events.push({ t: "levelup" });
  }

  rollChoices(): UpgradeChoice[] {
    const p = this.player;
    const ok = (u: UpgradeDef) => (p.levels[u.id] ?? 0) < u.maxLevel && (!u.hero || u.hero === p.hero) && (!u.req || u.req(p.stats, p.levels));
    const evos = UPGRADES.filter((u) => u.evolve && ok(u));
    const pool = UPGRADES.filter((u) => !u.evolve && ok(u));
    for (let i = pool.length - 1; i > 0; i--) {
      const j = Math.floor(this.rng() * (i + 1));
      [pool[i], pool[j]] = [pool[j], pool[i]];
    }
    // 能進化時，進化卡一定出現在第一張
    if (evos.length > 0) pool.unshift(evos[0]);
    // 法術一開始就是 1 級，強化後從 2 級算起
    const base = (id: UpgradeId) => (["fire", "chain", "meteor", "ghost", "press", "quake"].includes(id) ? 1 : 0);
    const unlocks = ["blade", "bomb", "bolt", "missile", "formation", "shield", "talisman", "slowfield"];
    const out: UpgradeChoice[] = pool.slice(0, 3).map((u) => {
      const cur = p.levels[u.id] ?? 0;
      return {
        id: u.id,
        name: u.name,
        desc: u.desc,
        icon: u.icon,
        kind: u.kind,
        nextLevel: cur + 1 + base(u.id),
        maxLevel: u.maxLevel + base(u.id),
        isNew: cur === 0 && (!!u.law || unlocks.includes(u.id) || (u.id === "sword" && p.stats.swordLevel === 0)),
        evolve: !!u.evolve,
      };
    });
    if (out.length === 0) {
      out.push({ id: "spring", name: "生命泉水", desc: "回復 40 點生命。", icon: "⛲", kind: "defense", nextLevel: 1, maxLevel: 1, isNew: false });
    }
    return out;
  }

  /** 命運骰子：重抽這次的升級選項 */
  reroll(): boolean {
    if (this.status !== "levelup" || this.rerolls <= 0) return false;
    this.rerolls--;
    this.choices = this.rollChoices();
    return true;
  }

  /** 打開寶箱：自動拿到幾樣強化（能進化就先進化） */
  private openChest(c: Chest): void {
    const p = this.player;
    this.stats.chests++;
    this.chestRewards = [];
    for (let k = 0; k < c.rolls; k++) {
      const pick = this.rollChoices().find((x) => x.id !== "spring");
      if (!pick) {
        p.hp = p.stats.maxHp;
        this.chestRewards.push({ icon: "⛲", name: "生命泉水", desc: "生命回滿。" });
        break;
      }
      this.applyUpgrade(pick.id as UpgradeId);
      this.chestRewards.push({ icon: pick.icon, name: pick.name, desc: pick.isNew ? "新學會！" : pick.evolve ? "武器進化！" : `升到 Lv ${pick.nextLevel}`, evolve: pick.evolve });
    }
    this.status = "chest";
    this.events.push({ t: "chest", x: c.x, z: c.z });
  }

  closeChest(): void {
    if (this.status !== "chest") return;
    this.status = "running";
    this.chestRewards = [];
    if (this.pendingLevels > 0) this.openLevelUp();
  }

  private applyUpgrade(id: UpgradeId): void {
    const p = this.player;
    const def = UPGRADE_BY_ID[id];
    const heal = def.apply(p.stats);
    if (def.law && !p.laws.includes(def.law)) {
      p.laws.push(def.law);
      p.law = def.law;
    }
    p.levels[id] = (p.levels[id] ?? 0) + 1;
    if (heal) p.hp = p.stats.maxHp;
  }

  choose(id: UpgradeChoice["id"]): void {
    if (this.status !== "levelup") return;
    const p = this.player;
    if (id === "spring") {
      p.hp = Math.min(p.stats.maxHp, p.hp + 40);
    } else this.applyUpgrade(id);
    this.pendingLevels--;
    if (this.pendingLevels > 0) {
      this.choices = this.rollChoices();
    } else {
      this.status = "running";
      this.choices = [];
    }
  }

  // ───────── 魔物 ─────────
  private spawnPos(dist: number): [number, number] {
    const p = this.player;
    const a = this.rng() * Math.PI * 2;
    return [clamp(p.x + Math.sin(a) * dist, -MAP_HALF + 1, MAP_HALF - 1), clamp(p.z + Math.cos(a) * dist, -MAP_HALF + 1, MAP_HALF - 1)];
  }

  private pickKind(): EnemyKind {
    const table = this.endless ? ENDLESS_SPAWNS : CHAPTERS[this.chapter].spawns;
    const ok = table.filter((t) => this.time >= (t.from ?? 0));
    let total = 0;
    for (const t of ok) total += t.weight;
    let r = this.rng() * total;
    for (const t of ok) {
      r -= t.weight;
      if (r <= 0) return t.kind;
    }
    return ok[0].kind;
  }

  private spawnEnemy(): void {
    const kind = this.pickKind();
    const def = ENEMIES[kind];
    const [x, z] = this.spawnPos(this.spawnDist);
    // 狼群一次來好幾隻；精英偶爾出現（一分鐘後）
    const n = def.pack ? Math.min(def.pack, 2 + Math.floor(this.time / 200)) : 1;
    for (let k = 0; k < n; k++) {
      const elite = n === 1 && this.time > 60 && this.rng() < (this.endless ? 0.035 : 0.022);
      this.addEnemy(kind, x + (k ? (this.rng() - 0.5) * 2.5 : 0), z + (k ? (this.rng() - 0.5) * 2.5 : 0), elite);
    }
  }

  /** 放一隻小怪（召喚也用這個） */
  private addEnemy(kind: EnemyKind, x: number, z: number, elite = false): Enemy {
    const def = ENEMIES[kind];
    const scale = (1 + this.time / 50) * (this.endless ? 1.1 : CHAPTERS[this.chapter].hpMult);
    const hp = def.hp * scale * (elite ? 6 : 1);
    const e: Enemy = {
      id: this.nextId++,
      kind,
      name: elite ? `精英・${def.name}` : def.name,
      x: clamp(x, -MAP_HALF + 1, MAP_HALF - 1),
      z: clamp(z, -MAP_HALF + 1, MAP_HALF - 1),
      radius: def.radius * (elite ? 1.5 : 1),
      speed: (def.speed[0] + this.rng() * (def.speed[1] - def.speed[0])) * (elite ? 0.9 : 1),
      hp,
      maxHp: hp,
      damage: def.damage * (elite ? 1.5 : 1),
      xp: def.xp * (elite ? 8 : 1),
      flash: 0,
      yaw: 0,
      phase: this.rng() * 10,
      stun: 0,
      elite,
      aiT: 1 + this.rng() * 2,
      mode: 0,
      cvx: 0,
      cvz: 0,
      side: this.rng() < 0.5 ? -1 : 1,
    };
    this.enemies.push(e);
    this.seen.add(kind);
    if (elite) this.events.push({ t: "elite", name: e.name });
    return e;
  }

  /** 各種魔物的走法 */
  private moveEnemy(e: Enemy, dx: number, dz: number, d: number, sp: number, edt: number): void {
    const ai = e.boss ? (e.boss.charging > 0 ? "bosscharge" : "chase") : ENEMIES[e.kind].ai;
    let mx = dx / d;
    let mz = dz / d;
    let face = true;
    e.aiT -= edt;
    switch (ai) {
      case "bosscharge":
        e.boss!.charging -= edt;
        mx = e.cvx;
        mz = e.cvz;
        sp *= 4.2;
        break;
      case "lunge":
        // 影狐妖：靠近到 7 公尺內，停一下再撲過去
        if (e.mode === 0 && d < 7 && e.aiT <= 0) {
          e.mode = 1;
          e.aiT = 0.35;
        } else if (e.mode === 1) {
          sp = 0;
          if (e.aiT <= 0) {
            e.mode = 2;
            e.aiT = 0.45;
            e.cvx = mx;
            e.cvz = mz;
          }
        } else if (e.mode === 2) {
          mx = e.cvx;
          mz = e.cvz;
          sp *= 3.2;
          if (e.aiT <= 0) {
            e.mode = 0;
            e.aiT = 2.5 + this.rng() * 1.5;
          }
        }
        break;
      case "swoop": {
        // 夜鴉：遠的時候繞著你盤旋靠近，近了就俯衝
        if (e.mode === 0) {
          const tx = -mz * e.side;
          const tz = mx * e.side;
          const k = d > 5 ? 0.55 : 0.2;
          mx = mx * (1 - k) + tx * k;
          mz = mz * (1 - k) + tz * k;
          if (d < 4.5 && e.aiT <= 0) {
            e.mode = 2;
            e.aiT = 0.6;
            e.cvx = dx / d;
            e.cvz = dz / d;
          }
        } else {
          mx = e.cvx;
          mz = e.cvz;
          sp *= 1.9;
          if (e.aiT <= 0) {
            e.mode = 0;
            e.aiT = 1.8 + this.rng();
            e.side = -e.side;
          }
        }
        break;
      }
      case "spit":
        // 冰甲魔蠍：9 公尺內每 3 秒吐一顆冰錐
        if (d < 9 && e.aiT <= 0) {
          e.aiT = 3 + this.rng();
          const a = Math.atan2(dx, dz);
          for (const o of e.elite ? [-0.2, 0, 0.2] : [0]) this.bullets.push({ x: e.x, z: e.z, vx: Math.sin(a + o) * 5.2, vz: Math.cos(a + o) * 5.2, damage: 9, radius: 0.28, life: 3, color: 0x7fe6ff });
          this.events.push({ t: "spit", x: e.x, z: e.z });
        }
        if (d < 4) sp *= 0.6;
        break;
      case "charge":
        // 熔岩衝角獸：10 公尺內蓄力 0.7 秒，再朝當時的方向直線衝
        if (e.mode === 0 && d < 10 && e.aiT <= 0) {
          e.mode = 1;
          e.aiT = 0.7;
          this.events.push({ t: "warn", x: e.x, z: e.z, radius: e.radius * 1.8, color: 0xff6a2a });
        } else if (e.mode === 1) {
          sp = 0;
          if (e.aiT <= 0) {
            e.mode = 2;
            e.aiT = 0.9;
            e.cvx = mx;
            e.cvz = mz;
          }
        } else if (e.mode === 2) {
          mx = e.cvx;
          mz = e.cvz;
          sp *= 3.4;
          face = false;
          if (e.aiT <= 0) {
            e.mode = 0;
            e.aiT = 2.6 + this.rng();
          }
        }
        break;
      case "kite": {
        // 修羅血翼魔：保持 6 公尺左右，繞著你丟火球
        const want = 6;
        const tx = -mz * e.side;
        const tz = mx * e.side;
        const k = d > want + 1 ? 1 : d < want - 1 ? -0.8 : 0;
        mx = mx * k + tx * 0.7;
        mz = mz * k + tz * 0.7;
        if (d < 11 && e.aiT <= 0) {
          e.aiT = 2.4 + this.rng();
          const a = Math.atan2(dx, dz);
          this.bullets.push({ x: e.x, z: e.z, vx: Math.sin(a) * 6.5, vz: Math.cos(a) * 6.5, damage: 10, radius: 0.32, life: 3, color: 0xff5a2a });
          this.events.push({ t: "spit", x: e.x, z: e.z });
        }
        break;
      }
      case "slam":
        // 深淵骨魔將：靠近 4 公尺內舉起骨斧，0.8 秒後砸地，震出一圈骨刺
        if (e.mode === 0 && d < 4 && e.aiT <= 0) {
          e.mode = 1;
          e.aiT = 0.8;
          this.events.push({ t: "warn", x: e.x, z: e.z, radius: 3.2, color: 0xff7a2a });
        } else if (e.mode === 1) {
          sp = 0;
          if (e.aiT <= 0) {
            e.mode = 0;
            e.aiT = 4 + this.rng();
            const n = e.elite ? 16 : 12;
            for (let i = 0; i < n; i++) {
              const a = (i / n) * Math.PI * 2;
              this.bullets.push({ x: e.x, z: e.z, vx: Math.sin(a) * 5, vz: Math.cos(a) * 5, damage: 13, radius: 0.3, life: 1.1, color: 0xffb070 });
            }
            this.events.push({ t: "press", x: e.x, z: e.z, radius: 3, big: false });
          }
        }
        break;
    }
    const len = Math.hypot(mx, mz) || 1;
    e.x += (mx / len) * sp * edt;
    e.z += (mz / len) * sp * edt;
    if (face && sp > 0) e.yaw = Math.atan2(mx, mz);
    else if (sp === 0) e.yaw = Math.atan2(dx, dz);
    e.phase += edt * (sp > 0 ? Math.max(sp, e.speed) : 0.6) * 2.2;
  }

  private spawnBoss(tier: number, final: boolean, def?: BossDef): void {
    const ch = CHAPTERS[this.chapter];
    const bd = def ?? (final ? ch.final : ch.boss);
    const base = ENEMIES.lord;
    const [x, z] = this.spawnPos(this.spawnDist + 3);
    const mult = this.endless ? 1 + tier * 0.55 : (1 + tier * 0.75) * ch.hpMult;
    const hp = base.hp * mult * (final ? 1.3 : 1);
    const name = final || this.endless ? bd.name : `${bd.name}（第 ${tier} 隻）`;
    const big = final || (this.endless && bd === CHAPTERS[CHAPTER_ORDER[(tier - 1) % 4]].final);
    this.enemies.push({
      id: this.nextId++,
      kind: bd.kind,
      name,
      x,
      z,
      radius: big ? 1.45 : base.radius,
      speed: big ? 2.3 : base.speed[0],
      hp,
      maxHp: hp,
      damage: big ? 40 : base.damage,
      xp: final ? 200 : big ? 120 : base.xp,
      flash: 0,
      yaw: 0,
      phase: 0,
      stun: 0,
      aiT: 0,
      mode: 0,
      cvx: 0,
      cvz: 0,
      side: 1,
      boss: { timer: 1.5, pattern: 0, angle: 0, final: big, tier, moves: bd.moves, minion: bd.minion, color: bd.color, charging: 0 },
    });
    this.seen.add(bd.kind);
    this.events.push({ t: "boss", name, final });
  }

  private bossAttack(b: Enemy, dt: number): void {
    const st = b.boss!;
    st.timer -= dt;
    st.angle += dt * 2.5;
    if (st.timer > 0) return;
    st.timer = st.final ? 1.4 : 1.8;
    const move = st.moves[st.pattern % st.moves.length];
    st.pattern++;
    const shoot = (a: number, speed: number, damage: number, radius: number, color: number, life: number) => {
      this.bullets.push({ x: b.x, z: b.z, vx: Math.sin(a) * speed, vz: Math.cos(a) * speed, damage, radius, life, color });
    };
    const k = 1 / 40;
    const p = this.player;
    const toward = Math.atan2(p.x - b.x, p.z - b.z);
    if (move === "ring") {
      // 環形彈幕：16 顆（章末魔王 22 顆）
      const n = st.final ? 22 : 16;
      for (let i = 0; i < n; i++) shoot((Math.PI * 2 * i) / n + st.angle, 190 * k, 16, 7 * k * 1.6, st.color, 5);
    } else if (move === "aimed") {
      // 瞄準主角的三連發
      const spread = st.final ? [-0.5, -0.25, 0, 0.25, 0.5] : [-0.25, 0, 0.25];
      for (const o of spread) shoot(toward + o, 260 * k, 22, 9 * k * 1.6, 0xf59e0b, 4.5);
    } else if (move === "spiral") {
      const n = st.final ? 12 : 8;
      for (let i = 0; i < n; i++) shoot((Math.PI * 2 * i) / n + st.angle * 1.5, 220 * k, 15, 6.5 * k * 1.6, st.color, 4.5);
    } else if (move === "charge") {
      // 衝撞：朝主角直線衝 0.9 秒，地上先畫出警告
      st.charging = 0.9;
      b.cvx = Math.sin(toward);
      b.cvz = Math.cos(toward);
      st.timer += 0.6;
      this.events.push({ t: "warn", x: b.x, z: b.z, radius: b.radius * 2.2, color: st.color });
      return;
    } else if (move === "summon") {
      // 叫出一圈小怪
      const n = st.final ? 6 : 4;
      for (let i = 0; i < n; i++) {
        const a = (i / n) * Math.PI * 2 + st.angle;
        this.addEnemy(st.minion, b.x + Math.sin(a) * 2.5, b.z + Math.cos(a) * 2.5);
      }
      this.events.push({ t: "warn", x: b.x, z: b.z, radius: 3, color: st.color });
      return;
    } else if (move === "slam") {
      // 重擊地面：兩圈由內往外的震波
      for (const [n, sp, off] of [
        [20, 150, 0],
        [20, 105, Math.PI / 20],
      ] as const) for (let i = 0; i < n; i++) shoot((Math.PI * 2 * i) / n + off, sp * k, 18, 8 * k * 1.6, st.color, 4);
      this.events.push({ t: "press", x: b.x, z: b.z, radius: 5, big: true });
      return;
    }
    this.events.push({ t: "barrage", x: b.x, z: b.z });
  }

  private killEnemy(i: number): void {
    const e = this.enemies[i];
    this.enemies.splice(i, 1);
    this.stats.kills++;
    const boss = !!e.boss;
    const pl = this.player;
    pl.sand = Math.min(100, pl.sand + (boss ? 15 : e.elite ? 8 : e.xp >= 12 ? 2.5 : 1) * pl.stats.sandGain);
    if (boss) this.stats.bosses++;
    this.events.push({ t: "kill", kind: e.kind, x: e.x, z: e.z, boss });
    if (boss) {
      // 首領掉一圈晶石
      const n = e.boss!.final ? 16 : 8;
      for (let k = 0; k < n; k++) {
        const a = (k / n) * Math.PI * 2;
        this.gems.push({ id: this.nextId++, x: e.x + Math.sin(a) * 1.6, z: e.z + Math.cos(a) * 1.6, value: Math.round(e.xp / n * 2), tier: 2 });
      }
      this.chests.push({ id: this.nextId++, x: e.x, z: e.z, rolls: e.boss!.final ? 3 : 1, age: 0 });
      if (e.boss!.final && !this.endless) {
        this.status = "victory";
        this.events.push({ t: "victory" });
      }
      return;
    }
    if (e.elite) {
      this.stats.elites++;
      if (this.rng() < 0.3) this.chests.push({ id: this.nextId++, x: e.x, z: e.z, rolls: 1, age: 0 });
      for (let k = 0; k < 5; k++) {
        const a = (k / 5) * Math.PI * 2;
        this.gems.push({ id: this.nextId++, x: e.x + Math.sin(a), z: e.z + Math.cos(a), value: Math.round(e.xp / 5), tier: 2 });
      }
      pl.hp = Math.min(pl.stats.maxHp, pl.hp + 15);
      this.events.push({ t: "heal", amount: 15 });
      return;
    }
    this.gems.push({ id: this.nextId++, x: e.x, z: e.z, value: e.xp, tier: e.xp >= 12 ? 1 : 0 });
  }

  private damage(e: Enemy, amount: number, color: string, big = false): void {
    if (e.hp <= 0) return;
    const armor = e.boss ? 0 : ENEMIES[e.kind].armor ?? 0;
    if (armor) amount *= 1 - armor;
    e.hp -= amount;
    e.flash = 0.12;
    if (this.echoLog) this.echoLog.set(e.id, (this.echoLog.get(e.id) ?? 0) + amount);
    this.stats.damage += amount;
    this.events.push({ t: "hit", x: e.x, z: e.z, amount, color, big });
  }

  private hurt(amount: number, contact = false): void {
    const p = this.player;
    // 五蘊神光護罩擋下這一下，傷害反彈給最近的魔物
    if (p.stats.shieldLevel > 0 && p.shieldReady) {
      p.shieldReady = false;
      p.shieldCd = p.stats.shieldCooldown;
      p.invuln = Math.max(p.invuln, 0.4);
      const t = this.nearestEnemy(p.x, p.z, 10);
      if (t) {
        this.damage(t, p.stats.shieldReflect * p.stats.damageMult, "#e8d4ff", true);
        this.events.push({ t: "chain", pts: [[p.x, p.z], [t.x, t.z]], color: 0xe0c8ff });
      }
      this.events.push({ t: "shield", x: p.x, z: p.z });
      return;
    }
    p.hp -= amount;
    if (!contact || p.hurtFlash <= 0) {
      p.hurtFlash = 0.25;
      this.events.push({ t: "hurt", amount });
    }
    if (p.hp <= 0 && this.revives > 0) {
      // 不死鳥之羽：浴火重生，震開身邊魔物、清掉彈幕
      this.revives--;
      p.hp = p.stats.maxHp * 0.6;
      p.invuln = 2.5;
      this.bullets.length = 0;
      this.pressWave(p.x, p.z, 8, 60 * p.stats.damageMult, 2);
      this.events.push({ t: "revive", x: p.x, z: p.z });
      return;
    }
    if (p.hp <= 0) {
      p.hp = 0;
      this.status = "over";
      this.events.push({ t: "gameover" });
    }
  }

  // ───────── 空間格子：找附近的魔物 ─────────
  private rebuildGrid(): void {
    this.grid.clear();
    for (const e of this.enemies) {
      const k = cellKey(Math.floor(e.x / GRID), Math.floor(e.z / GRID));
      let arr = this.grid.get(k);
      if (!arr) {
        arr = [];
        this.grid.set(k, arr);
      }
      arr.push(e);
    }
  }

  private forNear(x: number, z: number, r: number, fn: (e: Enemy) => void): void {
    const x0 = Math.floor((x - r) / GRID);
    const x1 = Math.floor((x + r) / GRID);
    const z0 = Math.floor((z - r) / GRID);
    const z1 = Math.floor((z + r) / GRID);
    for (let cx = x0; cx <= x1; cx++) {
      for (let cz = z0; cz <= z1; cz++) {
        const arr = this.grid.get(cellKey(cx, cz));
        if (arr) for (const e of arr) fn(e);
      }
    }
    // 首領太大，格子可能漏掉，另外檢查
    for (const e of this.enemies) if (e.boss && Math.abs(e.x - x) < r + 2 && Math.abs(e.z - z) < r + 2 && !this.inGrid(e, x0, x1, z0, z1)) fn(e);
  }

  private inGrid(e: Enemy, x0: number, x1: number, z0: number, z1: number): boolean {
    const cx = Math.floor(e.x / GRID);
    const cz = Math.floor(e.z / GRID);
    return cx >= x0 && cx <= x1 && cz >= z0 && cz <= z1;
  }

  private nearestEnemy(x: number, z: number, range: number): Enemy | null {
    let best: Enemy | null = null;
    let bd = range;
    for (const e of this.enemies) {
      const d = Math.hypot(e.x - x, e.z - z);
      if (d < bd) {
        bd = d;
        best = e;
      }
    }
    return best;
  }
}

function cellKey(cx: number, cz: number): number {
  return (cx + 512) * 1024 + (cz + 512);
}

function clamp(v: number, a: number, b: number): number {
  return v < a ? a : v > b ? b : v;
}

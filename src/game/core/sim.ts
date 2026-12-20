// 遊戲邏輯（不碰畫面）：法師、魔物、飛彈、晶石、升級。座標是公尺，地面是 x/z 平面。
// 數值與節奏沿用 2D 極限倖存者；畫面那邊每幀讀這裡的狀態來畫。
import { BASE_STATS, UPGRADES, UPGRADE_BY_ID, type PlayerStats, type UpgradeDef, type UpgradeId } from "../data/upgrades";
import { BOSS_TIMES, CHAPTER_LENGTH, ENEMIES, type EnemyKind } from "../data/enemies";

export const MAP_HALF = 70;

export interface Player {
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
}

export interface BossState {
  timer: number;
  pattern: number;
  angle: number;
  final: boolean;
  tier: number;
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
  boss?: BossState;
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
  | { t: "barrage"; x: number; z: number }
  | { t: "hurt"; amount: number }
  | { t: "dash" }
  | { t: "victory" }
  | { t: "gameover" };

export type SimStatus = "running" | "levelup" | "victory" | "over";

export interface UpgradeChoice {
  id: UpgradeId | "spring";
  name: string;
  desc: string;
  icon: string;
  kind: UpgradeDef["kind"];
  /** 拿了之後是第幾級（0 = 新拿到） */
  nextLevel: number;
  maxLevel: number;
}

export interface RunStats {
  kills: number;
  damage: number;
  gems: number;
  bosses: number;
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
  bullets: EnemyBullet[] = [];
  gems: Gem[] = [];
  events: SimEvent[] = [];
  stats: RunStats = { kills: 0, damage: 0, gems: 0, bosses: 0 };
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
  private rng: () => number;
  private grid = new Map<number, Enemy[]>();

  constructor(rng: () => number = Math.random) {
    this.rng = rng;
    const stats = { ...BASE_STATS };
    this.player = {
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

  update(dt: number): void {
    if (this.status !== "running") return;
    const p = this.player;
    this.time += dt;

    // 首領：第 3、6、9 分鐘；第 10 分鐘章末魔王
    if (this.bossIndex < BOSS_TIMES.length && this.time >= BOSS_TIMES[this.bossIndex]) {
      this.bossIndex++;
      this.spawnBoss(this.bossIndex, false);
    }
    if (!this.finalSpawned && this.time >= CHAPTER_LENGTH) {
      this.finalSpawned = true;
      // 章末魔王現身：場上小怪化成晶石退散，只剩零星魔物，專心打魔王
      for (let i = this.enemies.length - 1; i >= 0; i--) {
        const e = this.enemies[i];
        if (e.boss) continue;
        this.enemies.splice(i, 1);
        this.events.push({ t: "kill", kind: e.kind, x: e.x, z: e.z, boss: false });
        if (i % 3 === 0) this.gems.push({ id: this.nextId++, x: e.x, z: e.z, value: e.xp, tier: e.kind === "ghoul" ? 1 : 0 });
      }
      this.spawnBoss(4, true);
    }

    this.movePlayer(dt);
    this.rebuildGrid();
    this.fireWeapons(dt);

    // 生怪
    this.spawnCd -= dt;
    if (this.spawnCd <= 0) {
      this.spawnCd = this.finalSpawned ? 1.6 : Math.max(0.12, 0.75 - this.time * 0.005);
      if (this.enemies.length < MAX_ENEMIES) this.spawnEnemy();
    }

    this.updateMissiles(dt);
    this.updateBlades(dt);
    this.updateBombs(dt);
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
    let speed = p.stats.speed;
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
  }

  private fireWeapons(dt: number): void {
    const p = this.player;
    const s = p.stats;
    // 奧術飛彈：瞄準 16 公尺內最近的魔物
    p.missileCd -= dt;
    if (p.missileCd <= 0) {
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
          });
        }
        this.events.push({ t: "shoot", x: p.x, z: p.z, tx: target.x, tz: target.z });
      } else {
        p.missileCd = 0.1;
      }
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
      m.x += m.vx * dt;
      m.z += m.vz * dt;
      m.life -= dt;
      let spent = false;
      this.forNear(m.x, m.z, 1.5, (e) => {
        if (spent || m.hit.includes(e.id)) return;
        if (Math.hypot(e.x - m.x, e.z - m.z) < e.radius + 0.15) {
          m.hit.push(e.id);
          this.damage(e, m.damage, "#7dd3fc", m.pierce > 1);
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

  private updateBullets(dt: number): void {
    const p = this.player;
    for (let i = this.bullets.length - 1; i >= 0; i--) {
      const b = this.bullets[i];
      b.x += b.vx * dt;
      b.z += b.vz * dt;
      b.life -= dt;
      if (Math.hypot(p.x - b.x, p.z - b.z) < p.stats.radius + b.radius && p.dashing <= 0) {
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
    let contact = 0;
    for (let i = this.enemies.length - 1; i >= 0; i--) {
      const e = this.enemies[i];
      if (e.flash > 0) e.flash -= dt;
      if (e.hp <= 0) {
        this.killEnemy(i);
        if (this.status !== "running") return;
        continue;
      }
      if (e.boss) this.bossAttack(e, dt);
      const dx = p.x - e.x;
      const dz = p.z - e.z;
      const d = Math.hypot(dx, dz) || 1;
      e.x += (dx / d) * e.speed * dt;
      e.z += (dz / d) * e.speed * dt;
      e.yaw = Math.atan2(dx, dz);
      e.phase += dt * e.speed * 2.2;
      if (d < p.stats.radius + e.radius && p.dashing <= 0) contact += e.damage * dt;
    }
    // 魔物之間互相推開，不疊成一團
    for (const e of this.enemies) {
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
        p.xp += g.value;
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
    if (this.pendingLevels > 0) this.openLevelUp();
  }

  // ───────── 升級 ─────────
  private openLevelUp(): void {
    this.status = "levelup";
    this.choices = this.rollChoices();
    this.events.push({ t: "levelup" });
  }

  rollChoices(): UpgradeChoice[] {
    const p = this.player;
    const pool = UPGRADES.filter((u) => (p.levels[u.id] ?? 0) < u.maxLevel);
    for (let i = pool.length - 1; i > 0; i--) {
      const j = Math.floor(this.rng() * (i + 1));
      [pool[i], pool[j]] = [pool[j], pool[i]];
    }
    const out: UpgradeChoice[] = pool.slice(0, 3).map((u) => ({
      id: u.id,
      name: u.name,
      desc: u.desc,
      icon: u.icon,
      kind: u.kind,
      nextLevel: (p.levels[u.id] ?? 0) + 1,
      maxLevel: u.maxLevel,
    }));
    if (out.length === 0) {
      out.push({ id: "spring", name: "生命泉水", desc: "回復 40 點生命。", icon: "⛲", kind: "defense", nextLevel: 1, maxLevel: 1 });
    }
    return out;
  }

  choose(id: UpgradeChoice["id"]): void {
    if (this.status !== "levelup") return;
    const p = this.player;
    if (id === "spring") {
      p.hp = Math.min(p.stats.maxHp, p.hp + 40);
    } else {
      const def = UPGRADE_BY_ID[id];
      const heal = def.apply(p.stats);
      p.levels[id] = (p.levels[id] ?? 0) + 1;
      if (heal) p.hp = p.stats.maxHp;
    }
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

  private spawnEnemy(): void {
    const scale = 1 + this.time / 50;
    const roll = this.rng();
    let kind: EnemyKind = "skeleton";
    if (roll < 0.28) kind = "wraith";
    else if (roll < 0.42 && this.time > ENEMIES.ghoul.from) kind = "ghoul";
    const def = ENEMIES[kind];
    const [x, z] = this.spawnPos(this.spawnDist);
    const hp = def.hp * scale;
    this.enemies.push({
      id: this.nextId++,
      kind,
      name: def.name,
      x,
      z,
      radius: def.radius,
      speed: def.speed[0] + this.rng() * (def.speed[1] - def.speed[0]),
      hp,
      maxHp: hp,
      damage: def.damage,
      xp: def.xp,
      flash: 0,
      yaw: 0,
      phase: this.rng() * 10,
    });
  }

  private spawnBoss(tier: number, final: boolean): void {
    const def = ENEMIES.lord;
    const [x, z] = this.spawnPos(this.spawnDist + 3);
    const hp = def.hp * (1 + tier * 0.75) * (final ? 1.3 : 1);
    const name = final ? "墓園守夜魔王" : `${def.name}（第 ${tier} 隻）`;
    this.enemies.push({
      id: this.nextId++,
      kind: "lord",
      name,
      x,
      z,
      radius: final ? 1.45 : def.radius,
      speed: final ? 2.3 : def.speed[0],
      hp,
      maxHp: hp,
      damage: final ? 40 : def.damage,
      xp: final ? 200 : def.xp,
      flash: 0,
      yaw: 0,
      phase: 0,
      boss: { timer: 1.5, pattern: 0, angle: 0, final, tier },
    });
    this.events.push({ t: "boss", name, final });
  }

  private bossAttack(b: Enemy, dt: number): void {
    const st = b.boss!;
    st.timer -= dt;
    st.angle += dt * 2.5;
    if (st.timer > 0) return;
    st.timer = st.final ? 1.4 : 1.8;
    const pattern = st.pattern;
    st.pattern = (pattern + 1) % 3;
    const shoot = (a: number, speed: number, damage: number, radius: number, color: number, life: number) => {
      this.bullets.push({ x: b.x, z: b.z, vx: Math.sin(a) * speed, vz: Math.cos(a) * speed, damage, radius, life, color });
    };
    const k = 1 / 40;
    if (pattern === 0) {
      // 環形彈幕：16 顆（章末魔王 22 顆）
      const n = st.final ? 22 : 16;
      for (let i = 0; i < n; i++) shoot((Math.PI * 2 * i) / n + st.angle, 190 * k, 16, 7 * k * 1.6, 0xef4444, 5);
    } else if (pattern === 1) {
      // 瞄準法師的三連發
      const p = this.player;
      const base = Math.atan2(p.x - b.x, p.z - b.z);
      const spread = st.final ? [-0.5, -0.25, 0, 0.25, 0.5] : [-0.25, 0, 0.25];
      for (const o of spread) shoot(base + o, 260 * k, 22, 9 * k * 1.6, 0xf59e0b, 4.5);
    } else {
      // 螺旋彈幕
      const n = st.final ? 12 : 8;
      for (let i = 0; i < n; i++) shoot((Math.PI * 2 * i) / n + st.angle * 1.5, 220 * k, 15, 6.5 * k * 1.6, 0xec4899, 4.5);
    }
    this.events.push({ t: "barrage", x: b.x, z: b.z });
  }

  private killEnemy(i: number): void {
    const e = this.enemies[i];
    this.enemies.splice(i, 1);
    this.stats.kills++;
    const boss = !!e.boss;
    if (boss) this.stats.bosses++;
    this.events.push({ t: "kill", kind: e.kind, x: e.x, z: e.z, boss });
    if (boss) {
      // 首領掉一圈晶石
      const n = e.boss!.final ? 16 : 8;
      for (let k = 0; k < n; k++) {
        const a = (k / n) * Math.PI * 2;
        this.gems.push({ id: this.nextId++, x: e.x + Math.sin(a) * 1.6, z: e.z + Math.cos(a) * 1.6, value: Math.round(e.xp / n * 2), tier: 2 });
      }
      if (e.boss!.final) {
        this.status = "victory";
        this.events.push({ t: "victory" });
      }
      return;
    }
    this.gems.push({ id: this.nextId++, x: e.x, z: e.z, value: e.xp, tier: e.kind === "ghoul" ? 1 : 0 });
  }

  private damage(e: Enemy, amount: number, color: string, big = false): void {
    if (e.hp <= 0) return;
    e.hp -= amount;
    e.flash = 0.12;
    this.stats.damage += amount;
    this.events.push({ t: "hit", x: e.x, z: e.z, amount, color, big });
  }

  private hurt(amount: number, contact = false): void {
    const p = this.player;
    p.hp -= amount;
    if (!contact || p.hurtFlash <= 0) {
      p.hurtFlash = 0.25;
      this.events.push({ t: "hurt", amount });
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

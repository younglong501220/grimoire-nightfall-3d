// 法師的能力值與升級選項。數值沿用 2D 極限倖存者（像素換算成公尺：40 像素 ≈ 1 公尺）。
export interface PlayerStats {
  radius: number;
  speed: number;
  maxHp: number;
  /** 所有傷害倍率 */
  damageMult: number;
  // 奧術飛彈（常駐，自動瞄準最近的魔物）
  missileDamage: number;
  missileCount: number;
  missileCooldown: number;
  missileSpeed: number;
  missilePierce: number;
  // 守護光環（常駐，每隔一段時間傷害身邊的魔物）
  auraRadius: number;
  auraDamage: number;
  auraTick: number;
  // 迴旋飛刃（升級解鎖）
  bladeLevel: number;
  bladeCooldown: number;
  bladeDamage: number;
  bladeCount: number;
  // 符文爆彈（升級解鎖）
  bombLevel: number;
  bombCooldown: number;
  bombDamage: number;
  bombRadius: number;
  // 天雷咒（升級解鎖）
  boltLevel: number;
  boltCooldown: number;
  boltDamage: number;
  boltCount: number;
  /** 經驗晶石吸取範圍 */
  magnet: number;
  // 衝刺（0.2 秒無敵）
  dashCooldown: number;
  dashTime: number;
  dashSpeedMult: number;
}

export const BASE_STATS: PlayerStats = {
  radius: 0.45,
  speed: 6.0,
  maxHp: 100,
  damageMult: 1,
  missileDamage: 18,
  missileCount: 1,
  missileCooldown: 0.6,
  missileSpeed: 11.5,
  missilePierce: 1,
  auraRadius: 1.25,
  auraDamage: 6,
  auraTick: 0.5,
  bladeLevel: 0,
  bladeCooldown: 1.8,
  bladeDamage: 32,
  bladeCount: 1,
  bombLevel: 0,
  bombCooldown: 2.4,
  bombDamage: 55,
  bombRadius: 2.0,
  boltLevel: 0,
  boltCooldown: 2.2,
  boltDamage: 65,
  boltCount: 1,
  magnet: 3.25,
  dashCooldown: 2.4,
  dashTime: 0.2,
  dashSpeedMult: 3.2,
};

export type UpgradeId =
  | "blade"
  | "bomb"
  | "bolt"
  | "multishot"
  | "haste"
  | "power"
  | "aura"
  | "swift"
  | "vigor"
  | "pierce"
  | "magnet";

export interface UpgradeDef {
  id: UpgradeId;
  name: string;
  desc: string;
  icon: string;
  kind: "attack" | "defense" | "utility";
  maxLevel: number;
  /** 套用到能力值；heal 回傳 true 代表要補滿血 */
  apply: (s: PlayerStats) => boolean | void;
}

export const UPGRADES: UpgradeDef[] = [
  {
    id: "blade",
    name: "迴旋飛刃",
    desc: "擲出旋轉的魔力飛刃，穿過前方魔物後飛回身邊，來回各傷害一次。再拿：多一把、更痛、更快。",
    icon: "🌀",
    kind: "attack",
    maxLevel: 6,
    apply: (s) => {
      if (s.bladeLevel > 0) {
        s.bladeCount += 1;
        s.bladeDamage += 12;
        s.bladeCooldown = Math.max(0.8, s.bladeCooldown * 0.85);
      }
      s.bladeLevel += 1;
    },
  },
  {
    id: "bomb",
    name: "符文爆彈",
    desc: "朝前進方向滾出符文爆彈，碰到魔物或時間到就大範圍爆炸。再拿：更痛、範圍更大、更快。",
    icon: "💣",
    kind: "attack",
    maxLevel: 6,
    apply: (s) => {
      if (s.bombLevel > 0) {
        s.bombDamage += 25;
        s.bombRadius += 0.38;
        s.bombCooldown = Math.max(1.0, s.bombCooldown * 0.85);
      }
      s.bombLevel += 1;
    },
  },
  {
    id: "bolt",
    name: "天雷咒",
    desc: "從天上劈下雷電，打附近隨機的魔物。再拿：多劈一道、更痛、更快。",
    icon: "⚡",
    kind: "attack",
    maxLevel: 6,
    apply: (s) => {
      if (s.boltLevel > 0) {
        s.boltCount += 1;
        s.boltDamage += 25;
        s.boltCooldown = Math.max(0.9, s.boltCooldown * 0.85);
      }
      s.boltLevel += 1;
    },
  },
  {
    id: "multishot",
    name: "分光飛彈",
    desc: "奧術飛彈每次多射 1 發，呈扇形散開。",
    icon: "✦",
    kind: "attack",
    maxLevel: 6,
    apply: (s) => {
      s.missileCount += 1;
    },
  },
  {
    id: "haste",
    name: "急速詠唱",
    desc: "飛彈冷卻縮短 15%，其他武器也快 12%。",
    icon: "⏱",
    kind: "attack",
    maxLevel: 8,
    apply: (s) => {
      s.missileCooldown = Math.max(0.12, s.missileCooldown * 0.85);
      s.bladeCooldown = Math.max(0.7, s.bladeCooldown * 0.88);
      s.bombCooldown = Math.max(0.9, s.bombCooldown * 0.88);
      s.boltCooldown = Math.max(0.8, s.boltCooldown * 0.88);
    },
  },
  {
    id: "power",
    name: "魔力增幅",
    desc: "所有傷害提高 25%。",
    icon: "🔥",
    kind: "attack",
    maxLevel: 8,
    apply: (s) => {
      s.damageMult = Number((s.damageMult * 1.25).toFixed(3));
    },
  },
  {
    id: "aura",
    name: "守護光環",
    desc: "光環範圍擴大，每次傷害 +4。",
    icon: "◎",
    kind: "defense",
    maxLevel: 6,
    apply: (s) => {
      s.auraRadius += 0.62;
      s.auraDamage += 4;
    },
  },
  {
    id: "swift",
    name: "風行步伐",
    desc: "移動速度提高 15%。",
    icon: "💨",
    kind: "utility",
    maxLevel: 5,
    apply: (s) => {
      s.speed = Number((s.speed * 1.15).toFixed(2));
    },
  },
  {
    id: "vigor",
    name: "堅韌之軀",
    desc: "最大生命 +35，並立刻補滿生命。",
    icon: "❤",
    kind: "defense",
    maxLevel: 8,
    apply: (s) => {
      s.maxHp += 35;
      return true;
    },
  },
  {
    id: "pierce",
    name: "貫穿魔彈",
    desc: "飛彈多穿透 1 隻魔物，飛行速度提高 20%。",
    icon: "➶",
    kind: "attack",
    maxLevel: 5,
    apply: (s) => {
      s.missilePierce += 1;
      s.missileSpeed = Number((s.missileSpeed * 1.2).toFixed(2));
    },
  },
  {
    id: "magnet",
    name: "靈魂磁場",
    desc: "晶石吸取範圍擴大 50%，衝刺冷卻縮短 20%。",
    icon: "🧲",
    kind: "utility",
    maxLevel: 5,
    apply: (s) => {
      s.magnet = Number((s.magnet * 1.5).toFixed(2));
      s.dashCooldown = Math.max(1.2, s.dashCooldown * 0.8);
    },
  },
];

export const UPGRADE_BY_ID = Object.fromEntries(UPGRADES.map((u) => [u.id, u])) as Record<UpgradeId, UpgradeDef>;

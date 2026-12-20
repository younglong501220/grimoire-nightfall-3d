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
  // 艾璃的手動法術（第二階段）
  fireLevel: number;
  fireDamage: number;
  fireRadius: number;
  fireCooldown: number;
  chainLevel: number;
  chainDamage: number;
  chainJumps: number;
  chainCooldown: number;
  meteorLevel: number;
  meteorDamage: number;
  meteorCount: number;
  meteorCooldown: number;
  /** 融合連招傷害倍率 */
  fusionMult: number;
  /** 兩招間隔幾秒內算融合 */
  fusionWindow: number;
  /** 時之砂累積倍率、時間法則持續倍率 */
  sandGain: number;
  lawDuration: number;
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
  fireLevel: 1,
  fireDamage: 60,
  fireRadius: 2.2,
  fireCooldown: 1.4,
  chainLevel: 1,
  chainDamage: 45,
  chainJumps: 4,
  chainCooldown: 1.8,
  meteorLevel: 1,
  meteorDamage: 90,
  meteorCount: 4,
  meteorCooldown: 7,
  fusionMult: 1,
  fusionWindow: 2.5,
  sandGain: 1,
  lawDuration: 1,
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
  | "magnet"
  | "fire"
  | "chain"
  | "meteor"
  | "fusion"
  | "sand"
  | "law_stop"
  | "law_rewind"
  | "law_haste"
  | "law_echo";

export interface UpgradeDef {
  id: UpgradeId;
  name: string;
  desc: string;
  icon: string;
  kind: "attack" | "defense" | "utility";
  maxLevel: number;
  /** 套用到能力值；heal 回傳 true 代表要補滿血 */
  apply: (s: PlayerStats) => boolean | void;
  /** 時間法則的解鎖卡 */
  law?: "stop" | "rewind" | "haste" | "echo";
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

// 第二階段：法術強化、融合、時間法則
UPGRADES.push(
  {
    id: "fire",
    name: "火球術・強化",
    desc: "火球傷害 +30%、爆炸範圍變大、冷卻縮短。",
    icon: "🔥",
    kind: "attack",
    maxLevel: 5,
    apply: (s) => {
      s.fireLevel += 1;
      s.fireDamage = Math.round(s.fireDamage * 1.3);
      s.fireRadius += 0.35;
      s.fireCooldown = Math.max(0.6, s.fireCooldown * 0.88);
    },
  },
  {
    id: "chain",
    name: "連鎖閃電・強化",
    desc: "多彈跳 2 隻魔物，傷害 +25%。",
    icon: "⚡",
    kind: "attack",
    maxLevel: 5,
    apply: (s) => {
      s.chainLevel += 1;
      s.chainJumps += 2;
      s.chainDamage = Math.round(s.chainDamage * 1.25);
      s.chainCooldown = Math.max(0.8, s.chainCooldown * 0.9);
    },
  },
  {
    id: "meteor",
    name: "隕石雨・強化",
    desc: "多落 2 顆隕石，傷害 +25%，冷卻縮短。",
    icon: "☄",
    kind: "attack",
    maxLevel: 5,
    apply: (s) => {
      s.meteorLevel += 1;
      s.meteorCount += 2;
      s.meteorDamage = Math.round(s.meteorDamage * 1.25);
      s.meteorCooldown = Math.max(3.5, s.meteorCooldown * 0.88);
    },
  },
  {
    id: "fusion",
    name: "融合共鳴",
    desc: "融合連招傷害 +35%，兩招之間可以多等 0.5 秒。",
    icon: "✴",
    kind: "attack",
    maxLevel: 4,
    apply: (s) => {
      s.fusionMult = Number((s.fusionMult * 1.35).toFixed(3));
      s.fusionWindow += 0.5;
    },
  },
  {
    id: "sand",
    name: "時之砂",
    desc: "時之砂累積快 30%，時間法則持續久 20%。",
    icon: "⌛",
    kind: "utility",
    maxLevel: 4,
    apply: (s) => {
      s.sandGain = Number((s.sandGain * 1.3).toFixed(3));
      s.lawDuration = Number((s.lawDuration * 1.2).toFixed(3));
    },
  },
  { id: "law_stop", name: "時間法則・定格", desc: "學會定格：時間停住 2.5 秒，只有你能動。", icon: "⏸", kind: "utility", maxLevel: 1, apply: () => {}, law: "stop" },
  { id: "law_rewind", name: "時間法則・倒流", desc: "學會倒流：回到 3 秒前的位置和生命，身邊彈幕消失。", icon: "⏪", kind: "defense", maxLevel: 1, apply: () => {}, law: "rewind" },
  { id: "law_haste", name: "時間法則・加速", desc: "學會加速：5 秒內移動快 60%，武器冷卻快一倍。", icon: "⏩", kind: "utility", maxLevel: 1, apply: () => {}, law: "haste" },
  { id: "law_echo", name: "時間法則・時痕", desc: "學會時痕：3 秒內造成的傷害，時間到再打一次。", icon: "🌀", kind: "attack", maxLevel: 1, apply: () => {}, law: "echo" },
);

export const UPGRADE_BY_ID = Object.fromEntries(UPGRADES.map((u) => [u.id, u])) as Record<UpgradeId, UpgradeDef>;

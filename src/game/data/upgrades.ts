import type { HeroId } from "./heroes";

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
  // 自動武器：奧術飛彈、青霄劍陣（兩位主角各自開場有一種，另一種可升級學到）
  missileLevel: number;
  swordLevel: number;
  swordCount: number;
  swordDamage: number;
  swordCooldown: number;
  swordOrbitDamage: number;
  // 真靈篇的流派武器（兩位主角都能學）
  formationLevel: number;
  formationRadius: number;
  formationDps: number;
  formationCooldown: number;
  shieldLevel: number;
  shieldCooldown: number;
  shieldReflect: number;
  talismanLevel: number;
  talismanCount: number;
  talismanCooldown: number;
  talismanStun: number;
  talismanDamage: number;
  /** 遲滯領域：身邊一圈魔物和彈幕變慢 */
  slowFieldLevel: number;
  slowFieldRadius: number;
  /** 領域裡的速度倍率 */
  slowFieldFactor: number;
  // 沈青川的三招
  ghostDamage: number;
  ghostCooldown: number;
  pressDamage: number;
  pressRadius: number;
  pressCooldown: number;
  quakeDamage: number;
  quakeCount: number;
  quakeCooldown: number;
  // 武器進化
  evoMissile: boolean;
  evoSword: boolean;
  evoBlade: boolean;
  evoBolt: boolean;
  evoAura: boolean;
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
  missileLevel: 1,
  swordLevel: 0,
  swordCount: 3,
  swordDamage: 24,
  swordCooldown: 2.2,
  swordOrbitDamage: 8,
  formationLevel: 0,
  formationRadius: 2.6,
  formationDps: 14,
  formationCooldown: 5,
  shieldLevel: 0,
  shieldCooldown: 8,
  shieldReflect: 40,
  talismanLevel: 0,
  talismanCount: 1,
  talismanCooldown: 4,
  talismanStun: 1.5,
  talismanDamage: 30,
  slowFieldLevel: 0,
  slowFieldRadius: 3.2,
  slowFieldFactor: 0.6,
  ghostDamage: 75,
  ghostCooldown: 2.4,
  pressDamage: 40,
  pressRadius: 5,
  pressCooldown: 3.2,
  quakeDamage: 85,
  quakeCount: 6,
  quakeCooldown: 6.5,
  evoMissile: false,
  evoSword: false,
  evoBlade: false,
  evoBolt: false,
  evoAura: false,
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
  | "law_echo"
  | "missile"
  | "sword"
  | "formation"
  | "shield"
  | "talisman"
  | "slowfield"
  | "ghost"
  | "press"
  | "quake"
  | "evo_missile"
  | "evo_sword"
  | "evo_blade"
  | "evo_bolt"
  | "evo_aura";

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
  /** 只給這位主角 */
  hero?: HeroId;
  /** 要滿足條件才會出現 */
  req?: (s: PlayerStats, lv: Partial<Record<UpgradeId, number>>) => boolean;
  /** 武器進化卡 */
  evolve?: boolean;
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
    req: (s) => s.missileLevel > 0,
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
    name: "護體光環",
    desc: "身邊的光環（艾璃的守護光環、沈青川的煞氣護體）範圍擴大，每次傷害 +4。",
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
    req: (s) => s.missileLevel > 0,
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
    hero: "eri",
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
    hero: "eri",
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
    hero: "eri",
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

// 第三階段：劍修沈青川、真靈篇流派武器、武器進化
UPGRADES.push(
  {
    id: "missile",
    name: "奧術飛彈",
    desc: "學會艾璃的奧術飛彈：自動射向最近的魔物。之後可以用分光飛彈、貫穿魔彈強化。",
    icon: "✦",
    kind: "attack",
    maxLevel: 1,
    req: (s) => s.missileLevel === 0,
    apply: (s) => {
      s.missileLevel = 1;
    },
  },
  {
    id: "sword",
    name: "青霄劍陣",
    desc: "飛劍環繞身邊（可選 12、36、108 把），碰到就斬。按滑鼠或點畫面，一批飛劍射向那裡，路上的小魔物一碰就死。再拿：更痛、自動齊射更快。",
    icon: "🗡",
    kind: "attack",
    maxLevel: 6,
    apply: (s) => {
      if (s.swordLevel > 0) {
        s.swordOrbitDamage += 3;
        s.swordDamage += 8;
        s.swordCooldown = Math.max(1.0, s.swordCooldown * 0.9);
      }
      s.swordLevel += 1;
    },
  },
  {
    id: "formation",
    name: "逆轉五行陣",
    desc: "在魔物最多的地方布下五色法陣，踩進去的魔物慢 60% 並持續受傷。再拿：陣更大、更痛、更常布陣。",
    icon: "☯",
    kind: "utility",
    maxLevel: 5,
    apply: (s) => {
      if (s.formationLevel > 0) {
        s.formationRadius += 0.4;
        s.formationDps += 8;
        s.formationCooldown = Math.max(2.5, s.formationCooldown * 0.85);
      }
      s.formationLevel += 1;
    },
  },
  {
    id: "shield",
    name: "五蘊神光護罩",
    desc: "護罩擋下一次彈幕或撞擊，並把傷害反彈給最近的魔物，過一陣子再生。再拿：再生更快、反彈更痛。",
    icon: "🛡",
    kind: "defense",
    maxLevel: 5,
    apply: (s) => {
      if (s.shieldLevel > 0) {
        s.shieldCooldown = Math.max(3, s.shieldCooldown - 1.2);
        s.shieldReflect += 30;
      }
      s.shieldLevel += 1;
    },
  },
  {
    id: "talisman",
    name: "定神符",
    desc: "符籙自動射向附近最強的魔物，把牠定住 1.5 秒。再拿：多射一張、定得更久。",
    icon: "📜",
    kind: "utility",
    maxLevel: 5,
    apply: (s) => {
      if (s.talismanLevel > 0) {
        s.talismanCount += 1;
        s.talismanStun += 0.3;
        s.talismanDamage += 15;
      }
      s.talismanLevel += 1;
    },
  },
  {
    id: "slowfield",
    name: "遲滯領域",
    desc: "時間法則的被動版：身邊 3.2 公尺內的魔物和彈幕一直變成 0.6 倍速，你不受影響。再拿：範圍更大、更慢。",
    icon: "⏳",
    kind: "defense",
    maxLevel: 5,
    apply: (s) => {
      if (s.slowFieldLevel > 0) {
        s.slowFieldRadius += 0.7;
        s.slowFieldFactor = Math.max(0.35, s.slowFieldFactor - 0.06);
      }
      s.slowFieldLevel += 1;
    },
  },
  {
    id: "ghost",
    hero: "shen",
    name: "幽冥鬼首・強化",
    desc: "鬼首傷害 +30%，爆炸更大，冷卻縮短。",
    icon: "👹",
    kind: "attack",
    maxLevel: 5,
    apply: (s) => {
      s.ghostDamage = Math.round(s.ghostDamage * 1.3);
      s.ghostCooldown = Math.max(1.0, s.ghostCooldown * 0.88);
    },
  },
  {
    id: "press",
    hero: "shen",
    name: "真靈威壓・強化",
    desc: "震盪波範圍變大，傷害 +30%，冷卻縮短。",
    icon: "💥",
    kind: "defense",
    maxLevel: 5,
    apply: (s) => {
      s.pressRadius += 0.6;
      s.pressDamage = Math.round(s.pressDamage * 1.3);
      s.pressCooldown = Math.max(1.4, s.pressCooldown * 0.88);
    },
  },
  {
    id: "quake",
    hero: "shen",
    name: "真龍地裂・強化",
    desc: "多 3 根光柱，傷害 +25%，冷卻縮短。",
    icon: "🐉",
    kind: "attack",
    maxLevel: 5,
    apply: (s) => {
      s.quakeCount += 3;
      s.quakeDamage = Math.round(s.quakeDamage * 1.25);
      s.quakeCooldown = Math.max(3, s.quakeCooldown * 0.88);
    },
  },
  {
    id: "evo_missile",
    evolve: true,
    name: "進化：星河魔彈",
    desc: "奧術飛彈＋魔力增幅：飛彈會追蹤魔物，傷害 +50%，多穿透 2 隻。",
    icon: "🌌",
    kind: "attack",
    maxLevel: 1,
    req: (s, lv) => s.missileLevel > 0 && (lv.multishot ?? 0) >= 2 && (lv.power ?? 0) >= 1,
    apply: (s) => {
      s.evoMissile = true;
      s.missileDamage = Math.round(s.missileDamage * 1.5);
      s.missilePierce += 2;
    },
  },
  {
    id: "evo_sword",
    evolve: true,
    name: "進化：百八劍陣",
    desc: "青霄劍陣＋急速詠唱：一次多射一半的劍，飛回來更快，自動齊射快一倍。",
    icon: "⚔",
    kind: "attack",
    maxLevel: 1,
    req: (s, lv) => s.swordLevel >= 3 && (lv.haste ?? 0) >= 1,
    apply: (s) => {
      s.evoSword = true;
      s.swordCount += 4;
      s.swordCooldown = Math.max(0.6, s.swordCooldown * 0.5);
      s.swordOrbitDamage *= 2;
    },
  },
  {
    id: "evo_blade",
    evolve: true,
    name: "進化：九天輪刃",
    desc: "迴旋飛刃＋風行步伐：多 3 把更大的輪刃，傷害 +60%。",
    icon: "☸",
    kind: "attack",
    maxLevel: 1,
    req: (s, lv) => s.bladeLevel >= 3 && (lv.swift ?? 0) >= 1,
    apply: (s) => {
      s.evoBlade = true;
      s.bladeCount += 3;
      s.bladeDamage = Math.round(s.bladeDamage * 1.6);
    },
  },
  {
    id: "evo_bolt",
    evolve: true,
    name: "進化：九霄神雷",
    desc: "天雷咒＋時之砂：每道雷再跳到 3 隻魔物，並讓牠們麻痺。",
    icon: "🌩",
    kind: "attack",
    maxLevel: 1,
    req: (s, lv) => s.boltLevel >= 3 && (lv.sand ?? 0) >= 1,
    apply: (s) => {
      s.evoBolt = true;
    },
  },
  {
    id: "evo_aura",
    evolve: true,
    name: "進化：五蘊神光",
    desc: "身邊光環＋神光護罩：光環會消掉碰到的彈幕，傷害加倍。",
    icon: "🔆",
    kind: "defense",
    maxLevel: 1,
    req: (s, lv) => (lv.aura ?? 0) >= 2 && s.shieldLevel >= 1,
    apply: (s) => {
      s.evoAura = true;
      s.auraDamage *= 2;
    },
  },
);

export const UPGRADE_BY_ID = Object.fromEntries(UPGRADES.map((u) => [u.id, u])) as Record<UpgradeId, UpgradeDef>;

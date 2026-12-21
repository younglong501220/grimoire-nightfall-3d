// 魔物資料：墓園三種小怪（極限倖存者），加上魔法師與真靈篇的魔物（第四階段）。
export type EnemyKind =
  | "skeleton"
  | "wraith"
  | "ghoul"
  | "lord"
  // 暗影森林
  | "fox"
  | "golem"
  | "raven"
  // 虛空冰原
  | "wolf"
  | "scorpion"
  // 煉獄深淵
  | "charger"
  | "bloodwing"
  | "horned";

/** 魔物的行動方式 */
export type EnemyAi =
  | "chase" // 直直追
  | "lunge" // 靠近後撲過來
  | "swoop" // 飛行，繞圈再俯衝
  | "spit" // 邊追邊吐彈
  | "charge" // 蓄力後直線衝撞
  | "kite" // 飛行，保持距離射火球
  | "slam"; // 靠近後重擊地面

export interface EnemyDef {
  kind: EnemyKind;
  name: string;
  radius: number;
  speed: [number, number];
  hp: number;
  /** 每秒接觸傷害 */
  damage: number;
  xp: number;
  /** 幾秒後才開始出現 */
  from: number;
  color: number;
  ai: EnemyAi;
  /** 會飛：不被障礙物擋 */
  flying?: boolean;
  /** 受到的傷害減少比例（0.4 = 少 40%） */
  armor?: number;
  /** 一次出現幾隻（狼群） */
  pack?: number;
}

export const ENEMIES: Record<EnemyKind, EnemyDef> = {
  skeleton: { kind: "skeleton", name: "骷髏魔兵", radius: 0.38, speed: [2.4, 3.0], hp: 30, damage: 14, xp: 5, from: 0, color: 0xd8d2c2, ai: "chase" },
  wraith: { kind: "wraith", name: "狂暴幽魂", radius: 0.3, speed: [4.1, 4.7], hp: 18, damage: 10, xp: 6, from: 0, color: 0xff4d7a, ai: "chase", flying: true },
  ghoul: { kind: "ghoul", name: "腐化憎惡", radius: 0.55, speed: [1.75, 2.1], hp: 65, damage: 22, xp: 12, from: 30, color: 0x5fd39a, ai: "chase" },
  lord: { kind: "lord", name: "深淵死靈霸主", radius: 1.2, speed: [2.1, 2.1], hp: 1200, damage: 32, xp: 60, from: 0, color: 0xdc2626, ai: "chase" },
  fox: { kind: "fox", name: "影狐妖", radius: 0.36, speed: [3.3, 3.8], hp: 24, damage: 12, xp: 6, from: 0, color: 0xd946ef, ai: "lunge" },
  golem: { kind: "golem", name: "苔石魔像", radius: 0.75, speed: [1.4, 1.7], hp: 140, damage: 26, xp: 16, from: 40, color: 0x7a8a6a, ai: "chase", armor: 0.25 },
  raven: { kind: "raven", name: "夜鴉魔", radius: 0.32, speed: [4.4, 5.0], hp: 16, damage: 9, xp: 5, from: 15, color: 0x5b4b8a, ai: "swoop", flying: true },
  wolf: { kind: "wolf", name: "霜牙狼", radius: 0.42, speed: [3.6, 4.1], hp: 28, damage: 13, xp: 6, from: 0, color: 0xbfe3ff, ai: "chase", pack: 4 },
  scorpion: { kind: "scorpion", name: "冰甲魔蠍", radius: 0.55, speed: [2.2, 2.5], hp: 70, damage: 16, xp: 12, from: 25, color: 0x5fb8d8, ai: "spit", armor: 0.4 },
  charger: { kind: "charger", name: "熔岩衝角獸", radius: 0.6, speed: [2.0, 2.3], hp: 90, damage: 24, xp: 13, from: 20, color: 0xff6a2a, ai: "charge" },
  bloodwing: { kind: "bloodwing", name: "修羅血翼魔", radius: 0.42, speed: [3.4, 3.8], hp: 34, damage: 14, xp: 8, from: 30, color: 0xb91c4c, ai: "kite", flying: true },
  horned: { kind: "horned", name: "深淵骨魔將", radius: 0.85, speed: [1.7, 1.9], hp: 230, damage: 30, xp: 26, from: 90, color: 0xd9cbb8, ai: "slam", armor: 0.2 },
};

/** 章節長度（秒）：撐到最後，章末魔王出現，打倒就過關 */
export const CHAPTER_LENGTH = 600;
/** 首領出現的時間 */
export const BOSS_TIMES = [180, 360, 540];
/** 無盡模式：每幾秒來一隻首領 */
export const ENDLESS_BOSS_EVERY = 150;

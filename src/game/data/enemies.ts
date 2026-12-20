// 魔物資料。第一階段：墓園的三種小怪＋每 3 分鐘出現的首領（沿用 2D 極限倖存者）。
export type EnemyKind = "skeleton" | "wraith" | "ghoul" | "lord";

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
}

export const ENEMIES: Record<EnemyKind, EnemyDef> = {
  skeleton: { kind: "skeleton", name: "骷髏魔兵", radius: 0.38, speed: [2.4, 3.0], hp: 30, damage: 14, xp: 5, from: 0, color: 0xd8d2c2 },
  wraith: { kind: "wraith", name: "狂暴幽魂", radius: 0.3, speed: [4.1, 4.7], hp: 18, damage: 10, xp: 6, from: 0, color: 0xff4d7a },
  ghoul: { kind: "ghoul", name: "腐化憎惡", radius: 0.55, speed: [1.75, 2.1], hp: 65, damage: 22, xp: 12, from: 30, color: 0x5fd39a },
  lord: { kind: "lord", name: "深淵死靈霸主", radius: 1.2, speed: [2.1, 2.1], hp: 1200, damage: 32, xp: 60, from: 0, color: 0xdc2626 },
};

/** 章節長度（秒）：撐到最後，章末魔王出現，打倒就過關 */
export const CHAPTER_LENGTH = 600;
/** 首領出現的時間 */
export const BOSS_TIMES = [180, 360, 540];

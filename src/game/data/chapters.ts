// 四章地圖：每章自己的魔物、首領與章末魔王。無盡模式可以選任一張地圖，魔物全部混在一起。
import type { EnemyKind } from "./enemies";

export type ChapterId = "graveyard" | "forest" | "tundra" | "inferno";

/** 首領的攻擊招式 */
export type BossMove = "ring" | "aimed" | "spiral" | "charge" | "summon" | "slam";

export interface BossDef {
  kind: EnemyKind;
  name: string;
  moves: BossMove[];
  /** 召喚時叫出來的小怪 */
  minion: EnemyKind;
  /** 彈幕顏色 */
  color: number;
}

export interface ChapterDef {
  id: ChapterId;
  no: string;
  name: string;
  desc: string;
  goal: string;
  /** 魔物出現比例：種類、權重、幾秒後才出現 */
  spawns: { kind: EnemyKind; weight: number; from?: number }[];
  boss: BossDef;
  final: BossDef;
  /** 血量倍率（後面的章節比較硬） */
  hpMult: number;
}

export const CHAPTERS: Record<ChapterId, ChapterDef> = {
  graveyard: {
    id: "graveyard",
    no: "第一章",
    name: "月蝕墓園",
    desc: "月光下的墓園，骷髏、幽魂和憎惡從墳裡爬出來。",
    goal: "撐過 10 分鐘，打倒墓園守夜魔王",
    spawns: [
      { kind: "skeleton", weight: 58 },
      { kind: "wraith", weight: 28 },
      { kind: "ghoul", weight: 14, from: 30 },
    ],
    boss: { kind: "lord", name: "深淵死靈霸主", moves: ["ring", "aimed", "spiral"], minion: "skeleton", color: 0xef4444 },
    final: { kind: "lord", name: "墓園守夜魔王", moves: ["ring", "aimed", "spiral", "summon"], minion: "skeleton", color: 0xa46bff },
    hpMult: 1,
  },
  forest: {
    id: "forest",
    no: "第二章",
    name: "暗影森林",
    desc: "螢火飄浮的黑森林，影狐妖會突然撲過來，夜鴉在頭上盤旋。",
    goal: "撐過 10 分鐘，打倒古樹魔像",
    spawns: [
      { kind: "fox", weight: 40 },
      { kind: "raven", weight: 26, from: 15 },
      { kind: "skeleton", weight: 18 },
      { kind: "golem", weight: 16, from: 40 },
    ],
    boss: { kind: "fox", name: "九尾影狐王", moves: ["charge", "aimed", "summon"], minion: "fox", color: 0xd946ef },
    final: { kind: "golem", name: "古樹魔像", moves: ["slam", "aimed", "summon", "ring"], minion: "golem", color: 0x8bd46a },
    hpMult: 1.08,
  },
  tundra: {
    id: "tundra",
    no: "第三章",
    name: "虛空冰原",
    desc: "風雪不停的冰原，霜牙狼成群出沒，冰甲魔蠍會遠遠吐冰錐。",
    goal: "撐過 10 分鐘，打倒冰甲魔蠍皇",
    spawns: [
      { kind: "wolf", weight: 38 },
      { kind: "wraith", weight: 20 },
      { kind: "scorpion", weight: 22, from: 25 },
      { kind: "golem", weight: 10, from: 60 },
    ],
    boss: { kind: "wolf", name: "霜牙狼王", moves: ["charge", "ring", "summon"], minion: "wolf", color: 0x9ad8ff },
    final: { kind: "scorpion", name: "冰甲魔蠍皇", moves: ["spiral", "aimed", "slam", "summon"], minion: "scorpion", color: 0x5fe0ff },
    hpMult: 1.15,
  },
  inferno: {
    id: "inferno",
    no: "第四章",
    name: "煉獄深淵",
    desc: "岩漿流過的深淵，衝角獸會蓄力衝撞，血翼魔在空中丟火球。",
    goal: "撐過 10 分鐘，打倒深淵骨魔將",
    spawns: [
      { kind: "charger", weight: 24, from: 20 },
      { kind: "bloodwing", weight: 26, from: 30 },
      { kind: "ghoul", weight: 26 },
      { kind: "wraith", weight: 14 },
      { kind: "horned", weight: 10, from: 90 },
    ],
    boss: { kind: "bloodwing", name: "修羅血翼王", moves: ["spiral", "aimed", "summon"], minion: "bloodwing", color: 0xff3a5a },
    final: { kind: "horned", name: "深淵骨魔將", moves: ["slam", "charge", "ring", "spiral", "summon"], minion: "charger", color: 0xff7a2a },
    hpMult: 1.25,
  },
};

export const CHAPTER_ORDER: ChapterId[] = ["graveyard", "forest", "tundra", "inferno"];

/** 無盡模式：四章的魔物全部混在一起，隨時間慢慢加入 */
export const ENDLESS_SPAWNS: { kind: EnemyKind; weight: number; from?: number }[] = [
  { kind: "skeleton", weight: 22 },
  { kind: "wraith", weight: 14 },
  { kind: "fox", weight: 14 },
  { kind: "wolf", weight: 12, from: 30 },
  { kind: "raven", weight: 10, from: 45 },
  { kind: "ghoul", weight: 10, from: 60 },
  { kind: "scorpion", weight: 8, from: 120 },
  { kind: "charger", weight: 8, from: 150 },
  { kind: "bloodwing", weight: 8, from: 180 },
  { kind: "golem", weight: 6, from: 240 },
  { kind: "horned", weight: 5, from: 300 },
];

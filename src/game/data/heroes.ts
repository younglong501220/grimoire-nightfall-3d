// 兩位主角：星詠法師艾璃（魔法師、極限倖存者）與劍修沈青川（真靈篇）。
import type { SpellId } from "./magic";

export type HeroId = "eri" | "shen";

export interface HeroDef {
  id: HeroId;
  name: string;
  title: string;
  desc: string;
  /** 1／2／3 鍵的三招 */
  skills: [SpellId, SpellId, SpellId];
  /** 開場的自動武器 */
  start: string[];
  maxHp: number;
  speed: number;
  /** 身邊光環的名字與顏色 */
  aura: { name: string; color: number };
}

export const HEROES: Record<HeroId, HeroDef> = {
  eri: {
    id: "eri",
    name: "艾璃",
    title: "星詠法師",
    desc: "翻開禁斷魔典的年輕法師。奧術飛彈自動射擊，火球、閃電、隕石三招可以融合。",
    skills: ["fire", "chain", "meteor"],
    start: ["奧術飛彈", "守護光環"],
    maxHp: 100,
    speed: 6.0,
    aura: { name: "守護光環", color: 0xffe08a },
  },
  shen: {
    id: "shen",
    name: "沈青川",
    title: "劍修",
    desc: "御劍的修士，身邊環繞青霄飛劍。鬼首、威壓、地裂三招各有融合，生命比較多、腳程稍快。",
    skills: ["ghost", "press", "quake"],
    start: ["青霄劍陣", "煞氣護體"],
    maxHp: 120,
    speed: 6.3,
    aura: { name: "煞氣護體", color: 0xb06bff },
  },
};

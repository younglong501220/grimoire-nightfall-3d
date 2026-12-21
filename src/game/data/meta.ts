// 永久成長：魔晶商店（魔典書庫）與成就。魔晶每一場結束後依表現發放，存在瀏覽器裡。
import type { PlayerStats } from "./upgrades";

export type ShopId = "vigor" | "might" | "swift" | "magnet" | "wisdom" | "sand" | "dash" | "revive" | "reroll" | "greed";

export interface ShopItem {
  id: ShopId;
  name: string;
  icon: string;
  desc: (lv: number) => string;
  maxLevel: number;
  /** 第 lv+1 級的價錢 */
  cost: (lv: number) => number;
}

export const SHOP: ShopItem[] = [
  { id: "vigor", name: "生命符印", icon: "❤", desc: (lv) => `最大生命 +${lv * 10}`, maxLevel: 5, cost: (lv) => 60 + lv * 60 },
  { id: "might", name: "魔力刻印", icon: "✴", desc: (lv) => `所有傷害 +${lv * 5}%`, maxLevel: 5, cost: (lv) => 80 + lv * 80 },
  { id: "swift", name: "疾風靴", icon: "💨", desc: (lv) => `移動速度 +${lv * 3}%`, maxLevel: 3, cost: (lv) => 70 + lv * 70 },
  { id: "magnet", name: "引晶石", icon: "🧲", desc: (lv) => `撿晶石的範圍 +${lv * 15}%`, maxLevel: 3, cost: (lv) => 50 + lv * 50 },
  { id: "wisdom", name: "古老智慧", icon: "📖", desc: (lv) => `經驗值 +${lv * 8}%`, maxLevel: 5, cost: (lv) => 90 + lv * 90 },
  { id: "sand", name: "沙漏碎片", icon: "⌛", desc: (lv) => `開場時之砂 +${lv * 15}，累積快 ${lv * 10}%`, maxLevel: 3, cost: (lv) => 80 + lv * 80 },
  { id: "dash", name: "瞬步", icon: "⚡", desc: (lv) => `衝刺冷卻 −${lv * 10}%`, maxLevel: 3, cost: (lv) => 70 + lv * 70 },
  { id: "revive", name: "不死鳥之羽", icon: "🪶", desc: (lv) => (lv ? `每場可以復活 ${lv} 次` : "每場可以復活一次"), maxLevel: 2, cost: (lv) => 400 + lv * 600 },
  { id: "reroll", name: "命運骰子", icon: "🎲", desc: (lv) => `每場可以重抽升級選項 ${lv} 次`, maxLevel: 3, cost: (lv) => 120 + lv * 120 },
  { id: "greed", name: "貪婪之眼", icon: "💎", desc: (lv) => `每場拿到的魔晶 +${lv * 10}%`, maxLevel: 5, cost: (lv) => 100 + lv * 100 },
];

export const SHOP_BY_ID = Object.fromEntries(SHOP.map((s) => [s.id, s])) as Record<ShopId, ShopItem>;

/** 一場開始時，把商店買的強化加到主角身上 */
export function applyShop(st: PlayerStats, lv: Partial<Record<ShopId, number>>): { revives: number; rerolls: number; sand: number; xpMult: number } {
  const g = (id: ShopId) => lv[id] ?? 0;
  st.maxHp += g("vigor") * 10;
  st.damageMult *= 1 + g("might") * 0.05;
  st.speed *= 1 + g("swift") * 0.03;
  st.magnet *= 1 + g("magnet") * 0.15;
  st.sandGain *= 1 + g("sand") * 0.1;
  st.dashCooldown *= 1 - g("dash") * 0.1;
  return { revives: g("revive"), rerolls: g("reroll"), sand: g("sand") * 15, xpMult: 1 + g("wisdom") * 0.08 };
}

/** 一場結束後拿到的魔晶 */
export function shardsFor(r: { kills: number; bosses: number; elites: number; cleared: boolean; time: number; chapterIndex: number; endless: boolean }, greed: number): number {
  let n = r.kills / 12 + r.bosses * 25 + r.elites * 8 + r.time / 20;
  if (r.cleared) n += 120 + r.chapterIndex * 60;
  if (r.endless) n *= 1.15;
  return Math.round(n * (1 + greed * 0.1));
}

export interface Lifetime {
  runs: number;
  kills: number;
  elites: number;
  bosses: number;
  chests: number;
  /** 見過的魔物 */
  seen: string[];
  /** 觸發過的融合 */
  fusions: string[];
  /** 拿過的進化 */
  evolutions: string[];
  /** 拿過的武器、招式強化 */
  upgrades: string[];
  /** 每位主角過關的章節：eri:graveyard */
  heroClears: string[];
  maxLevel: number;
  endlessBest: number;
  laws: string[];
}

export const EMPTY_LIFETIME: Lifetime = { runs: 0, kills: 0, elites: 0, bosses: 0, chests: 0, seen: [], fusions: [], evolutions: [], upgrades: [], heroClears: [], maxLevel: 1, endlessBest: 0, laws: [] };

export interface Achievement {
  id: string;
  name: string;
  desc: string;
  icon: string;
  reward: number;
  done: (l: Lifetime) => boolean;
  /** 進度（顯示用） */
  progress?: (l: Lifetime) => [number, number];
}

const clears = (l: Lifetime, ch: string) => l.heroClears.some((x) => x.endsWith(":" + ch));
export const ACHIEVEMENTS: Achievement[] = [
  { id: "first_blood", name: "初次討伐", desc: "累計打倒 100 隻魔物", icon: "🗡", reward: 30, done: (l) => l.kills >= 100, progress: (l) => [l.kills, 100] },
  { id: "slayer", name: "千魔斬", desc: "累計打倒 1000 隻魔物", icon: "⚔", reward: 80, done: (l) => l.kills >= 1000, progress: (l) => [l.kills, 1000] },
  { id: "legion", name: "萬魔辟易", desc: "累計打倒 10000 隻魔物", icon: "🏹", reward: 250, done: (l) => l.kills >= 10000, progress: (l) => [l.kills, 10000] },
  { id: "elite", name: "精英獵人", desc: "累計打倒 10 隻精英魔物", icon: "✨", reward: 60, done: (l) => l.elites >= 10, progress: (l) => [l.elites, 10] },
  { id: "boss", name: "屠魔者", desc: "累計打倒 10 隻首領", icon: "☠", reward: 80, done: (l) => l.bosses >= 10, progress: (l) => [l.bosses, 10] },
  { id: "ch1", name: "月蝕的終結", desc: "通過第一章：月蝕墓園", icon: "🪦", reward: 60, done: (l) => clears(l, "graveyard") },
  { id: "ch2", name: "森林的封印", desc: "通過第二章：暗影森林", icon: "🌲", reward: 90, done: (l) => clears(l, "forest") },
  { id: "ch3", name: "冰原的寂靜", desc: "通過第三章：虛空冰原", icon: "❄", reward: 120, done: (l) => clears(l, "tundra") },
  { id: "ch4", name: "深淵的封門", desc: "通過第四章：煉獄深淵", icon: "🔥", reward: 160, done: (l) => clears(l, "inferno") },
  { id: "duo", name: "雙星", desc: "艾璃和沈青川都至少通過一章", icon: "🌗", reward: 80, done: (l) => l.heroClears.some((x) => x.startsWith("eri:")) && l.heroClears.some((x) => x.startsWith("shen:")) },
  { id: "endless10", name: "無盡之人", desc: "無盡模式撐過 10 分鐘", icon: "♾", reward: 120, done: (l) => l.endlessBest >= 600, progress: (l) => [Math.floor(l.endlessBest / 60), 10] },
  { id: "level30", name: "大魔導", desc: "一場內升到 Lv 30", icon: "📈", reward: 60, done: (l) => l.maxLevel >= 30, progress: (l) => [l.maxLevel, 30] },
  { id: "evolve", name: "蛻變", desc: "第一次讓武器進化", icon: "🌟", reward: 50, done: (l) => l.evolutions.length >= 1 },
  { id: "evolve_all", name: "萬法歸宗", desc: "五種武器進化全部拿過", icon: "🔆", reward: 200, done: (l) => l.evolutions.length >= 5, progress: (l) => [l.evolutions.length, 5] },
  { id: "fusion_all", name: "融會貫通", desc: "六種融合連招全部觸發過", icon: "💫", reward: 150, done: (l) => l.fusions.length >= 6, progress: (l) => [l.fusions.length, 6] },
  { id: "laws", name: "時之主宰", desc: "學會全部五種時間法則", icon: "⏳", reward: 80, done: (l) => l.laws.length >= 5, progress: (l) => [l.laws.length, 5] },
  { id: "chest", name: "寶藏獵人", desc: "累計打開 10 個寶箱", icon: "🎁", reward: 60, done: (l) => l.chests >= 10, progress: (l) => [l.chests, 10] },
  { id: "bestiary", name: "魔物學者", desc: "圖鑑裡的 12 種魔物都見過", icon: "📚", reward: 100, done: (l) => l.seen.length >= 12, progress: (l) => [l.seen.length, 12] },
];

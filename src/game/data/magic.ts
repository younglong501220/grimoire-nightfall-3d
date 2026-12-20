// 艾璃的三種法術、融合連招，以及時間法則的五種變化。
export type SpellId = "fire" | "chain" | "meteor" | "ghost" | "press" | "quake";
export type TimeLawId = "slow" | "stop" | "rewind" | "haste" | "echo";

export interface SpellDef {
  id: SpellId;
  name: string;
  key: string;
  icon: string;
  color: number;
  desc: string;
}

export const SPELLS: SpellDef[] = [
  { id: "fire", name: "火球術", key: "1", icon: "🔥", color: 0xff6a1a, desc: "射出火球，命中爆炸並留下燃燒的焦土。" },
  { id: "chain", name: "連鎖閃電", key: "2", icon: "⚡", color: 0x47d7ff, desc: "閃電在魔物之間彈跳，一次打好幾隻。" },
  { id: "meteor", name: "隕石雨", key: "3", icon: "☄", color: 0xff2e4c, desc: "在魔物最密集的地方落下一陣隕石。" },
  // 劍修沈青川（真靈篇）
  { id: "ghost", name: "幽冥鬼首", key: "1", icon: "👹", color: 0x6dff9a, desc: "放出綠焰鬼首直線衝出，咬穿一路的魔物，最後炸開。" },
  { id: "press", name: "真靈威壓", key: "2", icon: "💥", color: 0xffd36a, desc: "金色震盪波把身邊魔物震飛，並造成傷害。" },
  { id: "quake", name: "真龍地裂", key: "3", icon: "🐉", color: 0xffb02e, desc: "大地裂開，金色光柱從附近魔物腳下一根根衝上來。" },
];
export const SPELL_BY_ID = Object.fromEntries(SPELLS.map((s) => [s.id, s])) as Record<SpellId, SpellDef>;

export type FusionKey = "fire+chain" | "chain+meteor" | "fire+meteor" | "ghost+press" | "press+quake" | "ghost+quake";

export const FUSIONS: Record<FusionKey, { name: string; sub: string; color: string }> = {
  "fire+chain": { name: "烈焰雷暴", sub: "火球＋連鎖閃電：火雷大爆炸，電弧四射", color: "#ffb84d" },
  "chain+meteor": { name: "天罰星隕", sub: "連鎖閃電＋隕石雨：天雷劈向周圍所有魔物，並讓牠們麻痺", color: "#7fe3ff" },
  "fire+meteor": { name: "熔岩風暴", sub: "火球＋隕石雨：大片熔岩持續燒灼", color: "#ff5a3a" },
  "ghost+press": { name: "魔道血祭", sub: "鬼首＋威壓：血霧爆開重創四周，並吸回生命", color: "#ff4a6a" },
  "press+quake": { name: "金剛明王", sub: "威壓＋地裂：金剛法相現身連砸三下，震暈魔物", color: "#ffd36a" },
  "ghost+quake": { name: "天鵬羽刃", sub: "鬼首＋地裂：天鵬展翅，72 片金羽向四面八方射出", color: "#ffe9a0" },
};

export function fusionKey(a: SpellId, b: SpellId): FusionKey | null {
  if (a === b) return null;
  const order: SpellId[] = ["fire", "chain", "meteor", "ghost", "press", "quake"];
  const [x, y] = [a, b].sort((p, q) => order.indexOf(p) - order.indexOf(q));
  return `${x}+${y}` as FusionKey;
}

export interface TimeLawDef {
  id: TimeLawId;
  name: string;
  icon: string;
  /** 要花多少時之砂（滿是 100） */
  cost: number;
  /** 持續秒數（倒流是瞬間） */
  duration: number;
  desc: string;
  color: string;
}

export const TIME_LAWS: TimeLawDef[] = [
  { id: "slow", name: "緩時", icon: "⏳", cost: 60, duration: 6, desc: "全場魔物與彈幕變成 0.25 倍速。", color: "#f3d38f" },
  { id: "stop", name: "定格", icon: "⏸", cost: 100, duration: 2.5, desc: "時間停住，只有你能動。魔物和彈幕全部靜止。", color: "#d9e2ff" },
  { id: "rewind", name: "倒流", icon: "⏪", cost: 70, duration: 0, desc: "回到 3 秒前的位置和生命，身邊的彈幕消失。", color: "#c4a6ff" },
  { id: "haste", name: "加速", icon: "⏩", cost: 50, duration: 5, desc: "你移動快 60%，武器冷卻快一倍。", color: "#7dd3fc" },
  { id: "echo", name: "時痕", icon: "🌀", cost: 80, duration: 3, desc: "記下 3 秒內造成的傷害，時間到再完整打一次。", color: "#f0a6ff" },
];
export const LAW_BY_ID = Object.fromEntries(TIME_LAWS.map((l) => [l.id, l])) as Record<TimeLawId, TimeLawDef>;

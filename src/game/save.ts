// 存檔：最佳紀錄與設定（localStorage）。key 格式：遊戲名-save-v1:欄位
import type { ChapterId } from "./data/chapters";
import { ACHIEVEMENTS, EMPTY_LIFETIME, SHOP_BY_ID, shardsFor, type Achievement, type Lifetime, type ShopId } from "./data/meta";
import { CHAPTER_ORDER } from "./data/chapters";
const KEY = "grimoire-nightfall-3d-save-v1";

export interface Records {
  bestTime: number;
  maxKills: number;
  maxLevel: number;
  clears: number;
  bossKills: number;
  runs: number;
  /** 過關過的章節 */
  clearedChapters: ChapterId[];
  /** 無盡模式撐最久的時間（秒） */
  endlessBest: number;
}

export interface Settings {
  muted: boolean;
  /** 上次選的主角 */
  hero: "eri" | "shen";
  chapter: ChapterId;
  endless: boolean;
  musicMuted: boolean;
  musicVolume: number;
  /** auto 依畫面換曲；off 關掉；或固定一首 */
  musicMode: string;
  /** 青霄劍陣的把數 */
  swordTier: 12 | 36 | 108;
  /** 畫質：auto 會在太卡時自動往下調 */
  quality: "auto" | "high" | "medium" | "low";
  /** 遊戲中顯示每秒格數 */
  showFps: boolean;
}

const DEFAULT_RECORDS: Records = { bestTime: 0, maxKills: 0, maxLevel: 1, clears: 0, bossKills: 0, runs: 0, clearedChapters: [], endlessBest: 0 };
const DEFAULT_SETTINGS: Settings = { muted: false, hero: "eri", chapter: "graveyard", endless: false, musicMuted: false, musicVolume: 0.55, musicMode: "auto", swordTier: 36, quality: "auto", showFps: false };

function read<T>(field: string, def: T): T {
  try {
    const raw = localStorage.getItem(`${KEY}:${field}`);
    if (raw) return { ...def, ...JSON.parse(raw) };
  } catch {
    // 讀不到就用預設
  }
  return { ...def };
}

function write(field: string, v: unknown): void {
  try {
    localStorage.setItem(`${KEY}:${field}`, JSON.stringify(v));
  } catch {
    // 私密模式可能存不了
  }
}

export const loadRecords = () => {
  const r = read<Records>("records", DEFAULT_RECORDS);
  // 舊存檔：有過關紀錄就算第一章過了
  if (r.clears > 0 && !r.clearedChapters.includes("graveyard")) r.clearedChapters = ["graveyard", ...r.clearedChapters];
  return r;
};
export const loadSettings = () => read<Settings>("settings", DEFAULT_SETTINGS);
export const saveSettings = (s: Settings) => write("settings", s);

/** 一場結束後更新紀錄，回傳新紀錄與「破紀錄」的欄位 */
export function recordRun(r: { time: number; kills: number; level: number; cleared: boolean; bosses: number; chapter: ChapterId; endless: boolean }): { records: Records; newBest: string[] } {
  const old = loadRecords();
  const rec: Records = {
    bestTime: Math.max(old.bestTime, r.time),
    maxKills: Math.max(old.maxKills, r.kills),
    maxLevel: Math.max(old.maxLevel, r.level),
    clears: old.clears + (r.cleared ? 1 : 0),
    bossKills: old.bossKills + r.bosses,
    runs: old.runs + 1,
    clearedChapters: r.cleared && !old.clearedChapters.includes(r.chapter) ? [...old.clearedChapters, r.chapter] : old.clearedChapters,
    endlessBest: r.endless ? Math.max(old.endlessBest, r.time) : old.endlessBest,
  };
  const newBest: string[] = [];
  if (r.time > old.bestTime && old.runs > 0) newBest.push("time");
  if (r.kills > old.maxKills && old.runs > 0) newBest.push("kills");
  if (r.level > old.maxLevel && old.runs > 0) newBest.push("level");
  if (r.endless && r.time > old.endlessBest && old.endlessBest > 0) newBest.push("endless");
  write("records", rec);
  return { records: rec, newBest };
}

export function formatTime(sec: number): string {
  const m = Math.floor(sec / 60);
  const s = Math.floor(sec % 60);
  return `${String(m).padStart(2, "0")}:${String(s).padStart(2, "0")}`;
}

// ───────── 永久成長：魔晶、商店、成就、圖鑑 ─────────

export interface Profile {
  shards: number;
  shop: Partial<Record<ShopId, number>>;
  achieved: string[];
  life: Lifetime;
}

const DEFAULT_PROFILE: Profile = { shards: 0, shop: {}, achieved: [], life: EMPTY_LIFETIME };

export function loadProfile(): Profile {
  const p = read<Profile>("profile", DEFAULT_PROFILE);
  p.life = { ...EMPTY_LIFETIME, ...p.life };
  return p;
}

export const saveProfile = (p: Profile) => write("profile", p);

/** 在魔典書庫買一級；錢不夠或滿級就不買 */
export function buyShop(id: ShopId): Profile | null {
  const p = loadProfile();
  const item = SHOP_BY_ID[id];
  const lv = p.shop[id] ?? 0;
  if (lv >= item.maxLevel) return null;
  const cost = item.cost(lv);
  if (p.shards < cost) return null;
  p.shards -= cost;
  p.shop = { ...p.shop, [id]: lv + 1 };
  saveProfile(p);
  return p;
}

export interface RunSummary {
  hero: string;
  chapter: string;
  endless: boolean;
  cleared: boolean;
  time: number;
  kills: number;
  elites: number;
  bosses: number;
  chests: number;
  level: number;
  seen: string[];
  fusions: string[];
  evolutions: string[];
  upgrades: string[];
  laws: string[];
}

const uniq = (a: string[], b: string[]) => [...new Set([...a, ...b])];

/** 一場結束：發魔晶、更新累計紀錄、檢查新成就（成就獎勵也直接加進魔晶） */
export function finishRun(r: RunSummary): { shards: number; bonus: number; unlocked: Achievement[]; profile: Profile } {
  const p = loadProfile();
  const l = p.life;
  p.life = {
    runs: l.runs + 1,
    kills: l.kills + r.kills,
    elites: l.elites + r.elites,
    bosses: l.bosses + r.bosses,
    chests: l.chests + r.chests,
    seen: uniq(l.seen, r.seen),
    fusions: uniq(l.fusions, r.fusions),
    evolutions: uniq(l.evolutions, r.evolutions),
    upgrades: uniq(l.upgrades, r.upgrades),
    heroClears: r.cleared ? uniq(l.heroClears, [`${r.hero}:${r.chapter}`]) : l.heroClears,
    maxLevel: Math.max(l.maxLevel, r.level),
    endlessBest: r.endless ? Math.max(l.endlessBest, r.time) : l.endlessBest,
    laws: uniq(l.laws, r.laws),
  };
  const shards = shardsFor(
    { kills: r.kills, bosses: r.bosses, elites: r.elites, cleared: r.cleared, time: r.time, chapterIndex: CHAPTER_ORDER.indexOf(r.chapter as never), endless: r.endless },
    p.shop.greed ?? 0,
  );
  const unlocked = ACHIEVEMENTS.filter((a) => !p.achieved.includes(a.id) && a.done(p.life));
  const bonus = unlocked.reduce((n, a) => n + a.reward, 0);
  p.achieved = [...p.achieved, ...unlocked.map((a) => a.id)];
  p.shards += shards + bonus;
  saveProfile(p);
  return { shards, bonus, unlocked, profile: p };
}

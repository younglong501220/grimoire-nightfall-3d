// 存檔：最佳紀錄與設定（localStorage）。key 格式：遊戲名-save-v1:欄位
import type { ChapterId } from "./data/chapters";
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
}

const DEFAULT_RECORDS: Records = { bestTime: 0, maxKills: 0, maxLevel: 1, clears: 0, bossKills: 0, runs: 0, clearedChapters: [], endlessBest: 0 };
const DEFAULT_SETTINGS: Settings = { muted: false, hero: "eri", chapter: "graveyard", endless: false };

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

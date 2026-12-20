// 存檔：最佳紀錄與設定（localStorage）。key 格式：遊戲名-save-v1:欄位
const KEY = "grimoire-nightfall-3d-save-v1";

export interface Records {
  bestTime: number;
  maxKills: number;
  maxLevel: number;
  clears: number;
  bossKills: number;
  runs: number;
}

export interface Settings {
  muted: boolean;
  /** 上次選的主角 */
  hero: "eri" | "shen";
}

const DEFAULT_RECORDS: Records = { bestTime: 0, maxKills: 0, maxLevel: 1, clears: 0, bossKills: 0, runs: 0 };
const DEFAULT_SETTINGS: Settings = { muted: false, hero: "eri" };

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

export const loadRecords = () => read<Records>("records", DEFAULT_RECORDS);
export const loadSettings = () => read<Settings>("settings", DEFAULT_SETTINGS);
export const saveSettings = (s: Settings) => write("settings", s);

/** 一場結束後更新紀錄，回傳新紀錄與「破紀錄」的欄位 */
export function recordRun(r: { time: number; kills: number; level: number; cleared: boolean; bosses: number }): { records: Records; newBest: string[] } {
  const old = loadRecords();
  const rec: Records = {
    bestTime: Math.max(old.bestTime, r.time),
    maxKills: Math.max(old.maxKills, r.kills),
    maxLevel: Math.max(old.maxLevel, r.level),
    clears: old.clears + (r.cleared ? 1 : 0),
    bossKills: old.bossKills + r.bosses,
    runs: old.runs + 1,
  };
  const newBest: string[] = [];
  if (r.time > old.bestTime && old.runs > 0) newBest.push("time");
  if (r.kills > old.maxKills && old.runs > 0) newBest.push("kills");
  if (r.level > old.maxLevel && old.runs > 0) newBest.push("level");
  write("records", rec);
  return { records: rec, newBest };
}

export function formatTime(sec: number): string {
  const m = Math.floor(sec / 60);
  const s = Math.floor(sec % 60);
  return `${String(m).padStart(2, "0")}:${String(s).padStart(2, "0")}`;
}

import { formatTime, type Records } from "../game/save";
import { CHAPTERS, type ChapterId } from "../game/data/chapters";

const WIN_TEXT: Record<ChapterId, string> = {
  graveyard: "守夜魔王倒下，墓園重歸寧靜。",
  forest: "古樹魔像崩成碎石，森林的封印回來了。",
  tundra: "魔蠍皇的冰甲碎裂，風雪停了。",
  inferno: "骨魔將沉入岩漿，深淵的門關上了。",
};

export interface RunResult {
  cleared: boolean;
  chapter: ChapterId;
  endless: boolean;
  time: number;
  kills: number;
  level: number;
  damage: number;
  bosses: number;
  records: Records;
  newBest: string[];
  shards: number;
  bonus: number;
  totalShards: number;
  unlocked: string[];
}

export function ResultModal({ result: r, onRetry, onExit }: { result: RunResult; onRetry: () => void; onExit: () => void }) {
  const best = (k: string) => (r.newBest.includes(k) ? <span className="new-best">新紀錄</span> : null);
  return (
    <div className="modal-back">
      <div className={`modal result ${r.cleared ? "win" : "lose"}`}>
        <h2>{r.cleared ? `${CHAPTERS[r.chapter].name}・淨化完成` : r.endless ? `無盡模式・撐了 ${formatTime(r.time)}` : "力量耗盡……"}</h2>
        <p className="muted">
          {r.cleared ? WIN_TEXT[r.chapter] : r.endless ? `最久紀錄 ${formatTime(r.records.endlessBest)}${r.newBest.includes("endless") ? "，破紀錄了！" : ""}` : `魔物吞沒了${CHAPTERS[r.chapter].name}。換個武器組合，再挑戰一次！`}
        </p>
        <div className="stats">
          <div>
            <b>存活時間</b>
            <span>
              {formatTime(r.time)} {best("time")}
            </span>
          </div>
          <div>
            <b>擊倒魔物</b>
            <span>
              {r.kills} {best("kills")}
            </span>
          </div>
          <div>
            <b>等級</b>
            <span>
              Lv {r.level} {best("level")}
            </span>
          </div>
          <div>
            <b>打倒首領</b>
            <span>{r.bosses}</span>
          </div>
          <div>
            <b>總傷害</b>
            <span>{Math.round(r.damage).toLocaleString()}</span>
          </div>
        </div>
        <div className="result-shards">
          💎 這場拿到 <b>{r.shards}</b> 魔晶{r.bonus > 0 ? `，成就獎勵 +${r.bonus}` : ""}，現在共有 {r.totalShards}。回標題到「魔典書庫」可以買永久強化。
          {r.unlocked.map((a) => (
            <div key={a} className="result-ach">
              🏆 完成成就：{a}
            </div>
          ))}
        </div>
        <p className="muted small">
          最佳紀錄：{formatTime(r.records.bestTime)}・{r.records.maxKills} 隻・Lv {r.records.maxLevel}・已過關 {r.records.clearedChapters.length} 章
        </p>
        <div className="modal-row">
          <button className="btn primary" onClick={onRetry}>
            再玩一次
          </button>
          <button className="btn ghost" onClick={onExit}>
            回標題
          </button>
        </div>
      </div>
    </div>
  );
}

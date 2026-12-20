import { formatTime, type Records } from "../game/save";

export interface RunResult {
  cleared: boolean;
  time: number;
  kills: number;
  level: number;
  damage: number;
  bosses: number;
  records: Records;
  newBest: string[];
}

export function ResultModal({ result: r, onRetry, onExit }: { result: RunResult; onRetry: () => void; onExit: () => void }) {
  const best = (k: string) => (r.newBest.includes(k) ? <span className="new-best">新紀錄</span> : null);
  return (
    <div className="modal-back">
      <div className={`modal result ${r.cleared ? "win" : "lose"}`}>
        <h2>{r.cleared ? "月蝕墓園・淨化完成" : "法力耗盡……"}</h2>
        <p className="muted">{r.cleared ? "守夜魔王倒下，墓園重歸寧靜。" : "魔物吞沒了墓園。強化法術，再挑戰一次！"}</p>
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
        <p className="muted small">
          最佳紀錄：{formatTime(r.records.bestTime)}・{r.records.maxKills} 隻・Lv {r.records.maxLevel}・過關 {r.records.clears} 次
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

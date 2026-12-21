import { useEffect } from "react";
import type { UpgradeChoice } from "../game/core/sim";

const KIND: Record<UpgradeChoice["kind"], string> = { attack: "攻擊", defense: "防禦", utility: "輔助" };

export function LevelUpModal({ level, choices, onChoose, rerolls = 0, onReroll }: { level: number; choices: UpgradeChoice[]; onChoose: (id: UpgradeChoice["id"]) => void; rerolls?: number; onReroll?: () => void }) {
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      const i = Number(e.key) - 1;
      if (i >= 0 && i < choices.length) onChoose(choices[i].id);
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [choices, onChoose]);

  return (
    <div className="modal-back levelup-back">
      <div className="levelup">
        <div className="levelup-title">升級！Lv {level}</div>
        <div className="levelup-sub">{choices.some((c) => c.evolve) ? "武器可以進化了！" : "選一項強化"}</div>
        <div className="levelup-cards">
          {choices.map((c, i) => (
            <button key={c.id} className={`up-card ${c.kind} ${c.evolve ? "evolve" : ""}`} onClick={() => onChoose(c.id)}>
              <div className="up-icon">{c.icon}</div>
              <div className="up-body">
                <div className="up-name">
                  {c.name}
                  <span className="up-lv">{c.evolve ? "進化" : c.isNew ? "新！" : c.maxLevel === 1 ? "" : `Lv ${c.nextLevel}`}</span>
                </div>
                <div className="up-desc">{c.desc}</div>
                <div className="up-kind">
                  {KIND[c.kind]}
                  <kbd>{i + 1}</kbd>
                </div>
              </div>
            </button>
          ))}
        </div>
        {rerolls > 0 && onReroll && (
          <button className="btn reroll-btn" onClick={onReroll}>
            🎲 重抽（剩 {rerolls} 次）
          </button>
        )}
      </div>
    </div>
  );
}

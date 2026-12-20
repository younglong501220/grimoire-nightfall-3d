import { useState } from "react";
import { formatTime, loadRecords } from "../game/save";
import { HelpModal } from "./HelpModal";

export const VERSION = "0.1.0（第一階段）";

export function TitleScreen({ onStart }: { onStart: () => void }) {
  const [help, setHelp] = useState(false);
  const rec = loadRecords();
  return (
    <div className="title">
      <div className="title-moon" />
      <div className="title-inner">
        <div className="title-kicker">GRIMOIRE NIGHTFALL 3D</div>
        <h1>魔典殘夜</h1>
        <p className="title-desc">翻開禁斷魔典的星詠法師艾璃，要在月蝕之夜撐過魔物狂潮，淨化被詛咒的大地。</p>
        <div className="chapter-card">
          <div className="chapter-no">第一章</div>
          <div className="chapter-name">月蝕墓園</div>
          <div className="chapter-goal">撐過 10 分鐘，打倒墓園守夜魔王</div>
        </div>
        <div className="title-btns">
          <button className="btn primary big" onClick={onStart}>
            開始冒險
          </button>
          <button className="btn" onClick={() => setHelp(true)}>
            玩法說明
          </button>
        </div>
        {rec.runs > 0 && (
          <div className="title-rec">
            最佳紀錄　{formatTime(rec.bestTime)}・擊倒 {rec.maxKills}・Lv {rec.maxLevel}・過關 {rec.clears} 次
          </div>
        )}
        <div className="title-ver">版本 {VERSION}</div>
      </div>
      {help && <HelpModal onClose={() => setHelp(false)} />}
    </div>
  );
}

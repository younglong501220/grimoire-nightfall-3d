import { useState } from "react";
import { formatTime, loadRecords } from "../game/save";
import { HEROES, type HeroId } from "../game/data/heroes";
import { SPELL_BY_ID } from "../game/data/magic";
import { HelpModal } from "./HelpModal";

export const VERSION = "0.3.0（第三階段）";

export function TitleScreen({ hero, onStart }: { hero: HeroId; onStart: (h: HeroId) => void }) {
  const [help, setHelp] = useState(false);
  const [pick, setPick] = useState<HeroId>(hero);
  const rec = loadRecords();
  return (
    <div className="title">
      <div className="title-moon" />
      <div className="title-inner">
        <div className="title-kicker">GRIMOIRE NIGHTFALL 3D</div>
        <h1>魔典殘夜</h1>
        <p className="title-desc">月蝕之夜，禁斷魔典被翻開，魔物湧出大地。選一位主角，撐過魔物狂潮。</p>
        <div className="hero-pick">
          {(Object.keys(HEROES) as HeroId[]).map((id) => {
            const h = HEROES[id];
            return (
              <button key={id} className={`hero-card ${id} ${pick === id ? "on" : ""}`} onClick={() => setPick(id)} onDoubleClick={() => onStart(id)}>
                <div className="hero-head">
                  <span className="hero-title">{h.title}</span>
                  <span className="hero-name">{h.name}</span>
                </div>
                <div className="hero-desc">{h.desc}</div>
                <div className="hero-skills">
                  {h.skills.map((s) => (
                    <span key={s} title={SPELL_BY_ID[s].desc}>
                      {SPELL_BY_ID[s].icon} {SPELL_BY_ID[s].name}
                    </span>
                  ))}
                </div>
                <div className="hero-stat">
                  生命 {h.maxHp}・開場：{h.start.join("、")}
                </div>
              </button>
            );
          })}
        </div>
        <div className="chapter-card">
          <div className="chapter-no">第一章</div>
          <div className="chapter-name">月蝕墓園</div>
          <div className="chapter-goal">撐過 10 分鐘，打倒墓園守夜魔王</div>
        </div>
        <div className="title-btns">
          <button className="btn primary big" onClick={() => onStart(pick)}>
            以{HEROES[pick].name}出發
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

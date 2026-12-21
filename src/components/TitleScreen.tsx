import { useState } from "react";
import { loadProfile, loadSettings, saveSettings } from "../game/save";
import { AchievementsModal, CodexModal, SettingsModal, ShardBadge, ShopModal } from "./MetaScreens";
import { formatTime, loadRecords } from "../game/save";
import { HEROES, type HeroId } from "../game/data/heroes";
import { SPELL_BY_ID } from "../game/data/magic";
import { CHAPTERS, CHAPTER_ORDER, type ChapterId } from "../game/data/chapters";
import { HelpModal } from "./HelpModal";

export const VERSION = "0.5.1（第五階段＋御劍）";

export function TitleScreen({ hero, chapter, endless, onStart }: { hero: HeroId; chapter: ChapterId; endless: boolean; onStart: (h: HeroId, c: ChapterId, endless: boolean) => void }) {
  const [help, setHelp] = useState(false);
  const [pick, setPick] = useState<HeroId>(hero);
  const [ch, setCh] = useState<ChapterId>(chapter);
  const [en, setEn] = useState(endless);
  const [panel, setPanel] = useState<"shop" | "ach" | "codex" | "settings" | null>(null);
  const [shards, setShards] = useState(() => loadProfile().shards);
  const [tier, setTier] = useState(() => loadSettings().swordTier);
  const pickTier = (t: 12 | 36 | 108) => {
    setTier(t);
    saveSettings({ ...loadSettings(), swordTier: t });
  };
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
              <button key={id} className={`hero-card ${id} ${pick === id ? "on" : ""}`} onClick={() => setPick(id)} onDoubleClick={() => onStart(id, ch, en)}>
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
                {id === "shen" && (
                  <div className="tier-pick" onClick={(e) => e.stopPropagation()}>
                    <span>飛劍</span>
                    {([12, 36, 108] as const).map((t) => (
                      <button key={t} className={`tier-chip ${tier === t ? "on" : ""}`} onClick={() => { pickTier(t); setPick("shen"); }}>
                        {t === 108 ? "108 把滿配" : `${t} 把`}
                      </button>
                    ))}
                  </div>
                )}
              </button>
            );
          })}
        </div>
        <div className="chapter-pick">
          {CHAPTER_ORDER.map((id) => (
            <button key={id} className={`chapter-chip ${id} ${ch === id && !en ? "on" : ""}`} onClick={() => { setCh(id); setEn(false); }}>
              <span className="chip-no">{CHAPTERS[id].no}</span>
              <span className="chip-name">
                {CHAPTERS[id].name}
                {rec.clearedChapters.includes(id) && <span className="chip-done">✓</span>}
              </span>
            </button>
          ))}
          <button className={`chapter-chip endless ${en ? "on" : ""}`} onClick={() => setEn(true)}>
            <span className="chip-no">無盡</span>
            <span className="chip-name">無盡模式</span>
          </button>
        </div>
        <div className={`chapter-card ${en ? "endless" : ch}`}>
          {en ? (
            <>
              <div className="chapter-no">無盡模式・地圖：{CHAPTERS[ch].name}</div>
              <div className="chapter-name">撐越久越好</div>
              <div className="chapter-goal">四章的魔物全部混在一起，每 2.5 分鐘來一隻首領，沒有終點。{rec.endlessBest > 0 ? `最久紀錄 ${formatTime(rec.endlessBest)}。` : ""}</div>
            </>
          ) : (
            <>
              <div className="chapter-no">{CHAPTERS[ch].no}</div>
              <div className="chapter-name">{CHAPTERS[ch].name}</div>
              <div className="chapter-desc">{CHAPTERS[ch].desc}</div>
              <div className="chapter-goal">{CHAPTERS[ch].goal}</div>
            </>
          )}
        </div>
        <div className="title-btns">
          <button className="btn primary big" onClick={() => onStart(pick, ch, en)}>
            以{HEROES[pick].name}出發
          </button>
          <button className="btn" onClick={() => setHelp(true)}>
            玩法說明
          </button>
        </div>
        <div className="title-menu">
          <button className="btn" onClick={() => setPanel("shop")}>
            📚 魔典書庫 <ShardBadge n={shards} />
          </button>
          <button className="btn" onClick={() => setPanel("ach")}>
            🏆 成就
          </button>
          <button className="btn" onClick={() => setPanel("codex")}>
            📖 圖鑑
          </button>
          <button className="btn" onClick={() => setPanel("settings")}>
            ⚙ 設定
          </button>
        </div>
        {rec.runs > 0 && (
          <div className="title-rec">
            最佳紀錄　{formatTime(rec.bestTime)}・擊倒 {rec.maxKills}・Lv {rec.maxLevel}・已過關 {rec.clearedChapters.length} 章
          </div>
        )}
        <div className="title-ver">版本 {VERSION}</div>
      </div>
      {help && <HelpModal onClose={() => setHelp(false)} />}
      {panel === "shop" && <ShopModal onClose={() => setPanel(null)} onChange={(p) => setShards(p.shards)} />}
      {panel === "ach" && <AchievementsModal onClose={() => setPanel(null)} />}
      {panel === "codex" && <CodexModal onClose={() => setPanel(null)} />}
      {panel === "settings" && <SettingsModal onClose={() => setPanel(null)} />}
    </div>
  );
}

import { useCallback, useEffect, useRef, useState } from "react";
import { Sim, type SimEvent, type UpgradeChoice } from "../game/core/sim";
import { CHAPTER_LENGTH } from "../game/data/enemies";
import type { GameView, HudSnapshot, Quality } from "../game/render/GameView";
import { finishRun, formatTime, loadProfile, loadRecords, loadSettings, recordRun, saveSettings, type Records } from "../game/save";
import { music } from "../audio/music";
import type { ChestReward } from "../game/core/sim";
import type { Sfx } from "../audio/sfx";
import { Joystick } from "./Joystick";
import { LevelUpModal } from "./LevelUpModal";
import { ResultModal, type RunResult } from "./ResultModal";
import { HelpModal } from "./HelpModal";
import { LAW_BY_ID, SPELL_BY_ID } from "../game/data/magic";
import type { HeroId } from "../game/data/heroes";
import { CHAPTERS, type ChapterId } from "../game/data/chapters";

interface Props {
  hero: HeroId;
  chapter: ChapterId;
  endless: boolean;
  sfx: Sfx;
  muted: boolean;
  onToggleMute: () => void;
  onExit: () => void;
}

const WEAPON_ICON: Record<string, { icon: string; name: string }> = {
  missile: { icon: "✦", name: "奧術飛彈" },
  aura: { icon: "◎", name: "守護光環" },
  blade: { icon: "🌀", name: "迴旋飛刃" },
  bomb: { icon: "💣", name: "符文爆彈" },
  bolt: { icon: "⚡", name: "天雷咒" },
  aura_shen: { icon: "◎", name: "煞氣護體" },
  sword: { icon: "🗡", name: "青霄劍陣" },
  formation: { icon: "☯", name: "逆轉五行陣" },
  shield: { icon: "🛡", name: "五蘊神光護罩" },
  talisman: { icon: "📜", name: "定神符" },
  slowfield: { icon: "⏳", name: "遲滯領域" },
  evo_missile: { icon: "🌌", name: "星河魔彈（進化）" },
  evo_sword: { icon: "⚔", name: "百八劍陣（進化）" },
  evo_blade: { icon: "☸", name: "九天輪刃（進化）" },
  evo_bolt: { icon: "🌩", name: "九霄神雷（進化）" },
  evo_aura: { icon: "🔆", name: "五蘊神光（進化）" },
};

export function GameScreen({ hero, chapter, endless, sfx, muted, onToggleMute, onExit }: Props) {
  const hostRef = useRef<HTMLDivElement>(null);
  const viewRef = useRef<GameView | null>(null);
  const [hud, setHud] = useState<HudSnapshot | null>(null);
  const [choices, setChoices] = useState<UpgradeChoice[] | null>(null);
  const [paused, setPaused] = useState(false);
  const [help, setHelp] = useState(false);
  const [banner, setBanner] = useState<{ text: string; sub: string; final: boolean } | null>(null);
  const [result, setResult] = useState<RunResult | null>(null);
  const [failed, setFailed] = useState<string | null>(null);
  const [loading, setLoading] = useState(true);
  const [fusion, setFusion] = useState<{ name: string; sub: string; n: number } | null>(null);
  const [flash, setFlash] = useState(0);
  const [chest, setChest] = useState<ChestReward[] | null>(null);
  const [notice, setNotice] = useState<{ text: string; n: number } | null>(null);
  const [quality, setQualityState] = useState<Quality>(() => loadSettings().quality);
  const [showFps, setShowFps] = useState(() => loadSettings().showFps);
  const onNotice = useCallback((text: string) => {
    setNotice((v) => ({ text, n: (v?.n ?? 0) + 1 }));
    window.setTimeout(() => setNotice((v) => (v && v.text === text ? null : v)), 4200);
  }, []);
  const changeQuality = (q: Quality) => {
    setQualityState(q);
    saveSettings({ ...loadSettings(), quality: q });
    viewRef.current?.setQuality(q);
  };
  const toggleFps = () => {
    const v = !showFps;
    setShowFps(v);
    saveSettings({ ...loadSettings(), showFps: v });
  };
  const touch = typeof window !== "undefined" && matchMedia("(pointer: coarse)").matches;
  const bestEndlessRef = useRef(loadRecords().endlessBest);

  const onEvent = useCallback((e: SimEvent) => {
    const view = viewRef.current;
    if (!view) return;
    const sim = view.sim;
    if (e.t === "fusion") {
      setFusion((f) => ({ name: e.name, sub: e.sub, n: (f?.n ?? 0) + 1 }));
      setFlash((n) => n + 1);
      window.setTimeout(() => setFusion((f) => (f && f.name === e.name ? null : f)), 2100);
      return;
    }
    if (e.t === "chest") {
      setChest([...sim.chestRewards]);
      return;
    }
    if (e.t === "revive") {
      setBanner({ text: "浴火重生", sub: "不死鳥之羽燒起來了：回復六成生命，身邊魔物被震開", final: false });
      window.setTimeout(() => setBanner(null), 2600);
      return;
    }
    if (e.t === "levelup") {
      if (sim.status === "levelup") setChoices([...sim.choices]);
    }
    else if (e.t === "boss") {
      setBanner({ text: e.final ? "章末魔王現身" : "首領來襲", sub: e.final ? `${e.name}：打倒牠就能過關！` : `${e.name}：看到地上的紅圈就快躲開，按衝刺可以穿過彈幕`, final: e.final });
      window.setTimeout(() => setBanner(null), 4200);
    } else if (e.t === "elite") {
      setBanner({ text: "精英魔物出現", sub: `${e.name}：打倒牠會掉一堆晶石，還能回一點血`, final: false });
      window.setTimeout(() => setBanner(null), 2600);
    } else if (e.t === "victory" || e.t === "gameover") {
      const cleared = e.t === "victory";
      const p = sim.player;
      const { records, newBest } = recordRun({ time: sim.time, kills: sim.stats.kills, level: p.level, cleared, bosses: sim.stats.bosses, chapter: sim.chapter, endless: sim.endless });
      const keys = Object.keys(p.levels);
      const meta = finishRun({
        hero: p.hero,
        chapter: sim.chapter,
        endless: sim.endless,
        cleared,
        time: sim.time,
        kills: sim.stats.kills,
        elites: sim.stats.elites,
        bosses: sim.stats.bosses,
        chests: sim.stats.chests,
        level: p.level,
        seen: [...sim.seen],
        fusions: [...sim.fusionsSeen],
        evolutions: keys.filter((k) => k.startsWith("evo_")),
        upgrades: keys,
        laws: p.laws,
      });
      window.setTimeout(
        () =>
          setResult({
            cleared,
            chapter: sim.chapter,
            endless: sim.endless,
            time: sim.time,
            kills: sim.stats.kills,
            level: p.level,
            damage: sim.stats.damage,
            bosses: sim.stats.bosses,
            records,
            newBest,
            shards: meta.shards,
            bonus: meta.bonus,
            totalShards: meta.profile.shards,
            unlocked: meta.unlocked.map((a) => `${a.icon} ${a.name}（+${a.reward}）`),
          }),
        cleared ? 1600 : 1800,
      );
    }
  }, []);

  // 建立 3D 畫面
  useEffect(() => {
    let disposed = false;
    let view: GameView | null = null;
    import("../game/render/GameView")
      .then(({ GameView }) => {
        if (disposed || !hostRef.current) return;
        try {
          view = new GameView(hostRef.current, new Sim(hero, Math.random, chapter, endless, loadProfile().shop, loadSettings().swordTier), { onHud: setHud, onEvent, onNotice }, sfx, loadSettings().quality);
          viewRef.current = view;
          exposeTest(view);
          setLoading(false);
        } catch (err) {
          console.error(err);
          setFailed("這台裝置開不了 3D 畫面（WebGL）。可以換一個瀏覽器，或在設定裡開啟硬體加速再試。");
        }
      })
      .catch(() => setFailed("遊戲檔案載入失敗，請重新整理頁面。"));
    return () => {
      disposed = true;
      view?.dispose();
      viewRef.current = null;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [onEvent, onNotice, sfx]);

  // 暫停狀態同步到畫面
  const overlay = paused || help || !!choices || !!result || !!chest;
  // 背景音樂：依地圖換曲；首領在場換首領戰；暫停時停
  useEffect(() => {
    music.setScene(endless ? "endless" : chapter);
  }, [chapter, endless]);
  const bossOn = !!hud?.boss;
  useEffect(() => {
    music.setBoss(bossOn);
  }, [bossOn]);
  useEffect(() => {
    music.setPaused(paused || help);
    return () => music.setPaused(false);
  }, [paused, help]);
  useEffect(() => {
    if (viewRef.current) viewRef.current.paused = paused || help || !!result;
  }, [paused, help, result]);

  // 鍵盤：P / Esc 暫停；切到別的分頁自動暫停
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      const k = e.key.toLowerCase();
      if ((k === "p" || k === "escape") && !choices && !result) {
        if (help) setHelp(false);
        else setPaused((v) => !v);
      }
    };
    const onVis = () => {
      if (document.hidden && !result) setPaused(true);
    };
    window.addEventListener("keydown", onKey);
    document.addEventListener("visibilitychange", onVis);
    return () => {
      window.removeEventListener("keydown", onKey);
      document.removeEventListener("visibilitychange", onVis);
    };
  }, [choices, result, help]);

  const choose = (id: UpgradeChoice["id"]) => {
    const sim = viewRef.current?.sim;
    if (!sim) return;
    sim.choose(id);
    setChoices(sim.status === "levelup" ? [...sim.choices] : null);
  };

  const cycleSwords = () => {
    const t = viewRef.current?.cycleSwordTier();
    if (t) saveSettings({ ...loadSettings(), swordTier: t });
  };
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key.toLowerCase() === "f" && !e.repeat) cycleSwords();
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, []);

  const restart = () => {
    const view = viewRef.current;
    if (!view) return;
    view.reset(new Sim(hero, Math.random, chapter, endless, loadProfile().shop, loadSettings().swordTier));
    setChest(null);
    setResult(null);
    setChoices(null);
    setPaused(false);
    setBanner(null);
  };

  const h = hud;
  const law = h ? LAW_BY_ID[h.law] : null;
  const lawClass = h?.activeLaw ? `law-${h.activeLaw.id}` : "";
  const timeLeft = h ? Math.max(0, CHAPTER_LENGTH - h.time) : CHAPTER_LENGTH;
  const bestEndless = bestEndlessRef.current;

  return (
    <div className={`stage ${lawClass}`}>
      <div ref={hostRef} className="stage-3d" />
      {touch && !overlay && <Joystick hostRef={hostRef} onMove={(x, y) => viewRef.current?.setStick(x, y)} />}

      {loading && !failed && <div className="center-note">前往{CHAPTERS[chapter].name}…</div>}
      {failed && (
        <div className="modal-back">
          <div className="modal">
            <h2>3D 畫面開不起來</h2>
            <p>{failed}</p>
            <button className="btn primary" onClick={onExit}>
              回標題
            </button>
          </div>
        </div>
      )}

      {h && (
        <>
          <div className="hud-xp">
            <div className="hud-xp-fill" style={{ width: `${Math.min(100, (h.xp / h.nextXp) * 100)}%` }} />
          </div>
          <div className="hud-top">
            <div className="hud-left">
              <div className="hud-lv">Lv {h.level}</div>
              <div className="hud-hp">
                <div className="hud-hp-fill" style={{ width: `${(h.hp / h.maxHp) * 100}%` }} />
                <span>
                  {Math.ceil(h.hp)} / {h.maxHp}
                </span>
              </div>
              <div className="hud-weapons">
                {h.weapons.map((w) => (
                  <div key={w.id} className={`hud-weapon ${w.id.startsWith("evo_") ? "evo" : ""}`} title={`${WEAPON_ICON[w.id]?.name} Lv ${w.level}`}>
                    <span>{WEAPON_ICON[w.id]?.icon}</span>
                    <small>{w.level}</small>
                  </div>
                ))}
              </div>
            </div>
            <div className="hud-center">
              <div className="hud-time">{formatTime(h.time)}</div>
              <div className="hud-sub">{endless ? `無盡模式・最佳 ${formatTime(Math.max(bestEndless, h.time))}` : timeLeft > 0 ? `魔王 ${formatTime(timeLeft)} 後現身` : "打倒章末魔王！"}</div>
            </div>
            <div className="hud-right">
              <div className="hud-kills">
                ☠ {h.kills}
                {showFps && <span className="hud-fps">{h.fps} fps・{h.quality === "high" ? "高" : h.quality === "medium" ? "中" : "低"}</span>}
              </div>
              <button className="icon-btn" onClick={onToggleMute} aria-label={muted ? "開啟音效" : "靜音"}>
                {muted ? "🔇" : "🔊"}
              </button>
              <button className="icon-btn" onClick={() => setPaused(true)} aria-label="暫停">
                ⏸
              </button>
            </div>
          </div>

          {h.boss && (
            <div className={`boss-bar ${h.boss.final ? "final" : ""}`}>
              <div className="boss-name">{h.boss.name}</div>
              <div className="boss-track">
                <div className="boss-fill" style={{ width: `${(h.boss.hp / h.boss.maxHp) * 100}%` }} />
              </div>
            </div>
          )}

          {(
            <div className="rotate-btns">
              <button className="icon-btn" onClick={() => viewRef.current?.rotate(Math.PI / 4)} aria-label="鏡頭左轉">
                ⟲
              </button>
              <button className="icon-btn" onClick={() => viewRef.current?.rotate(-Math.PI / 4)} aria-label="鏡頭右轉">
                ⟳
              </button>
            </div>
          )}

          {h.swords && (
            <button
              className="sword-tier"
              onPointerDown={(e) => {
                e.stopPropagation();
                cycleSwords();
              }}
              title="換飛劍把數（F）"
            >
              🗡 {h.swords.tier} 把<span className="sword-ready">待命 {h.swords.ready}</span>
              <span className="sword-cycle">⇄{!touch && <kbd>F</kbd>}</span>
            </button>
          )}
          <div className="spell-row">
            {h.spells.map((sp, i) => {
              const def = SPELL_BY_ID[sp.id];
              const comboReady = h.combo && h.combo.id !== sp.id && sp.cd <= 0;
              return (
                <button
                  key={sp.id}
                  className={`spell-btn ${sp.cd > 0 ? "cooling" : ""} ${comboReady ? "combo" : ""}`}
                  onPointerDown={(e) => {
                    e.stopPropagation();
                    viewRef.current?.castSlot(i);
                  }}
                  aria-label={def.name}
                  title={`${def.name}：${def.desc}`}
                >
                  <span className="spell-icon">{def.icon}</span>
                  {sp.cd > 0 && <span className="spell-cd" style={{ height: `${(sp.cd / sp.max) * 100}%` }} />}
                  {sp.cd > 0 && <span className="spell-num">{sp.cd.toFixed(sp.cd < 1 ? 1 : 0)}</span>}
                  {!touch && <kbd>{def.key}</kbd>}
                </button>
              );
            })}
          </div>
          {h.combo && (
            <div className="combo-bar">
              <span>
                {SPELL_BY_ID[h.combo.id].icon} 接另一招＝融合！
              </span>
              <div className="combo-track">
                <div className="combo-fill" style={{ width: `${(h.combo.left / h.combo.window) * 100}%` }} />
              </div>
            </div>
          )}

          {law && (
            <div className="law-box">
              <button
                className={`law-btn ${h.sand >= law.cost && !h.activeLaw ? "ready" : ""} ${h.activeLaw ? "active" : ""}`}
                style={{ ["--law" as string]: law.color }}
                onPointerDown={(e) => {
                  e.stopPropagation();
                  viewRef.current?.castLaw();
                }}
                aria-label={`時間法則：${law.name}`}
                title={`時間法則・${law.name}：${law.desc}（需要 ${law.cost} 時之砂）`}
              >
                <svg viewBox="0 0 40 40">
                  <circle cx="20" cy="20" r="18" className="law-ring-bg" />
                  <circle cx="20" cy="20" r="18" className="law-ring" style={{ strokeDashoffset: `${113 - Math.min(1, h.sand / 100) * 113}` }} />
                  <line x1="20" y1="2" x2="20" y2="6" className="law-cost" transform={`rotate(${(law.cost / 100) * 360} 20 20)`} />
                </svg>
                <span className="law-icon">{h.activeLaw ? LAW_BY_ID[h.activeLaw.id].icon : law.icon}</span>
                <span className="law-name">{h.activeLaw ? `${h.activeLaw.left.toFixed(1)}s` : law.name}</span>
                {!touch && <kbd>T</kbd>}
              </button>
              {h.laws.length > 1 && (
                <button
                  className="law-cycle"
                  onPointerDown={(e) => {
                    e.stopPropagation();
                    viewRef.current?.cycleLaw();
                  }}
                  aria-label="換時間法則"
                  title="換時間法則（R）"
                >
                  ⇄
                </button>
              )}
              <div className="sand-text">⌛ {Math.floor(h.sand)}</div>
            </div>
          )}

          <button
            className={`dash-btn ${h.dashCd > 0 ? "cooling" : ""}`}
            onPointerDown={(e) => {
              e.stopPropagation();
              viewRef.current?.dash();
            }}
            aria-label="衝刺"
          >
            <svg viewBox="0 0 40 40">
              <circle cx="20" cy="20" r="18" className="dash-ring-bg" />
              <circle cx="20" cy="20" r="18" className="dash-ring" style={{ strokeDashoffset: `${(h.dashCd / h.dashMax) * 113}` }} />
            </svg>
            <span>衝刺</span>
            {!touch && <kbd>空白鍵</kbd>}
          </button>

          {!touch && <div className="key-hint">WASD 移動・左鍵 射飛劍（F 換把數）・空白鍵 衝刺・1／2／3 招式・T 時間法則（R 換）・Q／E 或右鍵拖曳 轉鏡頭・P 暫停</div>}
        </>
      )}

      {flash > 0 && <div key={flash} className="screen-flash" />}
      {fusion && (
        <div key={fusion.n} className="fusion-banner">
          <div className="fusion-kicker">融合連招</div>
          <div className="fusion-name">{fusion.name}</div>
          <div className="fusion-sub">{fusion.sub}</div>
        </div>
      )}
      {notice && (
        <div key={notice.n} className="notice-toast">
          {notice.text}
        </div>
      )}
      {banner && (
        <div className={`banner ${banner.final ? "final" : ""}`}>
          <div className="banner-title">⚠ {banner.text}</div>
          <div className="banner-sub">{banner.sub}</div>
        </div>
      )}

      {choices && h && !chest && (
        <LevelUpModal
          level={h.level}
          choices={choices}
          onChoose={choose}
          rerolls={viewRef.current?.sim.rerolls ?? 0}
          onReroll={() => {
            const sim = viewRef.current?.sim;
            if (sim?.reroll()) setChoices([...sim.choices]);
          }}
        />
      )}
      {chest && (
        <div className="modal-back">
          <div className="modal chest-modal">
            <h2>🎁 寶箱打開了！</h2>
            <div className="chest-list">
              {chest.map((r, i) => (
                <div key={i} className={`chest-item ${r.evolve ? "evo" : ""}`}>
                  <div className="chest-icon">{r.icon}</div>
                  <div>
                    <b>{r.name}</b>
                    <div className="muted small">{r.desc}</div>
                  </div>
                </div>
              ))}
            </div>
            <button
              className="btn primary"
              onClick={() => {
                const sim = viewRef.current?.sim;
                setChest(null);
                if (!sim) return;
                sim.closeChest();
                setChoices(sim.status === "levelup" ? [...sim.choices] : null);
              }}
            >
              繼續戰鬥
            </button>
          </div>
        </div>
      )}

      {paused && !help && !result && (
        <div className="modal-back">
          <div className="modal">
            <h2>暫停</h2>
            <p className="muted">{endless ? "無盡模式" : CHAPTERS[chapter].no}・{CHAPTERS[chapter].name}　{h ? formatTime(h.time) : ""}</p>
            <div className="modal-col">
              <button className="btn primary" onClick={() => setPaused(false)}>
                繼續
              </button>
              <button className="btn" onClick={() => setHelp(true)}>
                玩法說明
              </button>
              <button className="btn" onClick={restart}>
                重新開始
              </button>
              <button className="btn ghost" onClick={onExit}>
                回標題
              </button>
            </div>
            <div className="pause-set">
              <span>畫質</span>
              <div className="chips">
                {(["auto", "high", "medium", "low"] as Quality[]).map((q) => (
                  <button key={q} className={`chip ${quality === q ? "on" : ""}`} onClick={() => changeQuality(q)}>
                    {q === "auto" ? "自動" : q === "high" ? "高" : q === "medium" ? "中" : "低"}
                  </button>
                ))}
              </div>
            </div>
            <div className="pause-set">
              <span>顯示每秒格數</span>
              <button className={`toggle ${showFps ? "on" : ""}`} onClick={toggleFps}>
                {showFps ? "開" : "關"}
              </button>
            </div>
          </div>
        </div>
      )}
      {help && <HelpModal onClose={() => setHelp(false)} />}
      {result && <ResultModal result={result} onRetry={restart} onExit={onExit} />}
    </div>
  );
}

function exposeTest(view: GameView): void {
  if (import.meta.env.VITE_TEST !== "1") return;
  (window as unknown as { __view: GameView }).__view = view;
}

export type { Records };

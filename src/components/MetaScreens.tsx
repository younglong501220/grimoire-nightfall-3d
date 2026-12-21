// 標題畫面的四個面板：魔典書庫（商店）、成就、圖鑑、設定（音樂）。
import { useState } from "react";
import { ACHIEVEMENTS, SHOP, type ShopId } from "../game/data/meta";
import { buyShop, loadProfile, loadSettings, saveSettings, type Profile } from "../game/save";
import { ENEMIES, type EnemyKind } from "../game/data/enemies";
import { MONSTER_INFO } from "../game/data/codex";
import { UPGRADES } from "../game/data/upgrades";
import { FUSIONS, SPELLS, TIME_LAWS } from "../game/data/magic";
import { TRACKS, music, type MusicMode } from "../audio/music";

function Shell({ title, sub, onClose, children, wide }: { title: string; sub?: React.ReactNode; onClose: () => void; children: React.ReactNode; wide?: boolean }) {
  return (
    <div className="modal-back" onClick={onClose}>
      <div className={`modal meta ${wide ? "wide" : ""}`} onClick={(e) => e.stopPropagation()}>
        <h2>{title}</h2>
        {sub && <div className="meta-sub">{sub}</div>}
        <div className="meta-body">{children}</div>
        <button className="btn primary" onClick={onClose}>
          關閉
        </button>
      </div>
    </div>
  );
}

export function ShardBadge({ n }: { n: number }) {
  return <span className="shard-badge">💎 {n.toLocaleString()}</span>;
}

/** 魔典書庫：用魔晶買永久強化 */
export function ShopModal({ onClose, onChange }: { onClose: () => void; onChange: (p: Profile) => void }) {
  const [p, setP] = useState(loadProfile);
  const buy = (id: ShopId) => {
    const np = buyShop(id);
    if (np) {
      setP(np);
      onChange(np);
    }
  };
  return (
    <Shell title="魔典書庫" sub={<>每一場結束都會拿到魔晶，可以在這裡買永久強化。<ShardBadge n={p.shards} /></>} onClose={onClose} wide>
      <div className="shop-grid">
        {SHOP.map((it) => {
          const lv = p.shop[it.id] ?? 0;
          const max = lv >= it.maxLevel;
          const cost = max ? 0 : it.cost(lv);
          return (
            <div key={it.id} className={`shop-item ${max ? "max" : ""}`}>
              <div className="shop-icon">{it.icon}</div>
              <div className="shop-info">
                <div className="shop-name">
                  {it.name}
                  <span className="shop-lv">
                    {lv}/{it.maxLevel}
                  </span>
                </div>
                <div className="shop-desc">{lv > 0 ? `現在：${it.desc(lv)}` : "還沒買"}</div>
                {!max && <div className="shop-next">下一級：{it.desc(lv + 1)}</div>}
              </div>
              <button className="btn shop-buy" disabled={max || p.shards < cost} onClick={() => buy(it.id)}>
                {max ? "已滿級" : `💎 ${cost}`}
              </button>
            </div>
          );
        })}
      </div>
    </Shell>
  );
}

export function AchievementsModal({ onClose }: { onClose: () => void }) {
  const p = loadProfile();
  const done = ACHIEVEMENTS.filter((a) => p.achieved.includes(a.id)).length;
  return (
    <Shell title="成就" sub={`已完成 ${done} / ${ACHIEVEMENTS.length}，每個成就完成時會送魔晶`} onClose={onClose} wide>
      <div className="ach-list">
        {ACHIEVEMENTS.map((a) => {
          const ok = p.achieved.includes(a.id);
          const pr = a.progress?.(p.life);
          return (
            <div key={a.id} className={`ach ${ok ? "done" : ""}`}>
              <div className="ach-icon">{ok ? a.icon : "🔒"}</div>
              <div className="ach-info">
                <div className="ach-name">{a.name}</div>
                <div className="ach-desc">{a.desc}</div>
                {!ok && pr && (
                  <div className="ach-bar">
                    <div style={{ width: `${Math.min(100, (pr[0] / pr[1]) * 100)}%` }} />
                    <span>
                      {Math.min(pr[0], pr[1]).toLocaleString()} / {pr[1].toLocaleString()}
                    </span>
                  </div>
                )}
              </div>
              <div className="ach-reward">{ok ? "✓" : `💎 ${a.reward}`}</div>
            </div>
          );
        })}
      </div>
    </Shell>
  );
}

type CodexTab = "monsters" | "weapons" | "skills" | "laws";
const MONSTER_ORDER: EnemyKind[] = ["skeleton", "wraith", "ghoul", "lord", "fox", "golem", "raven", "wolf", "scorpion", "charger", "bloodwing", "horned"];

export function CodexModal({ onClose }: { onClose: () => void }) {
  const p = loadProfile();
  const [tab, setTab] = useState<CodexTab>("monsters");
  const weapons = UPGRADES.filter((u) => ["blade", "bomb", "bolt", "missile", "sword", "formation", "shield", "talisman", "slowfield", "aura"].includes(u.id) || u.evolve);
  return (
    <Shell
      title="圖鑑"
      sub={
        <div className="codex-tabs">
          {(
            [
              ["monsters", "魔物"],
              ["weapons", "武器"],
              ["skills", "招式與融合"],
              ["laws", "時間法則"],
            ] as [CodexTab, string][]
          ).map(([id, name]) => (
            <button key={id} className={`codex-tab ${tab === id ? "on" : ""}`} onClick={() => setTab(id)}>
              {name}
            </button>
          ))}
        </div>
      }
      onClose={onClose}
      wide
    >
      <div className="codex-list">
        {tab === "weapons" && <div className="codex-howto">怎麼用：武器都是自動攻擊，不用按鍵。升級時選到就學會，再選同一張會變強。只有青霄劍陣可以自己瞄準：電腦按滑鼠左鍵（按住連射），手機輕點畫面右半邊，F 鍵或右下的飛劍鈕換把數。</div>}
        {tab === "skills" && <div className="codex-howto">怎麼用：每位主角有三招。電腦按 1、2、3（或 J、K、L），手機按右下的三個招式鈕，會自動瞄準。放完一招，畫面下方出現「接另一招＝融合」時，馬上放另一招就觸發融合。</div>}
        {tab === "laws" && <div className="codex-howto">怎麼用：開場就會緩時，其他四種升級時學。時之砂（打魔物累積）夠了，電腦按 T，手機按右下的時鐘鈕施放。學會兩種以上時，按 R（或 Tab）、手機按時鐘旁的 ⇄ 切換要放哪一種。</div>}
        {tab === "monsters" &&
          MONSTER_ORDER.map((k) => {
            const seen = p.life.seen.includes(k);
            const d = ENEMIES[k];
            return (
              <div key={k} className={`codex-item ${seen ? "" : "locked"}`}>
                <div className="codex-swatch" style={{ background: seen ? `#${d.color.toString(16).padStart(6, "0")}` : "#333" }} />
                <div>
                  <div className="codex-name">{seen ? d.name : "？？？"}</div>
                  <div className="codex-desc">{seen ? MONSTER_INFO[k].desc : `還沒遇過。出沒地點：${MONSTER_INFO[k].where}`}</div>
                  {seen && <div className="codex-meta">出沒：{MONSTER_INFO[k].where}・生命 {d.hp}・接觸傷害 {d.damage}/秒</div>}
                </div>
              </div>
            );
          })}
        {tab === "weapons" &&
          weapons.map((u) => {
            const locked = !!u.evolve && !p.life.evolutions.includes(u.id);
            return (
              <div key={u.id} className={`codex-item ${locked ? "locked" : ""} ${u.evolve ? "evo" : ""}`}>
                <div className="codex-icon">{locked ? "🔒" : u.icon}</div>
                <div>
                  <div className="codex-name">{locked ? "？？？（進化）" : u.name}</div>
                  <div className="codex-desc">{u.desc}</div>
                </div>
              </div>
            );
          })}
        {tab === "skills" && (
          <>
            {SPELLS.map((s) => (
              <div key={s.id} className="codex-item">
                <div className="codex-icon">{s.icon}</div>
                <div>
                  <div className="codex-name">
                    {s.name}
                    <span className="codex-tag">{["fire", "chain", "meteor"].includes(s.id) ? "艾璃" : "沈青川"}</span>
                  </div>
                  <div className="codex-desc">{s.desc}</div>
                </div>
              </div>
            ))}
            {Object.entries(FUSIONS).map(([k, f]) => {
              const seen = p.life.fusions.includes(k);
              return (
                <div key={k} className={`codex-item fusion ${seen ? "" : "locked"}`}>
                  <div className="codex-icon">{seen ? "💫" : "🔒"}</div>
                  <div>
                    <div className="codex-name">{seen ? f.name : "？？？（融合）"}</div>
                    <div className="codex-desc">{seen ? f.sub : "放完一招後，在時限內接另一招就能發現。"}</div>
                  </div>
                </div>
              );
            })}
          </>
        )}
        {tab === "laws" &&
          TIME_LAWS.map((l) => (
            <div key={l.id} className="codex-item">
              <div className="codex-icon">{l.icon}</div>
              <div>
                <div className="codex-name">
                  {l.name}
                  <span className="codex-tag">時之砂 {l.cost}</span>
                </div>
                <div className="codex-desc">{l.desc}</div>
              </div>
            </div>
          ))}
      </div>
    </Shell>
  );
}

/** 設定：音樂開關、音量、選曲 */
export function SettingsModal({ onClose }: { onClose: () => void }) {
  const [s, setS] = useState(loadSettings);
  const update = (patch: Partial<typeof s>) => {
    const ns = { ...s, ...patch };
    setS(ns);
    saveSettings(ns);
    music.configure({ muted: ns.musicMuted, volume: ns.musicVolume, mode: ns.musicMode as MusicMode });
  };
  const saveOnly = (patch: Partial<typeof s>) => {
    const ns = { ...s, ...patch };
    setS(ns);
    saveSettings(ns);
  };
  return (
    <Shell title="設定" onClose={onClose}>
      <div className="set-row">
        <span>背景音樂</span>
        <button className={`toggle ${s.musicMuted ? "" : "on"}`} onClick={() => update({ musicMuted: !s.musicMuted })}>
          {s.musicMuted ? "關" : "開"}
        </button>
      </div>
      <div className="set-row">
        <span>音樂音量</span>
        <input type="range" min={0} max={100} value={Math.round(s.musicVolume * 100)} onChange={(e) => update({ musicVolume: Number(e.target.value) / 100 })} />
      </div>
      <div className="set-row col">
        <span>播放哪一首</span>
        <select value={s.musicMode} onChange={(e) => update({ musicMode: e.target.value })}>
          <option value="auto">自動（依地圖換曲，首領出現換首領戰）</option>
          {TRACKS.map((t) => (
            <option key={t.id} value={t.id}>
              固定：{t.name}（{t.title}）
            </option>
          ))}
        </select>
      </div>
      <div className="set-row">
        <span>音效</span>
        <span className="muted small">遊戲中右上角的喇叭可以開關</span>
      </div>
      <div className="set-row col">
        <span>畫質</span>
        <select value={s.quality} onChange={(e) => saveOnly({ quality: e.target.value as typeof s.quality })}>
          <option value="auto">自動（太卡會自動降低）</option>
          <option value="high">高（陰影、特效全開）</option>
          <option value="medium">中（解析度稍降，特效減少）</option>
          <option value="low">低（關陰影，最省電）</option>
        </select>
        <span className="muted small">遊戲中按暫停也可以改</span>
      </div>
      <div className="set-row">
        <span>顯示每秒格數</span>
        <button className={`toggle ${s.showFps ? "on" : ""}`} onClick={() => saveOnly({ showFps: !s.showFps })}>
          {s.showFps ? "開" : "關"}
        </button>
      </div>
    </Shell>
  );
}

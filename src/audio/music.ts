// 背景音樂：使用者提供的 7 首曲子。自動模式依畫面換曲（標題、四章、無盡、首領戰），也可以固定一首或關掉。
import type { ChapterId } from "../game/data/chapters";

export type TrackId = "theme" | "ch1" | "ch2" | "ch3" | "ch4" | "endless" | "boss";
export type MusicMode = "auto" | "off" | TrackId;
export type MusicScene = "title" | ChapterId | "endless";

export interface TrackInfo {
  id: TrackId;
  name: string;
  title: string;
  file: string;
}

export const TRACKS: TrackInfo[] = [
  { id: "theme", name: "主題曲", title: "Beneath the Shattered Gate", file: "theme.mp3" },
  { id: "ch1", name: "第一章・月蝕墓園", title: "Beneath the Gnarled Root", file: "ch1-graveyard.mp3" },
  { id: "ch2", name: "第二章・暗影森林", title: "Monolith of Frost", file: "ch2-forest.mp3" },
  { id: "ch3", name: "第三章・虛空冰原", title: "The Final Breach", file: "ch3-tundra.mp3" },
  { id: "ch4", name: "第四章・煉獄深淵", title: "Beneath the Sunken Spire", file: "ch4-inferno.mp3" },
  { id: "endless", name: "無盡模式", title: "The Clock Strikes None", file: "endless.mp3" },
  { id: "boss", name: "首領戰", title: "The Iron Dirge", file: "boss.mp3" },
];

const SCENE_TRACK: Record<MusicScene, TrackId> = { title: "theme", graveyard: "ch1", forest: "ch2", tundra: "ch3", inferno: "ch4", endless: "endless" };

class MusicPlayer {
  private el: HTMLAudioElement | null = null;
  private current: TrackId | null = null;
  private mode: MusicMode = "auto";
  private scene: MusicScene = "title";
  private boss = false;
  private muted = false;
  private volume = 0.55;
  private unlocked = false;
  private paused = false;
  private fadeTimer = 0;

  private audio(): HTMLAudioElement | null {
    if (typeof document === "undefined") return null;
    if (!this.el) {
      const el = document.createElement("audio");
      el.loop = true;
      el.preload = "auto";
      el.setAttribute("playsinline", "");
      el.style.display = "none";
      document.body.appendChild(el);
      this.el = el;
    }
    return this.el;
  }

  /** 現在應該播哪一首（null 表示不播） */
  wanted(): TrackId | null {
    if (this.mode === "off") return null;
    if (this.mode !== "auto") return this.mode;
    if (this.boss && this.scene !== "title") return "boss";
    return SCENE_TRACK[this.scene];
  }

  get playingId(): TrackId | null {
    return this.current;
  }

  configure(opts: { mode?: MusicMode; volume?: number; muted?: boolean }): void {
    if (opts.mode !== undefined) this.mode = opts.mode;
    if (opts.volume !== undefined) this.volume = Math.max(0, Math.min(1, opts.volume));
    if (opts.muted !== undefined) this.muted = opts.muted;
    this.apply();
  }

  setScene(scene: MusicScene): void {
    if (scene === this.scene) return;
    this.scene = scene;
    this.boss = false;
    this.apply();
  }

  /** 首領出現時換成首領戰曲，打倒後換回來 */
  setBoss(on: boolean): void {
    if (on === this.boss) return;
    this.boss = on;
    this.apply();
  }

  /** 遊戲暫停時音樂也停 */
  setPaused(p: boolean): void {
    if (p === this.paused) return;
    this.paused = p;
    if (p) this.el?.pause();
    else this.apply();
  }

  /** 瀏覽器要等使用者點過畫面才能放音樂 */
  unlock(): void {
    if (this.unlocked) return;
    this.unlocked = true;
    this.apply();
  }

  private apply(): void {
    const el = this.audio();
    if (!el) return;
    el.muted = this.muted;
    const want = this.wanted();
    if (!want || this.volume <= 0) {
      el.pause();
      if (!want) this.current = null;
      return;
    }
    if (want !== this.current) {
      const info = TRACKS.find((t) => t.id === want)!;
      this.current = want;
      el.src = `${import.meta.env.BASE_URL}music/${info.file}`;
      el.currentTime = 0;
      el.pause();
    }
    if (!this.unlocked || this.muted || this.paused) {
      if (this.muted) el.pause();
      return;
    }
    if (el.paused) {
      el.volume = 0;
      el.play()
        .then(() => this.fadeIn())
        .catch(() => {
          // 還不能播（沒點過畫面），下次點擊再試
          this.unlocked = false;
        });
    } else el.volume = this.volume;
  }

  private fadeIn(): void {
    const el = this.el;
    if (!el) return;
    window.clearInterval(this.fadeTimer);
    const target = this.volume;
    let v = 0;
    this.fadeTimer = window.setInterval(() => {
      v = Math.min(target, v + target / 14);
      el.volume = v;
      if (v >= target) window.clearInterval(this.fadeTimer);
    }, 50);
  }
}

export const music = new MusicPlayer();

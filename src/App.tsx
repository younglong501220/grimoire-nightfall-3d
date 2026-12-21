import { useEffect, useMemo, useState } from "react";
import { music, type MusicMode } from "./audio/music";
import type { HeroId } from "./game/data/heroes";
import type { ChapterId } from "./game/data/chapters";
import { Sfx } from "./audio/sfx";
import { loadSettings, saveSettings } from "./game/save";
import { GameScreen } from "./components/GameScreen";
import { TitleScreen } from "./components/TitleScreen";

export default function App() {
  const sfx = useMemo(() => new Sfx(), []);
  const [screen, setScreen] = useState<"title" | "game">("title");
  const [hero, setHero] = useState<HeroId>(() => loadSettings().hero);
  const [chapter, setChapter] = useState<ChapterId>(() => loadSettings().chapter);
  const [endless, setEndless] = useState(() => loadSettings().endless);
  const [muted, setMuted] = useState(() => {
    const m = loadSettings().muted;
    sfx.setMuted(m);
    return m;
  });

  // 背景音樂：套用設定；第一次點畫面才能開始播
  useEffect(() => {
    const st = loadSettings();
    music.configure({ muted: st.musicMuted, volume: st.musicVolume, mode: st.musicMode as MusicMode });
    const unlock = () => music.unlock();
    window.addEventListener("pointerdown", unlock);
    window.addEventListener("keydown", unlock);
    return () => {
      window.removeEventListener("pointerdown", unlock);
      window.removeEventListener("keydown", unlock);
    };
  }, []);
  useEffect(() => {
    if (screen === "title") music.setScene("title");
  }, [screen]);

  const toggleMute = () => {
    const m = !muted;
    setMuted(m);
    sfx.setMuted(m);
    saveSettings({ ...loadSettings(), muted: m });
  };

  return screen === "title" ? (
    <TitleScreen
      hero={hero}
      chapter={chapter}
      endless={endless}
      onStart={(h, c, en) => {
        sfx.unlock();
        music.unlock();
        setHero(h);
        setChapter(c);
        setEndless(en);
        saveSettings({ ...loadSettings(), hero: h, chapter: c, endless: en });
        setScreen("game");
      }}
    />
  ) : (
    <GameScreen hero={hero} chapter={chapter} endless={endless} sfx={sfx} muted={muted} onToggleMute={toggleMute} onExit={() => setScreen("title")} />
  );
}

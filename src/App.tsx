import { useMemo, useState } from "react";
import { Sfx } from "./audio/sfx";
import { loadSettings, saveSettings } from "./game/save";
import { GameScreen } from "./components/GameScreen";
import { TitleScreen } from "./components/TitleScreen";

export default function App() {
  const sfx = useMemo(() => new Sfx(), []);
  const [screen, setScreen] = useState<"title" | "game">("title");
  const [muted, setMuted] = useState(() => {
    const m = loadSettings().muted;
    sfx.setMuted(m);
    return m;
  });

  const toggleMute = () => {
    const m = !muted;
    setMuted(m);
    sfx.setMuted(m);
    saveSettings({ ...loadSettings(), muted: m });
  };

  return screen === "title" ? (
    <TitleScreen
      onStart={() => {
        sfx.unlock();
        setScreen("game");
      }}
    />
  ) : (
    <GameScreen sfx={sfx} muted={muted} onToggleMute={toggleMute} onExit={() => setScreen("title")} />
  );
}

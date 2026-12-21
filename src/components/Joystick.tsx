import { useEffect, useRef, useState, type RefObject } from "react";

// 觸控搖桿：手指按在畫面任何地方就出現，拖曳的方向就是移動方向。
export function Joystick({ hostRef, onMove }: { hostRef: RefObject<HTMLDivElement | null>; onMove: (x: number, y: number) => void }) {
  const [pos, setPos] = useState<{ bx: number; by: number; kx: number; ky: number } | null>(null);
  const idRef = useRef<number | null>(null);
  const moveRef = useRef(onMove);
  moveRef.current = onMove;
  const R = 56;

  useEffect(() => {
    const host = hostRef.current;
    if (!host) return;
    const down = (e: PointerEvent) => {
      if (e.pointerType === "mouse" || idRef.current !== null) return;
      // 左半邊是搖桿，右半邊拖曳轉鏡頭
      const r = host.getBoundingClientRect();
      if (e.clientX - r.left >= r.width * 0.5) return;
      idRef.current = e.pointerId;
      setPos({ bx: e.clientX, by: e.clientY, kx: e.clientX, ky: e.clientY });
      e.preventDefault();
    };
    const move = (e: PointerEvent) => {
      if (e.pointerId !== idRef.current) return;
      setPos((p) => {
        if (!p) return p;
        let dx = e.clientX - p.bx;
        let dy = e.clientY - p.by;
        const d = Math.hypot(dx, dy);
        if (d > R) {
          dx = (dx / d) * R;
          dy = (dy / d) * R;
        }
        if (d < 6) moveRef.current(0, 0);
        else moveRef.current(dx / R, -dy / R);
        return { ...p, kx: p.bx + dx, ky: p.by + dy };
      });
    };
    const up = (e: PointerEvent) => {
      if (e.pointerId !== idRef.current) return;
      idRef.current = null;
      setPos(null);
      moveRef.current(0, 0);
    };
    host.addEventListener("pointerdown", down);
    window.addEventListener("pointermove", move);
    window.addEventListener("pointerup", up);
    window.addEventListener("pointercancel", up);
    return () => {
      host.removeEventListener("pointerdown", down);
      window.removeEventListener("pointermove", move);
      window.removeEventListener("pointerup", up);
      window.removeEventListener("pointercancel", up);
      moveRef.current(0, 0);
    };
  }, [hostRef]);

  if (!pos) return <div className="stick-hint">{"左半邊拖曳＝移動\n右半邊輕點＝射飛劍、拖曳＝轉鏡頭"}</div>;
  return (
    <div className="stick" style={{ left: pos.bx - R, top: pos.by - R, width: R * 2, height: R * 2 }}>
      <div className="stick-knob" style={{ left: pos.kx - pos.bx + R - 24, top: pos.ky - pos.by + R - 24 }} />
    </div>
  );
}

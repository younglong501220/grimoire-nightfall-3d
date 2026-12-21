// 用電腦模擬玩一場，看難度與數值是否合理：npx tsx scripts/sim.ts
import { Sim } from "../src/game/core/sim";

function run(seed: number) {
  let s = seed;
  const rng = () => ((s = (s * 1664525 + 1013904223) >>> 0) / 4294967296);
  const sim = new Sim((process.env.HERO as "eri" | "shen") || "eri", rng, (process.env.CHAPTER as "graveyard") || "graveyard", process.env.ENDLESS === "1", {}, (Number(process.env.TIER) || 36) as 36);
  const dt = 1 / 30;
  let t = 0;
  while (t < 900 && (sim.status === "running" || sim.status === "levelup" || sim.status === "chest")) {
    if (sim.status === "chest") {
      sim.closeChest();
      continue;
    }
    if (sim.status === "levelup") {
      const c = sim.choices;
      sim.choose(c[Math.floor(rng() * c.length)].id);
      continue;
    }
    // 簡單的走位：遠離附近魔物的加權方向，再加一點繞圈
    const p = sim.player;
    let ax = Math.cos(t * 0.3) * 0.6, az = Math.sin(t * 0.3) * 0.6;
    for (const e of sim.enemies) {
      const dx = p.x - e.x, dz = p.z - e.z;
      const d2 = dx * dx + dz * dz;
      if (d2 < 36) { ax += dx / d2 * 3; az += dz / d2 * 3; }
    }
    for (const b of sim.bullets) {
      const dx = p.x - b.x, dz = p.z - b.z;
      const d2 = dx * dx + dz * dz;
      if (d2 < 9) { ax += dx / d2 * 4; az += dz / d2 * 4; }
    }
    // 靠近邊界就往中間走
    ax -= p.x / 70 * 1.5; az -= p.z / 70 * 1.5;
    const l = Math.hypot(ax, az) || 1;
    sim.inputX = ax / l; sim.inputZ = az / l;
    if (sim.bullets.length > 0 && p.dashCd === 0 && rng() < 0.05) sim.dash();
    if (process.env.SPELLS !== "0") {
      // 依序放法術（會觸發融合），時之砂夠就放時間法則
      const skills = p.hero === "shen" ? (["ghost", "press", "quake"] as const) : (["fire", "chain", "meteor"] as const);
      for (const id of skills) if (p.spellCd[id] === 0 && rng() < 0.3) { sim.castSpell(id); break; }
      if (p.hp < p.stats.maxHp * 0.35 && p.laws.includes("rewind")) sim.castLaw("rewind");
      else if (p.sand >= 100) sim.castLaw();
    }
    sim.update(dt);
    sim.events.length = 0;
    t += dt;
  }
  return { status: sim.status, time: Math.round(sim.time), level: sim.player.level, kills: sim.stats.kills, bosses: sim.stats.bosses, maxEnemies: sim.enemies.length, laws: sim.player.laws.join(','), evo: Object.keys(sim.player.levels).filter(k => k.startsWith('evo')).join(',') };
}
for (const seed of [1, 2, 3, 4, 5]) console.log(run(seed));

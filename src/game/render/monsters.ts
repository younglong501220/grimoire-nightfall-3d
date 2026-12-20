// 小怪用程式捏的低多邊形模型，同種魔物用 InstancedMesh 一次畫完（上百隻手機也跑得動）。
import * as THREE from "three";
import type { EnemyKind } from "../data/enemies";
import { ball, box, build, cyl } from "./geo";

const BONE = 0xd9d1bd;
const BONE_D = 0xa89f8a;

/** 骷髏魔兵：高約 1.3 公尺 */
function skeletonGeo(): THREE.BufferGeometry {
  return build([
    { geo: box(0.36, 0.32, 0.34), color: BONE, pos: [0, 1.12, 0] },
    { geo: box(0.3, 0.12, 0.26), color: BONE_D, pos: [0, 0.92, 0.02] },
    { geo: box(0.1, 0.09, 0.03), color: 0x1a1020, pos: [-0.09, 1.13, 0.17] },
    { geo: box(0.1, 0.09, 0.03), color: 0x1a1020, pos: [0.09, 1.13, 0.17] },
    { geo: box(0.06, 0.42, 0.06), color: BONE_D, pos: [0, 0.68, 0] },
    { geo: box(0.4, 0.05, 0.22), color: BONE, pos: [0, 0.8, 0] },
    { geo: box(0.36, 0.05, 0.2), color: BONE, pos: [0, 0.7, 0] },
    { geo: box(0.3, 0.05, 0.18), color: BONE, pos: [0, 0.6, 0] },
    { geo: box(0.3, 0.1, 0.16), color: BONE_D, pos: [0, 0.45, 0] },
    { geo: box(0.07, 0.45, 0.07), color: BONE, pos: [-0.1, 0.2, 0] },
    { geo: box(0.07, 0.45, 0.07), color: BONE, pos: [0.1, 0.2, 0] },
    { geo: box(0.06, 0.5, 0.06), color: BONE, pos: [-0.26, 0.6, 0.12], rot: [-0.9, 0, 0.15] },
    { geo: box(0.06, 0.5, 0.06), color: BONE, pos: [0.26, 0.6, 0.12], rot: [-0.9, 0, -0.15] },
    // 生鏽短劍
    { geo: box(0.05, 0.05, 0.55), color: 0x7d6f62, pos: [0.3, 0.5, 0.42] },
    { geo: box(0.16, 0.04, 0.04), color: 0x4a3c30, pos: [0.3, 0.5, 0.18] },
  ]);
}

/** 狂暴幽魂：漂浮的紅色怨靈 */
function wraithGeo(): THREE.BufferGeometry {
  return build([
    { geo: cyl(0.2, 0.42, 0.95, 9), color: 0xff4d7a, pos: [0, 0.75, 0] },
    { geo: cyl(0.42, 0.05, 0.3, 9), color: 0xc22850, pos: [0, 0.14, 0] },
    { geo: ball(0.24, 10, 8), color: 0xff7a9a, pos: [0, 1.35, 0] },
    { geo: cyl(0.04, 0.12, 0.55, 6), color: 0xff4d7a, pos: [-0.32, 0.95, 0.15], rot: [-1.0, 0, 0.5] },
    { geo: cyl(0.04, 0.12, 0.55, 6), color: 0xff4d7a, pos: [0.32, 0.95, 0.15], rot: [-1.0, 0, -0.5] },
    { geo: box(0.08, 0.05, 0.03), color: 0xfff1a8, pos: [-0.08, 1.38, 0.22] },
    { geo: box(0.08, 0.05, 0.03), color: 0xfff1a8, pos: [0.08, 1.38, 0.22] },
  ]);
}

/** 腐化憎惡：駝背的大塊頭 */
function ghoulGeo(): THREE.BufferGeometry {
  const g = 0x5fae78;
  const d = 0x3e7a52;
  return build([
    { geo: ball(0.55, 10, 8), color: g, pos: [0, 0.95, -0.05], scale: [1.1, 0.95, 1] },
    { geo: ball(0.4, 10, 8), color: d, pos: [0, 0.55, 0], scale: [1.15, 0.8, 1] },
    { geo: ball(0.24, 8, 6), color: g, pos: [0, 1.25, 0.45] },
    { geo: box(0.3, 0.08, 0.05), color: 0x2a1410, pos: [0, 1.17, 0.66] },
    { geo: box(0.07, 0.06, 0.03), color: 0xf6ff8a, pos: [-0.09, 1.3, 0.66] },
    { geo: box(0.07, 0.06, 0.03), color: 0xf6ff8a, pos: [0.09, 1.3, 0.66] },
    { geo: cyl(0.12, 0.17, 0.9, 7), color: g, pos: [-0.62, 0.7, 0.2], rot: [-0.5, 0, 0.35] },
    { geo: cyl(0.12, 0.17, 0.9, 7), color: g, pos: [0.62, 0.7, 0.2], rot: [-0.5, 0, -0.35] },
    { geo: ball(0.18, 7, 6), color: d, pos: [-0.78, 0.32, 0.42] },
    { geo: ball(0.18, 7, 6), color: d, pos: [0.78, 0.32, 0.42] },
    { geo: cyl(0.15, 0.18, 0.45, 7), color: d, pos: [-0.22, 0.2, 0] },
    { geo: cyl(0.15, 0.18, 0.45, 7), color: d, pos: [0.22, 0.2, 0] },
    // 背上的骨刺
    { geo: cyl(0, 0.08, 0.35, 5), color: BONE, pos: [-0.2, 1.45, -0.25], rot: [-0.6, 0, 0.3] },
    { geo: cyl(0, 0.08, 0.35, 5), color: BONE, pos: [0.15, 1.5, -0.3], rot: [-0.7, 0, -0.2] },
  ]);
}

export interface MonsterStyle {
  geo: THREE.BufferGeometry;
  material: THREE.Material;
  /** 模型縮放（依碰撞半徑） */
  scale: number;
  /** 走路方式 */
  gait: "walk" | "float" | "lumber";
  /** 身上的發光眼睛／核心顏色（給粒子） */
  glow: number;
}

export function makeMonsterStyles(): Record<Exclude<EnemyKind, "lord">, MonsterStyle> {
  const lambert = new THREE.MeshLambertMaterial({ vertexColors: true });
  const ghost = new THREE.MeshLambertMaterial({ vertexColors: true, transparent: true, opacity: 0.82, emissive: 0x5a0a20 });
  return {
    skeleton: { geo: skeletonGeo(), material: lambert, scale: 1, gait: "walk", glow: 0xb48cff },
    wraith: { geo: wraithGeo(), material: ghost, scale: 1, gait: "float", glow: 0xff4d7a },
    ghoul: { geo: ghoulGeo(), material: lambert, scale: 1, gait: "lumber", glow: 0x7cf0a0 },
  };
}

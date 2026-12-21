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


/** 影狐妖：紫黑色的狐狸，三條尾巴 */
function foxGeo(): THREE.BufferGeometry {
  const fur = 0x3a2a4a;
  const pale = 0xe2c8b8;
  const glow = 0xd946ef;
  return build([
    { geo: box(0.36, 0.34, 0.8), color: fur, pos: [0, 0.55, 0] },
    { geo: box(0.3, 0.3, 0.34), color: fur, pos: [0, 0.78, 0.5] },
    { geo: box(0.16, 0.14, 0.24), color: pale, pos: [0, 0.72, 0.74] },
    { geo: cyl(0, 0.08, 0.22, 4), color: fur, pos: [-0.1, 1.0, 0.48] },
    { geo: cyl(0, 0.08, 0.22, 4), color: fur, pos: [0.1, 1.0, 0.48] },
    { geo: box(0.06, 0.05, 0.03), color: glow, pos: [-0.08, 0.83, 0.68] },
    { geo: box(0.06, 0.05, 0.03), color: glow, pos: [0.08, 0.83, 0.68] },
    { geo: box(0.08, 0.4, 0.08), color: fur, pos: [-0.12, 0.2, 0.3] },
    { geo: box(0.08, 0.4, 0.08), color: fur, pos: [0.12, 0.2, 0.3] },
    { geo: box(0.08, 0.4, 0.08), color: fur, pos: [-0.12, 0.2, -0.3] },
    { geo: box(0.08, 0.4, 0.08), color: fur, pos: [0.12, 0.2, -0.3] },
    { geo: cyl(0.03, 0.12, 0.7, 6), color: glow, pos: [0, 0.82, -0.62], rot: [-1.0, 0, 0] },
    { geo: cyl(0.03, 0.11, 0.65, 6), color: fur, pos: [-0.18, 0.78, -0.58], rot: [-1.1, 0, 0.45] },
    { geo: cyl(0.03, 0.11, 0.65, 6), color: fur, pos: [0.18, 0.78, -0.58], rot: [-1.1, 0, -0.45] },
  ]);
}

/** 苔石魔像：長苔的石頭巨人 */
function golemGeo(): THREE.BufferGeometry {
  const rock = 0x7d8073;
  const dark = 0x5a5d52;
  const moss = 0x5a8a3e;
  return build([
    { geo: box(1.0, 0.9, 0.7), color: rock, pos: [0, 1.25, 0] },
    { geo: box(0.85, 0.25, 0.6), color: moss, pos: [0, 1.75, -0.05] },
    { geo: box(0.45, 0.4, 0.45), color: dark, pos: [0, 1.85, 0.25] },
    { geo: box(0.1, 0.08, 0.03), color: 0x9dff6a, pos: [-0.1, 1.9, 0.48] },
    { geo: box(0.1, 0.08, 0.03), color: 0x9dff6a, pos: [0.1, 1.9, 0.48] },
    { geo: box(0.32, 1.0, 0.36), color: dark, pos: [-0.7, 1.0, 0.05], rot: [-0.15, 0, 0.1] },
    { geo: box(0.32, 1.0, 0.36), color: dark, pos: [0.7, 1.0, 0.05], rot: [-0.15, 0, -0.1] },
    { geo: box(0.4, 0.35, 0.42), color: rock, pos: [-0.75, 0.42, 0.15] },
    { geo: box(0.4, 0.35, 0.42), color: rock, pos: [0.75, 0.42, 0.15] },
    { geo: box(0.32, 0.75, 0.36), color: dark, pos: [-0.28, 0.38, 0] },
    { geo: box(0.32, 0.75, 0.36), color: dark, pos: [0.28, 0.38, 0] },
    { geo: ball(0.18, 6, 5), color: moss, pos: [0.35, 1.72, 0.2] },
  ]);
}

/** 夜鴉魔：張翅的大烏鴉 */
function ravenGeo(): THREE.BufferGeometry {
  const f = 0x2a2340;
  const w = 0x3d3260;
  return build([
    { geo: ball(0.24, 8, 6), color: f, pos: [0, 0, 0], scale: [1, 0.9, 1.6] },
    { geo: ball(0.15, 8, 6), color: f, pos: [0, 0.08, 0.36] },
    { geo: cyl(0, 0.06, 0.22, 4), color: 0xc9b26a, pos: [0, 0.06, 0.55], rot: [Math.PI / 2, 0, 0] },
    { geo: box(0.05, 0.04, 0.02), color: 0xff4d4d, pos: [-0.07, 0.12, 0.47] },
    { geo: box(0.05, 0.04, 0.02), color: 0xff4d4d, pos: [0.07, 0.12, 0.47] },
    { geo: box(0.9, 0.04, 0.34), color: w, pos: [-0.5, 0.05, 0], rot: [0, 0, 0.25] },
    { geo: box(0.9, 0.04, 0.34), color: w, pos: [0.5, 0.05, 0], rot: [0, 0, -0.25] },
    { geo: box(0.26, 0.03, 0.3), color: w, pos: [0, 0, -0.42] },
  ]);
}

/** 霜牙狼：白藍色的狼 */
function wolfGeo(): THREE.BufferGeometry {
  const fur = 0xcfe6f5;
  const dark = 0x8fb2cc;
  return build([
    { geo: box(0.42, 0.42, 0.95), color: fur, pos: [0, 0.62, 0] },
    { geo: box(0.46, 0.46, 0.4), color: dark, pos: [0, 0.7, 0.32] },
    { geo: box(0.32, 0.3, 0.34), color: fur, pos: [0, 0.82, 0.62] },
    { geo: box(0.18, 0.14, 0.24), color: dark, pos: [0, 0.74, 0.86] },
    { geo: cyl(0, 0.07, 0.2, 4), color: fur, pos: [-0.1, 1.04, 0.58] },
    { geo: cyl(0, 0.07, 0.2, 4), color: fur, pos: [0.1, 1.04, 0.58] },
    { geo: box(0.06, 0.04, 0.03), color: 0x6ad8ff, pos: [-0.09, 0.88, 0.8] },
    { geo: box(0.06, 0.04, 0.03), color: 0x6ad8ff, pos: [0.09, 0.88, 0.8] },
    { geo: box(0.1, 0.45, 0.1), color: dark, pos: [-0.14, 0.22, 0.32] },
    { geo: box(0.1, 0.45, 0.1), color: dark, pos: [0.14, 0.22, 0.32] },
    { geo: box(0.1, 0.45, 0.1), color: dark, pos: [-0.14, 0.22, -0.34] },
    { geo: box(0.1, 0.45, 0.1), color: dark, pos: [0.14, 0.22, -0.34] },
    { geo: cyl(0.03, 0.09, 0.55, 6), color: fur, pos: [0, 0.75, -0.65], rot: [-1.1, 0, 0] },
    // 背上的冰刺
    { geo: cyl(0, 0.07, 0.26, 4), color: 0x9fe6ff, pos: [0, 0.95, 0.1] },
    { geo: cyl(0, 0.07, 0.22, 4), color: 0x9fe6ff, pos: [0, 0.93, -0.15] },
  ]);
}

/** 冰甲魔蠍：冰藍色甲殼、高舉的尾刺 */
function scorpionGeo(): THREE.BufferGeometry {
  const shell = 0x3f8fae;
  const dark = 0x22506a;
  const ice = 0xaef0ff;
  return build([
    { geo: box(0.7, 0.3, 0.9), color: shell, pos: [0, 0.35, 0] },
    { geo: box(0.5, 0.25, 0.3), color: dark, pos: [0, 0.38, 0.55] },
    { geo: box(0.06, 0.05, 0.03), color: ice, pos: [-0.1, 0.46, 0.71] },
    { geo: box(0.06, 0.05, 0.03), color: ice, pos: [0.1, 0.46, 0.71] },
    { geo: box(0.12, 0.12, 0.45), color: shell, pos: [-0.42, 0.35, 0.65], rot: [0, 0.4, 0] },
    { geo: box(0.12, 0.12, 0.45), color: shell, pos: [0.42, 0.35, 0.65], rot: [0, -0.4, 0] },
    { geo: box(0.22, 0.14, 0.2), color: ice, pos: [-0.55, 0.35, 0.92] },
    { geo: box(0.22, 0.14, 0.2), color: ice, pos: [0.55, 0.35, 0.92] },
    { geo: box(0.2, 0.2, 0.3), color: shell, pos: [0, 0.48, -0.55], rot: [0.6, 0, 0] },
    { geo: box(0.18, 0.18, 0.3), color: shell, pos: [0, 0.75, -0.7], rot: [1.2, 0, 0] },
    { geo: box(0.16, 0.16, 0.28), color: shell, pos: [0, 1.0, -0.6], rot: [2.0, 0, 0] },
    { geo: cyl(0, 0.1, 0.3, 5), color: ice, pos: [0, 1.08, -0.38], rot: [2.4, 0, 0] },
    { geo: box(0.9, 0.05, 0.05), color: dark, pos: [0, 0.18, 0.2], rot: [0, 0, 0.1] },
    { geo: box(0.9, 0.05, 0.05), color: dark, pos: [0, 0.18, -0.05], rot: [0, 0, -0.1] },
    { geo: box(0.9, 0.05, 0.05), color: dark, pos: [0, 0.18, -0.3], rot: [0, 0, 0.1] },
  ]);
}

/** 熔岩衝角獸：低頭的四足角獸，背上岩漿裂縫 */
function chargerGeo(): THREE.BufferGeometry {
  const hide = 0x3a2a26;
  const lava = 0xff6a1a;
  const horn = 0xe8dcc0;
  return build([
    { geo: box(0.8, 0.65, 1.2), color: hide, pos: [0, 0.75, 0] },
    { geo: box(0.1, 0.06, 0.9), color: lava, pos: [-0.2, 1.09, -0.05] },
    { geo: box(0.1, 0.06, 0.7), color: lava, pos: [0.18, 1.09, -0.15] },
    { geo: cyl(0, 0.1, 0.3, 4), color: 0x5a3a30, pos: [0, 1.22, 0.3] },
    { geo: cyl(0, 0.1, 0.3, 4), color: 0x5a3a30, pos: [0, 1.22, -0.2] },
    { geo: box(0.55, 0.5, 0.45), color: hide, pos: [0, 0.65, 0.75] },
    { geo: cyl(0.02, 0.12, 0.6, 6), color: horn, pos: [-0.22, 0.85, 1.05], rot: [1.2, 0, 0.3] },
    { geo: cyl(0.02, 0.12, 0.6, 6), color: horn, pos: [0.22, 0.85, 1.05], rot: [1.2, 0, -0.3] },
    { geo: box(0.08, 0.06, 0.03), color: 0xffd04a, pos: [-0.15, 0.75, 0.98] },
    { geo: box(0.08, 0.06, 0.03), color: 0xffd04a, pos: [0.15, 0.75, 0.98] },
    { geo: box(0.18, 0.5, 0.18), color: hide, pos: [-0.28, 0.25, 0.4] },
    { geo: box(0.18, 0.5, 0.18), color: hide, pos: [0.28, 0.25, 0.4] },
    { geo: box(0.18, 0.5, 0.18), color: hide, pos: [-0.28, 0.25, -0.42] },
    { geo: box(0.18, 0.5, 0.18), color: hide, pos: [0.28, 0.25, -0.42] },
  ]);
}

/** 修羅血翼魔：深紅色、蝙蝠翅膀的小惡魔 */
function bloodwingGeo(): THREE.BufferGeometry {
  const skin = 0x7a1f3d;
  const wing = 0x4c1d3d;
  return build([
    { geo: ball(0.26, 8, 6), color: skin, pos: [0, 0, 0], scale: [1, 1.3, 0.9] },
    { geo: ball(0.18, 8, 6), color: skin, pos: [0, 0.42, 0.05] },
    { geo: cyl(0, 0.05, 0.18, 4), color: 0xf0e0c0, pos: [-0.1, 0.6, 0.02], rot: [0, 0, 0.4] },
    { geo: cyl(0, 0.05, 0.18, 4), color: 0xf0e0c0, pos: [0.1, 0.6, 0.02], rot: [0, 0, -0.4] },
    { geo: box(0.06, 0.04, 0.02), color: 0xffd04a, pos: [-0.07, 0.45, 0.2] },
    { geo: box(0.06, 0.04, 0.02), color: 0xffd04a, pos: [0.07, 0.45, 0.2] },
    { geo: cyl(0.0, 0.45, 0.04, 3), color: wing, pos: [-0.55, 0.15, -0.05], rot: [Math.PI / 2, 0, -0.3], scale: [1.4, 1, 1] },
    { geo: cyl(0.0, 0.45, 0.04, 3), color: wing, pos: [0.55, 0.15, -0.05], rot: [Math.PI / 2, 0, 0.3], scale: [1.4, 1, 1] },
    { geo: cyl(0.02, 0.05, 0.5, 5), color: skin, pos: [0, -0.35, -0.2], rot: [-0.6, 0, 0] },
    { geo: ball(0.08, 6, 5), color: 0xff5a2a, pos: [0.25, -0.1, 0.25] },
  ]);
}

/** 深淵骨魔將：長角的骨頭巨人，拿骨斧 */
function hornedGeo(): THREE.BufferGeometry {
  const bone = 0xd9cbb8;
  const dark = 0x8a7a66;
  const armor = 0x3a2a30;
  return build([
    { geo: box(0.9, 0.8, 0.55), color: armor, pos: [0, 1.45, 0] },
    { geo: box(0.75, 0.5, 0.45), color: bone, pos: [0, 0.9, 0] },
    { geo: box(0.48, 0.48, 0.46), color: bone, pos: [0, 2.1, 0.05] },
    { geo: box(0.12, 0.1, 0.03), color: 0xff6a2a, pos: [-0.11, 2.14, 0.29] },
    { geo: box(0.12, 0.1, 0.03), color: 0xff6a2a, pos: [0.11, 2.14, 0.29] },
    { geo: cyl(0.03, 0.1, 0.6, 5), color: dark, pos: [-0.35, 2.45, 0], rot: [0, 0, 0.7] },
    { geo: cyl(0.03, 0.1, 0.6, 5), color: dark, pos: [0.35, 2.45, 0], rot: [0, 0, -0.7] },
    { geo: box(0.25, 0.85, 0.25), color: bone, pos: [-0.62, 1.4, 0.1], rot: [-0.3, 0, 0.15] },
    { geo: box(0.25, 0.85, 0.25), color: bone, pos: [0.62, 1.4, 0.1], rot: [-0.3, 0, -0.15] },
    { geo: box(0.08, 1.3, 0.08), color: dark, pos: [0.7, 1.1, 0.5], rot: [0.5, 0, 0] },
    { geo: box(0.08, 0.55, 0.45), color: bone, pos: [0.7, 1.6, 0.85], rot: [0.5, 0, 0] },
    { geo: box(0.25, 0.8, 0.28), color: bone, pos: [-0.22, 0.4, 0] },
    { geo: box(0.25, 0.8, 0.28), color: bone, pos: [0.22, 0.4, 0] },
    { geo: box(1.1, 0.2, 0.5), color: armor, pos: [0, 1.88, -0.05] },
  ]);
}

export interface MonsterStyle {
  geo: THREE.BufferGeometry;
  material: THREE.Material;
  /** 模型縮放（依碰撞半徑） */
  scale: number;
  /** 走路方式 */
  gait: "walk" | "float" | "lumber" | "fly" | "quad";
  /** 身上的發光眼睛／核心顏色（給粒子） */
  glow: number;
}

export type SmallKind = Exclude<EnemyKind, "lord">;
export const SMALL_KINDS: SmallKind[] = ["skeleton", "wraith", "ghoul", "fox", "golem", "raven", "wolf", "scorpion", "charger", "bloodwing", "horned"];

export function makeMonsterStyles(): Record<SmallKind, MonsterStyle> {
  const lambert = new THREE.MeshLambertMaterial({ vertexColors: true });
  const ghost = new THREE.MeshLambertMaterial({ vertexColors: true, transparent: true, opacity: 0.82, emissive: 0x5a0a20 });
  return {
    skeleton: { geo: skeletonGeo(), material: lambert, scale: 1, gait: "walk", glow: 0xb48cff },
    wraith: { geo: wraithGeo(), material: ghost, scale: 1, gait: "float", glow: 0xff4d7a },
    ghoul: { geo: ghoulGeo(), material: lambert, scale: 1, gait: "lumber", glow: 0x7cf0a0 },
    fox: { geo: foxGeo(), material: lambert, scale: 1, gait: "quad", glow: 0xd946ef },
    golem: { geo: golemGeo(), material: lambert, scale: 1, gait: "lumber", glow: 0x9dff6a },
    raven: { geo: ravenGeo(), material: lambert, scale: 1, gait: "fly", glow: 0x8b6bff },
    wolf: { geo: wolfGeo(), material: lambert, scale: 1, gait: "quad", glow: 0x9fe6ff },
    scorpion: { geo: scorpionGeo(), material: lambert, scale: 1, gait: "quad", glow: 0x7fe6ff },
    charger: { geo: chargerGeo(), material: new THREE.MeshLambertMaterial({ vertexColors: true, emissive: 0x1a0600 }), scale: 1, gait: "quad", glow: 0xff6a1a },
    bloodwing: { geo: bloodwingGeo(), material: lambert, scale: 1, gait: "fly", glow: 0xff3a5a },
    horned: { geo: hornedGeo(), material: lambert, scale: 1, gait: "lumber", glow: 0xff7a2a },
  };
}

/** 程式捏的首領：把小怪的模型放大，有自己的材質，可以閃白、倒下 */
export class ProcBoss {
  readonly root = new THREE.Group();
  readonly placeholder = false;
  private body: THREE.Mesh;
  private mat: THREE.MeshLambertMaterial;
  private baseEmissive: THREE.Color;
  private t = 0;
  private flash = 0;
  private dying = -1;
  private spawn = 1;

  constructor(
    style: MonsterStyle,
    private size: number,
    emissive: number,
  ) {
    this.mat = new THREE.MeshLambertMaterial({ vertexColors: true, emissive, transparent: true });
    this.baseEmissive = new THREE.Color(emissive);
    this.body = new THREE.Mesh(style.geo, this.mat);
    this.body.castShadow = true;
    this.gait = style.gait;
    this.root.add(this.body);
    this.root.scale.setScalar(0.01);
  }

  private gait: MonsterStyle["gait"];

  play(..._a: unknown[]): void {}
  loop(..._a: unknown[]): void {}
  hurt(..._a: unknown[]): void {
    this.flash = 0.12;
  }
  die(): void {
    this.dying = 0;
  }
  update(dt: number): void {
    this.t += dt;
    if (this.spawn > 0) this.spawn = Math.max(0, this.spawn - dt * 1.6);
    let s = this.size * (1 - this.spawn * this.spawn);
    let y = 0;
    let rz = 0;
    if (this.gait === "fly" || this.gait === "float") y = (this.gait === "fly" ? 1.6 : 0.4) + Math.sin(this.t * 3) * 0.25;
    else if (this.gait === "quad") y = Math.abs(Math.sin(this.t * 6)) * 0.12;
    else rz = Math.sin(this.t * 2.4) * 0.06;
    if (this.dying >= 0) {
      this.dying += dt;
      y -= this.dying * 0.8;
      rz += this.dying * 0.5;
      this.mat.opacity = Math.max(0, 1 - this.dying / 2);
      s *= 1 + this.dying * 0.1;
    }
    this.body.position.y = y;
    this.body.rotation.z = rz;
    this.root.scale.setScalar(Math.max(0.01, s));
    if (this.flash > 0) {
      this.flash -= dt;
      this.mat.emissive.setRGB(0.9, 0.9, 0.9);
    } else this.mat.emissive.copy(this.baseEmissive);
  }
  dispose(): void {
    this.mat.dispose();
  }
}

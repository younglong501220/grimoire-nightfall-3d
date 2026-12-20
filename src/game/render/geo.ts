// 程式捏模型用的小工具：把多個方塊、圓柱合成一個幾何體，並用頂點顏色上色（一個材質就能畫）。
import * as THREE from "three";
import { mergeGeometries } from "three/examples/jsm/utils/BufferGeometryUtils.js";

export interface Part {
  geo: THREE.BufferGeometry;
  color: number;
  pos?: [number, number, number];
  rot?: [number, number, number];
  scale?: [number, number, number];
}

const _m = new THREE.Matrix4();
const _q = new THREE.Quaternion();
const _e = new THREE.Euler();

/** 把多個零件合成一個帶顏色的幾何體 */
export function build(parts: Part[]): THREE.BufferGeometry {
  const geos = parts.map((p) => {
    let g = p.geo.index ? p.geo.toNonIndexed() : p.geo.clone();
    // 只留位置與法線，才能合併
    for (const k of Object.keys(g.attributes)) if (k !== "position" && k !== "normal") g.deleteAttribute(k);
    _e.set(...(p.rot ?? [0, 0, 0]));
    _q.setFromEuler(_e);
    _m.compose(new THREE.Vector3(...(p.pos ?? [0, 0, 0])), _q, new THREE.Vector3(...(p.scale ?? [1, 1, 1])));
    g.applyMatrix4(_m);
    const c = new THREE.Color(p.color);
    const n = g.attributes.position.count;
    const arr = new Float32Array(n * 3);
    for (let i = 0; i < n; i++) {
      arr[i * 3] = c.r;
      arr[i * 3 + 1] = c.g;
      arr[i * 3 + 2] = c.b;
    }
    g.setAttribute("color", new THREE.BufferAttribute(arr, 3));
    if (g === p.geo) g = g.clone();
    return g;
  });
  const out = mergeGeometries(geos, false)!;
  out.computeBoundingSphere();
  return out;
}

export const box = (w: number, h: number, d: number) => new THREE.BoxGeometry(w, h, d);
export const cyl = (rt: number, rb: number, h: number, seg = 8) => new THREE.CylinderGeometry(rt, rb, h, seg);
export const ball = (r: number, w = 10, h = 8) => new THREE.SphereGeometry(r, w, h);

/** 固定種子的亂數，讓地圖每次長一樣 */
export function seeded(seed: number): () => number {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

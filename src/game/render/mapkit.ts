// 地圖共用工具：地面貼圖、成批擺放的道具、飄浮粒子（螢火蟲、雪、火星）。
import * as THREE from "three";
import { MAP_HALF, type Collider } from "../core/sim";
import { seeded } from "./geo";

export interface MapLights {
  sky: number;
  ground: number;
  hemi: number;
  ambient: number;
  ambientI: number;
  sun: number;
  sunI: number;
}

/** 畫一張可以重複鋪的地面貼圖 */
export function groundTexture(base: string, spots: string[], strokes: string | null, seed: number, repeat = 18): THREE.CanvasTexture {
  const c = document.createElement("canvas");
  c.width = c.height = 512;
  const g = c.getContext("2d")!;
  g.fillStyle = base;
  g.fillRect(0, 0, 512, 512);
  const r = seeded(seed);
  for (let i = 0; i < 900; i++) {
    const x = r() * 512;
    const y = r() * 512;
    const s = 4 + r() * 22;
    g.fillStyle = spots[Math.floor(r() * spots.length)].replace("A", (0.2 + r() * 0.3).toFixed(2));
    g.beginPath();
    g.ellipse(x, y, s, s * (0.5 + r() * 0.6), r() * Math.PI, 0, Math.PI * 2);
    g.fill();
  }
  if (strokes) {
    for (let i = 0; i < 2200; i++) {
      const x = r() * 512;
      const y = r() * 512;
      g.strokeStyle = strokes.replace("A", (0.15 + r() * 0.2).toFixed(2));
      g.lineWidth = 1;
      g.beginPath();
      g.moveTo(x, y);
      g.lineTo(x + (r() - 0.5) * 3, y - 2 - r() * 4);
      g.stroke();
    }
  }
  const tex = new THREE.CanvasTexture(c);
  tex.wrapS = tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(repeat, repeat);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = 4;
  return tex;
}

/** 一大片地面 */
export function groundPlane(map: THREE.Texture, tint: number, emissiveMap?: THREE.Texture): THREE.Mesh {
  const mat = new THREE.MeshLambertMaterial({ map, color: tint });
  if (emissiveMap) {
    mat.emissiveMap = emissiveMap;
    mat.emissive = new THREE.Color(0xffffff);
    mat.emissiveIntensity = 0.45;
  }
  const ground = new THREE.Mesh(new THREE.PlaneGeometry(MAP_HALF * 2 + 60, MAP_HALF * 2 + 60), mat);
  ground.rotation.x = -Math.PI / 2;
  ground.receiveShadow = true;
  return ground;
}

/** 把一批位置變成 InstancedMesh */
export function instanced(geo: THREE.BufferGeometry, mat: THREE.Material, ms: THREE.Matrix4[], shadow = true): THREE.InstancedMesh {
  const im = new THREE.InstancedMesh(geo, mat, Math.max(1, ms.length));
  ms.forEach((m, i) => im.setMatrixAt(i, m));
  im.count = ms.length;
  im.castShadow = shadow;
  im.receiveShadow = true;
  return im;
}

const _o = new THREE.Object3D();
export function mat4(x: number, y: number, z: number, ry = 0, s = 1, rx = 0, rz = 0): THREE.Matrix4 {
  _o.position.set(x, y, z);
  _o.rotation.set(rx, ry, rz);
  _o.scale.set(s, s, s);
  _o.updateMatrix();
  return _o.matrix.clone();
}

/** 在地圖上隨機撒東西，避開中央廣場、十字路和彼此 */
export function scatter(
  rnd: () => number,
  count: number,
  minDist: number,
  taken: Collider[],
  fn: (x: number, z: number) => void,
  margin = 3,
): void {
  for (let i = 0; i < count; i++) {
    const x = (rnd() * 2 - 1) * (MAP_HALF - margin);
    const z = (rnd() * 2 - 1) * (MAP_HALF - margin);
    if (Math.hypot(x, z) < minDist) continue;
    if (Math.abs(x) < 2.4 || Math.abs(z) < 2.4) continue;
    if (taken.some((c) => Math.hypot(c.x - x, c.z - z) < c.r + 1.2)) continue;
    fn(x, z);
  }
}

/** 飄浮粒子：螢火蟲、雪花、火星。回傳每幀更新函式 */
export function drifters(
  group: THREE.Group,
  opts: { count: number; color: number; size: number; height: [number, number]; vy: number; drift: number; blink?: boolean; opacity?: number },
  seed: number,
): (t: number, dt: number, cx: number, cz: number) => void {
  const r = seeded(seed);
  const n = opts.count;
  const pos = new Float32Array(n * 3);
  const ph = new Float32Array(n);
  const span = 34;
  for (let i = 0; i < n; i++) {
    pos[i * 3] = (r() - 0.5) * span * 2;
    pos[i * 3 + 1] = opts.height[0] + r() * (opts.height[1] - opts.height[0]);
    pos[i * 3 + 2] = (r() - 0.5) * span * 2;
    ph[i] = r() * 10;
  }
  const geo = new THREE.BufferGeometry();
  geo.setAttribute("position", new THREE.BufferAttribute(pos, 3));
  const c = document.createElement("canvas");
  c.width = c.height = 32;
  const g = c.getContext("2d")!;
  const grd = g.createRadialGradient(16, 16, 0, 16, 16, 16);
  grd.addColorStop(0, "rgba(255,255,255,1)");
  grd.addColorStop(0.4, "rgba(255,255,255,0.6)");
  grd.addColorStop(1, "rgba(255,255,255,0)");
  g.fillStyle = grd;
  g.fillRect(0, 0, 32, 32);
  const mat = new THREE.PointsMaterial({
    color: opts.color,
    size: opts.size,
    map: new THREE.CanvasTexture(c),
    transparent: true,
    opacity: opts.opacity ?? 0.9,
    depthWrite: false,
    blending: THREE.AdditiveBlending,
  });
  const pts = new THREE.Points(geo, mat);
  pts.frustumCulled = false;
  group.add(pts);
  return (t, dt, cx, cz) => {
    // 粒子跟著主角附近循環，不用撒滿整張地圖
    for (let i = 0; i < n; i++) {
      let x = pos[i * 3] + Math.sin(t * 0.7 + ph[i]) * opts.drift * dt;
      let y = pos[i * 3 + 1] + opts.vy * dt;
      let z = pos[i * 3 + 2] + Math.cos(t * 0.5 + ph[i] * 1.3) * opts.drift * dt;
      if (y > opts.height[1]) y = opts.height[0];
      if (y < opts.height[0]) y = opts.height[1];
      if (x - cx > span) x -= span * 2;
      if (x - cx < -span) x += span * 2;
      if (z - cz > span) z -= span * 2;
      if (z - cz < -span) z += span * 2;
      pos[i * 3] = x;
      pos[i * 3 + 1] = y;
      pos[i * 3 + 2] = z;
    }
    geo.attributes.position.needsUpdate = true;
    if (opts.blink) mat.opacity = (opts.opacity ?? 0.9) * (0.7 + Math.sin(t * 2.3) * 0.3);
  };
}

/** 柔和的圓形光暈貼圖 */
export function glowTexture(rgb: string): THREE.CanvasTexture {
  const c = document.createElement("canvas");
  c.width = c.height = 128;
  const g = c.getContext("2d")!;
  const grd = g.createRadialGradient(64, 64, 2, 64, 64, 64);
  grd.addColorStop(0, `rgba(${rgb},0.8)`);
  grd.addColorStop(1, `rgba(${rgb},0)`);
  g.fillStyle = grd;
  g.fillRect(0, 0, 128, 128);
  return new THREE.CanvasTexture(c);
}

/** 地圖外圍一圈剪影（樹、冰山、岩柱），讓邊界看起來是自然的 */
export function outerRing(group: THREE.Group, geo: THREE.BufferGeometry, mat: THREE.Material, count: number, seed: number, scale: [number, number]): void {
  const r = seeded(seed);
  const ms: THREE.Matrix4[] = [];
  for (let i = 0; i < count; i++) {
    const side = i % 4;
    const along = (r() * 2 - 1) * (MAP_HALF + 20);
    const out = MAP_HALF + 1.5 + r() * 22;
    const x = side === 0 ? along : side === 1 ? out : side === 2 ? along : -out;
    const z = side === 0 ? out : side === 1 ? along : side === 2 ? -out : along;
    ms.push(mat4(x, 0, z, r() * 6, scale[0] + r() * (scale[1] - scale[0])));
  }
  group.add(instanced(geo, mat, ms, false));
}

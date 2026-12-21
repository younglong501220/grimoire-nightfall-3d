// 第一章地圖「月蝕墓園」：月光、霧、墓碑、枯樹、靈堂、鐵柵欄、燈籠。全部用程式畫，不需要素材檔。
import * as THREE from "three";
import { MAP_HALF, type Collider } from "../core/sim";
import { ball, box, build, cyl, seeded } from "./geo";
import type { MapLights } from "./mapkit";

export interface MapScene {
  group: THREE.Group;
  /** 每幀更新（火光閃爍、霧飄動）；cx、cz 是主角位置，飄浮粒子跟著走 */
  update: (t: number, dt: number, cx?: number, cz?: number) => void;
  /** 擋路的東西 */
  colliders: Collider[];
  fogColor: number;
  fogDensity?: number;
  lights?: MapLights;
}

function groundTexture(): THREE.CanvasTexture {
  const c = document.createElement("canvas");
  c.width = c.height = 512;
  const g = c.getContext("2d")!;
  g.fillStyle = "#2b3328";
  g.fillRect(0, 0, 512, 512);
  const r = seeded(7);
  // 草地與泥土斑塊
  for (let i = 0; i < 900; i++) {
    const x = r() * 512;
    const y = r() * 512;
    const s = 4 + r() * 22;
    const t = r();
    g.fillStyle = t < 0.45 ? `rgba(58,72,50,${0.25 + r() * 0.3})` : t < 0.8 ? `rgba(36,40,34,${0.3 + r() * 0.3})` : `rgba(74,64,52,${0.2 + r() * 0.25})`;
    g.beginPath();
    g.ellipse(x, y, s, s * (0.5 + r() * 0.6), r() * Math.PI, 0, Math.PI * 2);
    g.fill();
  }
  // 細草
  for (let i = 0; i < 2600; i++) {
    const x = r() * 512;
    const y = r() * 512;
    g.strokeStyle = `rgba(${90 + r() * 40},${110 + r() * 40},${80 + r() * 30},${0.18 + r() * 0.2})`;
    g.lineWidth = 1;
    g.beginPath();
    g.moveTo(x, y);
    g.lineTo(x + (r() - 0.5) * 3, y - 2 - r() * 4);
    g.stroke();
  }
  const tex = new THREE.CanvasTexture(c);
  tex.wrapS = tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(18, 18);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = 4;
  return tex;
}

function pathTexture(): THREE.CanvasTexture {
  const c = document.createElement("canvas");
  c.width = 128;
  c.height = 128;
  const g = c.getContext("2d")!;
  g.fillStyle = "#4a4136";
  g.fillRect(0, 0, 128, 128);
  const r = seeded(11);
  for (let i = 0; i < 60; i++) {
    g.fillStyle = `rgba(${100 + r() * 40},${92 + r() * 30},${80 + r() * 20},0.55)`;
    const x = r() * 128;
    const y = r() * 128;
    g.beginPath();
    g.ellipse(x, y, 5 + r() * 9, 4 + r() * 6, r() * 3, 0, Math.PI * 2);
    g.fill();
  }
  const tex = new THREE.CanvasTexture(c);
  tex.wrapS = tex.wrapT = THREE.RepeatWrapping;
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

const STONE = 0x8a8d8f;
const STONE_DARK = 0x5d6164;
const MOSS = 0x4f6b47;

function headstoneGeos(): THREE.BufferGeometry[] {
  return [
    // 圓頂石碑
    build([
      { geo: box(0.7, 0.8, 0.16), color: STONE, pos: [0, 0.4, 0] },
      { geo: cyl(0.35, 0.35, 0.16, 12), color: STONE, pos: [0, 0.8, 0], rot: [Math.PI / 2, 0, 0], scale: [1, 1, 1] },
      { geo: box(0.85, 0.12, 0.3), color: STONE_DARK, pos: [0, 0.06, 0] },
      { geo: box(0.4, 0.05, 0.02), color: 0x3d4043, pos: [0, 0.72, 0.085] },
      { geo: box(0.3, 0.05, 0.02), color: 0x3d4043, pos: [0, 0.6, 0.085] },
    ]),
    // 十字架
    build([
      { geo: box(0.16, 1.15, 0.14), color: STONE, pos: [0, 0.6, 0] },
      { geo: box(0.62, 0.15, 0.14), color: STONE, pos: [0, 0.85, 0] },
      { geo: box(0.5, 0.14, 0.4), color: STONE_DARK, pos: [0, 0.07, 0] },
    ]),
    // 方尖碑
    build([
      { geo: box(0.5, 0.25, 0.5), color: STONE_DARK, pos: [0, 0.12, 0] },
      { geo: cyl(0.12, 0.2, 1.3, 4), color: STONE, pos: [0, 0.9, 0], rot: [0, Math.PI / 4, 0] },
      { geo: cyl(0, 0.12, 0.22, 4), color: STONE, pos: [0, 1.66, 0], rot: [0, Math.PI / 4, 0] },
    ]),
    // 傾倒的破碑
    build([
      { geo: box(0.6, 0.55, 0.15), color: STONE_DARK, pos: [0, 0.27, 0], rot: [0.25, 0, 0.18] },
      { geo: box(0.75, 0.1, 0.9), color: 0x3b332b, pos: [0, 0.03, 0.4] },
      { geo: box(0.3, 0.12, 0.25), color: MOSS, pos: [0.15, 0.08, 0.6] },
    ]),
  ];
}

function deadTreeGeo(): THREE.BufferGeometry {
  const bark = 0x3a2f28;
  return build([
    { geo: cyl(0.13, 0.24, 2.6, 7), color: bark, pos: [0, 1.3, 0] },
    { geo: cyl(0.05, 0.1, 1.3, 6), color: bark, pos: [0.42, 2.25, 0], rot: [0, 0, -0.9] },
    { geo: cyl(0.04, 0.09, 1.1, 6), color: bark, pos: [-0.38, 2.0, 0.1], rot: [0.2, 0, 0.95] },
    { geo: cyl(0.03, 0.07, 0.9, 6), color: bark, pos: [0.1, 2.75, -0.3], rot: [-0.7, 0, 0.1] },
    { geo: cyl(0.02, 0.05, 0.7, 5), color: bark, pos: [0.8, 2.75, 0], rot: [0, 0, -0.3] },
    { geo: cyl(0.02, 0.05, 0.6, 5), color: bark, pos: [-0.75, 2.45, 0.1], rot: [0, 0, 0.4] },
    { geo: cyl(0.3, 0.4, 0.2, 7), color: 0x2e2620, pos: [0, 0.1, 0] },
  ]);
}

function cryptGeo(): THREE.BufferGeometry {
  const wall = 0x6f7370;
  const roof = 0x3f4446;
  return build([
    { geo: box(4.2, 0.4, 5.2), color: STONE_DARK, pos: [0, 0.2, 0] },
    { geo: box(3.6, 3.0, 4.4), color: wall, pos: [0, 1.9, 0] },
    { geo: cyl(0, 2.9, 1.6, 4), color: roof, pos: [0, 4.2, 0], rot: [0, Math.PI / 4, 0], scale: [1, 1, 1.25] },
    { geo: box(1.3, 2.1, 0.12), color: 0x1c1a1f, pos: [0, 1.45, 2.22] },
    { geo: box(0.4, 3.0, 0.4), color: STONE, pos: [-1.55, 1.9, 2.25] },
    { geo: box(0.4, 3.0, 0.4), color: STONE, pos: [1.55, 1.9, 2.25] },
    { geo: box(3.9, 0.35, 0.6), color: STONE, pos: [0, 3.5, 2.2] },
    { geo: box(0.2, 0.9, 0.12), color: STONE, pos: [0, 5.1, 0] },
    { geo: box(0.6, 0.18, 0.12), color: STONE, pos: [0, 5.25, 0] },
    { geo: box(2.2, 0.25, 0.9), color: STONE_DARK, pos: [0, 0.12, 2.9] },
  ]);
}

function lanternGeo(): THREE.BufferGeometry {
  const iron = 0x25272b;
  return build([
    { geo: cyl(0.05, 0.06, 2.0, 6), color: iron, pos: [0, 1.0, 0] },
    { geo: box(0.5, 0.06, 0.06), color: iron, pos: [0.2, 1.95, 0] },
    { geo: box(0.28, 0.05, 0.28), color: iron, pos: [0.42, 1.85, 0] },
    { geo: cyl(0.02, 0.16, 0.16, 4), color: iron, pos: [0.42, 1.36, 0], rot: [0, Math.PI / 4, 0] },
    { geo: cyl(0.2, 0.25, 0.12, 6), color: iron, pos: [0, 0.06, 0] },
  ]);
}

function fenceGeo(len: number): THREE.BufferGeometry {
  const iron = 0x1e2023;
  const parts: Parameters<typeof build>[0] = [
    { geo: box(len, 0.06, 0.06), color: iron, pos: [0, 0.35, 0] },
    { geo: box(len, 0.06, 0.06), color: iron, pos: [0, 1.25, 0] },
  ];
  const n = Math.floor(len / 0.35);
  for (let i = 0; i <= n; i++) {
    const x = -len / 2 + (i / n) * len;
    parts.push({ geo: box(0.04, 1.5, 0.04), color: iron, pos: [x, 0.75, 0] });
    parts.push({ geo: cyl(0, 0.05, 0.14, 4), color: iron, pos: [x, 1.56, 0] });
  }
  parts.push({ geo: box(0.22, 1.9, 0.22), color: STONE_DARK, pos: [-len / 2, 0.95, 0] });
  return build(parts);
}

function bonesGeo(): THREE.BufferGeometry {
  const bone = 0xcfc7b4;
  return build([
    { geo: box(0.5, 0.06, 0.06), color: bone, pos: [0, 0.04, 0], rot: [0, 0.4, 0] },
    { geo: box(0.4, 0.06, 0.06), color: bone, pos: [0.1, 0.05, 0.12], rot: [0, -0.8, 0] },
    { geo: ball(0.13, 8, 6), color: bone, pos: [-0.2, 0.11, -0.1] },
    { geo: box(0.05, 0.04, 0.05), color: 0x1a1a1a, pos: [-0.26, 0.14, -0.0] },
  ]);
}

function candleGeo(): THREE.BufferGeometry {
  const wax = 0xe8dfc8;
  return build([
    { geo: cyl(0.05, 0.05, 0.26, 6), color: wax, pos: [0, 0.13, 0] },
    { geo: cyl(0.04, 0.04, 0.18, 6), color: wax, pos: [0.14, 0.09, 0.05] },
    { geo: cyl(0.045, 0.045, 0.34, 6), color: wax, pos: [-0.1, 0.17, 0.1] },
  ]);
}

export function buildGraveyard(): MapScene {
  const group = new THREE.Group();
  const rnd = seeded(2026);
  const colliders: Collider[] = [{ x: 0, z: 0, r: 1.75 }];
  const lambert = new THREE.MeshLambertMaterial({ vertexColors: true });

  // 地面
  const ground = new THREE.Mesh(
    new THREE.PlaneGeometry(MAP_HALF * 2 + 60, MAP_HALF * 2 + 60),
    new THREE.MeshLambertMaterial({ map: groundTexture(), color: 0xb8c4b0 }),
  );
  ground.rotation.x = -Math.PI / 2;
  ground.receiveShadow = true;
  group.add(ground);

  // 石子路：十字形主道＋中央圓形廣場
  const pTex = pathTexture();
  const pathMat = new THREE.MeshLambertMaterial({ map: pTex, color: 0x9a9080, transparent: true, opacity: 0.9, depthWrite: false });
  const mkPath = (w: number, l: number, x: number, z: number, ry: number) => {
    const t = pTex.clone();
    t.repeat.set(w / 3, l / 3);
    t.needsUpdate = true;
    const m = new THREE.Mesh(new THREE.PlaneGeometry(w, l), pathMat.clone());
    (m.material as THREE.MeshLambertMaterial).map = t;
    m.rotation.set(-Math.PI / 2, 0, ry);
    m.position.set(x, 0.015, z);
    m.receiveShadow = true;
    group.add(m);
  };
  mkPath(3.2, MAP_HALF * 2, 0, 0, 0);
  mkPath(3.2, MAP_HALF * 2, 0, 0, Math.PI / 2);
  const plaza = new THREE.Mesh(new THREE.CircleGeometry(6, 32), pathMat.clone());
  const pt = pTex.clone();
  pt.repeat.set(4, 4);
  pt.needsUpdate = true;
  (plaza.material as THREE.MeshLambertMaterial).map = pt;
  plaza.rotation.x = -Math.PI / 2;
  plaza.position.y = 0.02;
  plaza.receiveShadow = true;
  group.add(plaza);

  // 中央石碑：月蝕祭壇
  const altar = new THREE.Mesh(
    build([
      { geo: cyl(1.6, 1.8, 0.3, 10), color: STONE_DARK, pos: [0, 0.15, 0] },
      { geo: cyl(1.1, 1.3, 0.3, 10), color: STONE, pos: [0, 0.45, 0] },
      { geo: box(0.6, 2.2, 0.35), color: STONE, pos: [0, 1.6, 0] },
      { geo: box(0.9, 0.2, 0.45), color: STONE_DARK, pos: [0, 2.75, 0] },
    ]),
    lambert,
  );
  altar.castShadow = true;
  altar.receiveShadow = true;
  group.add(altar);
  const runeMat = new THREE.MeshBasicMaterial({ color: 0x9b7bff, transparent: true, opacity: 0.55, blending: THREE.AdditiveBlending, depthWrite: false });
  const rune = new THREE.Mesh(new THREE.RingGeometry(2.6, 2.75, 48), runeMat);
  rune.rotation.x = -Math.PI / 2;
  rune.position.y = 0.04;
  group.add(rune);
  const rune2 = new THREE.Mesh(new THREE.RingGeometry(4.2, 4.3, 6), runeMat);
  rune2.rotation.x = -Math.PI / 2;
  rune2.position.y = 0.04;
  group.add(rune2);
  const orb = new THREE.Mesh(ball(0.22), new THREE.MeshBasicMaterial({ color: 0xc8b6ff }));
  orb.position.set(0, 3.2, 0);
  group.add(orb);

  const clear = (x: number, z: number, r: number) => {
    if (Math.abs(x) < 2.6 || Math.abs(z) < 2.6) return false; // 路上不放
    if (Math.hypot(x, z) < 7.5) return false;
    return Math.hypot(x, z) > r;
  };

  // 靈堂（四座）
  const crypts: [number, number, number][] = [
    [-24, -24, Math.PI / 4],
    [26, -22, -Math.PI / 4],
    [-22, 27, (Math.PI * 3) / 4],
    [25, 25, (-Math.PI * 3) / 4],
  ];
  const cg = cryptGeo();
  for (const [x, z, ry] of crypts) {
    const m = new THREE.Mesh(cg, lambert);
    m.position.set(x, 0, z);
    m.rotation.y = ry + Math.PI;
    m.castShadow = true;
    m.receiveShadow = true;
    group.add(m);
    // 靈堂底座 4.2×5.2，前面台階多 0.5
    const a = ry + Math.PI;
    const ox = Math.sin(a) * 0.25;
    const oz = Math.cos(a) * 0.25;
    colliders.push({ x: x + ox, z: z + oz, r: 3.6, box: { hx: 2.15, hz: 2.9, cos: Math.cos(a), sin: -Math.sin(a) } });
  }
  const nearCrypt = (x: number, z: number) => crypts.some(([cx, cz]) => Math.hypot(x - cx, z - cz) < 5);

  // 墓碑（成排，略為歪斜）
  const hs = headstoneGeos();
  const stones: THREE.Matrix4[][] = hs.map(() => []);
  const tmp = new THREE.Object3D();
  for (let gx = -MAP_HALF + 4; gx < MAP_HALF - 3; gx += 2.6) {
    for (let gz = -MAP_HALF + 4; gz < MAP_HALF - 3; gz += 3.4) {
      if (rnd() < 0.42) continue;
      const x = gx + (rnd() - 0.5) * 0.8;
      const z = gz + (rnd() - 0.5) * 0.6;
      if (!clear(x, z, 8) || nearCrypt(x, z)) continue;
      const k = rnd() < 0.5 ? 0 : rnd() < 0.55 ? 1 : rnd() < 0.6 ? 3 : 2;
      tmp.position.set(x, 0, z);
      tmp.rotation.set((rnd() - 0.5) * 0.12, (rnd() - 0.5) * 0.3 + (x > 0 ? Math.PI : 0), (rnd() - 0.5) * 0.12);
      const s = 0.85 + rnd() * 0.35;
      tmp.scale.set(s, s, s);
      tmp.updateMatrix();
      stones[k].push(tmp.matrix.clone());
      colliders.push({ x, z, r: [0.42, 0.3, 0.32, 0.38][k] * s });
    }
  }
  hs.forEach((g, i) => {
    const im = new THREE.InstancedMesh(g, lambert, stones[i].length);
    stones[i].forEach((m, j) => im.setMatrixAt(j, m));
    im.castShadow = true;
    im.receiveShadow = true;
    group.add(im);
  });

  // 枯樹
  const treeMs: THREE.Matrix4[] = [];
  for (let i = 0; i < 60; i++) {
    const x = (rnd() * 2 - 1) * (MAP_HALF - 3);
    const z = (rnd() * 2 - 1) * (MAP_HALF - 3);
    if (!clear(x, z, 10) || nearCrypt(x, z)) continue;
    tmp.position.set(x, 0, z);
    tmp.rotation.set(0, rnd() * Math.PI * 2, (rnd() - 0.5) * 0.15);
    const s = 0.8 + rnd() * 0.55;
    tmp.scale.set(s, s, s);
    tmp.updateMatrix();
    treeMs.push(tmp.matrix.clone());
    colliders.push({ x, z, r: 0.32 * s });
  }
  const trees = new THREE.InstancedMesh(deadTreeGeo(), lambert, treeMs.length);
  treeMs.forEach((m, j) => trees.setMatrixAt(j, m));
  trees.castShadow = true;
  group.add(trees);

  // 骨頭與蠟燭
  const boneMs: THREE.Matrix4[] = [];
  const candleMs: THREE.Matrix4[] = [];
  const flamePos: THREE.Vector3[] = [];
  for (let i = 0; i < 160; i++) {
    const x = (rnd() * 2 - 1) * (MAP_HALF - 2);
    const z = (rnd() * 2 - 1) * (MAP_HALF - 2);
    if (Math.hypot(x, z) < 6) continue;
    tmp.position.set(x, 0, z);
    tmp.rotation.set(0, rnd() * Math.PI * 2, 0);
    tmp.scale.set(1, 1, 1);
    tmp.updateMatrix();
    if (i % 3 === 0) {
      candleMs.push(tmp.matrix.clone());
      flamePos.push(new THREE.Vector3(x, 0.38, z));
    } else boneMs.push(tmp.matrix.clone());
  }
  const bones = new THREE.InstancedMesh(bonesGeo(), lambert, boneMs.length);
  boneMs.forEach((m, j) => bones.setMatrixAt(j, m));
  group.add(bones);
  const candles = new THREE.InstancedMesh(candleGeo(), lambert, candleMs.length);
  candleMs.forEach((m, j) => candles.setMatrixAt(j, m));
  group.add(candles);

  // 燈籠沿主道
  const lanternMs: THREE.Matrix4[] = [];
  for (let d = 10; d < MAP_HALF - 2; d += 9) {
    for (const [x, z, ry] of [
      [2.3, d, 0],
      [-2.3, -d, Math.PI],
      [d, -2.3, -Math.PI / 2],
      [-d, 2.3, Math.PI / 2],
    ] as [number, number, number][]) {
      tmp.position.set(x, 0, z);
      tmp.rotation.set(0, ry + Math.PI / 2, 0);
      tmp.scale.set(1, 1, 1);
      tmp.updateMatrix();
      lanternMs.push(tmp.matrix.clone());
      colliders.push({ x, z, r: 0.22 });
      const fp = new THREE.Vector3(0.42, 1.55, 0).applyMatrix4(tmp.matrix);
      flamePos.push(fp);
    }
  }
  const lanterns = new THREE.InstancedMesh(lanternGeo(), lambert, lanternMs.length);
  lanternMs.forEach((m, j) => lanterns.setMatrixAt(j, m));
  lanterns.castShadow = true;
  group.add(lanterns);

  // 火光（發光小球，不用真的燈光，手機才跑得動）
  const flameGeo = new THREE.SphereGeometry(1, 8, 6);
  const flameMat = new THREE.MeshBasicMaterial({ color: 0xffb35a });
  const flames = new THREE.InstancedMesh(flameGeo, flameMat, flamePos.length);
  const glowMat = new THREE.MeshBasicMaterial({ color: 0xff8a2a, transparent: true, opacity: 0.18, blending: THREE.AdditiveBlending, depthWrite: false });
  const glows = new THREE.InstancedMesh(flameGeo, glowMat, flamePos.length);
  group.add(flames, glows);

  // 鐵柵欄圍住整個墓園
  const sideLen = MAP_HALF * 2;
  const seg = 10;
  const fg = fenceGeo(seg);
  const fenceMs: THREE.Matrix4[] = [];
  for (let side = 0; side < 4; side++) {
    for (let i = 0; i < sideLen / seg; i++) {
      const t = -MAP_HALF + seg / 2 + i * seg;
      const ry = side % 2 === 0 ? 0 : Math.PI / 2;
      const off = side < 2 ? MAP_HALF : -MAP_HALF;
      if (side % 2 === 0) tmp.position.set(t, 0, off);
      else tmp.position.set(off, 0, t);
      tmp.rotation.set(0, ry, 0);
      tmp.scale.set(1, 1, 1);
      tmp.updateMatrix();
      fenceMs.push(tmp.matrix.clone());
    }
  }
  const fence = new THREE.InstancedMesh(fg, lambert, fenceMs.length);
  fenceMs.forEach((m, j) => fence.setMatrixAt(j, m));
  group.add(fence);

  // 柵欄外的黑森林剪影
  const pineGeo = build([
    { geo: cyl(0.12, 0.18, 1.2, 6), color: 0x1d1a18, pos: [0, 0.6, 0] },
    { geo: cyl(0, 1.6, 3.2, 7), color: 0x17221c, pos: [0, 2.6, 0] },
    { geo: cyl(0, 1.2, 2.4, 7), color: 0x1b2a22, pos: [0, 4.1, 0] },
  ]);
  const pineMs: THREE.Matrix4[] = [];
  for (let i = 0; i < 260; i++) {
    const side = i % 4;
    const along = (rnd() * 2 - 1) * (MAP_HALF + 20);
    const out = MAP_HALF + 3 + rnd() * 22;
    const x = side === 0 ? along : side === 1 ? out : side === 2 ? along : -out;
    const z = side === 0 ? out : side === 1 ? along : side === 2 ? -out : along;
    tmp.position.set(x, 0, z);
    tmp.rotation.set(0, rnd() * 6, 0);
    const s = 1 + rnd() * 1.2;
    tmp.scale.set(s, s, s);
    tmp.updateMatrix();
    pineMs.push(tmp.matrix.clone());
  }
  const pines = new THREE.InstancedMesh(pineGeo, lambert, pineMs.length);
  pineMs.forEach((m, j) => pines.setMatrixAt(j, m));
  group.add(pines);

  // 地面薄霧
  const mistTex = (() => {
    const c = document.createElement("canvas");
    c.width = c.height = 128;
    const g = c.getContext("2d")!;
    const grd = g.createRadialGradient(64, 64, 4, 64, 64, 64);
    grd.addColorStop(0, "rgba(200,200,230,0.55)");
    grd.addColorStop(1, "rgba(200,200,230,0)");
    g.fillStyle = grd;
    g.fillRect(0, 0, 128, 128);
    return new THREE.CanvasTexture(c);
  })();
  const mistMat = new THREE.MeshBasicMaterial({ map: mistTex, transparent: true, opacity: 0.22, depthWrite: false, color: 0xb9b3e6 });
  const mists: THREE.Mesh[] = [];
  for (let i = 0; i < 26; i++) {
    const m = new THREE.Mesh(new THREE.PlaneGeometry(14, 14), mistMat);
    m.rotation.x = -Math.PI / 2;
    m.position.set((rnd() * 2 - 1) * MAP_HALF, 0.25 + rnd() * 0.4, (rnd() * 2 - 1) * MAP_HALF);
    m.userData.speed = 0.3 + rnd() * 0.5;
    mists.push(m);
    group.add(m);
  }

  const update = (t: number, dt: number) => {
    for (let i = 0; i < flamePos.length; i++) {
      const p = flamePos[i];
      const f = 0.075 + Math.sin(t * 9 + i * 1.7) * 0.012 + Math.sin(t * 23 + i) * 0.008;
      tmp.position.copy(p);
      tmp.rotation.set(0, 0, 0);
      tmp.scale.set(f, f * 1.5, f);
      tmp.updateMatrix();
      flames.setMatrixAt(i, tmp.matrix);
      const gs = 0.45 + Math.sin(t * 7 + i * 2.3) * 0.06;
      tmp.scale.set(gs, gs, gs);
      tmp.updateMatrix();
      glows.setMatrixAt(i, tmp.matrix);
    }
    flames.instanceMatrix.needsUpdate = true;
    glows.instanceMatrix.needsUpdate = true;
    for (const m of mists) {
      m.position.x += m.userData.speed * dt;
      if (m.position.x > MAP_HALF + 8) m.position.x = -MAP_HALF - 8;
    }
    rune.rotation.z = t * 0.2;
    rune2.rotation.z = -t * 0.12;
    runeMat.opacity = 0.4 + Math.sin(t * 1.6) * 0.15;
    orb.position.y = 3.2 + Math.sin(t * 1.3) * 0.15;
  };
  update(0, 0);

  return { group, update, fogColor: 0x1b1a2e, colliders };
}

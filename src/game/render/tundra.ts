// 第三章地圖「虛空冰原」：結冰的地面、冰晶叢、積雪岩塊、斷掉的古代石柱，中央浮著虛空水晶，風雪一直下。
import * as THREE from "three";
import type { Collider } from "../core/sim";
import { box, build, cyl, seeded } from "./geo";
import type { MapScene } from "./graveyard";
import { drifters, glowTexture, groundPlane, groundTexture, instanced, mat4, outerRing, scatter } from "./mapkit";

function crystalGeo(): THREE.BufferGeometry {
  return build([
    { geo: cyl(0, 0.35, 2.2, 5), color: 0x9fe6ff, pos: [0, 1.1, 0] },
    { geo: cyl(0, 0.25, 1.5, 5), color: 0x7fc8f0, pos: [0.4, 0.7, 0.1], rot: [0.2, 0, -0.4] },
    { geo: cyl(0, 0.22, 1.3, 5), color: 0xbff0ff, pos: [-0.35, 0.6, -0.15], rot: [-0.2, 0, 0.45] },
    { geo: cyl(0, 0.18, 0.9, 5), color: 0x8fd8ff, pos: [0.1, 0.45, 0.4], rot: [0.5, 0, 0] },
  ]);
}

function snowRockGeo(): THREE.BufferGeometry {
  return build([
    { geo: cyl(0.6, 1.1, 1.2, 6), color: 0x5d6878, pos: [0, 0.6, 0] },
    { geo: cyl(0.2, 0.7, 0.5, 6), color: 0xe8f2ff, pos: [0, 1.35, 0] },
    { geo: cyl(0.5, 0.75, 0.7, 6), color: 0x6a7686, pos: [0.9, 0.35, 0.3] },
    { geo: cyl(0.1, 0.5, 0.25, 6), color: 0xe8f2ff, pos: [0.9, 0.8, 0.3] },
  ]);
}

function pillarGeo(): THREE.BufferGeometry {
  const st = 0x8a93a3;
  return build([
    { geo: box(1.2, 0.3, 1.2), color: 0x6a7282, pos: [0, 0.15, 0] },
    { geo: cyl(0.4, 0.45, 3.2, 8), color: st, pos: [0, 1.9, 0] },
    { geo: cyl(0.4, 0.4, 0.3, 8), color: 0xe8f2ff, pos: [0, 3.55, 0] },
  ]);
}

function brokenPillarGeo(): THREE.BufferGeometry {
  const st = 0x8a93a3;
  return build([
    { geo: box(1.2, 0.3, 1.2), color: 0x6a7282, pos: [0, 0.15, 0] },
    { geo: cyl(0.4, 0.45, 1.3, 8), color: st, pos: [0, 0.95, 0] },
    { geo: cyl(0.4, 0.4, 1.6, 8), color: st, pos: [1.2, 0.4, 0.3], rot: [0, 0.4, Math.PI / 2] },
    { geo: box(0.8, 0.1, 0.8), color: 0xe8f2ff, pos: [0, 1.62, 0] },
  ]);
}

function iceBergGeo(): THREE.BufferGeometry {
  return build([
    { geo: cyl(0.5, 2.2, 5, 6), color: 0x9fc8e8, pos: [0, 2.5, 0] },
    { geo: cyl(0, 1.2, 3, 6), color: 0xd8f0ff, pos: [1.2, 1.5, 0.6] },
  ]);
}

export function buildTundra(): MapScene {
  const group = new THREE.Group();
  const rnd = seeded(4041);
  const colliders: Collider[] = [{ x: 0, z: 0, r: 2.2 }];
  const lambert = new THREE.MeshLambertMaterial({ vertexColors: true });
  const icy = new THREE.MeshLambertMaterial({ vertexColors: true, emissive: 0x0e2a3a, transparent: true, opacity: 0.92 });

  group.add(groundPlane(groundTexture("#9aaec4", ["rgba(220,235,250,A)", "rgba(150,175,200,A)", "rgba(120,150,185,A)", "rgba(240,248,255,A)"], null, 41), 0xd8e4f0));

  // 冰裂紋
  const crackTex = (() => {
    const c = document.createElement("canvas");
    c.width = c.height = 512;
    const g = c.getContext("2d")!;
    const r = seeded(9);
    g.strokeStyle = "rgba(120,200,255,0.55)";
    g.lineWidth = 2;
    for (let i = 0; i < 30; i++) {
      let x = r() * 512;
      let y = r() * 512;
      g.beginPath();
      g.moveTo(x, y);
      for (let k = 0; k < 6; k++) {
        x += (r() - 0.5) * 80;
        y += (r() - 0.5) * 80;
        g.lineTo(x, y);
      }
      g.stroke();
    }
    const t = new THREE.CanvasTexture(c);
    t.wrapS = t.wrapT = THREE.RepeatWrapping;
    t.repeat.set(10, 10);
    return t;
  })();
  const cracks = new THREE.Mesh(
    new THREE.PlaneGeometry(200, 200),
    new THREE.MeshBasicMaterial({ map: crackTex, transparent: true, opacity: 0.6, depthWrite: false, blending: THREE.AdditiveBlending }),
  );
  cracks.rotation.x = -Math.PI / 2;
  cracks.position.y = 0.01;
  group.add(cracks);

  // 中央：浮在空中的虛空水晶
  const base = new THREE.Mesh(
    build([
      { geo: cyl(2.2, 2.5, 0.35, 8), color: 0x5a6476, pos: [0, 0.17, 0] },
      { geo: cyl(1.4, 1.7, 0.3, 8), color: 0x7a8496, pos: [0, 0.5, 0] },
    ]),
    lambert,
  );
  group.add(base);
  const voidMat = new THREE.MeshLambertMaterial({ color: 0x8a5aff, emissive: 0x5a2acf });
  const core = new THREE.Mesh(new THREE.OctahedronGeometry(1.0), voidMat);
  core.scale.set(0.8, 1.5, 0.8);
  core.position.y = 2.6;
  group.add(core);
  const halo = new THREE.Mesh(
    new THREE.PlaneGeometry(6, 6),
    new THREE.MeshBasicMaterial({ map: glowTexture("150,110,255"), transparent: true, opacity: 0.6, depthWrite: false, blending: THREE.AdditiveBlending }),
  );
  halo.rotation.x = -Math.PI / 2;
  halo.position.y = 0.06;
  group.add(halo);

  // 古代石柱環繞中央
  const pillarMs: THREE.Matrix4[] = [];
  const brokenMs: THREE.Matrix4[] = [];
  for (let i = 0; i < 10; i++) {
    const a = (i / 10) * Math.PI * 2 + 0.3;
    const x = Math.sin(a) * 8;
    const z = Math.cos(a) * 8;
    if (Math.abs(x) < 2.6 || Math.abs(z) < 2.6) continue;
    (i % 3 === 0 ? brokenMs : pillarMs).push(mat4(x, 0, z, a, 1));
    colliders.push({ x, z, r: 0.6 });
  }
  scatter(rnd, 30, 14, colliders, (x, z) => {
    (rnd() < 0.5 ? brokenMs : pillarMs).push(mat4(x, 0, z, rnd() * 6, 0.9 + rnd() * 0.3));
    colliders.push({ x, z, r: 0.6 });
  });
  group.add(instanced(pillarGeo(), lambert, pillarMs), instanced(brokenPillarGeo(), lambert, brokenMs));

  // 冰晶叢、積雪岩塊
  const crystalMs: THREE.Matrix4[] = [];
  const rockMs: THREE.Matrix4[] = [];
  const glowSpots: THREE.Vector3[] = [];
  scatter(rnd, 170, 9, colliders, (x, z) => {
    const s = 0.8 + rnd() * 0.7;
    if (rnd() < 0.45) {
      crystalMs.push(mat4(x, 0, z, rnd() * 6, s));
      colliders.push({ x, z, r: 0.45 * s });
      glowSpots.push(new THREE.Vector3(x, 0.05, z));
    } else {
      rockMs.push(mat4(x, 0, z, rnd() * 6, s));
      colliders.push({ x, z, r: 0.95 * s });
    }
  });
  group.add(instanced(crystalGeo(), icy, crystalMs), instanced(snowRockGeo(), lambert, rockMs));
  const glow = new THREE.InstancedMesh(
    new THREE.PlaneGeometry(2.4, 2.4),
    new THREE.MeshBasicMaterial({ map: glowTexture("130,210,255"), transparent: true, opacity: 0.45, depthWrite: false, blending: THREE.AdditiveBlending }),
    Math.max(1, glowSpots.length),
  );
  glowSpots.forEach((v, i) => glow.setMatrixAt(i, mat4(v.x, v.y, v.z, 0, 1, -Math.PI / 2)));
  group.add(glow);

  // 小雪堆（不擋路）
  const moundMs: THREE.Matrix4[] = [];
  for (let i = 0; i < 200; i++) {
    const x = (rnd() * 2 - 1) * 68;
    const z = (rnd() * 2 - 1) * 68;
    if (Math.hypot(x, z) < 5) continue;
    moundMs.push(mat4(x, -0.1, z, rnd() * 6, 0.6 + rnd() * 0.9));
  }
  group.add(instanced(build([{ geo: cyl(0.3, 0.9, 0.35, 7), color: 0xf0f6ff }]), lambert, moundMs, false));

  outerRing(group, iceBergGeo(), icy, 220, 88, [1.0, 2.2]);

  const snow = drifters(group, { count: 420, color: 0xffffff, size: 0.16, height: [0, 9], vy: -1.6, drift: 2.4, opacity: 0.85 }, 6);
  const update = (t: number, dt: number, cx = 0, cz = 0) => {
    snow(t, dt, cx, cz);
    core.rotation.y = t * 0.6;
    core.position.y = 2.6 + Math.sin(t * 1.2) * 0.2;
    voidMat.emissiveIntensity = 0.8 + Math.sin(t * 2) * 0.3;
  };
  return {
    group,
    update,
    colliders,
    fogColor: 0x3a4a66,
    fogDensity: 0.02,
    lights: { sky: 0xd8e8ff, ground: 0x6a7a90, hemi: 1.3, ambient: 0x8a9ac0, ambientI: 0.55, sun: 0xe8f0ff, sunI: 1.4 },
  };
}

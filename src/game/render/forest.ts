// 第二章地圖「暗影森林」：高大的黑松、發光蘑菇、倒木、苔石，中央是被封印的古樹祭壇，螢火蟲到處飄。
import * as THREE from "three";
import type { Collider } from "../core/sim";
import { ball, box, build, cyl, seeded } from "./geo";
import type { MapScene } from "./graveyard";
import { drifters, glowTexture, groundPlane, groundTexture, instanced, mat4, outerRing, scatter } from "./mapkit";

function pineGeo(): THREE.BufferGeometry {
  return build([
    { geo: cyl(0.22, 0.34, 2.2, 7), color: 0x2e241c, pos: [0, 1.1, 0] },
    { geo: cyl(0, 2.0, 3.0, 8), color: 0x1c3324, pos: [0, 3.2, 0] },
    { geo: cyl(0, 1.6, 2.6, 8), color: 0x22402b, pos: [0, 4.6, 0] },
    { geo: cyl(0, 1.1, 2.0, 8), color: 0x2a4d33, pos: [0, 5.8, 0] },
  ]);
}

function oakGeo(): THREE.BufferGeometry {
  return build([
    { geo: cyl(0.3, 0.45, 2.6, 8), color: 0x3a2c22, pos: [0, 1.3, 0] },
    { geo: cyl(0.08, 0.15, 1.4, 6), color: 0x3a2c22, pos: [0.6, 2.6, 0], rot: [0, 0, -0.8] },
    { geo: ball(1.6, 9, 7), color: 0x24452c, pos: [0, 3.6, 0], scale: [1.2, 0.85, 1.2] },
    { geo: ball(1.1, 8, 6), color: 0x2d5636, pos: [0.9, 3.4, 0.4] },
    { geo: ball(1.0, 8, 6), color: 0x1f3d27, pos: [-0.8, 3.2, -0.5] },
    { geo: cyl(0.5, 0.7, 0.25, 8), color: 0x2a2018, pos: [0, 0.12, 0] },
  ]);
}

function mushroomGeo(): THREE.BufferGeometry {
  return build([
    { geo: cyl(0.06, 0.08, 0.35, 6), color: 0xe8e0d0, pos: [0, 0.17, 0] },
    { geo: ball(0.2, 8, 5), color: 0x58e0c8, pos: [0, 0.36, 0], scale: [1, 0.55, 1] },
    { geo: cyl(0.04, 0.05, 0.22, 6), color: 0xe8e0d0, pos: [0.22, 0.11, 0.1] },
    { geo: ball(0.13, 8, 5), color: 0x9a7bff, pos: [0.22, 0.24, 0.1], scale: [1, 0.55, 1] },
  ]);
}

function bushGeo(): THREE.BufferGeometry {
  return build([
    { geo: ball(0.6, 7, 5), color: 0x1f3a26, pos: [0, 0.35, 0], scale: [1.3, 0.7, 1] },
    { geo: ball(0.45, 7, 5), color: 0x284a30, pos: [0.4, 0.4, 0.2] },
  ]);
}

function logGeo(): THREE.BufferGeometry {
  return build([
    { geo: cyl(0.35, 0.4, 4, 9), color: 0x40312a, pos: [0, 0.35, 0], rot: [0, 0, Math.PI / 2] },
    { geo: cyl(0.3, 0.3, 0.05, 9), color: 0x8a6a4a, pos: [2.0, 0.35, 0], rot: [0, 0, Math.PI / 2] },
    { geo: box(1.2, 0.12, 0.5), color: 0x3e6a34, pos: [-0.5, 0.72, 0] },
  ]);
}

function mossRockGeo(): THREE.BufferGeometry {
  return build([
    { geo: ball(0.9, 7, 5), color: 0x5a5e55, pos: [0, 0.4, 0], scale: [1.2, 0.7, 1] },
    { geo: ball(0.55, 7, 5), color: 0x4a6a3a, pos: [0.1, 0.8, 0], scale: [1.3, 0.4, 1.1] },
  ]);
}

export function buildForest(): MapScene {
  const group = new THREE.Group();
  const rnd = seeded(3031);
  const colliders: Collider[] = [{ x: 0, z: 0, r: 2.4 }];
  const lambert = new THREE.MeshLambertMaterial({ vertexColors: true });

  group.add(
    groundPlane(
      groundTexture("#1c2a1e", ["rgba(40,62,38,A)", "rgba(20,30,22,A)", "rgba(58,48,34,A)", "rgba(30,52,44,A)"], "rgba(70,110,70,A)", 31),
      0xb0c4b0,
    ),
  );

  // 中央：封印古樹的石圈
  const altar = new THREE.Mesh(
    build([
      { geo: cyl(2.4, 2.6, 0.3, 12), color: 0x4a4e48, pos: [0, 0.15, 0] },
      { geo: cyl(0.55, 0.9, 3.4, 9), color: 0x2a221c, pos: [0, 1.9, 0] },
      { geo: cyl(0.12, 0.25, 1.8, 6), color: 0x2a221c, pos: [0.8, 3.4, 0], rot: [0, 0, -0.9] },
      { geo: cyl(0.12, 0.25, 1.8, 6), color: 0x2a221c, pos: [-0.7, 3.5, 0.3], rot: [0.3, 0, 0.9] },
      { geo: ball(1.4, 9, 7), color: 0x2f6a4a, pos: [0, 4.2, 0], scale: [1.3, 0.7, 1.3] },
    ]),
    lambert,
  );
  altar.castShadow = true;
  group.add(altar);
  const stones: THREE.Matrix4[] = [];
  for (let i = 0; i < 8; i++) {
    const a = (i / 8) * Math.PI * 2;
    const x = Math.sin(a) * 5.2;
    const z = Math.cos(a) * 5.2;
    if (Math.abs(x) < 2.5 || Math.abs(z) < 2.5) continue;
    stones.push(mat4(x, 0, z, a, 1));
    colliders.push({ x, z, r: 0.45 });
  }
  group.add(instanced(build([{ geo: box(0.7, 2.2, 0.5), color: 0x5d6160, pos: [0, 1.1, 0] }, { geo: box(0.75, 0.15, 0.55), color: 0x3e6a34, pos: [0, 2.25, 0] }]), lambert, stones));
  const sealMat = new THREE.MeshBasicMaterial({ color: 0x58e0c8, transparent: true, opacity: 0.5, blending: THREE.AdditiveBlending, depthWrite: false });
  const seal = new THREE.Mesh(new THREE.RingGeometry(3.4, 3.55, 5), sealMat);
  seal.rotation.x = -Math.PI / 2;
  seal.position.y = 0.05;
  group.add(seal);

  // 林間小路：土色的十字
  const pathMat = new THREE.MeshLambertMaterial({ color: 0x3e3326, transparent: true, opacity: 0.75, depthWrite: false });
  for (const ry of [0, Math.PI / 2]) {
    const m = new THREE.Mesh(new THREE.PlaneGeometry(3.0, 140), pathMat);
    m.rotation.set(-Math.PI / 2, 0, ry);
    m.position.y = 0.012;
    m.receiveShadow = true;
    group.add(m);
  }

  // 倒木（長方形擋路）
  const logMs: THREE.Matrix4[] = [];
  scatter(rnd, 26, 12, colliders, (x, z) => {
    const ry = rnd() * Math.PI;
    logMs.push(mat4(x, 0, z, ry, 1));
    colliders.push({ x, z, r: 2.1, box: { hx: 2.0, hz: 0.4, cos: Math.cos(ry), sin: -Math.sin(ry) } });
  });
  group.add(instanced(logGeo(), lambert, logMs));

  // 大樹與松樹
  const pineMs: THREE.Matrix4[] = [];
  const oakMs: THREE.Matrix4[] = [];
  scatter(rnd, 150, 9, colliders, (x, z) => {
    const s = 0.8 + rnd() * 0.5;
    if (rnd() < 0.6) {
      pineMs.push(mat4(x, 0, z, rnd() * 6, s));
      colliders.push({ x, z, r: 0.38 * s });
    } else {
      oakMs.push(mat4(x, 0, z, rnd() * 6, s));
      colliders.push({ x, z, r: 0.5 * s });
    }
  });
  group.add(instanced(pineGeo(), lambert, pineMs), instanced(oakGeo(), lambert, oakMs));

  // 苔石
  const rockMs: THREE.Matrix4[] = [];
  scatter(rnd, 40, 8, colliders, (x, z) => {
    const s = 0.8 + rnd() * 0.6;
    rockMs.push(mat4(x, 0, z, rnd() * 6, s));
    colliders.push({ x, z, r: 0.9 * s });
  });
  group.add(instanced(mossRockGeo(), lambert, rockMs));

  // 不擋路的：灌木、發光蘑菇
  const bushMs: THREE.Matrix4[] = [];
  const shroomMs: THREE.Matrix4[] = [];
  const glowSpots: THREE.Vector3[] = [];
  for (let i = 0; i < 260; i++) {
    const x = (rnd() * 2 - 1) * 68;
    const z = (rnd() * 2 - 1) * 68;
    if (Math.hypot(x, z) < 6) continue;
    if (i % 3 === 0) {
      shroomMs.push(mat4(x, 0, z, rnd() * 6, 0.8 + rnd() * 0.6));
      glowSpots.push(new THREE.Vector3(x, 0.06, z));
    } else bushMs.push(mat4(x, 0, z, rnd() * 6, 0.7 + rnd() * 0.6));
  }
  group.add(instanced(bushGeo(), lambert, bushMs, false));
  group.add(instanced(mushroomGeo(), new THREE.MeshLambertMaterial({ vertexColors: true, emissive: 0x1a5a50 }), shroomMs, false));
  const glow = new THREE.InstancedMesh(
    new THREE.PlaneGeometry(1.6, 1.6),
    new THREE.MeshBasicMaterial({ map: glowTexture("88,224,200"), transparent: true, opacity: 0.55, depthWrite: false, blending: THREE.AdditiveBlending }),
    glowSpots.length,
  );
  glowSpots.forEach((v, i) => glow.setMatrixAt(i, mat4(v.x, v.y, v.z, 0, 1, -Math.PI / 2)));
  group.add(glow);

  outerRing(group, pineGeo(), lambert, 320, 77, [1.1, 2.0]);

  const fireflies = drifters(group, { count: 140, color: 0xc8ff7a, size: 0.28, height: [0.4, 3.2], vy: 0.15, drift: 0.8, blink: true }, 5);
  const update = (t: number, dt: number, cx = 0, cz = 0) => {
    fireflies(t, dt, cx, cz);
    seal.rotation.z = t * 0.15;
    sealMat.opacity = 0.35 + Math.sin(t * 1.3) * 0.15;
  };
  return {
    group,
    update,
    colliders,
    fogColor: 0x0f1d18,
    fogDensity: 0.022,
    lights: { sky: 0x8ad0b0, ground: 0x2a2a1a, hemi: 1.9, ambient: 0x4a6a60, ambientI: 1.05, sun: 0xa8d8c0, sunI: 1.3 },
  };
}

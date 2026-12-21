// 第四章地圖「煉獄深淵」：黑色玄武岩地面、發光的岩漿河、黑曜石尖柱、骨堆，中央是燃燒的魔王祭壇，火星往上飄。
import * as THREE from "three";
import type { Collider } from "../core/sim";
import { ball, box, build, cyl, seeded } from "./geo";
import type { MapScene } from "./graveyard";
import { drifters, glowTexture, groundPlane, groundTexture, instanced, mat4, outerRing, scatter } from "./mapkit";

function spireGeo(): THREE.BufferGeometry {
  return build([
    { geo: cyl(0, 0.7, 3.6, 5), color: 0x1e1620, pos: [0, 1.8, 0] },
    { geo: cyl(0, 0.45, 2.2, 5), color: 0x2a1d28, pos: [0.6, 1.1, 0.2], rot: [0.1, 0, -0.25] },
    { geo: cyl(0, 0.35, 1.6, 5), color: 0x241a22, pos: [-0.5, 0.8, -0.2], rot: [-0.1, 0, 0.3] },
  ]);
}

function boulderGeo(): THREE.BufferGeometry {
  return build([
    { geo: ball(1.0, 6, 4), color: 0x2a2424, pos: [0, 0.45, 0], scale: [1.2, 0.75, 1] },
    { geo: box(0.9, 0.06, 0.08), color: 0xff6a1a, pos: [0, 0.75, 0.55], rot: [0, 0.3, 0] },
  ]);
}

function bonePileGeo(): THREE.BufferGeometry {
  const b = 0xcfc0a8;
  return build([
    { geo: ball(0.14, 7, 5), color: b, pos: [0, 0.12, 0] },
    { geo: box(0.6, 0.06, 0.06), color: b, pos: [0.2, 0.05, 0.1], rot: [0, 0.6, 0] },
    { geo: box(0.5, 0.06, 0.06), color: b, pos: [-0.1, 0.06, -0.15], rot: [0, -0.4, 0] },
    { geo: cyl(0.02, 0.05, 0.35, 5), color: b, pos: [0.3, 0.12, -0.2], rot: [0, 0, 1.2] },
  ]);
}

function brazierGeo(): THREE.BufferGeometry {
  return build([
    { geo: cyl(0.12, 0.2, 1.3, 6), color: 0x2a1d1d, pos: [0, 0.65, 0] },
    { geo: cyl(0.5, 0.25, 0.4, 8), color: 0x3a2828, pos: [0, 1.45, 0] },
  ]);
}

function lavaTexture(): THREE.CanvasTexture {
  const c = document.createElement("canvas");
  c.width = c.height = 256;
  const g = c.getContext("2d")!;
  g.fillStyle = "#ff5a10";
  g.fillRect(0, 0, 256, 256);
  const r = seeded(13);
  for (let i = 0; i < 160; i++) {
    g.fillStyle = r() < 0.5 ? `rgba(255,${180 + r() * 60},60,${0.3 + r() * 0.4})` : `rgba(120,20,0,${0.3 + r() * 0.4})`;
    g.beginPath();
    g.ellipse(r() * 256, r() * 256, 6 + r() * 20, 4 + r() * 10, r() * 3, 0, Math.PI * 2);
    g.fill();
  }
  const t = new THREE.CanvasTexture(c);
  t.wrapS = t.wrapT = THREE.RepeatWrapping;
  t.colorSpace = THREE.SRGBColorSpace;
  return t;
}

export function buildInferno(): MapScene {
  const group = new THREE.Group();
  const rnd = seeded(5051);
  const colliders: Collider[] = [{ x: 0, z: 0, r: 2.6 }];
  const lambert = new THREE.MeshLambertMaterial({ vertexColors: true });

  // 地面：黑色岩石，縫裡透出紅光
  const glowCracks = (() => {
    const c = document.createElement("canvas");
    c.width = c.height = 512;
    const g = c.getContext("2d")!;
    g.fillStyle = "#000";
    g.fillRect(0, 0, 512, 512);
    const r = seeded(17);
    g.strokeStyle = "rgba(255,90,20,0.9)";
    for (let i = 0; i < 22; i++) {
      let x = r() * 512;
      let y = r() * 512;
      g.lineWidth = 1 + r() * 1.5;
      g.beginPath();
      g.moveTo(x, y);
      for (let k = 0; k < 5; k++) {
        x += (r() - 0.5) * 70;
        y += (r() - 0.5) * 70;
        g.lineTo(x, y);
      }
      g.stroke();
    }
    const t = new THREE.CanvasTexture(c);
    t.wrapS = t.wrapT = THREE.RepeatWrapping;
    t.repeat.set(12, 12);
    return t;
  })();
  group.add(groundPlane(groundTexture("#2a1e1c", ["rgba(60,40,36,A)", "rgba(20,14,14,A)", "rgba(80,40,26,A)"], null, 51), 0xc8b0a8, glowCracks));

  // 岩漿河：兩條斜斜流過，不擋路但很亮
  const lavaTex = lavaTexture();
  const lavaMat = new THREE.MeshBasicMaterial({ map: lavaTex, color: 0xffffff });
  const rivers: THREE.Mesh[] = [];
  for (const [x, z, ry, len] of [
    [-30, 10, 0.6, 90],
    [32, -14, -0.5, 80],
  ] as [number, number, number, number][]) {
    const t = lavaTex.clone();
    t.repeat.set(1, len / 6);
    t.needsUpdate = true;
    const m = new THREE.Mesh(new THREE.PlaneGeometry(4, len), new THREE.MeshBasicMaterial({ map: t }));
    m.rotation.set(-Math.PI / 2, 0, ry);
    m.position.set(x, 0.02, z);
    group.add(m);
    rivers.push(m);
    const edge = new THREE.Mesh(
      new THREE.PlaneGeometry(9, len + 4),
      new THREE.MeshBasicMaterial({ map: glowTexture("255,90,20"), transparent: true, opacity: 0.5, depthWrite: false, blending: THREE.AdditiveBlending }),
    );
    edge.rotation.set(-Math.PI / 2, 0, ry);
    edge.position.set(x, 0.03, z);
    group.add(edge);
  }
  void lavaMat;

  // 中央：魔王祭壇
  const altar = new THREE.Mesh(
    build([
      { geo: cyl(2.6, 2.9, 0.4, 6), color: 0x241a1a, pos: [0, 0.2, 0] },
      { geo: cyl(1.6, 1.9, 0.5, 6), color: 0x3a2626, pos: [0, 0.65, 0] },
      { geo: cyl(0.2, 0.45, 2.8, 5), color: 0x1a1214, pos: [-1.1, 2.0, 0], rot: [0, 0, 0.25] },
      { geo: cyl(0.2, 0.45, 2.8, 5), color: 0x1a1214, pos: [1.1, 2.0, 0], rot: [0, 0, -0.25] },
      { geo: ball(0.45, 8, 6), color: 0xe8dcc0, pos: [0, 1.25, 0] },
    ]),
    lambert,
  );
  altar.castShadow = true;
  group.add(altar);
  const fireCore = new THREE.Mesh(new THREE.SphereGeometry(0.6, 10, 8), new THREE.MeshBasicMaterial({ color: 0xffa040 }));
  fireCore.position.y = 2.2;
  const fireGlow = new THREE.Mesh(
    new THREE.SphereGeometry(1.4, 10, 8),
    new THREE.MeshBasicMaterial({ color: 0xff5a10, transparent: true, opacity: 0.25, blending: THREE.AdditiveBlending, depthWrite: false }),
  );
  fireCore.add(fireGlow);
  group.add(fireCore);

  // 黑曜石尖柱、岩塊、火盆
  const spireMs: THREE.Matrix4[] = [];
  const boulderMs: THREE.Matrix4[] = [];
  const brazierMs: THREE.Matrix4[] = [];
  const flames: THREE.Vector3[] = [];
  const nearLava = (x: number, z: number) => rivers.some((m) => {
    const dx = x - m.position.x;
    const dz = z - m.position.z;
    const a = m.rotation.z;
    const along = dx * Math.sin(a) + dz * Math.cos(a);
    const across = dx * Math.cos(a) - dz * Math.sin(a);
    return Math.abs(across) < 4 && Math.abs(along) < 48;
  });
  scatter(rnd, 170, 9, colliders, (x, z) => {
    if (nearLava(x, z)) return;
    const s = 0.8 + rnd() * 0.6;
    const k = rnd();
    if (k < 0.45) {
      spireMs.push(mat4(x, 0, z, rnd() * 6, s));
      colliders.push({ x, z, r: 0.6 * s });
    } else if (k < 0.88) {
      boulderMs.push(mat4(x, 0, z, rnd() * 6, s));
      colliders.push({ x, z, r: 1.0 * s });
    } else {
      brazierMs.push(mat4(x, 0, z, 0, 1));
      colliders.push({ x, z, r: 0.35 });
      flames.push(new THREE.Vector3(x, 1.75, z));
    }
  });
  group.add(instanced(spireGeo(), lambert, spireMs), instanced(boulderGeo(), new THREE.MeshLambertMaterial({ vertexColors: true, emissive: 0x200800 }), boulderMs), instanced(brazierGeo(), lambert, brazierMs));
  const flameMesh = new THREE.InstancedMesh(new THREE.SphereGeometry(1, 8, 6), new THREE.MeshBasicMaterial({ color: 0xffa040 }), Math.max(1, flames.length));
  const flameGlow = new THREE.InstancedMesh(
    new THREE.SphereGeometry(1, 8, 6),
    new THREE.MeshBasicMaterial({ color: 0xff5a10, transparent: true, opacity: 0.2, blending: THREE.AdditiveBlending, depthWrite: false }),
    Math.max(1, flames.length),
  );
  group.add(flameMesh, flameGlow);

  const boneMs: THREE.Matrix4[] = [];
  for (let i = 0; i < 140; i++) {
    const x = (rnd() * 2 - 1) * 68;
    const z = (rnd() * 2 - 1) * 68;
    if (Math.hypot(x, z) < 6 || nearLava(x, z)) continue;
    boneMs.push(mat4(x, 0, z, rnd() * 6, 0.8 + rnd() * 0.6));
  }
  group.add(instanced(bonePileGeo(), lambert, boneMs, false));

  outerRing(group, spireGeo(), lambert, 260, 99, [1.6, 3.2]);

  const embers = drifters(group, { count: 260, color: 0xff8a2a, size: 0.18, height: [0, 8], vy: 1.4, drift: 1.2, opacity: 0.9 }, 7);
  const update = (t: number, dt: number, cx = 0, cz = 0) => {
    embers(t, dt, cx, cz);
    for (const m of rivers) {
      const map = (m.material as THREE.MeshBasicMaterial).map!;
      map.offset.y = (t * 0.04) % 1;
    }
    const s = 0.55 + Math.sin(t * 8) * 0.05;
    fireCore.scale.setScalar(s / 0.55);
    for (let i = 0; i < flames.length; i++) {
      const f = flames[i];
      const k = 0.16 + Math.sin(t * 9 + i * 1.7) * 0.03;
      flameMesh.setMatrixAt(i, mat4(f.x, f.y, f.z, 0, k));
      flameGlow.setMatrixAt(i, mat4(f.x, f.y, f.z, 0, 0.6 + Math.sin(t * 7 + i) * 0.08));
    }
    flameMesh.instanceMatrix.needsUpdate = flameGlow.instanceMatrix.needsUpdate = true;
  };
  update(0, 0);
  return {
    group,
    update,
    colliders,
    fogColor: 0x2a0f0c,
    fogDensity: 0.02,
    lights: { sky: 0xff9a6a, ground: 0x3a1a10, hemi: 1.3, ambient: 0x6a3a30, ambientI: 0.8, sun: 0xffb08a, sunI: 1.2 },
  };
}

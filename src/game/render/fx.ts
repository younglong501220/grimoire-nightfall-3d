// 特效：發光粒子、擴散光環、落雷。全部用物件池，避免每幀新建物件。
import * as THREE from "three";

const MAX_DT = 0.05;

// ───────── 粒子 ─────────
const P_VERT = `
attribute float aSize;
attribute float aAlpha;
attribute vec3 aColor;
varying float vAlpha;
varying vec3 vColor;
uniform float uScale;
void main() {
  vAlpha = aAlpha;
  vColor = aColor;
  vec4 mv = modelViewMatrix * vec4(position, 1.0);
  gl_PointSize = aSize * uScale / -mv.z;
  gl_Position = projectionMatrix * mv;
}`;
const P_FRAG = `
varying float vAlpha;
varying vec3 vColor;
void main() {
  vec2 c = gl_PointCoord - 0.5;
  float d = length(c);
  if (d > 0.5) discard;
  float a = smoothstep(0.5, 0.0, d);
  gl_FragColor = vec4(vColor * (0.6 + a), a * vAlpha);
}`;

export class Particles {
  readonly points: THREE.Points;
  private pos: Float32Array;
  private vel: Float32Array;
  private col: Float32Array;
  private size: Float32Array;
  private alpha: Float32Array;
  private life: Float32Array;
  private maxLife: Float32Array;
  private baseSize: Float32Array;
  private grav: Float32Array;
  private next = 0;
  private geo: THREE.BufferGeometry;
  readonly mat: THREE.ShaderMaterial;
  /** 特效量（畫質設定用） */
  scale = 1;

  constructor(readonly max = 2400) {
    this.pos = new Float32Array(max * 3);
    this.vel = new Float32Array(max * 3);
    this.col = new Float32Array(max * 3);
    this.size = new Float32Array(max);
    this.alpha = new Float32Array(max);
    this.life = new Float32Array(max);
    this.maxLife = new Float32Array(max);
    this.baseSize = new Float32Array(max);
    this.grav = new Float32Array(max);
    this.geo = new THREE.BufferGeometry();
    this.geo.setAttribute("position", new THREE.BufferAttribute(this.pos, 3).setUsage(THREE.DynamicDrawUsage));
    this.geo.setAttribute("aColor", new THREE.BufferAttribute(this.col, 3).setUsage(THREE.DynamicDrawUsage));
    this.geo.setAttribute("aSize", new THREE.BufferAttribute(this.size, 1).setUsage(THREE.DynamicDrawUsage));
    this.geo.setAttribute("aAlpha", new THREE.BufferAttribute(this.alpha, 1).setUsage(THREE.DynamicDrawUsage));
    this.mat = new THREE.ShaderMaterial({
      vertexShader: P_VERT,
      fragmentShader: P_FRAG,
      uniforms: { uScale: { value: 300 } },
      transparent: true,
      depthWrite: false,
      blending: THREE.AdditiveBlending,
    });
    this.points = new THREE.Points(this.geo, this.mat);
    this.points.frustumCulled = false;
  }

  /** 噴一團粒子 */
  burst(x: number, y: number, z: number, color: number, count: number, speed = 3, size = 0.35, life = 0.6, gravity = -2, spreadY = 1): void {
    const n = Math.max(1, Math.round(count * this.scale));
    const c = new THREE.Color(color);
    for (let i = 0; i < n; i++) {
      const k = this.next;
      this.next = (this.next + 1) % this.max;
      const a = Math.random() * Math.PI * 2;
      const up = (Math.random() * 0.9 + 0.1) * spreadY;
      const s = speed * (0.4 + Math.random() * 0.8);
      this.pos[k * 3] = x;
      this.pos[k * 3 + 1] = y;
      this.pos[k * 3 + 2] = z;
      this.vel[k * 3] = Math.cos(a) * s;
      this.vel[k * 3 + 1] = up * s;
      this.vel[k * 3 + 2] = Math.sin(a) * s;
      this.col[k * 3] = c.r;
      this.col[k * 3 + 1] = c.g;
      this.col[k * 3 + 2] = c.b;
      this.baseSize[k] = size * (0.6 + Math.random() * 0.8);
      this.life[k] = this.maxLife[k] = life * (0.6 + Math.random() * 0.7);
      this.grav[k] = gravity;
    }
  }

  /** 一顆往指定方向飄的粒子（拖尾用） */
  emit(x: number, y: number, z: number, vx: number, vy: number, vz: number, color: number, size: number, life: number): void {
    if (this.scale < 1 && Math.random() > this.scale) return;
    const k = this.next;
    this.next = (this.next + 1) % this.max;
    const c = new THREE.Color(color);
    this.pos[k * 3] = x;
    this.pos[k * 3 + 1] = y;
    this.pos[k * 3 + 2] = z;
    this.vel[k * 3] = vx;
    this.vel[k * 3 + 1] = vy;
    this.vel[k * 3 + 2] = vz;
    this.col[k * 3] = c.r;
    this.col[k * 3 + 1] = c.g;
    this.col[k * 3 + 2] = c.b;
    this.baseSize[k] = size;
    this.life[k] = this.maxLife[k] = life;
    this.grav[k] = 0;
  }

  update(dt: number): void {
    dt = Math.min(dt, MAX_DT);
    for (let k = 0; k < this.max; k++) {
      if (this.life[k] <= 0) {
        if (this.alpha[k] !== 0) {
          this.alpha[k] = 0;
          this.size[k] = 0;
        }
        continue;
      }
      this.life[k] -= dt;
      const t = Math.max(0, this.life[k] / this.maxLife[k]);
      this.vel[k * 3 + 1] += this.grav[k] * dt;
      const drag = Math.exp(-1.8 * dt);
      this.vel[k * 3] *= drag;
      this.vel[k * 3 + 2] *= drag;
      this.pos[k * 3] += this.vel[k * 3] * dt;
      this.pos[k * 3 + 1] = Math.max(0.03, this.pos[k * 3 + 1] + this.vel[k * 3 + 1] * dt);
      this.pos[k * 3 + 2] += this.vel[k * 3 + 2] * dt;
      this.alpha[k] = t;
      this.size[k] = this.baseSize[k] * (0.4 + t * 0.6);
    }
    (this.geo.attributes.position as THREE.BufferAttribute).needsUpdate = true;
    (this.geo.attributes.aColor as THREE.BufferAttribute).needsUpdate = true;
    (this.geo.attributes.aSize as THREE.BufferAttribute).needsUpdate = true;
    (this.geo.attributes.aAlpha as THREE.BufferAttribute).needsUpdate = true;
  }
}

// ───────── 擴散光環（爆炸、首領出場、升級）─────────
interface Ring {
  mesh: THREE.Mesh;
  t: number;
  dur: number;
  r0: number;
  r1: number;
}

export class Rings {
  readonly group = new THREE.Group();
  private pool: Ring[] = [];
  private geo = new THREE.RingGeometry(0.82, 1, 48);

  spawn(x: number, z: number, color: number, radius: number, dur = 0.45, y = 0.08, start = 0.2): void {
    let r = this.pool.find((p) => p.t >= p.dur);
    if (!r) {
      const mesh = new THREE.Mesh(
        this.geo,
        new THREE.MeshBasicMaterial({ transparent: true, blending: THREE.AdditiveBlending, depthWrite: false, side: THREE.DoubleSide }),
      );
      mesh.rotation.x = -Math.PI / 2;
      this.group.add(mesh);
      r = { mesh, t: 0, dur, r0: 0, r1: 1 };
      this.pool.push(r);
    }
    r.t = 0;
    r.dur = dur;
    r.r0 = radius * start;
    r.r1 = radius;
    r.mesh.position.set(x, y, z);
    (r.mesh.material as THREE.MeshBasicMaterial).color.set(color);
    r.mesh.visible = true;
  }

  update(dt: number): void {
    dt = Math.min(dt, MAX_DT);
    for (const r of this.pool) {
      if (r.t >= r.dur) {
        r.mesh.visible = false;
        continue;
      }
      r.t += dt;
      const k = Math.min(1, r.t / r.dur);
      const e = 1 - Math.pow(1 - k, 3);
      const s = r.r0 + (r.r1 - r.r0) * e;
      r.mesh.scale.set(s, s, s);
      (r.mesh.material as THREE.MeshBasicMaterial).opacity = (1 - k) * 0.9;
    }
  }
}

// ───────── 落雷（鋸齒狀的發光線段）─────────
interface Bolt {
  pts: THREE.Vector3[];
  t: number;
  dur: number;
}

export class Bolts {
  readonly core: THREE.InstancedMesh;
  readonly glow: THREE.InstancedMesh;
  private bolts: Bolt[] = [];
  private tmp = new THREE.Object3D();
  private up = new THREE.Vector3(0, 1, 0);
  private dir = new THREE.Vector3();

  constructor(private max = 160, glowColor = 0xa855f7, coreColor = 0xf3e8ff) {
    const g = new THREE.CylinderGeometry(1, 1, 1, 5, 1, true);
    this.core = new THREE.InstancedMesh(g, new THREE.MeshBasicMaterial({ color: coreColor }), max);
    this.glow = new THREE.InstancedMesh(
      g,
      new THREE.MeshBasicMaterial({ color: glowColor, transparent: true, opacity: 0.45, blending: THREE.AdditiveBlending, depthWrite: false }),
      max,
    );
    this.core.frustumCulled = this.glow.frustumCulled = false;
    this.core.count = this.glow.count = 0;
  }

  /** 從天上劈到 (x, z) */
  strike(x: number, z: number, height = 14, dur = 0.22): void {
    const pts: THREE.Vector3[] = [];
    const sx = x + (Math.random() - 0.5) * 1.5;
    const sz = z + (Math.random() - 0.5) * 1.5;
    const n = 7;
    for (let i = 0; i <= n; i++) {
      const t = i / n;
      const j = i === 0 || i === n ? 0 : 0.55;
      pts.push(new THREE.Vector3(sx + (x - sx) * t + (Math.random() - 0.5) * j, height * (1 - t) + 0.05, sz + (z - sz) * t + (Math.random() - 0.5) * j));
    }
    this.bolts.push({ pts, t: 0, dur });
  }

  /** 兩點之間的電弧 */
  arc(a: THREE.Vector3, b: THREE.Vector3, dur = 0.18): void {
    const pts: THREE.Vector3[] = [];
    const n = 5;
    for (let i = 0; i <= n; i++) {
      const t = i / n;
      const j = i === 0 || i === n ? 0 : 0.4;
      pts.push(new THREE.Vector3().lerpVectors(a, b, t).add(new THREE.Vector3((Math.random() - 0.5) * j, (Math.random() - 0.5) * j, (Math.random() - 0.5) * j)));
    }
    this.bolts.push({ pts, t: 0, dur });
  }

  update(dt: number): void {
    dt = Math.min(dt, MAX_DT);
    let k = 0;
    for (let i = this.bolts.length - 1; i >= 0; i--) {
      const b = this.bolts[i];
      b.t += dt;
      if (b.t >= b.dur) {
        this.bolts.splice(i, 1);
        continue;
      }
      const fade = 1 - b.t / b.dur;
      for (let s = 0; s < b.pts.length - 1 && k < this.max; s++) {
        const a = b.pts[s];
        const c = b.pts[s + 1];
        this.dir.subVectors(c, a);
        const len = this.dir.length();
        this.tmp.position.addVectors(a, c).multiplyScalar(0.5);
        this.tmp.quaternion.setFromUnitVectors(this.up, this.dir.normalize());
        this.tmp.scale.set(0.05 * fade + 0.02, len, 0.05 * fade + 0.02);
        this.tmp.updateMatrix();
        this.core.setMatrixAt(k, this.tmp.matrix);
        this.tmp.scale.set(0.22 * fade, len, 0.22 * fade);
        this.tmp.updateMatrix();
        this.glow.setMatrixAt(k, this.tmp.matrix);
        k++;
      }
    }
    this.core.count = this.glow.count = k;
    this.core.instanceMatrix.needsUpdate = true;
    this.glow.instanceMatrix.needsUpdate = true;
  }
}

// 法師與首領的人形模型：KayKit Adventurers / Skeletons（Kay Lousberg，CC0 授權，可免費商用）。
// 所有角色共用同一副骨架，動作只存一份（anims_hero.glb、anims_skel.glb）。模型載好前用簡單造型代替。
import * as THREE from "three";
import { GLTFLoader, type GLTF } from "three/examples/jsm/loaders/GLTFLoader.js";
import { MeshoptDecoder } from "three/examples/jsm/libs/meshopt_decoder.module.js";
import * as SkeletonUtils from "three/examples/jsm/utils/SkeletonUtils.js";

const BASE = `${import.meta.env.BASE_URL}models/`;

export type CharModel = "mage" | "knight" | "skeletonWarrior" | "skeletonMage";

export interface CharLook {
  model: CharModel;
  show: string[];
  /** 依零件名稱上色（乘上顏色） */
  tints?: Record<string, number>;
  tint?: number;
  height: number;
  emissive?: number;
}

const BODY = (p: string) => [`${p}_Body`, `${p}_Head`, `${p}_ArmLeft`, `${p}_ArmRight`, `${p}_LegLeft`, `${p}_LegRight`];

/** 主角：星詠法師艾璃 */
export const HERO_LOOK: CharLook = {
  model: "mage",
  show: [...BODY("Mage"), "Mage_Hat", "Mage_Cape", "2H_Staff"],
  tints: { Mage_Body: 0x8e84ff, Mage_Hat: 0x8e84ff, Mage_Cape: 0x6b5cff, Mage_ArmLeft: 0x9c94ff, Mage_ArmRight: 0x9c94ff, Mage_LegLeft: 0x7a70e0, Mage_LegRight: 0x7a70e0 },
  height: 1.7,
};

/** 劍修沈青川：靛藍長袍、白披風、單手劍 */
export const SHEN_LOOK: CharLook = {
  model: "knight",
  show: [...BODY("Knight"), "Knight_Cape", "1H_Sword"],
  tints: { Knight_Body: 0x6f7fe0, Knight_ArmLeft: 0x7d8ce6, Knight_ArmRight: 0x7d8ce6, Knight_LegLeft: 0x4a5199, Knight_LegRight: 0x4a5199, Knight_Cape: 0xf2f4ff, "1H_Sword": 0xd8f4ff },
  height: 1.78,
};

/** 金剛明王法相（融合連招）：巨大的金色身影 */
export const AVATAR_LOOK: CharLook = {
  model: "knight",
  show: [...BODY("Knight"), "Knight_Helmet", "Knight_Cape", "2H_Sword"],
  tint: 0xffd36a,
  emissive: 0x8a5a00,
  height: 5.6,
};

/** 首領：深淵死靈霸主 */
export function bossLook(final: boolean): CharLook {
  return {
    model: "skeletonWarrior",
    show: [...BODY("Skeleton_Warrior").filter((n) => n !== "Skeleton_Warrior_Head"), "Skeleton_Warrior_Head", "Skeleton_Warrior_Jaw", "Skeleton_Warrior_Eyes", "Skeleton_Warrior_Cloak", "Skeleton_Warrior_Helmet"],
    tint: final ? 0x9a6cff : 0xff7a6a,
    tints: { Skeleton_Warrior_Eyes: final ? 0xd8b0ff : 0xff3030 },
    height: final ? 4.6 : 3.7,
    emissive: final ? 0x2a0a55 : 0x3a0505,
  };
}

interface Library {
  mage: GLTF;
  knight: GLTF;
  skeletonWarrior: GLTF;
  skeletonMage: GLTF;
  clips: THREE.AnimationClip[];
}

let lib: Library | null = null;
let loading: Promise<Library | null> | null = null;

export function loadCharacters(): Promise<Library | null> {
  if (loading) return loading;
  const loader = new GLTFLoader();
  loader.setMeshoptDecoder(MeshoptDecoder);
  const get = (f: string) => loader.loadAsync(BASE + f);
  loading = Promise.all([get("mage.glb"), get("knight.glb"), get("skeleton_warrior.glb"), get("skeleton_mage.glb"), get("anims_hero.glb"), get("anims_skel.glb")])
    .then(([mage, knight, skeletonWarrior, skeletonMage, anims, skel]) => {
      lib = { mage, knight, skeletonWarrior, skeletonMage, clips: [...anims.animations, ...skel.animations] };
      return lib;
    })
    .catch((err) => {
      console.warn("人物模型載入失敗，改用簡單模型", err);
      return null;
    });
  return loading;
}

export function charactersReady(): boolean {
  return lib !== null;
}

/** 一個會動的角色 */
export class Character {
  readonly root = new THREE.Group();
  private mixer: THREE.AnimationMixer | null = null;
  private clips: THREE.AnimationClip[] = [];
  private current: THREE.AnimationAction | null = null;
  private currentName = "";
  private once = 0;
  private mats: THREE.MeshStandardMaterial[] = [];
  private baseEmissive: THREE.Color[] = [];
  private flash = 0;
  private flashColor = new THREE.Color(1, 0.25, 0.25);
  readonly placeholder: boolean;

  constructor(readonly look: CharLook) {
    if (lib) {
      this.placeholder = false;
      const obj = SkeletonUtils.clone(lib[look.model].scene) as THREE.Object3D;
      obj.traverse((o) => {
        const mesh = o as THREE.Mesh;
        if (!mesh.isMesh) return;
        const names = [mesh.name, mesh.parent?.name ?? ""];
        if (!names.some((n) => look.show.includes(n))) {
          mesh.visible = false;
          return;
        }
        mesh.castShadow = true;
        mesh.frustumCulled = false;
        const m = (mesh.material as THREE.MeshStandardMaterial).clone();
        const key = names.find((n) => look.tints && look.tints[n] !== undefined);
        if (key) m.color.multiply(new THREE.Color(look.tints![key]));
        else if (look.tint !== undefined && !names.some((n) => n.endsWith("_Eyes"))) m.color.multiply(new THREE.Color(look.tint));
        if (names.some((n) => n.endsWith("_Eyes"))) {
          m.emissive = new THREE.Color(look.tints?.[names.find((n) => n.endsWith("_Eyes"))!] ?? 0xff3030);
          m.emissiveIntensity = 2;
        } else if (look.emissive !== undefined) m.emissive = new THREE.Color(look.emissive);
        mesh.material = m;
        this.mats.push(m);
        this.baseEmissive.push(m.emissive.clone());
      });
      obj.scale.setScalar(look.height / 2.35);
      this.root.add(obj);
      this.mixer = new THREE.AnimationMixer(obj);
      this.clips = lib.clips;
      this.play("Idle", false, Math.random() * 2);
    } else {
      this.placeholder = true;
      const h = look.height;
      const color = look.model === "mage" ? 0x7a70e0 : look.model === "knight" ? 0x6f7fe0 : look.tint ?? 0xb05050;
      const m = new THREE.MeshStandardMaterial({ color, roughness: 0.7 });
      this.mats.push(m);
      this.baseEmissive.push(m.emissive.clone());
      const body = new THREE.Mesh(new THREE.CylinderGeometry(h * 0.14, h * 0.24, h * 0.6, 8), m);
      body.position.y = h * 0.3;
      body.castShadow = true;
      const head = new THREE.Mesh(new THREE.SphereGeometry(h * 0.13, 10, 8), new THREE.MeshStandardMaterial({ color: look.model === "mage" ? 0xf0c9a0 : 0xd8d2c2 }));
      head.position.y = h * 0.72;
      this.root.add(body, head);
      if (look.model === "knight") {
        const blade = new THREE.Mesh(new THREE.BoxGeometry(0.06, h * 0.5, 0.02), new THREE.MeshStandardMaterial({ color: 0xd8f4ff }));
        blade.position.set(h * 0.25, h * 0.45, h * 0.1);
        this.root.add(blade);
      }
      if (look.model === "mage") {
        const hat = new THREE.Mesh(new THREE.ConeGeometry(h * 0.16, h * 0.3, 8), m);
        hat.position.y = h * 0.92;
        this.root.add(hat);
      }
    }
  }

  play(name: string, once = false, startAt = 0, speed = 1): void {
    if (!this.mixer) return;
    if (!once && name === this.currentName && !this.once) return;
    const clip = this.clips.find((c) => c.name === name);
    if (!clip) return;
    const action = this.mixer.clipAction(clip);
    action.reset();
    action.setEffectiveWeight(1);
    action.setEffectiveTimeScale(speed);
    if (once) {
      action.setLoop(THREE.LoopOnce, 1);
      action.clampWhenFinished = true;
      this.once = clip.duration / speed;
    } else {
      action.setLoop(THREE.LoopRepeat, Infinity);
      action.clampWhenFinished = false;
      this.once = 0;
      this.currentName = name;
    }
    if (this.current && this.current !== action) action.crossFadeFrom(this.current, 0.12, false);
    action.time = startAt;
    action.play();
    this.current = action;
  }

  loop(name: string, speed = 1): void {
    if (this.once > 0) {
      this.currentName = name;
      return;
    }
    if (name === this.currentName && this.current) {
      this.current.setEffectiveTimeScale(speed);
      return;
    }
    this.play(name, false, 0, speed);
  }

  get busy(): boolean {
    return this.once > 0;
  }

  hurt(color?: number): void {
    this.flash = 0.18;
    if (color !== undefined) this.flashColor.set(color);
  }

  die(): void {
    this.play("Death_A", true);
    this.once = 999;
  }

  update(dt: number): void {
    if (this.mixer) this.mixer.update(dt);
    if (this.once > 0 && this.once < 900) {
      this.once -= dt;
      if (this.once <= 0) {
        this.once = 0;
        const back = this.currentName || "Idle";
        this.currentName = "";
        this.play(back);
      }
    }
    if (this.flash > 0) {
      this.flash -= dt;
      const k = Math.max(0, this.flash / 0.18);
      this.mats.forEach((m, i) => m.emissive.copy(this.baseEmissive[i]).lerp(this.flashColor, k * 0.85));
    }
  }

  /** 變成半透明發光（法相用） */
  ghostly(opacity: number): void {
    for (const m of this.mats) {
      m.transparent = true;
      m.opacity = opacity;
      m.depthWrite = false;
    }
  }

  dispose(): void {
    this.mixer?.stopAllAction();
    this.mats.forEach((m) => m.dispose());
  }
}

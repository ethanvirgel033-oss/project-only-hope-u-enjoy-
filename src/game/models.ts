import * as THREE from 'three';
import { GunTextureSet } from './textures';
import { MuzzleId, SightId, WeaponId } from './types';

export type ShotCycleKind = 'reciprocate' | 'bolt' | 'pump';

export interface WeaponAssembly {
  id: WeaponId;
  group: THREE.Group;
  opticAnchor: THREE.Group;
  muzzleAnchor: THREE.Group;
  magGroup: THREE.Group;
  magBasePos: THREE.Vector3;
  boltGroup: THREE.Group;
  boltBasePos: THREE.Vector3;
  coverGroup: THREE.Group | null;
  ejectionOffset: THREE.Vector3;
  leftHandRest: THREE.Vector3;
  shotCycleKind: ShotCycleKind;
  sightMesh: THREE.Group | null;
  muzzleMesh: THREE.Group | null;
  baseMuzzleZ: number;
  opticBaseY: number;
  frontPostZ: number;
  applyAttachments: (sight: SightId, muzzle: MuzzleId) => void;
  setCycleState: (boltKick: number, actionProg: number, reloadProg: number, isShotgunReload: boolean) => void;
}

export interface OperatorRig {
  root: THREE.Group;
  bodyPivot: THREE.Group;
  upperBody: THREE.Group;
  headPivot: THREE.Group;
  rightArmPivot: THREE.Group;
  leftArmPivot: THREE.Group;
  leftLegPivot: THREE.Group;
  rightLegPivot: THREE.Group;
  weaponMount: THREE.Group;
  armorPlateMesh: THREE.Group;
  muzzlePoint: THREE.Object3D;
  muzzleFlash: THREE.Group;
  ejectionPoint: THREE.Object3D;
  weapons: Record<WeaponId, WeaponAssembly>;
  karambitGroup: THREE.Group;
  headHitbox: THREE.Mesh;
  bodyHitbox: THREE.Mesh;
  shadowDisc: THREE.Mesh;
  flashMaterials: THREE.MeshStandardMaterial[];
  activeWeaponId: WeaponId;
  isKarambit: boolean;
  setWeapon: (id: WeaponId, sight?: SightId, muzzle?: MuzzleId) => void;
  setKarambitMode: (active: boolean) => void;
  triggerKnifeSlash: () => void;
  setAttachments: (id: WeaponId, sight: SightId, muzzle: MuzzleId) => void;
  triggerShotCycle: () => void;
  setPose: (params: {
    time: number;
    speedNorm: number;
    isSliding: boolean;
    isAirborne: boolean;
    isAds: boolean;
    aimPitch: number;
    reloadProg: number;
    platingProg: number;
    recoilKick: number;
    isStunned?: boolean;
  }) => void;
  setHitFlash: (active: boolean) => void;
  baseColors: Map<THREE.MeshStandardMaterial, number>;
}

export interface FirstPersonViewmodel {
  root: THREE.Group;
  pivot: THREE.Group;
  gunAnchor: THREE.Group;
  leftHand: THREE.Group;
  rightHand: THREE.Group;
  armorPlateGroup: THREE.Group;
  spareShellMesh: THREE.Mesh;
  muzzlePoint: THREE.Object3D;
  muzzleFlash: THREE.Group;
  ejectionPoint: THREE.Object3D;
  weapons: Record<WeaponId, WeaponAssembly>;
  karambitGroup: THREE.Group;
  activeWeaponId: WeaponId;
  activeSight: SightId;
  activeMuzzle: MuzzleId;
  isKarambit: boolean;
  setWeapon: (id: WeaponId, sight: SightId, muzzle: MuzzleId) => void;
  setKarambitMode: (active: boolean) => void;
  triggerKnifeSlash: () => void;
  triggerKnifeInspect: () => void;
  updatePose: (params: {
    dt: number;
    time: number;
    speedNorm: number;
    isAds: boolean;
    isSliding: boolean;
    isSprinting: boolean;
    reloadProg: number;
    platingProg: number;
    recoilKick: number;
    swayX: number;
    swayY: number;
    adsSpeedMult: number;
  }) => void;
  triggerFlash: (scale: number) => void;
  triggerShotCycle: (weaponId: WeaponId) => void;
}

const _contactShadowTex = (() => {
  const c = document.createElement('canvas');
  c.width = 64;
  c.height = 64;
  const ctx = c.getContext('2d')!;
  const g = ctx.createRadialGradient(32, 32, 4, 32, 32, 30);
  g.addColorStop(0, 'rgba(0,0,0,0.5)');
  g.addColorStop(0.65, 'rgba(0,0,0,0.18)');
  g.addColorStop(1, 'rgba(0,0,0,0)');
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, 64, 64);
  const t = new THREE.CanvasTexture(c);
  t.needsUpdate = true;
  return t;
})();

const _holoReticleTex = (() => {
  const c = document.createElement('canvas');
  c.width = 128;
  c.height = 128;
  const ctx = c.getContext('2d')!;
  ctx.clearRect(0, 0, 128, 128);
  ctx.strokeStyle = 'rgba(245, 158, 11, 0.95)';
  ctx.lineWidth = 5;
  ctx.beginPath();
  ctx.arc(64, 64, 28, 0, Math.PI * 2);
  ctx.stroke();
  ctx.fillStyle = 'rgba(255, 224, 130, 1)';
  ctx.beginPath();
  ctx.arc(64, 64, 5.2, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = 'rgba(245, 158, 11, 0.95)';
  ctx.fillRect(62, 22, 4, 14);
  ctx.fillRect(62, 92, 4, 14);
  ctx.fillRect(22, 62, 14, 4);
  ctx.fillRect(92, 62, 14, 4);
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  t.needsUpdate = true;
  return t;
})();

const _muzzleFlashTex = (() => {
  const c = document.createElement('canvas');
  c.width = 128;
  c.height = 128;
  const ctx = c.getContext('2d')!;
  ctx.clearRect(0, 0, 128, 128);
  const g = ctx.createRadialGradient(64, 64, 2, 64, 64, 60);
  g.addColorStop(0, 'rgba(255, 252, 232, 1)');
  g.addColorStop(0.28, 'rgba(255, 206, 98, 0.92)');
  g.addColorStop(0.62, 'rgba(255, 124, 26, 0.42)');
  g.addColorStop(1, 'rgba(255, 90, 0, 0)');
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, 128, 128);
  // Crisp tactical cross-star prongs
  ctx.fillStyle = 'rgba(255, 235, 180, 0.85)';
  for (let i = 0; i < 4; i++) {
    ctx.save();
    ctx.translate(64, 64);
    ctx.rotate((i * Math.PI) / 2);
    ctx.beginPath();
    ctx.moveTo(-4, 0);
    ctx.lineTo(0, -58);
    ctx.lineTo(4, 0);
    ctx.closePath();
    ctx.fill();
    ctx.restore();
  }
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  t.needsUpdate = true;
  return t;
})();

interface GunMaterialSet {
  gunMetal: THREE.MeshStandardMaterial;
  darkSteel: THREE.MeshStandardMaterial;
  polymer: THREE.MeshStandardMaterial;
  tanPolymer: THREE.MeshStandardMaterial;
  odGreen: THREE.MeshStandardMaterial;
  wood: THREE.MeshStandardMaterial;
  steelBright: THREE.MeshStandardMaterial;
  railMat: THREE.MeshStandardMaterial;
  brass: THREE.MeshStandardMaterial;
  shotgunRed: THREE.MeshStandardMaterial;
  armorPlateFace: THREE.MeshStandardMaterial;
  armorPlateBack: THREE.MeshStandardMaterial;
  karambitBlade: THREE.MeshStandardMaterial;
  chrome: THREE.MeshStandardMaterial;
  amberMag: THREE.MeshStandardMaterial;
  wonderRed: THREE.MeshStandardMaterial;
  wonderWhite: THREE.MeshStandardMaterial;
  glowCyan: THREE.MeshBasicMaterial;
  glowPurple: THREE.MeshBasicMaterial;
  glowLime: THREE.MeshBasicMaterial;
  glass: THREE.MeshBasicMaterial;
}

function createSharedGunMaterials(gunTex: GunTextureSet): GunMaterialSet {
  return {
    gunMetal: new THREE.MeshStandardMaterial({
      color: 0xffffff,
      map: gunTex.gunMetalMap,
      bumpMap: gunTex.gunMetalBump,
      bumpScale: 0.008,
      roughnessMap: gunTex.gunMetalRough,
      roughness: 0.46,
      metalness: 0.82,
    }),
    darkSteel: new THREE.MeshStandardMaterial({
      color: 0xffffff,
      map: gunTex.darkSteelMap,
      bumpMap: gunTex.darkSteelBump,
      bumpScale: 0.009,
      roughness: 0.5,
      metalness: 0.78,
    }),
    polymer: new THREE.MeshStandardMaterial({
      color: 0xffffff,
      map: gunTex.polymerMap,
      bumpMap: gunTex.polymerBump,
      bumpScale: 0.012,
      roughness: 0.84,
      metalness: 0.08,
    }),
    tanPolymer: new THREE.MeshStandardMaterial({
      color: 0xffffff,
      map: gunTex.tanPolymerMap,
      bumpMap: gunTex.polymerBump,
      bumpScale: 0.011,
      roughness: 0.82,
      metalness: 0.06,
    }),
    odGreen: new THREE.MeshStandardMaterial({
      color: 0x4b5344,
      bumpMap: gunTex.polymerBump,
      bumpScale: 0.011,
      roughness: 0.76,
      metalness: 0.14,
    }),
    wood: new THREE.MeshStandardMaterial({
      color: 0xffffff,
      map: gunTex.woodMap,
      bumpMap: gunTex.woodBump,
      bumpScale: 0.009,
      roughness: 0.58,
      metalness: 0.05,
    }),
    steelBright: new THREE.MeshStandardMaterial({
      color: 0xffffff,
      map: gunTex.brightSteelMap,
      roughness: 0.24,
      metalness: 0.94,
    }),
    railMat: new THREE.MeshStandardMaterial({
      color: 0x353c45,
      map: gunTex.darkSteelMap,
      bumpMap: gunTex.railBump,
      bumpScale: 0.016,
      roughness: 0.44,
      metalness: 0.84,
    }),
    brass: new THREE.MeshStandardMaterial({
      color: 0xd4a43c,
      roughness: 0.26,
      metalness: 0.94,
    }),
    shotgunRed: new THREE.MeshStandardMaterial({
      color: 0x8f2424,
      roughness: 0.42,
      metalness: 0.18,
    }),
    karambitBlade: new THREE.MeshStandardMaterial({
      color: 0xffffff,
      map: gunTex.karambitBladeMap,
      roughness: 0.2,
      metalness: 0.96,
    }),
    armorPlateFace: new THREE.MeshStandardMaterial({
      color: 0xffffff,
      map: gunTex.armorPlateMap,
      bumpMap: gunTex.armorPlateBump,
      bumpScale: 0.01,
      roughness: 0.72,
      metalness: 0.18,
    }),
    armorPlateBack: new THREE.MeshStandardMaterial({
      color: 0x1a1e24,
      bumpMap: gunTex.polymerBump,
      bumpScale: 0.01,
      roughness: 0.88,
      metalness: 0.08,
    }),
    chrome: new THREE.MeshStandardMaterial({
      color: 0xe6ecf2,
      roughness: 0.14,
      metalness: 0.98,
    }),
    amberMag: new THREE.MeshStandardMaterial({
      color: 0xc28a3a,
      roughness: 0.35,
      metalness: 0.15,
      transparent: true,
      opacity: 0.78,
    }),
    wonderRed: new THREE.MeshStandardMaterial({
      color: 0xb91c1c,
      roughness: 0.22,
      metalness: 0.72,
    }),
    wonderWhite: new THREE.MeshStandardMaterial({
      color: 0xe2e8f0,
      roughness: 0.28,
      metalness: 0.55,
    }),
    glowCyan: new THREE.MeshBasicMaterial({ color: 0x22d3ee }),
    glowPurple: new THREE.MeshBasicMaterial({ color: 0xc084fc }),
    glowLime: new THREE.MeshBasicMaterial({ color: 0x4ade80 }),
    glass: new THREE.MeshBasicMaterial({
      color: 0x88d4ff,
      transparent: true,
      opacity: 0.14,
      side: THREE.DoubleSide,
      depthWrite: false,
    }),
  };
}

function buildMuzzleFlashGroup(scale: number): THREE.Group {
  const g = new THREE.Group();
  const mat = new THREE.MeshBasicMaterial({
    map: _muzzleFlashTex,
    transparent: true,
    opacity: 0.94,
    blending: THREE.AdditiveBlending,
    depthWrite: false,
    side: THREE.DoubleSide,
  });
  const star = new THREE.Mesh(new THREE.PlaneGeometry(0.24 * scale, 0.24 * scale), mat);
  const coneA = new THREE.Mesh(new THREE.PlaneGeometry(0.18 * scale, 0.34 * scale), mat);
  coneA.rotation.x = Math.PI / 2;
  coneA.position.z = 0.14 * scale;
  const coneB = coneA.clone();
  coneB.rotation.z = Math.PI / 2;
  g.add(star, coneA, coneB);
  g.visible = false;
  return g;
}

function buildKarambitMesh(mats: GunMaterialSet): THREE.Group {
  // Pivot centered directly at the index-finger retention ring (0,0,0) so spins look razor-authentic!
  const root = new THREE.Group();

  // Iconic machined titanium finger retention ring
  const ring = new THREE.Mesh(new THREE.TorusGeometry(0.025, 0.0068, 10, 24), mats.darkSteel);
  root.add(ring);

  // Curved ergonomic G10 stippled handle extending outward from ring
  const hShape = new THREE.Shape();
  hShape.moveTo(0.02, -0.015);
  hShape.quadraticCurveTo(0.075, -0.04, 0.145, -0.018);
  hShape.lineTo(0.155, 0.024);
  hShape.quadraticCurveTo(0.085, 0.012, 0.02, 0.016);
  hShape.closePath();

  const handle = new THREE.Mesh(
    new THREE.ExtrudeGeometry(hShape, {
      depth: 0.016,
      bevelEnabled: true,
      bevelThickness: 0.003,
      bevelSize: 0.003,
      bevelSegments: 2,
    }),
    mats.polymer,
  );
  handle.position.z = -0.008;

  // Exposed stainless steel liner + pivot screws
  const pivotPin = new THREE.Mesh(new THREE.CylinderGeometry(0.006, 0.006, 0.026, 8), mats.steelBright);
  pivotPin.rotation.x = Math.PI / 2;
  pivotPin.position.set(0.132, 0.002, 0);
  const midPin = pivotPin.clone();
  midPin.scale.setScalar(0.7);
  midPin.position.set(0.072, -0.012, 0);

  // Sculpted hawkbill Damascus steel blade sweeping forward-downward!
  const bShape = new THREE.Shape();
  bShape.moveTo(0.146, 0.024);
  bShape.quadraticCurveTo(0.245, 0.048, 0.305, -0.055);
  bShape.quadraticCurveTo(0.242, -0.006, 0.146, -0.016);
  bShape.closePath();

  const blade = new THREE.Mesh(
    new THREE.ExtrudeGeometry(bShape, {
      depth: 0.0055,
      bevelEnabled: true,
      bevelThickness: 0.0022,
      bevelSize: 0.0018,
      bevelSegments: 1,
    }),
    mats.karambitBlade,
  );
  blade.position.z = -0.0028;

  // Bright razor edge accent strip along inner curved belly
  const edgePts = [
    new THREE.Vector3(0.148, -0.015, 0),
    new THREE.Vector3(0.228, -0.01, 0),
    new THREE.Vector3(0.302, -0.053, 0),
  ];
  const edgeCurve = new THREE.CatmullRomCurve3(edgePts);
  const edge = new THREE.Mesh(
    new THREE.TubeGeometry(edgeCurve, 14, 0.0019, 6, false),
    mats.steelBright,
  );

  root.add(handle, pivotPin, midPin, blade, edge);
  return root;
}

function buildArmorPlateMesh(mats: GunMaterialSet): THREE.Group {
  const g = new THREE.Group();
  // Realistic shooter's-cut ceramic SAPI plate silhouette (extruded bevel)
  const shape = new THREE.Shape();
  const w = 0.11;
  const h = 0.135;
  const cut = 0.036;
  shape.moveTo(-w + cut, h);
  shape.lineTo(w - cut, h);
  shape.lineTo(w, h - cut);
  shape.lineTo(w, -h + 0.015);
  shape.lineTo(w - 0.015, -h);
  shape.lineTo(-w + 0.015, -h);
  shape.lineTo(-w, -h + 0.015);
  shape.lineTo(-w, h - cut);
  shape.closePath();

  const body = new THREE.Mesh(
    new THREE.ExtrudeGeometry(shape, {
      depth: 0.022,
      bevelEnabled: true,
      bevelThickness: 0.004,
      bevelSize: 0.004,
      bevelSegments: 2,
    }),
    mats.armorPlateBack,
  );
  body.position.z = -0.011;

  // Textured front strike-face panel with stencil markings
  const face = new THREE.Mesh(new THREE.PlaneGeometry(0.185, 0.225), mats.armorPlateFace);
  face.position.set(0, -0.006, 0.016);
  const backFace = new THREE.Mesh(new THREE.PlaneGeometry(0.185, 0.225), mats.armorPlateFace);
  backFace.position.set(0, -0.006, -0.016);
  backFace.rotation.y = Math.PI;

  g.add(body, face, backFace);
  return g;
}

function getSightCenterY(sight: SightId): number {
  if (sight === 'iron') return 0.044;
  if (sight === 'reddot') return 0.056;
  if (sight === 'holo') return 0.066;
  return 0.068; // scope3x
}

function buildSightMesh(
  sight: SightId,
  frontPostOffsetZ: number,
  isFirstPerson: boolean,
  mats: GunMaterialSet,
): THREE.Group {
  const g = new THREE.Group();

  if (sight === 'iron') {
    // Crisp machined rear aperture / ghost ring (centered at y = 0.044)
    const rearL = new THREE.Mesh(new THREE.BoxGeometry(0.013, 0.048, 0.024), mats.darkSteel);
    rearL.position.set(0.022, 0.032, -0.06);
    const rearR = new THREE.Mesh(new THREE.BoxGeometry(0.013, 0.048, 0.024), mats.darkSteel);
    rearR.position.set(-0.022, 0.032, -0.06);
    const rearBase = new THREE.Mesh(new THREE.BoxGeometry(0.058, 0.016, 0.028), mats.gunMetal);
    rearBase.position.set(0, 0.008, -0.06);
    const clampScrew = new THREE.Mesh(new THREE.CylinderGeometry(0.005, 0.005, 0.064, 8), mats.steelBright);
    clampScrew.rotation.z = Math.PI / 2;
    clampScrew.position.set(0, 0.009, -0.06);

    const dotMat = new THREE.MeshBasicMaterial({ color: 0x4ade80 });
    const dL = new THREE.Mesh(new THREE.SphereGeometry(0.0034, 6, 6), dotMat);
    dL.position.set(0.022, 0.042, -0.073);
    const dR = new THREE.Mesh(new THREE.SphereGeometry(0.0034, 6, 6), dotMat);
    dR.position.set(-0.022, 0.042, -0.073);
    g.add(rearL, rearR, rearBase, clampScrew, dL, dR);

    // Front Sight A-Frame Block & Protective Ears
    const fz = Math.max(0.18, frontPostOffsetZ);
    const fBase = new THREE.Mesh(new THREE.BoxGeometry(0.046, 0.018, 0.03), mats.darkSteel);
    fBase.position.set(0, 0.009, fz);
    const fWingL = new THREE.Mesh(new THREE.BoxGeometry(0.008, 0.046, 0.022), mats.darkSteel);
    fWingL.position.set(0.021, 0.032, fz);
    const fWingR = new THREE.Mesh(new THREE.BoxGeometry(0.008, 0.046, 0.022), mats.darkSteel);
    fWingR.position.set(-0.021, 0.032, fz);
    const fPost = new THREE.Mesh(new THREE.BoxGeometry(0.006, 0.034, 0.014), mats.steelBright);
    fPost.position.set(0, 0.026, fz);
    const fTip = new THREE.Mesh(
      new THREE.BoxGeometry(0.007, 0.007, 0.015),
      new THREE.MeshBasicMaterial({ color: 0xf59e0b }),
    );
    fTip.position.set(0, 0.044, fz);
    g.add(fBase, fWingL, fWingR, fPost, fTip);
  } else if (sight === 'reddot') {
    const base = new THREE.Mesh(new THREE.BoxGeometry(0.056, 0.022, 0.09), mats.gunMetal);
    base.position.set(0, 0.011, 0);
    const dial = new THREE.Mesh(new THREE.CylinderGeometry(0.009, 0.009, 0.018, 10), mats.darkSteel);
    dial.rotation.z = Math.PI / 2;
    dial.position.set(-0.03, 0.022, -0.01);
    const leftPost = new THREE.Mesh(new THREE.BoxGeometry(0.007, 0.068, 0.024), mats.darkSteel);
    leftPost.position.set(0.028, 0.054, 0);
    const rightPost = new THREE.Mesh(new THREE.BoxGeometry(0.007, 0.068, 0.024), mats.darkSteel);
    rightPost.position.set(-0.028, 0.054, 0);
    const topBar = new THREE.Mesh(new THREE.BoxGeometry(0.063, 0.007, 0.024), mats.darkSteel);
    topBar.position.set(0, 0.086, 0);
    const glass = new THREE.Mesh(
      new THREE.PlaneGeometry(0.051, 0.062),
      new THREE.MeshBasicMaterial({
        color: 0x7dd3fc,
        transparent: true,
        opacity: isFirstPerson ? 0.1 : 0.28,
        side: THREE.DoubleSide,
        depthWrite: false,
      }),
    );
    glass.position.set(0, 0.054, 0);
    const dot = new THREE.Mesh(
      new THREE.SphereGeometry(isFirstPerson ? 0.0028 : 0.005, 8, 8),
      new THREE.MeshBasicMaterial({ color: 0xff2b2b }),
    );
    dot.position.set(0, 0.056, 0.004);
    g.add(base, dial, leftPost, rightPost, topBar, glass, dot);
  } else if (sight === 'holo') {
    const base = new THREE.Mesh(new THREE.BoxGeometry(0.068, 0.026, 0.118), mats.darkSteel);
    base.position.set(0, 0.013, 0);
    const battery = new THREE.Mesh(new THREE.BoxGeometry(0.058, 0.024, 0.044), mats.gunMetal);
    battery.position.set(0, 0.036, 0.038);
    const hoodL = new THREE.Mesh(new THREE.BoxGeometry(0.01, 0.078, 0.066), mats.gunMetal);
    hoodL.position.set(0.036, 0.064, 0.008);
    const hoodR = new THREE.Mesh(new THREE.BoxGeometry(0.01, 0.078, 0.066), mats.gunMetal);
    hoodR.position.set(-0.036, 0.064, 0.008);
    const hoodTop = new THREE.Mesh(new THREE.BoxGeometry(0.082, 0.011, 0.066), mats.gunMetal);
    hoodTop.position.set(0, 0.1, 0.008);
    const retPlane = new THREE.Mesh(
      new THREE.PlaneGeometry(0.056, 0.056),
      new THREE.MeshBasicMaterial({
        map: _holoReticleTex,
        transparent: true,
        side: THREE.DoubleSide,
        depthWrite: false,
      }),
    );
    retPlane.position.set(0, 0.066, 0.006);
    g.add(base, battery, hoodL, hoodR, hoodTop, retPlane);
  } else {
    // Tactical 3x Magnified Scope (hollow open-ended tube so glass is crystal clear during ADS transitions!)
    const riser = new THREE.Mesh(new THREE.BoxGeometry(0.048, 0.022, 0.135), mats.darkSteel);
    riser.position.set(0, 0.011, 0);

    // Mount rings (torus collars so the center bore stays open!)
    const ringGeo = new THREE.TorusGeometry(0.036, 0.0085, 10, 20);
    const ringF = new THREE.Mesh(ringGeo, mats.darkSteel);
    ringF.position.set(0, 0.068, 0.052);
    const ringB = ringF.clone();
    ringB.position.z = -0.042;
    const saddleF = new THREE.Mesh(new THREE.BoxGeometry(0.056, 0.024, 0.024), mats.darkSteel);
    saddleF.position.set(0, 0.032, 0.052);
    const saddleB = saddleF.clone();
    saddleB.position.z = -0.042;

    // Hollow main scope tube + inner matte bore
    const tube = new THREE.Mesh(new THREE.CylinderGeometry(0.031, 0.033, 0.22, 20, 1, true), mats.gunMetal);
    tube.rotation.x = Math.PI / 2;
    tube.position.set(0, 0.068, 0.01);
    const innerMat = new THREE.MeshBasicMaterial({ color: 0x05070a, side: THREE.BackSide });
    const tubeInner = new THREE.Mesh(new THREE.CylinderGeometry(0.029, 0.031, 0.222, 20, 1, true), innerMat);
    tubeInner.rotation.x = Math.PI / 2;
    tubeInner.position.set(0, 0.068, 0.01);

    // Flared hollow objective bell + rear ocular ring
    const frontBell = new THREE.Mesh(new THREE.CylinderGeometry(0.042, 0.032, 0.068, 20, 1, true), mats.darkSteel);
    frontBell.rotation.x = Math.PI / 2;
    frontBell.position.set(0, 0.068, 0.148);
    const bellRim = new THREE.Mesh(new THREE.TorusGeometry(0.041, 0.0045, 8, 20), mats.darkSteel);
    bellRim.position.set(0, 0.068, 0.181);
    const ocularRim = new THREE.Mesh(new THREE.TorusGeometry(0.033, 0.0055, 8, 20), mats.polymer);
    ocularRim.position.set(0, 0.068, -0.101);

    // Magnification throw lever + capped elevation & windage turrets
    const throwLever = new THREE.Mesh(new THREE.BoxGeometry(0.008, 0.024, 0.01), mats.steelBright);
    throwLever.position.set(0.032, 0.088, -0.065);
    throwLever.rotation.z = -0.55;
    const turretTop = new THREE.Mesh(new THREE.CylinderGeometry(0.014, 0.014, 0.024, 14), mats.steelBright);
    turretTop.position.set(0, 0.108, 0.008);
    const turretCap = new THREE.Mesh(new THREE.CylinderGeometry(0.015, 0.015, 0.008, 14), mats.darkSteel);
    turretCap.position.set(0, 0.121, 0.008);
    const turretSide = new THREE.Mesh(new THREE.CylinderGeometry(0.013, 0.013, 0.022, 14), mats.steelBright);
    turretSide.rotation.z = Math.PI / 2;
    turretSide.position.set(-0.042, 0.068, 0.008);

    // Subtle AR-coated glass objective & ocular lenses (never occludes view!)
    const lensMat = new THREE.MeshBasicMaterial({
      color: 0x38bdf8,
      transparent: true,
      opacity: isFirstPerson ? 0.08 : 0.28,
      side: THREE.DoubleSide,
      depthWrite: false,
    });
    const frontLens = new THREE.Mesh(new THREE.CircleGeometry(0.039, 20), lensMat);
    frontLens.position.set(0, 0.068, 0.178);
    const rearLens = new THREE.Mesh(new THREE.CircleGeometry(0.03, 20), lensMat);
    rearLens.position.set(0, 0.068, -0.098);

    g.add(
      riser,
      ringF,
      ringB,
      saddleF,
      saddleB,
      tube,
      tubeInner,
      frontBell,
      bellRim,
      ocularRim,
      throwLever,
      turretTop,
      turretCap,
      turretSide,
      frontLens,
      rearLens,
    );
  }

  return g;
}

function buildMuzzleMesh(muzzle: MuzzleId, mats: GunMaterialSet): THREE.Group {
  const g = new THREE.Group();

  if (muzzle === 'none') {
    const crown = new THREE.Mesh(new THREE.CylinderGeometry(0.024, 0.022, 0.034, 12), mats.darkSteel);
    crown.rotation.x = Math.PI / 2;
    crown.position.z = 0.015;
    const bore = new THREE.Mesh(
      new THREE.CircleGeometry(0.013, 10),
      new THREE.MeshBasicMaterial({ color: 0x050608 }),
    );
    bore.position.z = 0.033;
    g.add(crown, bore);
  } else if (muzzle === 'suppressor') {
    const body = new THREE.Mesh(new THREE.CylinderGeometry(0.037, 0.037, 0.28, 16), mats.darkSteel);
    body.rotation.x = Math.PI / 2;
    body.position.z = 0.14;
    // Knurled weld bands & collar
    const collar = new THREE.Mesh(new THREE.CylinderGeometry(0.04, 0.04, 0.028, 16), mats.gunMetal);
    collar.rotation.x = Math.PI / 2;
    collar.position.z = 0.024;
    const weld = new THREE.Mesh(new THREE.CylinderGeometry(0.039, 0.039, 0.014, 16), mats.steelBright);
    weld.rotation.x = Math.PI / 2;
    weld.position.z = 0.245;
    const cap = new THREE.Mesh(new THREE.CylinderGeometry(0.032, 0.037, 0.02, 16), mats.darkSteel);
    cap.rotation.x = Math.PI / 2;
    cap.position.z = 0.285;
    g.add(body, collar, weld, cap);
  } else if (muzzle === 'compensator') {
    const block = new THREE.Mesh(new THREE.BoxGeometry(0.066, 0.05, 0.11), mats.gunMetal);
    block.position.z = 0.055;
    const port1 = new THREE.Mesh(new THREE.BoxGeometry(0.072, 0.022, 0.024), mats.darkSteel);
    port1.position.set(0, 0.005, 0.04);
    const port2 = port1.clone();
    port2.position.z = 0.08;
    const collar = new THREE.Mesh(new THREE.CylinderGeometry(0.031, 0.031, 0.026, 12), mats.steelBright);
    collar.rotation.x = Math.PI / 2;
    collar.position.z = 0.01;
    g.add(block, port1, port2, collar);
  } else {
    // 4-prong tactical flash hider
    const base = new THREE.Mesh(new THREE.CylinderGeometry(0.029, 0.027, 0.045, 12), mats.darkSteel);
    base.rotation.x = Math.PI / 2;
    base.position.z = 0.022;
    g.add(base);
    for (let i = 0; i < 4; i++) {
      const ang = (i * Math.PI) / 2 + Math.PI / 4;
      const prong = new THREE.Mesh(new THREE.BoxGeometry(0.009, 0.009, 0.088), mats.steelBright);
      prong.position.set(Math.cos(ang) * 0.02, Math.sin(ang) * 0.02, 0.08);
      g.add(prong);
    }
  }

  return g;
}

function addPistolGripAndTrigger(g: THREE.Group, mat: THREE.Material, guardMat: THREE.Material, y = -0.115, z = -0.095) {
  const grip = new THREE.Mesh(new THREE.BoxGeometry(0.05, 0.155, 0.074), mat);
  grip.position.set(0, y, z);
  grip.rotation.x = -0.32;
  const triggerGuard = new THREE.Mesh(new THREE.BoxGeometry(0.026, 0.01, 0.095), guardMat);
  triggerGuard.position.set(0, y + 0.048, z + 0.085);
  const trigger = new THREE.Mesh(new THREE.BoxGeometry(0.01, 0.04, 0.016), guardMat);
  trigger.position.set(0, y + 0.068, z + 0.065);
  trigger.rotation.x = 0.25;
  g.add(grip, triggerGuard, trigger);
}

function addEjectionPort(g: THREE.Group, steelBright: THREE.Material, boltGroup: THREE.Group, y: number, z: number, len = 0.115) {
  // Recessed dark port backing on right side (local -X)
  const recess = new THREE.Mesh(
    new THREE.BoxGeometry(0.012, 0.036, len),
    new THREE.MeshBasicMaterial({ color: 0x0a0c0f }),
  );
  recess.position.set(-0.047, y, z);
  g.add(recess);
  // Chrome bolt carrier face riding inside boltGroup
  const carrier = new THREE.Mesh(new THREE.BoxGeometry(0.014, 0.029, len * 0.72), steelBright);
  carrier.position.set(-0.045, y, z + 0.008);
  boltGroup.add(carrier);
}

function buildWeaponAssembly(
  id: WeaponId,
  mats: GunMaterialSet,
  isFirstPerson: boolean,
): WeaponAssembly {
  const g = new THREE.Group();
  const magGroup = new THREE.Group();
  const boltGroup = new THREE.Group();
  let coverGroup: THREE.Group | null = null;
  let shotCycleKind: ShotCycleKind = 'reciprocate';

  let opticBaseY = 0.075;
  let opticZ = -0.02;
  let baseMuzzleZ = 0.56;
  let barrelY = 0.02;
  let frontPostZ = 0.38;
  let magBasePos = new THREE.Vector3(0, -0.12, 0.09);
  let boltBasePos = new THREE.Vector3(0, 0, 0);
  let ejectionOffset = new THREE.Vector3(-0.06, 0.028, 0.03);
  let leftHandRest = new THREE.Vector3(0.02, -0.065, 0.26);

  if (id === 'm4v') {
    // Authentic M4A1 / MK18 Carbine
    const upper = new THREE.Mesh(new THREE.BoxGeometry(0.088, 0.068, 0.38), mats.gunMetal);
    upper.position.set(0, 0.026, -0.01);
    upper.castShadow = !isFirstPerson;
    const lower = new THREE.Mesh(new THREE.BoxGeometry(0.082, 0.064, 0.34), mats.darkSteel);
    lower.position.set(0, -0.034, -0.01);
    const magwell = new THREE.Mesh(new THREE.BoxGeometry(0.074, 0.056, 0.115), mats.darkSteel);
    magwell.position.set(0, -0.055, 0.095);
    const fwdAssist = new THREE.Mesh(new THREE.CylinderGeometry(0.013, 0.013, 0.04, 10), mats.darkSteel);
    fwdAssist.rotation.x = Math.PI / 2;
    fwdAssist.position.set(-0.048, 0.025, -0.12);
    const deflector = new THREE.Mesh(new THREE.BoxGeometry(0.022, 0.036, 0.038), mats.gunMetal);
    deflector.position.set(-0.05, 0.026, -0.055);
    addEjectionPort(g, mats.steelBright, boltGroup, 0.028, 0.025, 0.115);

    // Quad-rail / M-LOK handguard with subtle FDE tan grip panels
    const handguard = new THREE.Mesh(new THREE.BoxGeometry(0.076, 0.084, 0.33), mats.darkSteel);
    handguard.position.set(0, 0.018, 0.34);
    const railPanelL = new THREE.Mesh(new THREE.BoxGeometry(0.082, 0.03, 0.17), mats.tanPolymer);
    railPanelL.position.set(0, 0.008, 0.31);
    const topRail = new THREE.Mesh(new THREE.BoxGeometry(0.044, 0.016, 0.56), mats.railMat);
    topRail.position.set(0, 0.068, 0.18);
    const barrel = new THREE.Mesh(new THREE.CylinderGeometry(0.017, 0.021, 0.44, 12), mats.darkSteel);
    barrel.rotation.x = Math.PI / 2;
    barrel.position.set(0, 0.022, 0.44);
    const gasBlock = new THREE.Mesh(new THREE.BoxGeometry(0.042, 0.055, 0.048), mats.darkSteel);
    gasBlock.position.set(0, 0.028, 0.47);
    const gasTube = new THREE.Mesh(new THREE.CylinderGeometry(0.006, 0.006, 0.28, 8), mats.steelBright);
    gasTube.rotation.x = Math.PI / 2;
    gasTube.position.set(0, 0.048, 0.33);

    // Buffer tube + crane collapsible stock
    const bufferTube = new THREE.Mesh(new THREE.CylinderGeometry(0.028, 0.028, 0.24, 12), mats.darkSteel);
    bufferTube.rotation.x = Math.PI / 2;
    bufferTube.position.set(0, 0.016, -0.31);
    const stockBody = new THREE.Mesh(new THREE.BoxGeometry(0.068, 0.115, 0.18), mats.tanPolymer);
    stockBody.position.set(0, -0.014, -0.38);
    const buttPad = new THREE.Mesh(new THREE.BoxGeometry(0.072, 0.132, 0.026), mats.polymer);
    buttPad.position.set(0, -0.022, -0.475);

    // Charging handle inside boltGroup
    const chargeHandle = new THREE.Mesh(new THREE.BoxGeometry(0.076, 0.016, 0.032), mats.darkSteel);
    chargeHandle.position.set(0, 0.056, -0.195);
    boltGroup.add(chargeHandle);

    // 30rd PMAG (textured polymer with feed-lip curve & witness ribs)
    magBasePos.set(0, -0.142, 0.095);
    magGroup.position.copy(magBasePos);
    const magBody = new THREE.Mesh(new THREE.BoxGeometry(0.048, 0.2, 0.082), mats.polymer);
    magBody.rotation.x = 0.17;
    const magPlate = new THREE.Mesh(new THREE.BoxGeometry(0.054, 0.018, 0.09), mats.tanPolymer);
    magPlate.position.set(0, -0.098, 0.016);
    magPlate.rotation.x = 0.17;
    const magWindow = new THREE.Mesh(new THREE.BoxGeometry(0.052, 0.055, 0.022), mats.brass);
    magWindow.position.set(0, 0.02, 0.0);
    magWindow.rotation.x = 0.17;
    magGroup.add(magBody, magPlate, magWindow);

    // CODM-style AN/PEQ-15 Tactical Laser Module mounted on upper handguard
    const peqBody = new THREE.Mesh(new THREE.BoxGeometry(0.048, 0.032, 0.095), mats.tanPolymer);
    peqBody.position.set(0.032, 0.068, 0.41);
    const peqCap = new THREE.Mesh(new THREE.CylinderGeometry(0.009, 0.009, 0.022, 8), mats.darkSteel);
    peqCap.rotation.x = Math.PI / 2;
    peqCap.position.set(0.038, 0.068, 0.465);
    const selectorLever = new THREE.Mesh(new THREE.BoxGeometry(0.01, 0.016, 0.04), mats.darkSteel);
    selectorLever.position.set(0.046, -0.026, -0.08);
    selectorLever.rotation.x = 0.4;

    addPistolGripAndTrigger(g, mats.tanPolymer, mats.darkSteel, -0.118, -0.085);
    g.add(upper, lower, magwell, fwdAssist, deflector, handguard, railPanelL, topRail, barrel, gasBlock, gasTube, bufferTube, stockBody, buttPad, peqBody, peqCap, selectorLever, magGroup, boltGroup);
    opticBaseY = 0.076;
    opticZ = -0.01;
    baseMuzzleZ = 0.65;
    barrelY = 0.022;
    frontPostZ = 0.44;
    ejectionOffset.set(-0.065, 0.03, 0.025);
    leftHandRest.set(0.02, -0.062, 0.29);
  } else if (id === 'ak47x') {
    // Classic AKM / AK-47 with stamped steel receiver & laminated Russian walnut wood
    const receiver = new THREE.Mesh(new THREE.BoxGeometry(0.092, 0.105, 0.42), mats.gunMetal);
    receiver.position.set(0, -0.004, -0.01);
    receiver.castShadow = !isFirstPerson;
    // Ribbed stamped steel dust cover
    const dustCover = new THREE.Mesh(
      new THREE.CylinderGeometry(0.046, 0.046, 0.34, 12, 1, false, 0, Math.PI),
      mats.darkSteel,
    );
    dustCover.rotation.z = Math.PI / 2;
    dustCover.rotation.y = Math.PI / 2;
    dustCover.position.set(0, 0.044, -0.03);
    addEjectionPort(g, mats.steelBright, boltGroup, 0.028, 0.035, 0.125);
    const chargeKnob = new THREE.Mesh(new THREE.CylinderGeometry(0.01, 0.01, 0.048, 8), mats.steelBright);
    chargeKnob.rotation.z = Math.PI / 2;
    chargeKnob.position.set(-0.065, 0.024, 0.08);
    boltGroup.add(chargeKnob);

    // Laminated Walnut Upper & Lower Handguard
    const handLow = new THREE.Mesh(new THREE.BoxGeometry(0.078, 0.068, 0.24), mats.wood);
    handLow.position.set(0, -0.012, 0.31);
    const handUp = new THREE.Mesh(new THREE.BoxGeometry(0.068, 0.046, 0.2), mats.wood);
    handUp.position.set(0, 0.046, 0.3);
    const retainer = new THREE.Mesh(new THREE.BoxGeometry(0.082, 0.092, 0.024), mats.darkSteel);
    retainer.position.set(0, 0.018, 0.425);

    const barrel = new THREE.Mesh(new THREE.CylinderGeometry(0.018, 0.022, 0.48, 12), mats.darkSteel);
    barrel.rotation.x = Math.PI / 2;
    barrel.position.set(0, 0.016, 0.45);
    const cleaningRod = new THREE.Mesh(new THREE.CylinderGeometry(0.005, 0.005, 0.42, 6), mats.darkSteel);
    cleaningRod.rotation.x = Math.PI / 2;
    cleaningRod.position.set(0, -0.014, 0.44);
    const gasTube = new THREE.Mesh(new THREE.CylinderGeometry(0.016, 0.016, 0.26, 10), mats.gunMetal);
    gasTube.rotation.x = Math.PI / 2;
    gasTube.position.set(0, 0.052, 0.35);
    const gasBlock = new THREE.Mesh(new THREE.BoxGeometry(0.038, 0.066, 0.045), mats.darkSteel);
    gasBlock.position.set(0, 0.032, 0.48);

    // Classic angled walnut buttstock + steel buttplate
    const stockWood = new THREE.Mesh(new THREE.BoxGeometry(0.066, 0.12, 0.29), mats.wood);
    stockWood.position.set(0, -0.038, -0.35);
    stockWood.rotation.x = 0.12;
    const buttPlate = new THREE.Mesh(new THREE.BoxGeometry(0.068, 0.128, 0.018), mats.darkSteel);
    buttPlate.position.set(0, -0.055, -0.495);
    buttPlate.rotation.x = 0.12;

    // Subtle dovetail optic mount rail
    const sideMount = new THREE.Mesh(new THREE.BoxGeometry(0.044, 0.014, 0.26), mats.railMat);
    sideMount.position.set(0, 0.088, 0.01);

    // Iconic curved 7.62 steel banana magazine
    magBasePos.set(0, -0.098, 0.095);
    magGroup.position.copy(magBasePos);
    const magTop = new THREE.Mesh(new THREE.BoxGeometry(0.048, 0.125, 0.088), mats.darkSteel);
    magTop.rotation.x = 0.14;
    const magBot = new THREE.Mesh(new THREE.BoxGeometry(0.046, 0.14, 0.084), mats.darkSteel);
    magBot.position.set(0, -0.105, 0.054);
    magBot.rotation.x = 0.46;
    const magRib = new THREE.Mesh(new THREE.BoxGeometry(0.052, 0.016, 0.088), mats.gunMetal);
    magRib.position.set(0, -0.052, 0.012);
    magRib.rotation.x = 0.28;
    magGroup.add(magTop, magBot, magRib);

    addPistolGripAndTrigger(g, mats.wood, mats.darkSteel, -0.122, -0.095);
    g.add(receiver, dustCover, handLow, handUp, retainer, barrel, cleaningRod, gasTube, gasBlock, stockWood, buttPlate, sideMount, magGroup, boltGroup);
    opticBaseY = 0.095;
    opticZ = -0.01;
    baseMuzzleZ = 0.69;
    barrelY = 0.016;
    frontPostZ = 0.56;
    ejectionOffset.set(-0.07, 0.032, 0.04);
    leftHandRest.set(0.02, -0.068, 0.28);
  } else if (id === 'vx9') {
    // KRISS Vector / Modern Compact Tactical SMG
    const upper = new THREE.Mesh(new THREE.BoxGeometry(0.086, 0.088, 0.34), mats.gunMetal);
    upper.position.set(0, 0.022, 0.01);
    upper.castShadow = !isFirstPerson;
    const lowerShroud = new THREE.Mesh(new THREE.BoxGeometry(0.082, 0.125, 0.165), mats.polymer);
    lowerShroud.position.set(0, -0.052, 0.155);
    const shroudCap = new THREE.Mesh(new THREE.BoxGeometry(0.074, 0.082, 0.055), mats.darkSteel);
    shroudCap.position.set(0, -0.032, 0.25);
    const topRail = new THREE.Mesh(new THREE.BoxGeometry(0.044, 0.015, 0.34), mats.railMat);
    topRail.position.set(0, 0.07, 0.04);
    const barrel = new THREE.Mesh(new THREE.CylinderGeometry(0.016, 0.018, 0.16, 10), mats.darkSteel);
    barrel.rotation.x = Math.PI / 2;
    barrel.position.set(0, 0.022, 0.27);
    addEjectionPort(g, mats.steelBright, boltGroup, 0.028, 0.015, 0.085);
    const sideCharge = new THREE.Mesh(new THREE.BoxGeometry(0.028, 0.022, 0.042), mats.steelBright);
    sideCharge.position.set(0.055, 0.028, 0.11);
    boltGroup.add(sideCharge);

    // Folding skeletonized stock
    const stockBarTop = new THREE.Mesh(new THREE.BoxGeometry(0.028, 0.022, 0.21), mats.darkSteel);
    stockBarTop.position.set(0, 0.028, -0.25);
    const stockBarBot = new THREE.Mesh(new THREE.BoxGeometry(0.028, 0.018, 0.2), mats.darkSteel);
    stockBarBot.position.set(0, -0.028, -0.245);
    stockBarBot.rotation.x = -0.1;
    const stockPad = new THREE.Mesh(new THREE.BoxGeometry(0.048, 0.1, 0.026), mats.polymer);
    stockPad.position.set(0, 0.0, -0.355);

    // Long extended angled SMG magazine
    magBasePos.set(0, -0.165, 0.098);
    magGroup.position.copy(magBasePos);
    const magBody = new THREE.Mesh(new THREE.BoxGeometry(0.04, 0.23, 0.054), mats.polymer);
    magBody.rotation.x = 0.2;
    const magBase = new THREE.Mesh(new THREE.BoxGeometry(0.046, 0.02, 0.06), mats.darkSteel);
    magBase.position.set(0, -0.115, 0.024);
    magBase.rotation.x = 0.2;
    magGroup.add(magBody, magBase);

    addPistolGripAndTrigger(g, mats.polymer, mats.darkSteel, -0.112, -0.078);
    g.add(upper, lowerShroud, shroudCap, topRail, barrel, stockBarTop, stockBarBot, stockPad, magGroup, boltGroup);
    opticBaseY = 0.076;
    opticZ = -0.01;
    baseMuzzleZ = 0.35;
    barrelY = 0.022;
    frontPostZ = 0.26;
    ejectionOffset.set(-0.06, 0.03, 0.015);
    leftHandRest.set(0.015, -0.078, 0.2);
  } else if (id === 'mp5k') {
    // Classic MP5K Submachine Gun (roller-delayed tubular upper + vertical foregrip)
    const body = new THREE.Mesh(new THREE.BoxGeometry(0.078, 0.105, 0.34), mats.darkSteel);
    body.position.set(0, -0.004, 0.0);
    body.castShadow = !isFirstPerson;
    const cockTube = new THREE.Mesh(new THREE.CylinderGeometry(0.024, 0.024, 0.3, 12), mats.gunMetal);
    cockTube.rotation.x = Math.PI / 2;
    cockTube.position.set(0, 0.046, 0.14);
    addEjectionPort(g, mats.steelBright, boltGroup, 0.018, 0.02, 0.09);
    const slapHandle = new THREE.Mesh(new THREE.CylinderGeometry(0.008, 0.008, 0.042, 8), mats.steelBright);
    slapHandle.rotation.z = Math.PI / 2;
    slapHandle.position.set(0.04, 0.046, 0.21);
    boltGroup.add(slapHandle);

    const barrel = new THREE.Mesh(new THREE.CylinderGeometry(0.016, 0.018, 0.26, 12), mats.steelBright);
    barrel.rotation.x = Math.PI / 2;
    barrel.position.set(0, 0.012, 0.25);
    const gripFore = new THREE.Mesh(new THREE.CylinderGeometry(0.022, 0.024, 0.12, 10), mats.polymer);
    gripFore.position.set(0, -0.092, 0.205);
    const shroudF = new THREE.Mesh(new THREE.BoxGeometry(0.068, 0.072, 0.12), mats.polymer);
    shroudF.position.set(0, -0.015, 0.2);
    const rail = new THREE.Mesh(new THREE.BoxGeometry(0.042, 0.016, 0.22), mats.railMat);
    rail.position.set(0, 0.074, -0.01);

    // Collapsible dual-rail wire stock
    const strutL = new THREE.Mesh(new THREE.BoxGeometry(0.01, 0.016, 0.24), mats.darkSteel);
    strutL.position.set(0.036, 0.015, -0.25);
    const strutR = strutL.clone();
    strutR.position.x = -0.036;
    const buttEnd = new THREE.Mesh(new THREE.BoxGeometry(0.068, 0.1, 0.028), mats.polymer);
    buttEnd.position.set(0, -0.004, -0.37);

    // Curved steel MP5 9mm magazine
    magBasePos.set(0, -0.132, 0.075);
    magGroup.position.copy(magBasePos);
    const magT = new THREE.Mesh(new THREE.BoxGeometry(0.038, 0.105, 0.052), mats.darkSteel);
    magT.rotation.x = 0.14;
    const magB = new THREE.Mesh(new THREE.BoxGeometry(0.037, 0.115, 0.05), mats.darkSteel);
    magB.position.set(0, -0.096, 0.038);
    magB.rotation.x = 0.36;
    magGroup.add(magT, magB);

    addPistolGripAndTrigger(g, mats.polymer, mats.darkSteel, -0.112, -0.088);
    g.add(body, cockTube, barrel, gripFore, shroudF, rail, strutL, strutR, buttEnd, magGroup, boltGroup);
    opticBaseY = 0.082;
    opticZ = -0.01;
    baseMuzzleZ = 0.38;
    barrelY = 0.012;
    frontPostZ = 0.28;
    ejectionOffset.set(-0.058, 0.022, 0.02);
    leftHandRest.set(0.012, -0.092, 0.21);
  } else if (id === 'mg240') {
    // M249 / MG-240 Belt-Fed Light Machine Gun with hinged top feed cover!
    const receiver = new THREE.Mesh(new THREE.BoxGeometry(0.112, 0.122, 0.56), mats.gunMetal);
    receiver.position.set(0, -0.005, 0.02);
    receiver.castShadow = !isFirstPerson;

    // Hinged Feed Tray Cover (flips up cleanly during reload!)
    coverGroup = new THREE.Group();
    coverGroup.position.set(0, 0.056, 0.16);
    const coverTop = new THREE.Mesh(new THREE.BoxGeometry(0.108, 0.034, 0.28), mats.darkSteel);
    coverTop.position.set(0, 0.016, -0.14);
    const coverRail = new THREE.Mesh(new THREE.BoxGeometry(0.044, 0.016, 0.24), mats.railMat);
    coverRail.position.set(0, 0.038, -0.14);
    coverGroup.add(coverTop, coverRail);

    // Linked Brass 5.56 Ammo Belt resting across feed tray!
    for (let i = 0; i < 6; i++) {
      const round = new THREE.Mesh(new THREE.CylinderGeometry(0.008, 0.008, 0.068, 8), mats.brass);
      round.rotation.x = Math.PI / 2;
      round.position.set(0.068 + Math.sin(i * 0.4) * 0.012, 0.026 - i * 0.022, 0.075);
      g.add(round);
      const link = new THREE.Mesh(new THREE.BoxGeometry(0.018, 0.012, 0.026), mats.darkSteel);
      link.position.set(0.068 + Math.sin(i * 0.4) * 0.012, 0.026 - i * 0.022, 0.075);
      g.add(link);
    }

    addEjectionPort(g, mats.steelBright, boltGroup, 0.01, 0.04, 0.13);
    const chargeKnob = new THREE.Mesh(new THREE.BoxGeometry(0.036, 0.024, 0.045), mats.darkSteel);
    chargeKnob.position.set(-0.072, 0.014, 0.01);
    boltGroup.add(chargeKnob);

    const handguard = new THREE.Mesh(new THREE.BoxGeometry(0.104, 0.105, 0.3), mats.polymer);
    handguard.position.set(0, -0.005, 0.36);
    const heatShield = new THREE.Mesh(new THREE.BoxGeometry(0.092, 0.042, 0.28), mats.darkSteel);
    heatShield.position.set(0, 0.052, 0.37);
    const barrel = new THREE.Mesh(new THREE.CylinderGeometry(0.024, 0.027, 0.52, 12), mats.darkSteel);
    barrel.rotation.x = Math.PI / 2;
    barrel.position.set(0, 0.022, 0.5);
    const gasCyl = new THREE.Mesh(new THREE.CylinderGeometry(0.017, 0.017, 0.38, 10), mats.gunMetal);
    gasCyl.rotation.x = Math.PI / 2;
    gasCyl.position.set(0, -0.024, 0.45);
    // Folded bipod legs underneath barrel
    const bipodL = new THREE.Mesh(new THREE.CylinderGeometry(0.009, 0.009, 0.28, 6), mats.darkSteel);
    bipodL.rotation.x = Math.PI / 2;
    bipodL.position.set(0.042, -0.068, 0.44);
    const bipodR = bipodL.clone();
    bipodR.position.x = -0.042;
    // Quick-change carry handle
    const carryStem = new THREE.Mesh(new THREE.CylinderGeometry(0.009, 0.009, 0.07, 6), mats.steelBright);
    carryStem.position.set(0.056, 0.088, 0.26);
    carryStem.rotation.z = -0.25;
    const carryGrip = new THREE.Mesh(new THREE.CylinderGeometry(0.016, 0.016, 0.12, 8), mats.polymer);
    carryGrip.rotation.x = Math.PI / 2;
    carryGrip.position.set(0.068, 0.115, 0.26);

    const stock = new THREE.Mesh(new THREE.BoxGeometry(0.086, 0.128, 0.3), mats.polymer);
    stock.position.set(0, -0.022, -0.39);
    const shoulderRest = new THREE.Mesh(new THREE.BoxGeometry(0.088, 0.02, 0.12), mats.steelBright);
    shoulderRest.position.set(0, 0.045, -0.47);

    // 200-round OD-green polymer ammo drum box
    magBasePos.set(0, -0.145, 0.075);
    magGroup.position.copy(magBasePos);
    const boxMag = new THREE.Mesh(new THREE.BoxGeometry(0.132, 0.165, 0.16), mats.odGreen);
    const boxStrap = new THREE.Mesh(new THREE.BoxGeometry(0.136, 0.024, 0.164), mats.darkSteel);
    boxStrap.position.set(0, 0.02, 0);
    magGroup.add(boxMag, boxStrap);

    addPistolGripAndTrigger(g, mats.polymer, mats.darkSteel, -0.125, -0.14);
    g.add(receiver, coverGroup, handguard, heatShield, barrel, gasCyl, bipodL, bipodR, carryStem, carryGrip, stock, shoulderRest, magGroup, boltGroup);
    opticBaseY = 0.098;
    opticZ = -0.02;
    baseMuzzleZ = 0.76;
    barrelY = 0.022;
    frontPostZ = 0.56;
    ejectionOffset.set(-0.072, 0.015, 0.04);
    leftHandRest.set(0.02, -0.07, 0.32);
  } else if (id === 'dmr14') {
    // Mk14 EBR / M110 Precision Marksman Rifle
    const body = new THREE.Mesh(new THREE.BoxGeometry(0.084, 0.105, 0.54), mats.gunMetal);
    body.position.set(0, 0.002, 0.02);
    body.castShadow = !isFirstPerson;
    const chassis = new THREE.Mesh(new THREE.BoxGeometry(0.08, 0.074, 0.44), mats.tanPolymer);
    chassis.position.set(0, -0.022, 0.2);
    const handguard = new THREE.Mesh(new THREE.BoxGeometry(0.076, 0.082, 0.34), mats.darkSteel);
    handguard.position.set(0, 0.016, 0.39);
    const barrel = new THREE.Mesh(new THREE.CylinderGeometry(0.019, 0.023, 0.58, 14), mats.steelBright);
    barrel.rotation.x = Math.PI / 2;
    barrel.position.set(0, 0.024, 0.53);
    const gasBlock = new THREE.Mesh(new THREE.BoxGeometry(0.036, 0.056, 0.05), mats.darkSteel);
    gasBlock.position.set(0, 0.028, 0.61);
    const rail = new THREE.Mesh(new THREE.BoxGeometry(0.046, 0.018, 0.62), mats.railMat);
    rail.position.set(0, 0.066, 0.19);
    addEjectionPort(g, mats.steelBright, boltGroup, 0.024, 0.04, 0.14);
    const chargeTab = new THREE.Mesh(new THREE.BoxGeometry(0.03, 0.02, 0.038), mats.steelBright);
    chargeTab.position.set(-0.06, 0.026, -0.03);
    boltGroup.add(chargeTab);

    // Precision adjustable cheek-riser buttstock
    const stockTube = new THREE.Mesh(new THREE.BoxGeometry(0.058, 0.066, 0.28), mats.darkSteel);
    stockTube.position.set(0, -0.012, -0.36);
    const cheek = new THREE.Mesh(new THREE.BoxGeometry(0.068, 0.04, 0.16), mats.tanPolymer);
    cheek.position.set(0, 0.038, -0.35);
    const butt = new THREE.Mesh(new THREE.BoxGeometry(0.072, 0.132, 0.038), mats.polymer);
    butt.position.set(0, -0.02, -0.49);

    // 7.62 straight steel DMR box mag
    magBasePos.set(0, -0.118, 0.1);
    magGroup.position.copy(magBasePos);
    const magBody = new THREE.Mesh(new THREE.BoxGeometry(0.046, 0.155, 0.088), mats.darkSteel);
    const magFloor = new THREE.Mesh(new THREE.BoxGeometry(0.05, 0.014, 0.092), mats.gunMetal);
    magFloor.position.set(0, -0.076, 0);
    magGroup.add(magBody, magFloor);

    // Tactical side laser module on DMR14 marksman rail
    const dmrLaser = new THREE.Mesh(new THREE.BoxGeometry(0.034, 0.028, 0.088), mats.darkSteel);
    dmrLaser.position.set(0.048, 0.024, 0.42);
    addPistolGripAndTrigger(g, mats.polymer, mats.darkSteel, -0.112, -0.11);
    g.add(body, chassis, handguard, barrel, gasBlock, rail, stockTube, cheek, butt, dmrLaser, magGroup, boltGroup);
    opticBaseY = 0.075;
    opticZ = -0.02;
    baseMuzzleZ = 0.82;
    barrelY = 0.024;
    frontPostZ = 0.58;
    ejectionOffset.set(-0.066, 0.028, 0.04);
    leftHandRest.set(0.02, -0.064, 0.34);
  } else if (id === 'ksr50') {
    // Authentic Bolt-Action Precision Sniper Rifle (AWM / M24 chassis)
    shotCycleKind = 'bolt';
    const chassis = new THREE.Mesh(new THREE.BoxGeometry(0.086, 0.105, 0.66), mats.odGreen);
    chassis.position.set(0, -0.016, 0.04);
    chassis.castShadow = !isFirstPerson;
    const action = new THREE.Mesh(new THREE.CylinderGeometry(0.038, 0.038, 0.28, 14), mats.darkSteel);
    action.rotation.x = Math.PI / 2;
    action.position.set(0, 0.028, -0.01);
    const rail = new THREE.Mesh(new THREE.BoxGeometry(0.046, 0.018, 0.24), mats.railMat);
    rail.position.set(0, 0.064, -0.01);

    // Heavy fluted free-float sniper barrel
    const barrel = new THREE.Mesh(new THREE.CylinderGeometry(0.022, 0.031, 0.72, 16), mats.gunMetal);
    barrel.rotation.x = Math.PI / 2;
    barrel.position.set(0, 0.028, 0.54);
    // Fluting strips
    for (let i = 0; i < 4; i++) {
      const a = (i * Math.PI) / 2;
      const flute = new THREE.Mesh(new THREE.BoxGeometry(0.008, 0.008, 0.44), mats.darkSteel);
      flute.position.set(Math.cos(a) * 0.025, 0.028 + Math.sin(a) * 0.025, 0.56);
      g.add(flute);
    }

    // Articulated Bolt-Action Handle & Shaft (rotates UP, pulls BACK, pushes FORWARD, locks DOWN!)
    boltBasePos.set(0, 0.028, -0.06);
    boltGroup.position.copy(boltBasePos);
    const boltShaft = new THREE.Mesh(new THREE.CylinderGeometry(0.02, 0.02, 0.2, 12), mats.steelBright);
    boltShaft.rotation.x = Math.PI / 2;
    const boltArm = new THREE.Mesh(new THREE.BoxGeometry(0.068, 0.014, 0.016), mats.steelBright);
    boltArm.position.set(-0.045, -0.006, -0.065);
    const boltKnob = new THREE.Mesh(new THREE.SphereGeometry(0.022, 10, 10), mats.darkSteel);
    boltKnob.position.set(-0.082, -0.014, -0.065);
    boltGroup.add(boltShaft, boltArm, boltKnob);

    // Sniper Stock with adjustable cheek rest + recoil pad
    const stock = new THREE.Mesh(new THREE.BoxGeometry(0.074, 0.132, 0.3), mats.odGreen);
    stock.position.set(0, -0.028, -0.4);
    const cheek = new THREE.Mesh(new THREE.BoxGeometry(0.066, 0.042, 0.15), mats.polymer);
    cheek.position.set(0, 0.04, -0.37);
    const pad = new THREE.Mesh(new THREE.BoxGeometry(0.078, 0.142, 0.032), mats.polymer);
    pad.position.set(0, -0.028, -0.555);
    // Bipod tucked under front chassis
    const bipodL = new THREE.Mesh(new THREE.CylinderGeometry(0.008, 0.008, 0.26, 6), mats.darkSteel);
    bipodL.rotation.x = Math.PI / 2;
    bipodL.position.set(0.036, -0.074, 0.34);
    const bipodR = bipodL.clone();
    bipodR.position.x = -0.036;

    // Detachable 5-round .338 box mag
    magBasePos.set(0, -0.095, 0.12);
    magGroup.position.copy(magBasePos);
    const magBody = new THREE.Mesh(new THREE.BoxGeometry(0.048, 0.105, 0.115), mats.darkSteel);
    magGroup.add(magBody);

    addPistolGripAndTrigger(g, mats.polymer, mats.darkSteel, -0.118, -0.14);
    g.add(chassis, action, rail, barrel, boltGroup, stock, cheek, pad, bipodL, bipodR, magGroup);
    opticBaseY = 0.072;
    opticZ = -0.01;
    baseMuzzleZ = 0.9;
    barrelY = 0.028;
    frontPostZ = 0.65;
    ejectionOffset.set(-0.065, 0.035, 0.01);
    leftHandRest.set(0.02, -0.066, 0.28);
  } else if (id === 'm4a1') {
    // Classic M4A1 Service Carbine (round ribbed handguard, delta ring, A2 FSP, STANAG curved mag)
    const upper = new THREE.Mesh(new THREE.BoxGeometry(0.086, 0.066, 0.37), mats.gunMetal);
    upper.position.set(0, 0.026, -0.01);
    upper.castShadow = !isFirstPerson;
    const lower = new THREE.Mesh(new THREE.BoxGeometry(0.08, 0.062, 0.33), mats.gunMetal);
    lower.position.set(0, -0.033, -0.01);
    const magwell = new THREE.Mesh(new THREE.BoxGeometry(0.072, 0.056, 0.112), mats.gunMetal);
    magwell.position.set(0, -0.054, 0.095);
    const fwdAssist = new THREE.Mesh(new THREE.CylinderGeometry(0.012, 0.012, 0.042, 10), mats.darkSteel);
    fwdAssist.rotation.x = Math.PI / 2;
    fwdAssist.position.set(-0.048, 0.025, -0.125);
    const deflector = new THREE.Mesh(new THREE.BoxGeometry(0.022, 0.036, 0.038), mats.gunMetal);
    deflector.position.set(-0.049, 0.026, -0.055);
    addEjectionPort(g, mats.steelBright, boltGroup, 0.028, 0.025, 0.115);

    // Classic delta ring + round ribbed black polymer handguard
    const deltaRing = new THREE.Mesh(new THREE.CylinderGeometry(0.04, 0.046, 0.038, 14), mats.darkSteel);
    deltaRing.rotation.x = Math.PI / 2;
    deltaRing.position.set(0, 0.022, 0.185);
    const hg = new THREE.Mesh(new THREE.CylinderGeometry(0.038, 0.041, 0.25, 14), mats.polymer);
    hg.rotation.x = Math.PI / 2;
    hg.position.set(0, 0.022, 0.32);
    for (let i = -3; i <= 3; i++) {
      const rib = new THREE.Mesh(new THREE.CylinderGeometry(0.042, 0.042, 0.012, 14), mats.darkSteel);
      rib.rotation.x = Math.PI / 2;
      rib.position.set(0, 0.022, 0.32 + i * 0.032);
      g.add(rib);
    }
    const barrel = new THREE.Mesh(new THREE.CylinderGeometry(0.016, 0.02, 0.44, 12), mats.darkSteel);
    barrel.rotation.x = Math.PI / 2;
    barrel.position.set(0, 0.022, 0.46);
    // Iconic A2 triangular front sight gas block base
    const fspBase = new THREE.Mesh(new THREE.BoxGeometry(0.028, 0.072, 0.055), mats.darkSteel);
    fspBase.position.set(0, 0.044, 0.49);
    const topRail = new THREE.Mesh(new THREE.BoxGeometry(0.042, 0.015, 0.3), mats.railMat);
    topRail.position.set(0, 0.066, -0.02);

    // Classic M4 waffle collapsible stock + buffer tube
    const bufferTube = new THREE.Mesh(new THREE.CylinderGeometry(0.026, 0.026, 0.25, 12), mats.darkSteel);
    bufferTube.rotation.x = Math.PI / 2;
    bufferTube.position.set(0, 0.015, -0.31);
    const stock = new THREE.Mesh(new THREE.BoxGeometry(0.056, 0.12, 0.18), mats.polymer);
    stock.position.set(0, -0.022, -0.39);
    const butt = new THREE.Mesh(new THREE.BoxGeometry(0.062, 0.138, 0.024), mats.darkSteel);
    butt.position.set(0, -0.026, -0.482);

    const chargeHandle = new THREE.Mesh(new THREE.BoxGeometry(0.076, 0.015, 0.032), mats.darkSteel);
    chargeHandle.position.set(0, 0.056, -0.19);
    boltGroup.add(chargeHandle);

    // Classic curved aluminum 30rd STANAG magazine
    magBasePos.set(0, -0.145, 0.095);
    magGroup.position.copy(magBasePos);
    const magBody = new THREE.Mesh(new THREE.BoxGeometry(0.046, 0.195, 0.082), mats.steelBright);
    magBody.rotation.x = 0.16;
    const magPlate = new THREE.Mesh(new THREE.BoxGeometry(0.052, 0.015, 0.088), mats.darkSteel);
    magPlate.position.set(0, -0.096, 0.014);
    magPlate.rotation.x = 0.16;
    magGroup.add(magBody, magPlate);

    addPistolGripAndTrigger(g, mats.polymer, mats.darkSteel, -0.118, -0.085);
    g.add(upper, lower, magwell, fwdAssist, deflector, deltaRing, hg, barrel, fspBase, topRail, bufferTube, stock, butt, magGroup, boltGroup);
    opticBaseY = 0.074;
    opticZ = -0.02;
    baseMuzzleZ = 0.67;
    barrelY = 0.022;
    frontPostZ = 0.49;
    ejectionOffset.set(-0.064, 0.03, 0.025);
    leftHandRest.set(0.018, -0.06, 0.3);
  } else if (id === 'mp5') {
    // Full-size Classic H&K MP5 (CODM QQ9) — longer barrel, triangular ribbed handguard, A3 collapsible stock
    const body = new THREE.Mesh(new THREE.BoxGeometry(0.078, 0.105, 0.4), mats.gunMetal);
    body.position.set(0, -0.004, 0.01);
    body.castShadow = !isFirstPerson;
    const cockTube = new THREE.Mesh(new THREE.CylinderGeometry(0.024, 0.024, 0.4, 14), mats.darkSteel);
    cockTube.rotation.x = Math.PI / 2;
    cockTube.position.set(0, 0.046, 0.19);
    addEjectionPort(g, mats.steelBright, boltGroup, 0.018, 0.025, 0.1);
    const slapHandle = new THREE.Mesh(new THREE.CylinderGeometry(0.009, 0.009, 0.046, 8), mats.steelBright);
    slapHandle.rotation.z = Math.PI / 2;
    slapHandle.position.set(0.042, 0.046, 0.27);
    boltGroup.add(slapHandle);

    // Classic angled ribbed H&K tropical handguard
    const hgBody = new THREE.Mesh(new THREE.CylinderGeometry(0.038, 0.046, 0.24, 8), mats.polymer);
    hgBody.rotation.x = Math.PI / 2;
    hgBody.position.set(0, -0.01, 0.26);
    const barrel = new THREE.Mesh(new THREE.CylinderGeometry(0.017, 0.019, 0.34, 12), mats.darkSteel);
    barrel.rotation.x = Math.PI / 2;
    barrel.position.set(0, 0.012, 0.34);
    const rail = new THREE.Mesh(new THREE.BoxGeometry(0.042, 0.016, 0.24), mats.railMat);
    rail.position.set(0, 0.074, -0.02);

    // Iconic A3 retractable twin-rail stock
    const endCap = new THREE.Mesh(new THREE.BoxGeometry(0.08, 0.108, 0.04), mats.darkSteel);
    endCap.position.set(0, -0.004, -0.2);
    const strutL = new THREE.Mesh(new THREE.BoxGeometry(0.011, 0.018, 0.26), mats.steelBright);
    strutL.position.set(0.038, 0.01, -0.32);
    const strutR = strutL.clone();
    strutR.position.x = -0.038;
    const buttEnd = new THREE.Mesh(new THREE.BoxGeometry(0.072, 0.118, 0.032), mats.polymer);
    buttEnd.position.set(0, -0.006, -0.45);

    // Classic curved MP5 9mm steel mag
    magBasePos.set(0, -0.14, 0.085);
    magGroup.position.copy(magBasePos);
    const magT = new THREE.Mesh(new THREE.BoxGeometry(0.038, 0.112, 0.052), mats.darkSteel);
    magT.rotation.x = 0.15;
    const magB = new THREE.Mesh(new THREE.BoxGeometry(0.037, 0.125, 0.05), mats.darkSteel);
    magB.position.set(0, -0.1, 0.042);
    magB.rotation.x = 0.38;
    magGroup.add(magT, magB);

    addPistolGripAndTrigger(g, mats.polymer, mats.darkSteel, -0.112, -0.095);
    g.add(body, cockTube, hgBody, barrel, rail, endCap, strutL, strutR, buttEnd, magGroup, boltGroup);
    opticBaseY = 0.082;
    opticZ = -0.02;
    baseMuzzleZ = 0.51;
    barrelY = 0.012;
    frontPostZ = 0.39;
    ejectionOffset.set(-0.058, 0.024, 0.025);
    leftHandRest.set(0.015, -0.072, 0.27);
  } else if (id === 'dlq33') {
    // Iconic CODM DLQ-33 Heavy .50-class Bolt-Action Sniper (Intervention / CheyTac silhouette!)
    shotCycleKind = 'bolt';
    const receiver = new THREE.Mesh(new THREE.BoxGeometry(0.096, 0.118, 0.48), mats.darkSteel);
    receiver.position.set(0, 0.008, 0.01);
    receiver.castShadow = !isFirstPerson;
    const tanWrap = new THREE.Mesh(new THREE.BoxGeometry(0.102, 0.068, 0.24), mats.tanPolymer);
    tanWrap.position.set(0, -0.014, 0.14);
    const rail = new THREE.Mesh(new THREE.BoxGeometry(0.05, 0.019, 0.42), mats.railMat);
    rail.position.set(0, 0.074, 0.02);

    // Massive fluted heavy sniper barrel + signature twin-baffle square brake
    const barrel = new THREE.Mesh(new THREE.CylinderGeometry(0.026, 0.036, 0.78, 16), mats.gunMetal);
    barrel.rotation.x = Math.PI / 2;
    barrel.position.set(0, 0.028, 0.59);
    for (let i = 0; i < 6; i++) {
      const a = (i * Math.PI) / 3;
      const flute = new THREE.Mesh(new THREE.BoxGeometry(0.008, 0.008, 0.5), mats.darkSteel);
      flute.position.set(Math.cos(a) * 0.029, 0.028 + Math.sin(a) * 0.029, 0.61);
      g.add(flute);
    }
    const carryHandle = new THREE.Mesh(new THREE.BoxGeometry(0.022, 0.028, 0.22), mats.darkSteel);
    carryHandle.position.set(0.048, 0.058, 0.34);

    // Articulated Heavy Bolt-Action Handle
    boltBasePos.set(0, 0.032, -0.06);
    boltGroup.position.copy(boltBasePos);
    const boltShaft = new THREE.Mesh(new THREE.CylinderGeometry(0.024, 0.024, 0.22, 12), mats.steelBright);
    boltShaft.rotation.x = Math.PI / 2;
    const boltArm = new THREE.Mesh(new THREE.BoxGeometry(0.078, 0.016, 0.018), mats.steelBright);
    boltArm.position.set(-0.05, -0.006, -0.075);
    const boltKnob = new THREE.Mesh(new THREE.CylinderGeometry(0.02, 0.018, 0.044, 10), mats.darkSteel);
    boltKnob.rotation.z = Math.PI / 2;
    boltKnob.position.set(-0.095, -0.014, -0.075);
    boltGroup.add(boltShaft, boltArm, boltKnob);

    // Skeletonized twin-rod Intervention buttstock + adjustable cheek rest + rear monopod
    const rodT = new THREE.Mesh(new THREE.CylinderGeometry(0.014, 0.014, 0.34, 8), mats.steelBright);
    rodT.rotation.x = Math.PI / 2;
    rodT.position.set(0, 0.018, -0.37);
    const rodB = rodT.clone();
    rodB.position.y = -0.036;
    const cheek = new THREE.Mesh(new THREE.BoxGeometry(0.07, 0.04, 0.16), mats.tanPolymer);
    cheek.position.set(0, 0.042, -0.36);
    const pad = new THREE.Mesh(new THREE.BoxGeometry(0.086, 0.155, 0.036), mats.polymer);
    pad.position.set(0, -0.022, -0.545);
    const monopod = new THREE.Mesh(new THREE.CylinderGeometry(0.012, 0.01, 0.09, 8), mats.darkSteel);
    monopod.position.set(0, -0.105, -0.49);

    // Long tucked bipod legs under receiver shroud
    const bipodL = new THREE.Mesh(new THREE.CylinderGeometry(0.01, 0.01, 0.32, 6), mats.darkSteel);
    bipodL.rotation.x = Math.PI / 2;
    bipodL.position.set(0.045, -0.072, 0.38);
    const bipodR = bipodL.clone();
    bipodR.position.x = -0.045;

    // Detachable .408 box magazine
    magBasePos.set(0, -0.105, 0.125);
    magGroup.position.copy(magBasePos);
    const magBody = new THREE.Mesh(new THREE.BoxGeometry(0.056, 0.125, 0.138), mats.darkSteel);
    const magBase = new THREE.Mesh(new THREE.BoxGeometry(0.06, 0.018, 0.144), mats.tanPolymer);
    magBase.position.set(0, -0.062, 0);
    magGroup.add(magBody, magBase);

    addPistolGripAndTrigger(g, mats.tanPolymer, mats.darkSteel, -0.12, -0.135);
    g.add(receiver, tanWrap, rail, barrel, carryHandle, boltGroup, rodT, rodB, cheek, pad, monopod, bipodL, bipodR, magGroup);
    opticBaseY = 0.084;
    opticZ = -0.01;
    baseMuzzleZ = 0.98;
    barrelY = 0.028;
    frontPostZ = 0.68;
    ejectionOffset.set(-0.07, 0.036, 0.015);
    leftHandRest.set(0.02, -0.066, 0.29);
  } else if (id === 'krm262') {
    // Iconic CODM KRM-262 Heavy Tactical Pump Shotgun (angular vented shroud, thick ribbed pump, amber fiber bead)
    shotCycleKind = 'pump';
    const receiver = new THREE.Mesh(new THREE.BoxGeometry(0.108, 0.132, 0.4), mats.gunMetal);
    receiver.position.set(0, 0.008, 0.02);
    receiver.castShadow = !isFirstPerson;
    // Orange/amber side trim plates for unmistakable CODM KRM read
    const trimL = new THREE.Mesh(new THREE.BoxGeometry(0.01, 0.028, 0.26), mats.tanPolymer);
    trimL.position.set(0.055, -0.012, 0.04);
    const trimR = trimL.clone();
    trimR.position.x = -0.055;
    // Side saddle 12ga red shells
    for (let i = 0; i < 4; i++) {
      const hull = new THREE.Mesh(new THREE.CylinderGeometry(0.013, 0.013, 0.07, 10), mats.shotgunRed);
      hull.position.set(0.062, 0.016, -0.06 + i * 0.032);
      const rim = new THREE.Mesh(new THREE.CylinderGeometry(0.0135, 0.0135, 0.018, 10), mats.brass);
      rim.position.set(0.062, -0.016, -0.06 + i * 0.032);
      g.add(hull, rim);
    }

    const portRecess = new THREE.Mesh(
      new THREE.BoxGeometry(0.014, 0.046, 0.13),
      new THREE.MeshBasicMaterial({ color: 0x0a0c0f }),
    );
    portRecess.position.set(-0.051, 0.018, 0.07);
    g.add(portRecess);

    // Wide vented heavy shroud over barrel
    const barrel = new THREE.Mesh(new THREE.CylinderGeometry(0.031, 0.034, 0.46, 14), mats.darkSteel);
    barrel.rotation.x = Math.PI / 2;
    barrel.position.set(0, 0.04, 0.36);
    const shroud = new THREE.Mesh(new THREE.BoxGeometry(0.088, 0.064, 0.34), mats.darkSteel);
    shroud.position.set(0, 0.046, 0.32);
    const tube = new THREE.Mesh(new THREE.CylinderGeometry(0.025, 0.025, 0.44, 12), mats.gunMetal);
    tube.rotation.x = Math.PI / 2;
    tube.position.set(0, -0.018, 0.34);
    const rail = new THREE.Mesh(new THREE.BoxGeometry(0.048, 0.015, 0.32), mats.railMat);
    rail.position.set(0, 0.082, 0.02);

    // Chunky angular KRM pump forend
    boltBasePos.set(0, -0.022, 0.31);
    boltGroup.position.copy(boltBasePos);
    const pumpBody = new THREE.Mesh(new THREE.BoxGeometry(0.088, 0.076, 0.24), mats.polymer);
    for (let i = -2; i <= 2; i++) {
      const rib = new THREE.Mesh(new THREE.BoxGeometry(0.094, 0.08, 0.014), mats.darkSteel);
      rib.position.z = i * 0.042;
      boltGroup.add(rib);
    }
    const actionBar = new THREE.Mesh(new THREE.BoxGeometry(0.072, 0.016, 0.22), mats.steelBright);
    actionBar.position.set(0, 0.016, -0.14);
    boltGroup.add(pumpBody, actionBar);

    const stockTube = new THREE.Mesh(new THREE.BoxGeometry(0.056, 0.054, 0.26), mats.darkSteel);
    stockTube.position.set(0, 0.012, -0.29);
    const stockBody = new THREE.Mesh(new THREE.BoxGeometry(0.078, 0.138, 0.18), mats.polymer);
    stockBody.position.set(0, -0.018, -0.37);
    const pad = new THREE.Mesh(new THREE.BoxGeometry(0.084, 0.146, 0.032), mats.darkSteel);
    pad.position.set(0, -0.024, -0.465);

    magBasePos.set(0, -0.06, 0.05);
    magGroup.position.copy(magBasePos);
    magGroup.visible = false;

    addPistolGripAndTrigger(g, mats.polymer, mats.darkSteel, -0.122, -0.13);
    g.add(receiver, trimL, trimR, barrel, shroud, tube, rail, boltGroup, stockTube, stockBody, pad, magGroup);
    opticBaseY = 0.089;
    opticZ = -0.01;
    baseMuzzleZ = 0.59;
    barrelY = 0.04;
    frontPostZ = 0.5;
    ejectionOffset.set(-0.074, 0.02, 0.068);
    leftHandRest.set(0.018, -0.074, 0.31);
  } else if (id === 'famas') {
    // FR .556 Bullpup Rifle (magazine behind grip, tall integrated carry-rail bridge!)
    const body = new THREE.Mesh(new THREE.BoxGeometry(0.082, 0.125, 0.56), mats.polymer);
    body.position.set(0, -0.01, -0.04);
    body.castShadow = !isFirstPerson;
    const carryBridge = new THREE.Mesh(new THREE.BoxGeometry(0.048, 0.024, 0.36), mats.darkSteel);
    carryBridge.position.set(0, 0.095, 0.04);
    const postF = new THREE.Mesh(new THREE.BoxGeometry(0.042, 0.056, 0.045), mats.gunMetal);
    postF.position.set(0, 0.068, 0.19);
    const postB = postF.clone();
    postB.position.z = -0.11;
    const rail = new THREE.Mesh(new THREE.BoxGeometry(0.044, 0.014, 0.34), mats.railMat);
    rail.position.set(0, 0.11, 0.04);
    const barrel = new THREE.Mesh(new THREE.CylinderGeometry(0.017, 0.02, 0.38, 12), mats.darkSteel);
    barrel.rotation.x = Math.PI / 2;
    barrel.position.set(0, 0.02, 0.36);
    addEjectionPort(g, mats.steelBright, boltGroup, 0.02, -0.22, 0.1);
    const chargeTab = new THREE.Mesh(new THREE.BoxGeometry(0.022, 0.036, 0.026), mats.steelBright);
    chargeTab.position.set(0, 0.07, 0.04);
    boltGroup.add(chargeTab);
    // Rear bullpup magazine behind pistol grip!
    magBasePos.set(0, -0.125, -0.22);
    magGroup.position.copy(magBasePos);
    const magBody = new THREE.Mesh(new THREE.BoxGeometry(0.046, 0.19, 0.078), mats.darkSteel);
    magGroup.add(magBody);
    addPistolGripAndTrigger(g, mats.polymer, mats.darkSteel, -0.115, 0.06);
    g.add(body, carryBridge, postF, postB, rail, barrel, magGroup, boltGroup);
    opticBaseY = 0.118;
    opticZ = 0.02;
    baseMuzzleZ = 0.55;
    barrelY = 0.02;
    frontPostZ = 0.42;
    ejectionOffset.set(-0.062, 0.022, -0.22);
    leftHandRest.set(0.018, -0.055, 0.24);
  } else if (id === 'scar') {
    // DR-H / FN SCAR-H Heavy Battle Rifle (signature FDE tan monolithic upper + UGG boot folding stock)
    const upper = new THREE.Mesh(new THREE.BoxGeometry(0.092, 0.088, 0.52), mats.tanPolymer);
    upper.position.set(0, 0.022, 0.06);
    upper.castShadow = !isFirstPerson;
    const lower = new THREE.Mesh(new THREE.BoxGeometry(0.082, 0.068, 0.34), mats.darkSteel);
    lower.position.set(0, -0.038, 0.0);
    const rail = new THREE.Mesh(new THREE.BoxGeometry(0.046, 0.016, 0.5), mats.railMat);
    rail.position.set(0, 0.072, 0.07);
    const barrel = new THREE.Mesh(new THREE.CylinderGeometry(0.02, 0.024, 0.46, 14), mats.darkSteel);
    barrel.rotation.x = Math.PI / 2;
    barrel.position.set(0, 0.022, 0.49);
    const gasBlock = new THREE.Mesh(new THREE.BoxGeometry(0.044, 0.062, 0.06), mats.gunMetal);
    gasBlock.position.set(0, 0.026, 0.42);
    addEjectionPort(g, mats.steelBright, boltGroup, 0.028, 0.02, 0.12);
    const scarCharge = new THREE.Mesh(new THREE.CylinderGeometry(0.01, 0.01, 0.048, 8), mats.steelBright);
    scarCharge.rotation.z = Math.PI / 2;
    scarCharge.position.set(0.056, 0.03, 0.18);
    boltGroup.add(scarCharge);
    // Iconic SCAR "UGG boot" cheek-riser stock
    const stock = new THREE.Mesh(new THREE.BoxGeometry(0.07, 0.145, 0.28), mats.tanPolymer);
    stock.position.set(0, -0.014, -0.34);
    const cheek = new THREE.Mesh(new THREE.BoxGeometry(0.062, 0.038, 0.16), mats.polymer);
    cheek.position.set(0, 0.062, -0.32);
    const pad = new THREE.Mesh(new THREE.BoxGeometry(0.074, 0.156, 0.032), mats.polymer);
    pad.position.set(0, -0.018, -0.485);
    // Straight heavy 7.62 battle rifle box mag
    magBasePos.set(0, -0.142, 0.095);
    magGroup.position.copy(magBasePos);
    const magBody = new THREE.Mesh(new THREE.BoxGeometry(0.05, 0.18, 0.095), mats.tanPolymer);
    const magFloor = new THREE.Mesh(new THREE.BoxGeometry(0.056, 0.018, 0.1), mats.darkSteel);
    magFloor.position.set(0, -0.088, 0);
    magGroup.add(magBody, magFloor);
    addPistolGripAndTrigger(g, mats.polymer, mats.darkSteel, -0.12, -0.095);
    g.add(upper, lower, rail, barrel, gasBlock, stock, cheek, pad, magGroup, boltGroup);
    opticBaseY = 0.08;
    opticZ = -0.01;
    baseMuzzleZ = 0.72;
    barrelY = 0.022;
    frontPostZ = 0.44;
    ejectionOffset.set(-0.066, 0.03, 0.02);
    leftHandRest.set(0.02, -0.064, 0.3);
  } else if (id === 'p90') {
    // CBR4 / FN P90 Futuristic Bullpup PDW (top-mounted translucent 50rd horizontal mag!)
    const shell = new THREE.Mesh(new THREE.BoxGeometry(0.076, 0.138, 0.52), mats.polymer);
    shell.position.set(0, -0.012, -0.04);
    shell.castShadow = !isFirstPerson;
    const shroud = new THREE.Mesh(new THREE.BoxGeometry(0.068, 0.074, 0.19), mats.darkSteel);
    shroud.position.set(0, 0.046, 0.15);
    const rail = new THREE.Mesh(new THREE.BoxGeometry(0.044, 0.014, 0.16), mats.railMat);
    rail.position.set(0, 0.09, 0.15);
    const barrel = new THREE.Mesh(new THREE.CylinderGeometry(0.016, 0.018, 0.14, 12), mats.darkSteel);
    barrel.rotation.x = Math.PI / 2;
    barrel.position.set(0, 0.028, 0.28);
    // Iconic top-mounted translucent amber 50-round horizontal magazine!
    magBasePos.set(0, 0.072, -0.08);
    magGroup.position.copy(magBasePos);
    const topMag = new THREE.Mesh(new THREE.BoxGeometry(0.064, 0.034, 0.31), mats.amberMag);
    const roundsStrip = new THREE.Mesh(new THREE.BoxGeometry(0.048, 0.016, 0.26), mats.brass);
    magGroup.add(topMag, roundsStrip);
    boltGroup.position.set(0, 0.046, 0.15);
    const p90Slide = new THREE.Mesh(new THREE.BoxGeometry(0.084, 0.02, 0.042), mats.steelBright);
    boltGroup.add(p90Slide);
    g.add(shell, shroud, rail, barrel, magGroup, boltGroup);
    opticBaseY = 0.098;
    opticZ = 0.15;
    baseMuzzleZ = 0.35;
    barrelY = 0.028;
    frontPostZ = 0.25;
    ejectionOffset.set(0, -0.09, -0.1);
    leftHandRest.set(0.018, -0.055, 0.16);
  } else if (id === 'deagle') {
    // .50 GS / Desert Eagle Heavy Brushed-Chrome Hand Cannon!
    const frame = new THREE.Mesh(new THREE.BoxGeometry(0.062, 0.054, 0.27), mats.chrome);
    frame.position.set(0, -0.008, 0.08);
    const grip = new THREE.Mesh(new THREE.BoxGeometry(0.058, 0.155, 0.086), mats.polymer);
    grip.position.set(0, -0.095, -0.045);
    grip.rotation.x = 0.22;
    const guard = new THREE.Mesh(new THREE.BoxGeometry(0.044, 0.045, 0.068), mats.chrome);
    guard.position.set(0, -0.055, 0.045);
    // Heavy triangular-profile chrome barrel & reciprocating slide
    boltBasePos.set(0, 0.036, 0.06);
    boltGroup.position.copy(boltBasePos);
    const slide = new THREE.Mesh(new THREE.BoxGeometry(0.066, 0.056, 0.29), mats.chrome);
    const rib = new THREE.Mesh(new THREE.BoxGeometry(0.042, 0.016, 0.26), mats.darkSteel);
    rib.position.set(0, 0.034, 0.02);
    boltGroup.add(slide, rib);
    const bore = new THREE.Mesh(new THREE.CylinderGeometry(0.014, 0.014, 0.04, 10), mats.darkSteel);
    bore.rotation.x = Math.PI / 2;
    bore.position.set(0, 0.032, 0.215);
    magBasePos.set(0, -0.105, -0.048);
    magGroup.position.copy(magBasePos);
    const magBody = new THREE.Mesh(new THREE.BoxGeometry(0.046, 0.14, 0.072), mats.darkSteel);
    magBody.rotation.x = 0.22;
    magGroup.add(magBody);
    g.add(frame, grip, guard, bore, boltGroup, magGroup);
    opticBaseY = 0.082;
    opticZ = 0.02;
    baseMuzzleZ = 0.24;
    barrelY = 0.032;
    frontPostZ = 0.19;
    ejectionOffset.set(-0.052, 0.04, 0.04);
    leftHandRest.set(-0.01, -0.11, -0.01);
  } else if (id === 'raygun') {
    // Iconic Zombies Mystery Box Wonder Weapon: Ray Gun!
    const body = new THREE.Mesh(new THREE.CylinderGeometry(0.058, 0.068, 0.34, 16), mats.wonderRed);
    body.rotation.x = Math.PI / 2;
    body.position.set(0, 0.026, 0.05);
    const finTop = new THREE.Mesh(new THREE.BoxGeometry(0.014, 0.056, 0.2), mats.chrome);
    finTop.position.set(0, 0.09, -0.02);
    const bulb = new THREE.Mesh(new THREE.SphereGeometry(0.056, 16, 14), mats.chrome);
    bulb.position.set(0, 0.026, -0.12);
    const glowCore = new THREE.Mesh(new THREE.CylinderGeometry(0.032, 0.032, 0.16, 12), mats.glowCyan);
    glowCore.rotation.x = Math.PI / 2;
    glowCore.position.set(0, 0.026, 0.14);
    const barrel = new THREE.Mesh(new THREE.CylinderGeometry(0.016, 0.03, 0.24, 12), mats.chrome);
    barrel.rotation.x = Math.PI / 2;
    barrel.position.set(0, 0.026, 0.28);
    // Iconic glowing emitter rings!
    for (let i = 0; i < 3; i++) {
      const ring = new THREE.Mesh(new THREE.TorusGeometry(0.048 - i * 0.008, 0.009, 10, 20), mats.glowLime);
      ring.position.set(0, 0.026, 0.22 + i * 0.065);
      g.add(ring);
    }
    const grip = new THREE.Mesh(new THREE.BoxGeometry(0.052, 0.16, 0.072), mats.wonderRed);
    grip.position.set(0, -0.09, -0.04);
    grip.rotation.x = 0.24;
    magBasePos.set(0, 0.026, 0.08);
    magGroup.position.copy(magBasePos);
    const cell = new THREE.Mesh(new THREE.CylinderGeometry(0.042, 0.042, 0.06, 12), mats.glowCyan);
    magGroup.add(cell);
    g.add(body, finTop, bulb, glowCore, barrel, grip, magGroup, boltGroup);
    opticBaseY = 0.11;
    opticZ = -0.02;
    baseMuzzleZ = 0.42;
    barrelY = 0.026;
    frontPostZ = 0.32;
    ejectionOffset.set(-0.06, 0.03, 0.02);
    leftHandRest.set(0.01, -0.09, 0.06);
  } else if (id === 'rayshotgun') {
    // Iconic Zombies Mystery Box Wonder Weapon: Ray Shotgun (triple-coil plasma scattergun!)
    shotCycleKind = 'pump';
    const body = new THREE.Mesh(new THREE.BoxGeometry(0.11, 0.12, 0.46), mats.wonderRed);
    body.position.set(0, 0.012, 0.04);
    const topRail = new THREE.Mesh(new THREE.BoxGeometry(0.052, 0.018, 0.38), mats.chrome);
    topRail.position.set(0, 0.082, 0.06);
    // Triple glowing violet/cyan energy barrels
    for (let i = -1; i <= 1; i++) {
      const b = new THREE.Mesh(new THREE.CylinderGeometry(0.02, 0.022, 0.38, 12), mats.chrome);
      b.rotation.x = Math.PI / 2;
      b.position.set(i * 0.042, 0.028, 0.42);
      const glow = new THREE.Mesh(new THREE.TorusGeometry(0.025, 0.007, 8, 16), mats.glowPurple);
      glow.position.set(i * 0.042, 0.028, 0.56);
      g.add(b, glow);
    }
    const core = new THREE.Mesh(new THREE.BoxGeometry(0.124, 0.055, 0.14), mats.glowPurple);
    core.position.set(0, 0.012, 0.12);
    boltBasePos.set(0, -0.032, 0.3);
    boltGroup.position.copy(boltBasePos);
    const pump = new THREE.Mesh(new THREE.BoxGeometry(0.098, 0.062, 0.2), mats.darkSteel);
    boltGroup.add(pump);
    const stock = new THREE.Mesh(new THREE.BoxGeometry(0.072, 0.125, 0.28), mats.polymer);
    stock.position.set(0, -0.02, -0.32);
    magBasePos.set(0, -0.09, 0.08);
    magGroup.position.copy(magBasePos);
    const mag = new THREE.Mesh(new THREE.BoxGeometry(0.08, 0.09, 0.11), mats.glowCyan);
    magGroup.add(mag);
    addPistolGripAndTrigger(g, mats.polymer, mats.chrome, -0.12, -0.1);
    g.add(body, topRail, core, boltGroup, stock, magGroup);
    opticBaseY = 0.092;
    opticZ = 0.0;
    baseMuzzleZ = 0.62;
    barrelY = 0.028;
    frontPostZ = 0.48;
    ejectionOffset.set(-0.07, 0.02, 0.06);
    leftHandRest.set(0.02, -0.072, 0.3);
  } else if (id === 'lasergun') {
    // Iconic Zombies Mystery Box Wonder Weapon: Laser Gun (sleek white & cobalt rail emitter!)
    const body = new THREE.Mesh(new THREE.BoxGeometry(0.096, 0.118, 0.54), mats.wonderWhite);
    body.position.set(0, 0.012, 0.02);
    const rail = new THREE.Mesh(new THREE.BoxGeometry(0.046, 0.018, 0.42), mats.darkSteel);
    rail.position.set(0, 0.08, 0.04);
    const emitterTop = new THREE.Mesh(new THREE.BoxGeometry(0.032, 0.022, 0.36), mats.chrome);
    emitterTop.position.set(0, 0.045, 0.44);
    const emitterBot = emitterTop.clone();
    emitterBot.position.y = -0.005;
    const beamCore = new THREE.Mesh(new THREE.CylinderGeometry(0.016, 0.016, 0.42, 12), mats.glowCyan);
    beamCore.rotation.x = Math.PI / 2;
    beamCore.position.set(0, 0.02, 0.42);
    for (let i = 0; i < 4; i++) {
      const fin = new THREE.Mesh(new THREE.BoxGeometry(0.09, 0.072, 0.012), mats.glowCyan);
      fin.position.set(0, 0.02, 0.32 + i * 0.075);
      g.add(fin);
    }
    const stock = new THREE.Mesh(new THREE.BoxGeometry(0.068, 0.12, 0.28), mats.wonderWhite);
    stock.position.set(0, -0.018, -0.35);
    magBasePos.set(0, -0.105, 0.08);
    magGroup.position.copy(magBasePos);
    const battery = new THREE.Mesh(new THREE.CylinderGeometry(0.036, 0.036, 0.14, 12), mats.glowCyan);
    magGroup.add(battery);
    addPistolGripAndTrigger(g, mats.darkSteel, mats.chrome, -0.12, -0.1);
    g.add(body, rail, emitterTop, emitterBot, beamCore, stock, magGroup, boltGroup);
    opticBaseY = 0.092;
    opticZ = 0.02;
    baseMuzzleZ = 0.65;
    barrelY = 0.02;
    frontPostZ = 0.5;
    ejectionOffset.set(-0.06, 0.02, 0.05);
    leftHandRest.set(0.02, -0.068, 0.28);
  } else {
    // Breach-12 Tactical Pump-Action Shotgun (Remington 870 / Mossberg 590)
    shotCycleKind = 'pump';
    const receiver = new THREE.Mesh(new THREE.BoxGeometry(0.098, 0.115, 0.36), mats.gunMetal);
    receiver.position.set(0, 0.006, 0.01);
    receiver.castShadow = !isFirstPerson;
    // Side saddle shell holder carrying 4 visible red 12ga shells!
    for (let i = 0; i < 4; i++) {
      const hull = new THREE.Mesh(new THREE.CylinderGeometry(0.012, 0.012, 0.068, 10), mats.shotgunRed);
      hull.position.set(0.056, 0.002, -0.06 + i * 0.03);
      const brassRim = new THREE.Mesh(new THREE.CylinderGeometry(0.0125, 0.0125, 0.018, 10), mats.brass);
      brassRim.position.set(0.056, -0.028, -0.06 + i * 0.03);
      g.add(hull, brassRim);
    }

    // Ejection recess on right side (-X)
    const portRecess = new THREE.Mesh(
      new THREE.BoxGeometry(0.014, 0.042, 0.12),
      new THREE.MeshBasicMaterial({ color: 0x0a0c0f }),
    );
    portRecess.position.set(-0.046, 0.015, 0.065);
    g.add(portRecess);

    const barrel = new THREE.Mesh(new THREE.CylinderGeometry(0.028, 0.031, 0.48, 14), mats.darkSteel);
    barrel.rotation.x = Math.PI / 2;
    barrel.position.set(0, 0.038, 0.36);
    const tube = new THREE.Mesh(new THREE.CylinderGeometry(0.022, 0.022, 0.42, 12), mats.gunMetal);
    tube.rotation.x = Math.PI / 2;
    tube.position.set(0, -0.016, 0.32);
    const clamp = new THREE.Mesh(new THREE.BoxGeometry(0.06, 0.095, 0.026), mats.darkSteel);
    clamp.position.set(0, 0.01, 0.51);
    const rail = new THREE.Mesh(new THREE.BoxGeometry(0.044, 0.014, 0.24), mats.railMat);
    rail.position.set(0, 0.068, 0.0);

    // Articulated Pump Forend (slides BACK to eject red shell & FORWARD to rack!)
    boltBasePos.set(0, -0.022, 0.3);
    boltGroup.position.copy(boltBasePos);
    const pumpBody = new THREE.Mesh(new THREE.CylinderGeometry(0.046, 0.046, 0.22, 12), mats.polymer);
    pumpBody.rotation.x = Math.PI / 2;
    // Ribbed grip grooves on pump
    for (let i = -2; i <= 2; i++) {
      const rib = new THREE.Mesh(new THREE.CylinderGeometry(0.049, 0.049, 0.012, 12), mats.darkSteel);
      rib.rotation.x = Math.PI / 2;
      rib.position.z = i * 0.038;
      boltGroup.add(rib);
    }
    const actionBar = new THREE.Mesh(new THREE.BoxGeometry(0.068, 0.014, 0.22), mats.steelBright);
    actionBar.position.set(0, 0.015, -0.14);
    boltGroup.add(pumpBody, actionBar);

    const stock = new THREE.Mesh(new THREE.BoxGeometry(0.076, 0.128, 0.3), mats.polymer);
    stock.position.set(0, -0.034, -0.31);
    stock.rotation.x = 0.14;
    const pad = new THREE.Mesh(new THREE.BoxGeometry(0.08, 0.136, 0.03), mats.darkSteel);
    pad.position.set(0, -0.056, -0.465);
    pad.rotation.x = 0.14;

    // Hidden magGroup proxy (shotgun uses shell hand-load animation)
    magBasePos.set(0, -0.06, 0.05);
    magGroup.position.copy(magBasePos);
    magGroup.visible = false;

    addPistolGripAndTrigger(g, mats.polymer, mats.darkSteel, -0.118, -0.13);
    g.add(receiver, barrel, tube, clamp, rail, boltGroup, stock, pad, magGroup);
    opticBaseY = 0.074;
    opticZ = -0.01;
    baseMuzzleZ = 0.6;
    barrelY = 0.038;
    frontPostZ = 0.5;
    ejectionOffset.set(-0.072, 0.018, 0.065);
    leftHandRest.set(0.015, -0.072, 0.3);
  }

  const opticAnchor = new THREE.Group();
  opticAnchor.position.set(0, opticBaseY, opticZ);
  g.add(opticAnchor);

  const muzzleAnchor = new THREE.Group();
  muzzleAnchor.position.set(0, barrelY, baseMuzzleZ);
  g.add(muzzleAnchor);

  const assembly: WeaponAssembly = {
    id,
    group: g,
    opticAnchor,
    muzzleAnchor,
    magGroup,
    magBasePos,
    boltGroup,
    boltBasePos,
    coverGroup,
    ejectionOffset,
    leftHandRest,
    shotCycleKind,
    sightMesh: null,
    muzzleMesh: null,
    baseMuzzleZ,
    opticBaseY,
    frontPostZ,
    applyAttachments: (sight: SightId, muzzle: MuzzleId) => {
      if (assembly.sightMesh) opticAnchor.remove(assembly.sightMesh);
      if (assembly.muzzleMesh) muzzleAnchor.remove(assembly.muzzleMesh);
      assembly.sightMesh = buildSightMesh(sight, frontPostZ - opticZ, isFirstPerson, mats);
      opticAnchor.add(assembly.sightMesh);
      assembly.muzzleMesh = buildMuzzleMesh(muzzle, mats);
      muzzleAnchor.add(assembly.muzzleMesh);
    },
    setCycleState: (boltKick: number, actionProg: number, reloadProg: number, isShotgunReload: boolean) => {
      // 1. Magazine drop / swap / seat animation
      if (!isShotgunReload) {
        let dy = 0;
        let dz = 0;
        let rx = 0;
        let vis = true;
        if (reloadProg > 0.14 && reloadProg < 0.74) {
          if (reloadProg < 0.42) {
            // Pull old mag cleanly down and out
            const t = (reloadProg - 0.14) / 0.28;
            const e = t * t;
            dy = -0.34 * e;
            dz = -0.06 * e;
            rx = -0.4 * e;
          } else if (reloadProg < 0.50) {
            // Brief swap beat off-screen
            vis = false;
          } else {
            // Seat fresh mag straight up into magwell
            const t = (reloadProg - 0.50) / 0.24;
            const e = 1 - (1 - t) * (1 - t);
            dy = -0.32 * (1 - e);
            dz = -0.04 * (1 - e);
            rx = -0.25 * (1 - e);
          }
        }
        magGroup.visible = vis;
        magGroup.position.set(magBasePos.x, magBasePos.y + dy, magBasePos.z + dz);
        magGroup.rotation.x = rx;
      }

      // 2. MG-240 Hinged Top Feed Cover flips open during reload!
      if (coverGroup) {
        let openAmt = 0;
        if (reloadProg > 0.08 && reloadProg < 0.76) {
          if (reloadProg < 0.2) openAmt = (reloadProg - 0.08) / 0.12;
          else if (reloadProg < 0.64) openAmt = 1;
          else openAmt = 1 - (reloadProg - 0.64) / 0.12;
        }
        coverGroup.rotation.x = -openAmt * 1.15;
      }

      // 3. Bolt / Charging Handle / Sniper Bolt-Action / Shotgun Pump
      let bDz = 0;
      let bRotZ = 0;
      if (shotCycleKind === 'reciprocate') {
        bDz = -boltKick * 0.09;
        // Pull charging handle back near end of reload to chamber fresh round
        if (reloadProg > 0.74 && reloadProg < 0.92) {
          const t = (reloadProg - 0.74) / 0.18;
          bDz = Math.min(bDz, -Math.sin(t * Math.PI) * 0.105);
        }
      } else if (shotCycleKind === 'bolt') {
        // KSR-50 authentic 4-stage bolt lift → pull → push → lock!
        if (actionProg > 0) {
          if (actionProg < 0.22) {
            bRotZ = -(actionProg / 0.22) * 1.05;
          } else if (actionProg < 0.52) {
            const t = (actionProg - 0.22) / 0.3;
            bRotZ = -1.05;
            bDz = -t * 0.12;
          } else if (actionProg < 0.8) {
            const t = (actionProg - 0.52) / 0.28;
            bRotZ = -1.05;
            bDz = -(1 - t) * 0.12;
          } else {
            const t = (actionProg - 0.8) / 0.2;
            bRotZ = -(1 - t) * 1.05;
          }
        } else if (reloadProg > 0.74 && reloadProg < 0.94) {
          const t = (reloadProg - 0.74) / 0.2;
          bRotZ = -Math.sin(t * Math.PI) * 0.95;
          bDz = -Math.sin(t * Math.PI) * 0.11;
        }
      } else {
        // Breach-12 pump-action rack rearward then slam forward
        if (actionProg > 0) {
          bDz = -Math.sin(actionProg * Math.PI) * 0.13;
        } else if (reloadProg > 0.78 && reloadProg < 0.95) {
          const t = (reloadProg - 0.78) / 0.17;
          bDz = -Math.sin(t * Math.PI) * 0.135;
        }
      }

      boltGroup.position.set(boltBasePos.x, boltBasePos.y, boltBasePos.z + bDz);
      boltGroup.rotation.z = bRotZ;
    },
  };

  assembly.applyAttachments('iron', 'none');
  return assembly;
}

const WEAPON_IDS: WeaponId[] = [
  'm4v',
  'm4a1',
  'ak47x',
  'famas',
  'scar',
  'vx9',
  'mp5',
  'mp5k',
  'p90',
  'mg240',
  'dmr14',
  'ksr50',
  'dlq33',
  'breach12',
  'krm262',
  'deagle',
  'raygun',
  'rayshotgun',
  'lasergun',
];

export function createOperatorRig(
  kind: 'player' | 'enemy' | 'ally' | 'zombie',
  actorId: string,
  gunTex: GunTextureSet,
): OperatorRig {
  const root = new THREE.Group();
  const bodyPivot = new THREE.Group();
  root.add(bodyPivot);

  const isPlayer = kind === 'player';
  const isAlly = kind === 'ally';
  const isZombie = kind === 'zombie';

  const suitMat = new THREE.MeshStandardMaterial({
    color: isZombie ? 0x4b5c42 : isPlayer ? 0x3b4958 : isAlly ? 0x2a4562 : 0x2a2426,
    roughness: isZombie ? 0.92 : 0.78,
    metalness: isZombie ? 0.02 : 0.08,
  });
  const armorMat = new THREE.MeshStandardMaterial({
    color: isZombie ? 0x3a2323 : isPlayer ? 0x1f2b36 : isAlly ? 0x1d3b5a : 0x452020,
    roughness: isZombie ? 0.85 : 0.46,
    metalness: isZombie ? 0.06 : 0.48,
  });
  const accentMat = new THREE.MeshStandardMaterial({
    color: isZombie ? 0x84cc16 : isPlayer ? 0xf59e0b : isAlly ? 0x38bdf8 : 0xef4444,
    emissive: isZombie ? 0x365314 : isPlayer ? 0x5c3600 : isAlly ? 0x0c4a6e : 0x6b1111,
    emissiveIntensity: isZombie ? 0.75 : isPlayer ? 0.35 : isAlly ? 0.55 : 0.65,
    roughness: 0.34,
    metalness: 0.35,
  });
  const helmetMat = new THREE.MeshStandardMaterial({
    color: isZombie ? 0x5b6e4e : isPlayer ? 0x2d3a46 : isAlly ? 0x243b55 : 0x322626,
    roughness: isZombie ? 0.9 : 0.42,
    metalness: isZombie ? 0.02 : 0.38,
  });
  const visorMat = new THREE.MeshStandardMaterial({
    color: isZombie ? 0xbef264 : isPlayer || isAlly ? 0x38bdf8 : 0xff5a5a,
    emissive: isZombie ? 0x84cc16 : isPlayer || isAlly ? 0x0ea5e9 : 0xef4444,
    emissiveIntensity: isZombie ? 1.35 : isPlayer ? 0.5 : isAlly ? 0.8 : 0.9,
    roughness: 0.14,
    metalness: 0.85,
  });
  const bootMat = new THREE.MeshStandardMaterial({
    color: 0x1b1e22,
    roughness: 0.88,
    metalness: 0.08,
  });

  const sharedGunMats = createSharedGunMaterials(gunTex);

  const flashMaterials = [suitMat, armorMat, helmetMat];
  const baseColors = new Map<THREE.MeshStandardMaterial, number>();
  flashMaterials.forEach((m) => baseColors.set(m, m.color.getHex()));

  const shadowDisc = new THREE.Mesh(
    new THREE.PlaneGeometry(1.35, 1.35),
    new THREE.MeshBasicMaterial({
      map: _contactShadowTex,
      transparent: true,
      depthWrite: false,
      opacity: 0.62,
    }),
  );
  shadowDisc.rotation.x = -Math.PI / 2;
  shadowDisc.position.y = 0.04;
  root.add(shadowDisc);

  function makeLeg(xOffset: number): THREE.Group {
    const legPivot = new THREE.Group();
    legPivot.position.set(xOffset, 0.92, 0);
    const thigh = new THREE.Mesh(new THREE.BoxGeometry(0.24, 0.48, 0.25), suitMat);
    thigh.position.y = -0.22;
    thigh.castShadow = true;
    legPivot.add(thigh);
    const knee = new THREE.Mesh(new THREE.BoxGeometry(0.22, 0.16, 0.12), armorMat);
    knee.position.set(0, -0.42, 0.11);
    legPivot.add(knee);
    const shin = new THREE.Mesh(new THREE.BoxGeometry(0.2, 0.4, 0.21), suitMat);
    shin.position.y = -0.62;
    shin.castShadow = true;
    legPivot.add(shin);
    const boot = new THREE.Mesh(new THREE.BoxGeometry(0.22, 0.15, 0.34), bootMat);
    boot.position.set(0, -0.84, 0.05);
    boot.castShadow = true;
    legPivot.add(boot);
    return legPivot;
  }

  const leftLegPivot = makeLeg(-0.16);
  const rightLegPivot = makeLeg(0.16);
  bodyPivot.add(leftLegPivot, rightLegPivot);

  const belt = new THREE.Mesh(new THREE.BoxGeometry(0.54, 0.16, 0.32), bootMat);
  belt.position.set(0, 0.94, 0);
  belt.castShadow = true;
  bodyPivot.add(belt);

  const upperBody = new THREE.Group();
  upperBody.position.set(0, 0.96, 0);
  bodyPivot.add(upperBody);

  const torso = new THREE.Mesh(new THREE.BoxGeometry(0.54, 0.62, 0.32), suitMat);
  torso.position.y = 0.31;
  torso.castShadow = true;
  upperBody.add(torso);

  const plateF = new THREE.Mesh(new THREE.BoxGeometry(0.46, 0.44, 0.08), armorMat);
  plateF.position.set(0, 0.35, 0.16);
  plateF.castShadow = true;
  upperBody.add(plateF);

  const plateB = new THREE.Mesh(new THREE.BoxGeometry(0.42, 0.46, 0.18), armorMat);
  plateB.position.set(0, 0.35, -0.22);
  plateB.castShadow = true;
  upperBody.add(plateB);

  const stripeBack = new THREE.Mesh(new THREE.BoxGeometry(0.32, 0.08, 0.03), accentMat);
  stripeBack.position.set(0, 0.46, -0.32);
  upperBody.add(stripeBack);

  const stripeFront = new THREE.Mesh(new THREE.BoxGeometry(0.32, 0.06, 0.03), accentMat);
  stripeFront.position.set(0, 0.49, 0.21);
  upperBody.add(stripeFront);

  // Ceramic Armor Plate inserted visibly in TPP during plating animation!
  const armorPlateMesh = buildArmorPlateMesh(sharedGunMats);
  armorPlateMesh.scale.setScalar(1.32);
  armorPlateMesh.visible = false;
  upperBody.add(armorPlateMesh);

  const headPivot = new THREE.Group();
  headPivot.position.set(0, 0.68, 0);
  upperBody.add(headPivot);

  const neck = new THREE.Mesh(new THREE.CylinderGeometry(0.1, 0.11, 0.1, 8), bootMat);
  neck.position.y = 0.03;
  headPivot.add(neck);

  const skull = new THREE.Mesh(new THREE.BoxGeometry(0.31, 0.31, 0.33), helmetMat);
  skull.position.y = 0.2;
  skull.castShadow = true;
  headPivot.add(skull);

  const helmetTop = new THREE.Mesh(new THREE.BoxGeometry(0.34, 0.12, 0.36), helmetMat);
  helmetTop.position.y = 0.32;
  helmetTop.castShadow = true;
  headPivot.add(helmetTop);

  const visor = new THREE.Mesh(new THREE.BoxGeometry(0.28, 0.095, 0.06), visorMat);
  visor.position.set(0, 0.21, 0.165);
  headPivot.add(visor);

  const antenna = new THREE.Mesh(new THREE.CylinderGeometry(0.012, 0.015, 0.28, 5), sharedGunMats.gunMetal);
  antenna.position.set(-0.15, 0.38, -0.1);
  headPivot.add(antenna);

  const rightArmPivot = new THREE.Group();
  rightArmPivot.position.set(-0.34, 0.54, 0);
  upperBody.add(rightArmPivot);

  const rPauldron = new THREE.Mesh(new THREE.BoxGeometry(0.2, 0.2, 0.25), accentMat);
  rPauldron.position.set(-0.04, 0.02, 0);
  rightArmPivot.add(rPauldron);

  const rUpper = new THREE.Mesh(new THREE.BoxGeometry(0.18, 0.36, 0.19), suitMat);
  rUpper.position.set(-0.04, -0.15, 0.08);
  rUpper.rotation.x = -0.8;
  rUpper.castShadow = true;
  rightArmPivot.add(rUpper);

  const rForearm = new THREE.Mesh(new THREE.BoxGeometry(0.15, 0.15, 0.36), suitMat);
  rForearm.position.set(0.03, -0.14, 0.3);
  rForearm.castShadow = true;
  rightArmPivot.add(rForearm);

  const leftArmPivot = new THREE.Group();
  leftArmPivot.position.set(0.34, 0.54, 0);
  upperBody.add(leftArmPivot);

  const lPauldron = new THREE.Mesh(new THREE.BoxGeometry(0.2, 0.2, 0.25), accentMat);
  lPauldron.position.set(0.04, 0.02, 0);
  leftArmPivot.add(lPauldron);

  const lArm = new THREE.Mesh(new THREE.BoxGeometry(0.17, 0.17, 0.46), suitMat);
  lArm.position.set(-0.08, -0.14, 0.26);
  lArm.rotation.y = -0.35;
  lArm.castShadow = true;
  leftArmPivot.add(lArm);

  const weaponMount = new THREE.Group();
  weaponMount.position.set(0.06, -0.11, 0.56);
  rightArmPivot.add(weaponMount);

  const weapons = {} as Record<WeaponId, WeaponAssembly>;
  for (const id of WEAPON_IDS) {
    const a = buildWeaponAssembly(id, sharedGunMats, false);
    a.group.visible = false;
    weaponMount.add(a.group);
    weapons[id] = a;
  }
  weapons.m4v.group.visible = true;

  // Sculpted Karambit mounted on operator right hand (TPP Slot 3)
  const karambitGroup = buildKarambitMesh(sharedGunMats);
  karambitGroup.position.set(0.0, -0.02, 0.06);
  karambitGroup.rotation.set(0, -Math.PI / 2, 0);
  karambitGroup.scale.setScalar(1.35);
  karambitGroup.visible = false;
  weaponMount.add(karambitGroup);

  const muzzlePoint = new THREE.Object3D();
  muzzlePoint.position.set(0, 0.03, 0.68);
  weaponMount.add(muzzlePoint);

  const ejectionPoint = new THREE.Object3D();
  ejectionPoint.position.copy(weapons.m4v.ejectionOffset);
  weaponMount.add(ejectionPoint);

  const muzzleFlash = buildMuzzleFlashGroup(1.1);
  muzzlePoint.add(muzzleFlash);

  const hitboxMat = new THREE.MeshBasicMaterial({ visible: false });
  const bodyHitbox = new THREE.Mesh(new THREE.BoxGeometry(0.86, 1.48, 0.68), hitboxMat);
  bodyHitbox.position.set(0, 0.78, 0);
  bodyHitbox.userData = { actorId, part: 'body' };
  bodyPivot.add(bodyHitbox);

  const headHitbox = new THREE.Mesh(new THREE.SphereGeometry(0.32, 8, 8), hitboxMat);
  headHitbox.position.set(0, 1.84, 0);
  headHitbox.userData = { actorId, part: 'head' };
  bodyPivot.add(headHitbox);

  let shotCycleTimer = 0;
  let lastPoseTime = 0;
  let knifeSlashTimer = 0;

  const rig: OperatorRig = {
    root,
    bodyPivot,
    upperBody,
    headPivot,
    rightArmPivot,
    leftArmPivot,
    leftLegPivot,
    rightLegPivot,
    weaponMount,
    armorPlateMesh,
    muzzlePoint,
    muzzleFlash,
    ejectionPoint,
    weapons,
    karambitGroup,
    headHitbox,
    bodyHitbox,
    shadowDisc,
    flashMaterials,
    activeWeaponId: 'm4v',
    isKarambit: false,
    baseColors,
    setWeapon: (id, sight, muzzle) => {
      rig.activeWeaponId = id;
      rig.isKarambit = false;
      karambitGroup.visible = false;
      for (const k of WEAPON_IDS) {
        weapons[k].group.visible = k === id;
      }
      if (sight && muzzle) {
        weapons[id].applyAttachments(sight, muzzle);
      }
      const extraLen = muzzle === 'suppressor' ? 0.28 : muzzle === 'compensator' ? 0.11 : 0.04;
      muzzlePoint.position.set(0, weapons[id].muzzleAnchor.position.y, weapons[id].baseMuzzleZ + extraLen);
      ejectionPoint.position.copy(weapons[id].ejectionOffset);
      shotCycleTimer = 0;
    },
    setKarambitMode: (active) => {
      rig.isKarambit = active;
      karambitGroup.visible = active;
      for (const k of WEAPON_IDS) {
        weapons[k].group.visible = !active && k === rig.activeWeaponId;
      }
      if (active) muzzleFlash.visible = false;
    },
    triggerKnifeSlash: () => {
      knifeSlashTimer = 0.28;
    },
    setAttachments: (id, sight, muzzle) => {
      weapons[id].applyAttachments(sight, muzzle);
      if (id === rig.activeWeaponId) {
        const extraLen = muzzle === 'suppressor' ? 0.28 : muzzle === 'compensator' ? 0.11 : 0.04;
        muzzlePoint.position.set(0, weapons[id].muzzleAnchor.position.y, weapons[id].baseMuzzleZ + extraLen);
      }
    },
    triggerShotCycle: () => {
      const k = weapons[rig.activeWeaponId].shotCycleKind;
      shotCycleTimer = k === 'bolt' ? 0.65 : k === 'pump' ? 0.42 : 0.1;
    },
    setHitFlash: (active) => {
      for (let i = 0; i < flashMaterials.length; i++) {
        const m = flashMaterials[i];
        if (active) {
          m.emissive.setHex(0xffffff);
          m.emissiveIntensity = 0.75;
        } else {
          m.emissive.setHex(0x000000);
          m.emissiveIntensity = 0;
        }
      }
    },
    setPose: ({
      time,
      speedNorm,
      isSliding,
      isAirborne,
      isAds,
      aimPitch,
      reloadProg,
      platingProg,
      recoilKick,
      isStunned,
    }) => {
      const dt = Math.max(0.001, Math.min(0.08, lastPoseTime > 0 ? time - lastPoseTime : 0.016));
      lastPoseTime = time;
      if (shotCycleTimer > 0) shotCycleTimer = Math.max(0, shotCycleTimer - dt);

      const activeW = weapons[rig.activeWeaponId];
      const cycleDur = activeW.shotCycleKind === 'bolt' ? 0.65 : activeW.shotCycleKind === 'pump' ? 0.42 : 0.1;
      const actionProg =
        shotCycleTimer > 0 && activeW.shotCycleKind !== 'reciprocate'
          ? 1 - shotCycleTimer / cycleDur
          : 0;
      const isShotgun = rig.activeWeaponId === 'breach12' || rig.activeWeaponId === 'krm262';
      activeW.setCycleState(recoilKick, actionProg, reloadProg, isShotgun);

      const clampedPitch = THREE.MathUtils.clamp(aimPitch, -0.75, 0.75);
      if (isSliding) {
        bodyPivot.position.y = -0.34;
        upperBody.rotation.x = -0.45;
        leftLegPivot.rotation.x = -1.25;
        rightLegPivot.rotation.x = 0.55;
        rightArmPivot.rotation.x = clampedPitch + 0.3;
        leftArmPivot.rotation.x = clampedPitch + 0.3;
      } else {
        bodyPivot.position.y = Math.sin(time * 2.4) * 0.015 * (1 - speedNorm);
        upperBody.rotation.x = speedNorm * 0.14;
        if (isAirborne) {
          leftLegPivot.rotation.x = -0.38;
          rightLegPivot.rotation.x = 0.28;
        } else if (speedNorm > 0.08) {
          const freq = 10.5 + speedNorm * 4.5;
          const swing = Math.sin(time * freq) * 0.62 * Math.min(1.15, speedNorm);
          leftLegPivot.rotation.x = swing;
          rightLegPivot.rotation.x = -swing;
          bodyPivot.position.y += Math.abs(Math.sin(time * freq)) * 0.045 * speedNorm;
        } else {
          leftLegPivot.rotation.x = 0;
          rightLegPivot.rotation.x = 0;
        }

        const raiseOffset = isAds ? -0.02 : 0.08;
        const reloadTilt = reloadProg > 0 ? Math.sin(reloadProg * Math.PI) * 0.58 : 0;
        const plateTilt = platingProg > 0 ? Math.sin(platingProg * Math.PI) * 0.85 : 0;
        rightArmPivot.rotation.x = clampedPitch + raiseOffset + reloadTilt - recoilKick * 1.3;
        leftArmPivot.rotation.x = clampedPitch + raiseOffset + reloadTilt - plateTilt;
        headPivot.rotation.x = clampedPitch * 0.72;
      }

      // Visible 3D armor plate insertion into front carrier pouch in TPP
      if (platingProg > 0 && platingProg < 0.94) {
        armorPlateMesh.visible = true;
        let py = 0.55;
        let pz = 0.38;
        if (platingProg < 0.35) {
          const t = platingProg / 0.35;
          py = THREE.MathUtils.lerp(0.28, 0.68, t);
          pz = THREE.MathUtils.lerp(0.45, 0.28, t);
        } else if (platingProg < 0.78) {
          const t = (platingProg - 0.35) / 0.43;
          py = THREE.MathUtils.lerp(0.68, 0.36, t);
          pz = THREE.MathUtils.lerp(0.28, 0.22, t);
        } else {
          const t = (platingProg - 0.78) / 0.16;
          py = THREE.MathUtils.lerp(0.36, 0.3, t);
          pz = THREE.MathUtils.lerp(0.22, 0.17, t);
        }
        armorPlateMesh.position.set(0, py, pz);
        armorPlateMesh.rotation.set(0.18 * (1 - platingProg), 0, 0);
      } else {
        armorPlateMesh.visible = false;
      }

      if (knifeSlashTimer > 0) {
        knifeSlashTimer = Math.max(0, knifeSlashTimer - dt);
        const st = 1 - knifeSlashTimer / 0.28;
        rightArmPivot.rotation.x += Math.sin(st * Math.PI) * -0.85;
        karambitGroup.rotation.z = Math.sin(st * Math.PI) * 1.4;
      } else {
        karambitGroup.rotation.z = 0;
      }

      if (isZombie) {
        // Distinct hunched shambling zombie pose with outstretched clawing arms!
        weaponMount.visible = false;
        muzzleFlash.visible = false;
        upperBody.rotation.x = 0.34 + Math.sin(time * 5) * 0.06;
        upperBody.rotation.z = Math.sin(time * 4.2) * 0.09;
        leftArmPivot.rotation.x = -1.35 + Math.sin(time * 6.5) * 0.22;
        rightArmPivot.rotation.x = -1.42 + Math.cos(time * 6.2) * 0.22;
        leftArmPivot.rotation.z = -0.14;
        rightArmPivot.rotation.z = 0.14;
        headPivot.rotation.x = -0.12;
        headPivot.rotation.y = Math.sin(time * 3.8) * 0.24;
      } else if (isStunned) {
        // Flashbanged stagger: hands up shielding visor, head turned & swaying!
        leftArmPivot.rotation.x = -2.05 + Math.sin(time * 9) * 0.14;
        leftArmPivot.rotation.z = -0.55;
        rightArmPivot.rotation.x = -1.75 + Math.cos(time * 8) * 0.14;
        rightArmPivot.rotation.z = 0.45;
        headPivot.rotation.y = Math.sin(time * 7.5) * 0.35;
        headPivot.rotation.x = 0.25;
      } else {
        headPivot.rotation.y = 0;
        headPivot.rotation.x = 0;
      }

      weaponMount.position.z = 0.56 - recoilKick * 0.18;
    },
  };

  return rig;
}

export function createFirstPersonViewmodel(gunTex: GunTextureSet): FirstPersonViewmodel {
  const root = new THREE.Group();
  const pivot = new THREE.Group();
  root.add(pivot);

  // Rotate gunAnchor by Math.PI on Y so weapons (built along +Z) point down camera forward (-Z)
  const gunAnchor = new THREE.Group();
  gunAnchor.rotation.y = Math.PI;
  pivot.add(gunAnchor);

  const sharedGunMats = createSharedGunMaterials(gunTex);
  const weapons = {} as Record<WeaponId, WeaponAssembly>;
  for (const id of WEAPON_IDS) {
    const a = buildWeaponAssembly(id, sharedGunMats, true);
    a.group.visible = false;
    gunAnchor.add(a.group);
    weapons[id] = a;
  }
  weapons.m4v.group.visible = true;

  // Detailed gloved tactical hands & sleeves framing the weapon in FPS
  const sleeveMat = new THREE.MeshStandardMaterial({ color: 0x334150, roughness: 0.84, metalness: 0.05 });
  const gloveMat = new THREE.MeshStandardMaterial({ color: 0x1b2026, roughness: 0.72, metalness: 0.16 });
  const knuckleMat = new THREE.MeshStandardMaterial({ color: 0x2a313a, roughness: 0.5, metalness: 0.45 });

  const rightHand = new THREE.Group();
  const rSleeve = new THREE.Mesh(new THREE.BoxGeometry(0.105, 0.105, 0.42), sleeveMat);
  rSleeve.position.set(-0.11, -0.14, -0.22);
  rSleeve.rotation.set(0.16, 0.24, 0);
  const rGlove = new THREE.Mesh(new THREE.BoxGeometry(0.082, 0.092, 0.105), gloveMat);
  rGlove.position.set(-0.015, -0.09, -0.06);
  const rKnuckle = new THREE.Mesh(new THREE.BoxGeometry(0.086, 0.025, 0.05), knuckleMat);
  rKnuckle.position.set(-0.015, -0.052, -0.04);
  rightHand.add(rSleeve, rGlove, rKnuckle);
  gunAnchor.add(rightHand);

  const leftHand = new THREE.Group();
  const lSleeve = new THREE.Mesh(new THREE.BoxGeometry(0.1, 0.1, 0.48), sleeveMat);
  lSleeve.position.set(0.18, -0.14, -0.18);
  lSleeve.rotation.set(0.14, -0.46, 0.08);
  const lGlove = new THREE.Mesh(new THREE.BoxGeometry(0.085, 0.082, 0.11), gloveMat);
  lGlove.position.set(0.0, 0.0, 0.0);
  const lKnuckle = new THREE.Mesh(new THREE.BoxGeometry(0.088, 0.024, 0.055), knuckleMat);
  lKnuckle.position.set(0.0, 0.032, 0.01);
  leftHand.add(lSleeve, lGlove, lKnuckle);
  leftHand.position.copy(weapons.m4v.leftHandRest);
  gunAnchor.add(leftHand);

  // Spare red 12ga shell pinched by left hand during shotgun reload
  const spareShellMesh = new THREE.Mesh(new THREE.CylinderGeometry(0.013, 0.013, 0.072, 10), sharedGunMats.shotgunRed);
  spareShellMesh.rotation.x = Math.PI / 2;
  spareShellMesh.position.set(-0.02, 0.045, 0.05);
  spareShellMesh.visible = false;
  leftHand.add(spareShellMesh);

  // Sculpted 3D Ceramic Ballistic Armor Plate (camera-space overlay under root so it slides right across center chest!)
  const armorPlateGroup = buildArmorPlateMesh(sharedGunMats);
  armorPlateGroup.visible = false;
  const plateGlove = new THREE.Mesh(new THREE.BoxGeometry(0.086, 0.078, 0.08), gloveMat);
  plateGlove.position.set(-0.085, -0.09, 0.03);
  const plateSleeve = new THREE.Mesh(new THREE.BoxGeometry(0.098, 0.098, 0.36), sleeveMat);
  plateSleeve.position.set(-0.18, -0.22, 0.12);
  plateSleeve.rotation.set(0.6, 0.42, -0.25);
  armorPlateGroup.add(plateGlove, plateSleeve);
  root.add(armorPlateGroup);

  // Sculpted Damascus Karambit knife rig in camera space (pivot at finger ring!)
  const karambitGroup = new THREE.Group();
  const karambitBladeRoot = buildKarambitMesh(sharedGunMats);
  karambitBladeRoot.scale.setScalar(0.95);
  karambitGroup.add(karambitBladeRoot);
  const kGlove = new THREE.Mesh(new THREE.BoxGeometry(0.08, 0.082, 0.1), gloveMat);
  kGlove.position.set(-0.01, -0.025, -0.02);
  const kSleeve = new THREE.Mesh(new THREE.BoxGeometry(0.095, 0.095, 0.38), sleeveMat);
  kSleeve.position.set(0.08, -0.14, 0.18);
  kSleeve.rotation.set(0.32, -0.38, 0.1);
  karambitGroup.add(kGlove, kSleeve);
  karambitGroup.visible = false;
  root.add(karambitGroup);

  const muzzlePoint = new THREE.Object3D();
  gunAnchor.add(muzzlePoint);

  const ejectionPoint = new THREE.Object3D();
  ejectionPoint.position.copy(weapons.m4v.ejectionOffset);
  gunAnchor.add(ejectionPoint);

  const muzzleFlash = buildMuzzleFlashGroup(0.95);
  muzzlePoint.add(muzzleFlash);

  let flashTimer = 0;
  let shotCycleTimer = 0;
  let knifeDrawTimer = 0;
  let knifeSlashTimer = 0;
  let knifeSlashAlt = false;
  let knifeInspectTimer = 0;
  let curX = 0.22;
  let curY = -0.2;
  let curZ = -0.42;
  let curRotX = 0;
  let curRotY = 0;
  let curRotZ = 0;

  const vm: FirstPersonViewmodel = {
    root,
    pivot,
    gunAnchor,
    leftHand,
    rightHand,
    armorPlateGroup,
    spareShellMesh,
    muzzlePoint,
    muzzleFlash,
    ejectionPoint,
    weapons,
    karambitGroup,
    activeWeaponId: 'm4v',
    activeSight: 'reddot',
    activeMuzzle: 'none',
    isKarambit: false,
    setWeapon: (id, sight, muzzle) => {
      vm.activeWeaponId = id;
      vm.activeSight = sight;
      vm.activeMuzzle = muzzle;
      vm.isKarambit = false;
      pivot.visible = true;
      karambitGroup.visible = false;
      for (const k of WEAPON_IDS) {
        weapons[k].group.visible = k === id;
      }
      const w = weapons[id];
      w.applyAttachments(sight, muzzle);
      const extraLen = muzzle === 'suppressor' ? 0.28 : muzzle === 'compensator' ? 0.11 : 0.04;
      muzzlePoint.position.set(0, w.muzzleAnchor.position.y, w.baseMuzzleZ + extraLen);
      ejectionPoint.position.copy(w.ejectionOffset);
      leftHand.position.copy(w.leftHandRest);
      shotCycleTimer = 0;
    },
    setKarambitMode: (active) => {
      vm.isKarambit = active;
      pivot.visible = !active;
      karambitGroup.visible = active;
      if (active) {
        muzzleFlash.visible = false;
        knifeDrawTimer = 0.48; // Signature equip ring spin!
        knifeInspectTimer = 0;
      }
    },
    triggerKnifeSlash: () => {
      knifeSlashTimer = 0.3;
      knifeSlashAlt = !knifeSlashAlt;
      knifeInspectTimer = 0;
    },
    triggerKnifeInspect: () => {
      if (vm.isKarambit && knifeSlashTimer <= 0) {
        knifeInspectTimer = 1.35; // Multi-revolution Karambit finger-ring spin trick!
      }
    },
    triggerFlash: (scale) => {
      flashTimer = scale <= 0.35 ? 0.032 : 0.052;
      muzzleFlash.scale.setScalar(Math.max(0.4, scale * 1.05));
      muzzleFlash.rotation.z = Math.random() * Math.PI;
      muzzleFlash.visible = true;
    },
    triggerShotCycle: (weaponId) => {
      const k = weapons[weaponId].shotCycleKind;
      shotCycleTimer = k === 'bolt' ? 0.65 : k === 'pump' ? 0.42 : 0.095;
    },
    updatePose: ({
      dt,
      time,
      speedNorm,
      isAds,
      isSliding,
      isSprinting,
      reloadProg,
      platingProg,
      recoilKick,
      swayX,
      swayY,
      adsSpeedMult,
    }) => {
      const w = weapons[vm.activeWeaponId];
      if (shotCycleTimer > 0) shotCycleTimer = Math.max(0, shotCycleTimer - dt);
      const cycleDur = w.shotCycleKind === 'bolt' ? 0.65 : w.shotCycleKind === 'pump' ? 0.42 : 0.095;
      const actionProg =
        shotCycleTimer > 0 && w.shotCycleKind !== 'reciprocate' ? 1 - shotCycleTimer / cycleDur : 0;

      const isShotgunReload =
        (vm.activeWeaponId === 'breach12' || vm.activeWeaponId === 'krm262') && reloadProg > 0;
      w.setCycleState(recoilKick, actionProg, reloadProg, isShotgunReload);

      // Compute exact eye-level alignment so optic reticle / iron sights sit dead center at (0,0) in ADS
      const sightWorldOffsetY = w.opticBaseY + getSightCenterY(vm.activeSight);
      const adsZ =
        vm.activeSight === 'scope3x' ? -0.25 : vm.activeSight === 'iron' ? -0.34 : -0.31;

      let tx = isAds ? 0 : 0.21;
      let ty = isAds ? -sightWorldOffsetY : -0.2;
      let tz = isAds ? adsZ : -0.44;
      let rx = 0;
      let ry = 0;
      let rz = 0;

      // Natural weapon breathing / run bob
      const bobAmt = isAds ? 0.0022 : 0.011;
      if (speedNorm > 0.06 && !isSliding) {
        tx += Math.cos(time * 9.5) * bobAmt * speedNorm;
        ty += Math.abs(Math.sin(time * 9.5)) * bobAmt * 0.9 * speedNorm;
      } else {
        ty += Math.sin(time * 2.1) * 0.0028;
      }

      if (isSliding) {
        tx = 0.19;
        ty = -0.22;
        rz = 0.32;
        rx = 0.06;
      } else if (isSprinting) {
        tx = 0.16;
        ty = -0.24;
        tz = -0.38;
        rx = -0.18;
        ry = 0.34;
        rz = -0.18;
      }

      // === Expressive Multi-Stage Reload Pose ===
      let lhX = w.leftHandRest.x;
      let lhY = w.leftHandRest.y;
      let lhZ = w.leftHandRest.z;
      spareShellMesh.visible = false;

      if (reloadProg > 0) {
        if (isShotgunReload) {
          // Shell-by-shell thumb load tilt + final pump rack!
          const tilt = Math.sin(Math.min(1, reloadProg / 0.85) * Math.PI);
          tx = 0.15;
          ty -= tilt * 0.08;
          rz += tilt * 0.52;
          rx += tilt * 0.24;
          if (reloadProg < 0.78) {
            spareShellMesh.visible = true;
            const pulse = (reloadProg / 0.78) * 3;
            const frac = pulse - Math.floor(pulse);
            const push = Math.sin(frac * Math.PI);
            lhX = THREE.MathUtils.lerp(0.14, 0.0, push);
            lhY = THREE.MathUtils.lerp(-0.22, -0.05, push);
            lhZ = THREE.MathUtils.lerp(0.06, 0.09, push);
          } else {
            const t = (reloadProg - 0.78) / 0.22;
            const rack = Math.sin(t * Math.PI);
            lhZ = w.leftHandRest.z - rack * 0.13;
          }
        } else {
          // Standard AR/SMG/AK/DMR/LMG/Sniper mag swap + bolt rack!
          if (reloadProg < 0.18) {
            const t = reloadProg / 0.18;
            tx = THREE.MathUtils.lerp(tx, 0.14, t);
            ty -= t * 0.06;
            rz -= t * 0.36;
            rx += t * 0.14;
            lhX = THREE.MathUtils.lerp(lhX, 0.0, t);
            lhY = THREE.MathUtils.lerp(lhY, -0.15, t);
            lhZ = THREE.MathUtils.lerp(lhZ, w.magBasePos.z, t);
          } else if (reloadProg < 0.44) {
            const t = (reloadProg - 0.18) / 0.26;
            tx = 0.14;
            ty -= 0.06 + Math.sin(t * Math.PI) * 0.03;
            rz -= 0.36 + t * 0.08;
            rx += 0.14 - t * 0.06;
            lhX = 0.02;
            lhY = -0.15 - t * 0.24;
            lhZ = w.magBasePos.z - t * 0.05;
          } else if (reloadProg < 0.74) {
            const t = (reloadProg - 0.44) / 0.3;
            const e = Math.min(1, t / 0.85);
            const seatBump = t > 0.8 ? Math.sin(((t - 0.8) / 0.2) * Math.PI) * 0.035 : 0;
            tx = 0.14;
            ty += -0.06 + seatBump;
            rz -= 0.44 - t * 0.08;
            rx += 0.08 + seatBump * 1.4;
            lhX = 0.01;
            lhY = THREE.MathUtils.lerp(-0.36, w.magBasePos.y, e);
            lhZ = w.magBasePos.z;
          } else if (reloadProg < 0.92) {
            // Reach up and rack charging handle / bolt!
            const t = (reloadProg - 0.74) / 0.18;
            const rack = Math.sin(t * Math.PI);
            tx = 0.16;
            ty -= 0.05;
            rz -= 0.24;
            rx += 0.06;
            lhX = -0.06 * rack;
            lhY = 0.04;
            lhZ = w.boltBasePos.z - rack * 0.11;
          } else {
            const t = (reloadProg - 0.92) / 0.08;
            ty -= (1 - t) * 0.04;
            rz -= (1 - t) * 0.18;
          }
        }
      } else if (actionProg > 0 && w.shotCycleKind === 'pump') {
        // Left hand rides the Breach-12 pump forend rearward & slams forward!
        lhZ = w.leftHandRest.z - Math.sin(actionProg * Math.PI) * 0.13;
      }

      // === Ballistic Ceramic Armor Plate Insertion Animation ===
      if (platingProg > 0) {
        // Tuck weapon cleanly off to the lower-right side so plate fills center-left view
        const tuck = Math.sin(Math.min(1, platingProg) * Math.PI);
        tx += tuck * 0.26;
        ty -= tuck * 0.24;
        rx -= tuck * 0.55;
        rz -= tuck * 0.22;

        armorPlateGroup.visible = true;
        let px = -0.08;
        let py = -0.45;
        let pz = -0.34;
        let prx = 0.22;
        let pry = 0.12;
        let prz = -0.08;

        if (platingProg < 0.22) {
          // Draw ceramic plate up from hip
          const t = platingProg / 0.22;
          const e = 1 - (1 - t) * (1 - t);
          py = THREE.MathUtils.lerp(-0.48, -0.1, e);
          pz = THREE.MathUtils.lerp(-0.28, -0.36, e);
          prx = THREE.MathUtils.lerp(0.55, 0.08, e);
          prz = THREE.MathUtils.lerp(-0.28, -0.04, e);
        } else if (platingProg < 0.42) {
          // Present & align squarely with front carrier pouch
          const t = (platingProg - 0.22) / 0.2;
          py = THREE.MathUtils.lerp(-0.1, -0.06, Math.sin(t * Math.PI));
          pz = THREE.MathUtils.lerp(-0.36, -0.32, t);
          prx = 0.08 + t * 0.18;
          prz = -0.04;
        } else if (platingProg < 0.8) {
          // Slide plate downward cleanly into chest vest!
          const t = (platingProg - 0.42) / 0.38;
          const e = t * t * (3 - 2 * t);
          py = THREE.MathUtils.lerp(-0.08, -0.34, e);
          pz = THREE.MathUtils.lerp(-0.32, -0.22, e);
          prx = THREE.MathUtils.lerp(0.26, 0.48, e);
          prz = 0.0;
        } else {
          // Lock-in thump and drop hand out of frame
          const t = (platingProg - 0.8) / 0.2;
          py = THREE.MathUtils.lerp(-0.34, -0.56, t);
          pz = THREE.MathUtils.lerp(-0.22, -0.2, t);
          prx = 0.48;
          if (t > 0.85) armorPlateGroup.visible = false;
        }
        armorPlateGroup.position.set(px, py, pz);
        armorPlateGroup.rotation.set(prx, pry, prz);
      } else {
        armorPlateGroup.visible = false;
      }

      // Recoil kickback
      tz += recoilKick * (isAds ? 0.052 : 0.085);
      rx += recoilKick * (isAds ? 0.042 : 0.072);

      const dampSpeed = (isAds ? 16 : 12) * adsSpeedMult;
      curX = THREE.MathUtils.damp(curX, tx + swayX, dampSpeed, dt);
      curY = THREE.MathUtils.damp(curY, ty + swayY, dampSpeed, dt);
      curZ = THREE.MathUtils.damp(curZ, tz, dampSpeed, dt);
      curRotX = THREE.MathUtils.damp(curRotX, rx, 14, dt);
      curRotY = THREE.MathUtils.damp(curRotY, ry, 14, dt);
      curRotZ = THREE.MathUtils.damp(curRotZ, rz, 14, dt);

      pivot.position.set(curX, curY, curZ);
      pivot.rotation.set(curRotX, curRotY, curRotZ);

      leftHand.position.set(
        THREE.MathUtils.damp(leftHand.position.x, lhX, 20, dt),
        THREE.MathUtils.damp(leftHand.position.y, lhY, 20, dt),
        THREE.MathUtils.damp(leftHand.position.z, lhZ, 20, dt),
      );

      if (flashTimer > 0) {
        flashTimer -= dt;
        if (flashTimer <= 0) muzzleFlash.visible = false;
      }

      // === Karambit Spin, Draw, Inspect & Slash Pose ===
      if (vm.isKarambit) {
        if (platingProg > 0) {
          karambitGroup.visible = false;
        } else {
          karambitGroup.visible = true;
          let kx = 0.21 + swayX * 1.25;
          let ky = -0.17 + swayY * 1.25;
          let kz = -0.34;
          let krx = 0.15;
          let kry = -1.18;
          let krz = 0.12;
          let spinZ = 0;

          if (speedNorm > 0.08 && !isSliding) {
            kx += Math.cos(time * 10.5) * 0.016 * speedNorm;
            ky += Math.abs(Math.sin(time * 10.5)) * 0.014 * speedNorm;
          } else {
            ky += Math.sin(time * 2.3) * 0.004;
          }

          if (isSprinting) {
            kx = 0.18;
            ky = -0.19;
            kz = -0.3;
            krx = -0.25;
            kry = -0.82;
            krz = -0.32;
          } else if (isSliding) {
            kx = 0.24;
            ky = -0.19;
            krz = 0.35;
          }

          if (knifeDrawTimer > 0) {
            knifeDrawTimer = Math.max(0, knifeDrawTimer - dt);
            const t = 1 - knifeDrawTimer / 0.48;
            ky -= (1 - t) * 0.24;
            spinZ = (1 - t) * Math.PI * 2; // Crisp draw 360° ring spin!
          } else if (knifeSlashTimer > 0) {
            knifeSlashTimer = Math.max(0, knifeSlashTimer - dt);
            const t = 1 - knifeSlashTimer / 0.3;
            const swing = Math.sin(t * Math.PI);
            const dir = knifeSlashAlt ? 1 : -1;
            kx = 0.18 - dir * swing * 0.34;
            ky = -0.15 + (knifeSlashAlt ? 0.08 : -0.06) * swing;
            kz = -0.34 - swing * 0.11;
            kry = -1.18 + dir * swing * 1.1;
            krz = dir * swing * 0.95;
            spinZ = swing * 0.55;
          } else if (knifeInspectTimer > 0) {
            knifeInspectTimer = Math.max(0, knifeInspectTimer - dt);
            const t = 1 - knifeInspectTimer / 1.35;
            const lift = Math.sin(t * Math.PI);
            kx = 0.13 + lift * -0.05;
            ky = -0.16 + lift * 0.09;
            kz = -0.33 + lift * 0.05;
            kry = -1.18 + lift * 0.45;
            // Silky 3-revolution Karambit finger-ring spin!
            spinZ = t * Math.PI * 6;
          }

          karambitGroup.position.set(kx, ky, kz);
          karambitGroup.rotation.set(krx, kry, krz);
          karambitBladeRoot.rotation.z = spinZ;
        }
      }
    },
  };

  return vm;
}

export function createLootCrateMesh(kind: 'plate' | 'ammo'): THREE.Group {
  const g = new THREE.Group();
  const isPlate = kind === 'plate';
  const baseColor = isPlate ? 0x38bdf8 : 0xf59e0b;

  const box = new THREE.Mesh(
    new THREE.BoxGeometry(0.56, 0.34, 0.44),
    new THREE.MeshStandardMaterial({
      color: 0x1e293b,
      roughness: 0.45,
      metalness: 0.55,
    }),
  );
  box.position.y = 0.36;
  box.castShadow = true;
  g.add(box);

  const strip = new THREE.Mesh(
    new THREE.BoxGeometry(0.58, 0.1, 0.46),
    new THREE.MeshStandardMaterial({
      color: baseColor,
      emissive: baseColor,
      emissiveIntensity: 0.65,
      roughness: 0.3,
    }),
  );
  strip.position.y = 0.38;
  g.add(strip);

  const ring = new THREE.Mesh(
    new THREE.RingGeometry(0.38, 0.48, 24),
    new THREE.MeshBasicMaterial({
      color: baseColor,
      transparent: true,
      opacity: 0.55,
      side: THREE.DoubleSide,
      depthWrite: false,
    }),
  );
  ring.rotation.x = -Math.PI / 2;
  ring.position.y = 0.05;
  g.add(ring);

  return g;
}

export interface MysteryBoxRig {
  group: THREE.Group;
  lidPivot: THREE.Group;
  beacon: THREE.Mesh;
  spinner: THREE.Group;
  glowLight: THREE.PointLight;
}

export function createMysteryBoxMesh(): MysteryBoxRig {
  const group = new THREE.Group();

  // Weathered timber & bolted steel tactical crate
  const woodMat = new THREE.MeshStandardMaterial({ color: 0x4b3624, roughness: 0.78, metalness: 0.08 });
  const ironMat = new THREE.MeshStandardMaterial({ color: 0x262d36, roughness: 0.42, metalness: 0.78 });
  const goldMat = new THREE.MeshBasicMaterial({ color: 0xfacc15 });

  const base = new THREE.Mesh(new THREE.BoxGeometry(2.1, 0.85, 0.95), woodMat);
  base.position.y = 0.425;
  base.castShadow = true;
  base.receiveShadow = true;
  group.add(base);

  // Corner iron straps
  [-0.98, 0.98].forEach((x) => {
    const strap = new THREE.Mesh(new THREE.BoxGeometry(0.16, 0.9, 1.0), ironMat);
    strap.position.set(x, 0.45, 0);
    group.add(strap);
  });

  // Glowing golden question-mark plaques on front and back
  const qCanvas = document.createElement('canvas');
  qCanvas.width = 128;
  qCanvas.height = 128;
  const qctx = qCanvas.getContext('2d')!;
  qctx.clearRect(0, 0, 128, 128);
  qctx.fillStyle = '#facc15';
  qctx.font = 'bold 104px sans-serif';
  qctx.textAlign = 'center';
  qctx.textBaseline = 'middle';
  qctx.fillText('?', 64, 68);
  const qTex = new THREE.CanvasTexture(qCanvas);
  const qMat = new THREE.MeshBasicMaterial({ map: qTex, transparent: true });
  const qF = new THREE.Mesh(new THREE.PlaneGeometry(0.56, 0.56), qMat);
  qF.position.set(0, 0.45, 0.485);
  const qB = qF.clone();
  qB.position.z = -0.485;
  qB.rotation.y = Math.PI;
  group.add(qF, qB);

  // Hinged lid pivot
  const lidPivot = new THREE.Group();
  lidPivot.position.set(0, 0.85, -0.47);
  const lid = new THREE.Mesh(new THREE.BoxGeometry(2.14, 0.16, 0.98), woodMat);
  lid.position.set(0, 0.08, 0.47);
  const lidTrim = new THREE.Mesh(new THREE.BoxGeometry(2.18, 0.06, 1.02), goldMat);
  lidTrim.position.set(0, 0.02, 0.47);
  lidPivot.add(lid, lidTrim);
  group.add(lidPivot);

  // Tall golden sky beacon beam so players can always spot the Mystery Box!
  const beacon = new THREE.Mesh(
    new THREE.CylinderGeometry(0.18, 0.65, 22, 16, 1, true),
    new THREE.MeshBasicMaterial({
      color: 0xfacc15,
      transparent: true,
      opacity: 0.2,
      blending: THREE.AdditiveBlending,
      side: THREE.DoubleSide,
      depthWrite: false,
    }),
  );
  beacon.position.y = 11.4;
  group.add(beacon);

  // Inner golden floor glow pad
  const pad = new THREE.Mesh(
    new THREE.RingGeometry(1.15, 1.45, 28),
    new THREE.MeshBasicMaterial({
      color: 0xfacc15,
      transparent: true,
      opacity: 0.5,
      side: THREE.DoubleSide,
      depthWrite: false,
    }),
  );
  pad.rotation.x = -Math.PI / 2;
  pad.position.y = 0.06;
  group.add(pad);

  // Floating weapon showcase spinner inside/above box
  const spinner = new THREE.Group();
  spinner.position.set(0, 1.35, 0);
  spinner.visible = false;
  const spinCrystal = new THREE.Mesh(
    new THREE.BoxGeometry(0.85, 0.22, 0.18),
    new THREE.MeshBasicMaterial({ color: 0x22d3ee }),
  );
  spinner.add(spinCrystal);
  group.add(spinner);

  const glowLight = new THREE.PointLight(0xfacc15, 4.5, 10);
  glowLight.position.set(0, 1.6, 0);
  group.add(glowLight);

  return { group, lidPivot, beacon, spinner, glowLight };
}

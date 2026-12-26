import * as THREE from 'three';
import { ArenaData, ColliderBox, WalkableRamp } from './arena';
import { MinimapObstacle } from './types';

export const VERDANSK_HALF = 170; // 340m x 340m Warzone battlefield
export const VERDANSK_MAP_URL = '/assets/aistudio/image_8275dacf.png';

export interface VerdanskPoi {
  name: string;
  x: number;
  z: number;
  radius: number;
}

export const VERDANSK_POIS: VerdanskPoi[] = [
  { name: 'DAM', x: -92, z: -108, radius: 42 },
  { name: 'MILITARY BASE', x: -10, z: -118, radius: 44 },
  { name: 'QUARRY', x: 62, z: -78, radius: 40 },
  { name: 'TV STATION', x: -6, z: -62, radius: 34 },
  { name: 'BROADCAST', x: 16, z: -26, radius: 24 },
  { name: 'AIRPORT', x: -72, z: -38, radius: 46 },
  { name: 'SUPERSTORE', x: -82, z: 8, radius: 38 },
  { name: 'STADIUM', x: 56, z: 8, radius: 44 },
  { name: 'BONEYARD', x: -106, z: 48, radius: 34 },
  { name: 'DOWNTOWN', x: 32, z: 56, radius: 42 },
  { name: 'PORT', x: 76, z: 102, radius: 36 },
  { name: 'FARMLAND', x: 118, z: 52, radius: 40 },
];

export interface SupplyBox {
  id: number;
  pos: THREE.Vector3;
  opened: boolean;
  mesh: THREE.Group;
  lidPivot: THREE.Group;
  glow: THREE.Mesh;
}

export interface VerdanskArenaData extends ArenaData {
  supplyBoxes: SupplyBox[];
  resetSupplyBoxes: () => void;
  getPoiNameAt: (x: number, z: number) => string;
}

export interface CargoPlaneRig {
  group: THREE.Group;
  propellers: THREE.Object3D[];
  rampBeacon: THREE.PointLight;
}

export function createCargoPlaneMesh(): CargoPlaneRig {
  const group = new THREE.Group();

  const hullMat = new THREE.MeshStandardMaterial({
    color: 0x5c646b,
    roughness: 0.52,
    metalness: 0.45,
  });
  const darkMat = new THREE.MeshStandardMaterial({
    color: 0x262c32,
    roughness: 0.62,
    metalness: 0.55,
  });
  const wingMat = new THREE.MeshStandardMaterial({
    color: 0x6b737a,
    roughness: 0.48,
    metalness: 0.42,
  });
  const stripeMat = new THREE.MeshStandardMaterial({
    color: 0xf59e0b,
    roughness: 0.5,
    metalness: 0.15,
  });

  // Main fuselage facing +Z (plane flies forward along +Z in local space)
  const fuselage = new THREE.Mesh(new THREE.CylinderGeometry(2.15, 2.35, 20, 12), hullMat);
  fuselage.rotation.x = Math.PI / 2;
  fuselage.castShadow = true;
  group.add(fuselage);

  // Tapered nose cone
  const nose = new THREE.Mesh(new THREE.ConeGeometry(2.15, 5.2, 12), hullMat);
  nose.rotation.x = Math.PI / 2;
  nose.position.z = 12.6;
  group.add(nose);

  // Cockpit windshield band
  const glass = new THREE.Mesh(
    new THREE.BoxGeometry(2.4, 0.9, 1.8),
    new THREE.MeshStandardMaterial({ color: 0x0f172a, roughness: 0.15, metalness: 0.85 }),
  );
  glass.position.set(0, 1.15, 10.6);
  group.add(glass);

  // Rear upswept tail cone + open ramp
  const tailCone = new THREE.Mesh(new THREE.CylinderGeometry(2.3, 1.0, 7.5, 10), hullMat);
  tailCone.rotation.x = Math.PI / 2;
  tailCone.position.set(0, 0.6, -13.6);
  group.add(tailCone);

  const openRamp = new THREE.Mesh(new THREE.BoxGeometry(2.8, 0.28, 4.4), darkMat);
  openRamp.position.set(0, -1.6, -12.6);
  openRamp.rotation.x = 0.38;
  group.add(openRamp);

  // High main wings
  const wing = new THREE.Mesh(new THREE.BoxGeometry(30, 0.55, 4.2), wingMat);
  wing.position.set(0, 1.9, 1.2);
  wing.castShadow = true;
  group.add(wing);

  // Amber squadron stripes
  const stripeL = new THREE.Mesh(new THREE.BoxGeometry(1.4, 0.62, 4.25), stripeMat);
  stripeL.position.set(-9.5, 1.9, 1.2);
  group.add(stripeL);
  const stripeR = stripeL.clone();
  stripeR.position.x = 9.5;
  group.add(stripeR);

  // Vertical stabilizer & horizontal tailplane
  const vTail = new THREE.Mesh(new THREE.BoxGeometry(0.45, 6.2, 4.2), hullMat);
  vTail.position.set(0, 4.2, -15.2);
  group.add(vTail);

  const hTail = new THREE.Mesh(new THREE.BoxGeometry(11.5, 0.38, 2.5), wingMat);
  hTail.position.set(0, 2.3, -15.5);
  group.add(hTail);

  // 4 turboprop engines + spinning props
  const propellers: THREE.Object3D[] = [];
  const propMat = new THREE.MeshBasicMaterial({ color: 0x111827, transparent: true, opacity: 0.72 });
  for (const ex of [-10.8, -5.8, 5.8, 10.8]) {
    const nacelle = new THREE.Mesh(new THREE.CylinderGeometry(0.62, 0.72, 3.6, 8), darkMat);
    nacelle.rotation.x = Math.PI / 2;
    nacelle.position.set(ex, 1.15, 2.1);
    group.add(nacelle);

    const prop = new THREE.Group();
    prop.position.set(ex, 1.15, 4.05);
    const bladeA = new THREE.Mesh(new THREE.BoxGeometry(3.2, 0.24, 0.06), propMat);
    const bladeB = new THREE.Mesh(new THREE.BoxGeometry(0.24, 3.2, 0.06), propMat);
    prop.add(bladeA, bladeB);
    group.add(prop);
    propellers.push(prop);
  }

  // Nav lights + green jump bay beacon
  const navRed = new THREE.Mesh(
    new THREE.SphereGeometry(0.32, 8, 8),
    new THREE.MeshBasicMaterial({ color: 0xef4444 }),
  );
  navRed.position.set(-15, 1.9, 1.2);
  group.add(navRed);

  const navGreen = new THREE.Mesh(
    new THREE.SphereGeometry(0.32, 8, 8),
    new THREE.MeshBasicMaterial({ color: 0x22c55e }),
  );
  navGreen.position.set(15, 1.9, 1.2);
  group.add(navGreen);

  const rampBeacon = new THREE.PointLight(0x4ade80, 4.5, 22);
  rampBeacon.position.set(0, -0.4, -10.5);
  group.add(rampBeacon);

  return { group, propellers, rampBeacon };
}

export function createParachuteMesh(tintHex = 0xd97706): THREE.Group {
  const g = new THREE.Group();

  // Arched tactical canopy (composite multi-cell foil)
  const canopyMat = new THREE.MeshStandardMaterial({
    color: tintHex,
    roughness: 0.78,
    metalness: 0.05,
    side: THREE.DoubleSide,
  });
  const darkCellMat = new THREE.MeshStandardMaterial({
    color: 0x1f2937,
    roughness: 0.85,
    metalness: 0.05,
    side: THREE.DoubleSide,
  });

  const cells = 5;
  for (let i = 0; i < cells; i++) {
    const t = i - (cells - 1) / 2;
    const cell = new THREE.Mesh(
      new THREE.BoxGeometry(1.1, 0.24, 2.35),
      i % 2 === 0 ? canopyMat : darkCellMat,
    );
    cell.position.set(t * 1.06, 3.85 - Math.abs(t) * 0.22, 0);
    cell.rotation.z = -t * 0.19;
    cell.castShadow = true;
    g.add(cell);
  }

  // Taut suspension lines from canopy corners down to operator harness
  const lineMat = new THREE.LineBasicMaterial({ color: 0xe2e8f0, transparent: true, opacity: 0.82 });
  const anchors = [
    [-2.4, 3.35, 0.95],
    [-2.4, 3.35, -0.95],
    [2.4, 3.35, 0.95],
    [2.4, 3.35, -0.95],
  ];
  for (const [ax, ay, az] of anchors) {
    const pts = [new THREE.Vector3(ax, ay, az), new THREE.Vector3(ax < 0 ? -0.24 : 0.24, 1.38, 0)];
    const geo = new THREE.BufferGeometry().setFromPoints(pts);
    g.add(new THREE.Line(geo, lineMat));
  }

  return g;
}

export function buildVerdanskArena(maxAnisotropy: number): VerdanskArenaData {
  const group = new THREE.Group();
  const colliders: ColliderBox[] = [];
  const ramps: WalkableRamp[] = [];
  const shootableMeshes: THREE.Object3D[] = [];
  const minimapObstacles: MinimapObstacle[] = [];
  const supplyBoxes: SupplyBox[] = [];

  // === LOAD USER'S EXACT VERDANSK MAP IMAGE ===
  const loader = new THREE.TextureLoader();
  const mapTex = loader.load(VERDANSK_MAP_URL);
  mapTex.colorSpace = THREE.SRGBColorSpace;
  mapTex.anisotropy = Math.min(16, Math.max(1, maxAnisotropy));

  // Procedural ground micro-detail bump texture so grass, dirt, and stone read realistically up close
  const microCanvas = document.createElement('canvas');
  microCanvas.width = 256;
  microCanvas.height = 256;
  const mctx = microCanvas.getContext('2d')!;
  mctx.fillStyle = '#808080';
  mctx.fillRect(0, 0, 256, 256);
  for (let i = 0; i < 6500; i++) {
    const x = (i * 73) % 256;
    const y = (i * 139 + ((i * 17) % 29)) % 256;
    const shade = 92 + ((i * 43) % 90);
    mctx.fillStyle = `rgb(${shade},${shade},${shade})`;
    mctx.fillRect(x, y, 2, 2 + (i % 3));
  }
  const microBump = new THREE.CanvasTexture(microCanvas);
  microBump.wrapS = THREE.RepeatWrapping;
  microBump.wrapT = THREE.RepeatWrapping;
  microBump.repeat.set(36, 36);

  const groundGeo = new THREE.PlaneGeometry(VERDANSK_HALF * 2, VERDANSK_HALF * 2);
  const groundMat = new THREE.MeshStandardMaterial({
    map: mapTex,
    bumpMap: microBump,
    bumpScale: 0.14,
    roughness: 0.93,
    metalness: 0.02,
  });
  const groundMesh = new THREE.Mesh(groundGeo, groundMat);
  groundMesh.rotation.x = -Math.PI / 2;
  groundMesh.position.y = 0;
  groundMesh.receiveShadow = true;
  group.add(groundMesh);
  shootableMeshes.push(groundMesh);

  // Outer continuous ocean plane matching the southern coastline of Verdansk
  const waterMesh = new THREE.Mesh(
    new THREE.PlaneGeometry(1400, 1400),
    new THREE.MeshStandardMaterial({
      color: 0x1e4e59,
      bumpMap: microBump,
      bumpScale: 0.08,
      roughness: 0.18,
      metalness: 0.42,
    }),
  );
  waterMesh.rotation.x = -Math.PI / 2;
  waterMesh.position.y = -0.35;
  group.add(waterMesh);

  // Shared landmark PBR materials
  const concreteMat = new THREE.MeshStandardMaterial({ color: 0x8b9094, roughness: 0.88, metalness: 0.06 });
  const concreteDarkMat = new THREE.MeshStandardMaterial({ color: 0x50565c, roughness: 0.84, metalness: 0.1 });
  const towerGlassMat = new THREE.MeshStandardMaterial({ color: 0x2c4252, roughness: 0.22, metalness: 0.72 });
  const stadiumWhiteMat = new THREE.MeshStandardMaterial({ color: 0xd8dce0, roughness: 0.76, metalness: 0.12 });
  const steelMat = new THREE.MeshStandardMaterial({ color: 0x3b444e, roughness: 0.45, metalness: 0.72 });
  const rustMat = new THREE.MeshStandardMaterial({ color: 0x8c422c, roughness: 0.72, metalness: 0.35 });
  const yellowMat = new THREE.MeshStandardMaterial({ color: 0xd99a1e, roughness: 0.56, metalness: 0.35 });
  const barnRedMat = new THREE.MeshStandardMaterial({ color: 0x7a3028, roughness: 0.86, metalness: 0.08 });
  const roofDarkMat = new THREE.MeshStandardMaterial({ color: 0x393d42, roughness: 0.85, metalness: 0.12 });
  const snowPeakMat = new THREE.MeshStandardMaterial({ color: 0xdbe3e8, roughness: 0.92, metalness: 0.02 });
  const rockMat = new THREE.MeshStandardMaterial({ color: 0x6b6a64, roughness: 0.95, metalness: 0.02 });

  function addBlock(
    cx: number,
    cz: number,
    w: number,
    h: number,
    d: number,
    mat: THREE.Material,
    colorHex: string,
    baseY = 0,
    rooftopTrim = false,
    addToMinimap = true,
  ) {
    const mesh = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), mat);
    mesh.position.set(cx, baseY + h / 2, cz);
    mesh.castShadow = true;
    mesh.receiveShadow = true;
    group.add(mesh);
    shootableMeshes.push(mesh);

    if (rooftopTrim && h >= 4) {
      const cap = new THREE.Mesh(new THREE.BoxGeometry(w + 0.5, 0.45, d + 0.5), roofDarkMat);
      cap.position.set(cx, baseY + h - 0.18, cz);
      group.add(cap);
    }

    colliders.push({
      minX: cx - w / 2,
      maxX: cx + w / 2,
      minY: baseY,
      maxY: baseY + h,
      minZ: cz - d / 2,
      maxZ: cz + d / 2,
      blocksSight: h > 1.4,
      isWalkableTop: true,
    });

    if (addToMinimap) {
      minimapObstacles.push({ x: cx, z: cz, w, d, color: colorHex, height: h });
    }
  }

  // Natural distant mountain ridges framing the northern/eastern/western horizon (no boxed void)
  const ridgeCoords: [number, number, number, number][] = [
    [-160, -210, 68, 52],
    [-85, -225, 74, 58],
    [0, -230, 82, 62],
    [90, -220, 76, 54],
    [168, -205, 65, 48],
    [-225, -140, 64, 42],
    [-232, -55, 58, 34],
    [225, -125, 62, 42],
    [228, -25, 56, 30],
  ];
  for (const [rx, rz, rad, rh] of ridgeCoords) {
    const peak = new THREE.Mesh(
      new THREE.ConeGeometry(rad, rh, 7),
      rz < -150 ? snowPeakMat : rockMat,
    );
    peak.position.set(rx, rh / 2 - 4, rz);
    peak.rotation.y = (rx + rz) * 0.03;
    group.add(peak);
  }

  // === 1. STADIUM (Headhunter · East-Center) ===
  const stadX = 56;
  const stadZ = 8;
  const pitch = new THREE.Mesh(
    new THREE.CircleGeometry(14, 24),
    new THREE.MeshStandardMaterial({ color: 0x3b6e3f, roughness: 0.92, polygonOffset: true, polygonOffsetFactor: -1 }),
  );
  pitch.rotation.x = -Math.PI / 2;
  pitch.position.set(stadX, 0.06, stadZ);
  group.add(pitch);
  const stadSegs = 12;
  for (let i = 0; i < stadSegs; i++) {
    // Leave 2 open entry arches on west & south
    if (i === 6 || i === 3) continue;
    const ang = (i / stadSegs) * Math.PI * 2;
    const rx = 20.5;
    const rz = 16.5;
    const sx = stadX + Math.cos(ang) * rx;
    const sz = stadZ + Math.sin(ang) * rz;
    const seg = new THREE.Mesh(new THREE.BoxGeometry(9.5, 9.5, 4.8), stadiumWhiteMat);
    seg.position.set(sx, 4.75, sz);
    seg.rotation.y = -ang + Math.PI / 2;
    seg.castShadow = true;
    seg.receiveShadow = true;
    group.add(seg);
    shootableMeshes.push(seg);

    const roof = new THREE.Mesh(new THREE.BoxGeometry(10.2, 0.9, 6.2), roofDarkMat);
    roof.position.set(sx, 9.75, sz);
    roof.rotation.y = -ang + Math.PI / 2;
    group.add(roof);

    colliders.push({
      minX: sx - 3.6,
      maxX: sx + 3.6,
      minY: 0,
      maxY: 10.2,
      minZ: sz - 3.6,
      maxZ: sz + 3.6,
      blocksSight: true,
      isWalkableTop: true,
    });
  }

  // === 2. DOWNTOWN / TAVORSK DISTRICT (Tall iconic skyscrapers!) ===
  const downtownBuildings: [number, number, number, number, number, boolean][] = [
    [22, 42, 10, 26, 10, true],
    [42, 44, 12, 20, 9, true],
    [26, 62, 13, 18, 11, false],
    [46, 64, 10, 30, 10, true],
    [16, 76, 9, 13, 12, false],
    [36, 80, 11, 15, 9, true],
    [54, 48, 8, 11, 11, false],
    [28, 32, 8, 9, 8, false],
  ];
  for (const [bx, bz, bw, bh, bd, isGlass] of downtownBuildings) {
    addBlock(bx, bz, bw, bh, bd, isGlass ? towerGlassMat : concreteMat, '#475569', 0, true);
    if (bh >= 18) {
      const hvac = new THREE.Mesh(new THREE.BoxGeometry(2.6, 1.4, 2.2), concreteDarkMat);
      hvac.position.set(bx - 1.5, bh + 0.7, bz + 1.0);
      group.add(hvac);
    }
  }

  // === 3. AIRPORT / CROSSWIND (Terminal, Control Tower, Hangars) ===
  addBlock(-68, -32, 26, 8, 10, concreteMat, '#64748b', 0, true);
  // Iconic ATC Control Tower
  addBlock(-88, -34, 4.8, 22, 4.8, concreteMat, '#cbd5e1', 0, false);
  addBlock(-88, -34, 6.8, 3.2, 6.8, towerGlassMat, '#38bdf8', 22, true);
  // Airport hangars
  addBlock(-54, -48, 12, 7.5, 10, steelMat, '#475569', 0, true);
  addBlock(-72, -49, 12, 7.5, 10, steelMat, '#475569', 0, true);
  addBlock(-92, -49, 12, 7.5, 10, steelMat, '#475569', 0, true);

  // === 4. SUPERSTORE / PALADIN ===
  addBlock(-82, 8, 24, 7.2, 18, concreteDarkMat, '#475569', 0, true);
  addBlock(-56, 14, 10, 4.5, 12, concreteMat, '#64748b', 0, true);

  // === 5. ZHOKOV BONEYARD (Container stacks & derelict hulls) ===
  addBlock(-112, 42, 4.2, 3.2, 12, rustMat, '#9a3412', 0, false);
  addBlock(-100, 48, 11, 3.2, 4.2, concreteMat, '#78716c', 0, false);
  addBlock(-110, 58, 12, 3.5, 4.4, rustMat, '#9a3412', 0, false);
  // Broken jet fuselage prop
  const wreck = new THREE.Mesh(new THREE.CylinderGeometry(1.5, 1.5, 16, 10), stadiumWhiteMat);
  wreck.rotation.z = Math.PI / 2;
  wreck.rotation.y = 0.45;
  wreck.position.set(-96, 1.5, 58);
  group.add(wreck);

  // === 6. PORT OF VERDANSK (Docks, Containers, Gantry Cranes) ===
  addBlock(70, 96, 18, 6.2, 9, concreteDarkMat, '#475569', 0, true);
  addBlock(82, 114, 10, 3.6, 4.2, rustMat, '#9a3412', 0, false);
  addBlock(68, 116, 10, 3.6, 4.2, yellowMat, '#d97706', 0, false);
  addBlock(78, 82, 12, 3.8, 4.2, steelMat, '#334155', 0, false);
  // Yellow port gantry cranes
  for (const [cx, cz] of [[90, 98], [90, 124]]) {
    const legA = new THREE.Mesh(new THREE.BoxGeometry(1.2, 19, 1.2), yellowMat);
    legA.position.set(cx - 3.5, 9.5, cz);
    const legB = legA.clone();
    legB.position.x = cx + 3.5;
    const boom = new THREE.Mesh(new THREE.BoxGeometry(22, 1.4, 1.8), yellowMat);
    boom.position.set(cx + 3, 18.5, cz);
    group.add(legA, legB, boom);
  }

  // === 7. QUARRY / BRIMSTONE (Silos & Industrial Processing) ===
  addBlock(60, -82, 16, 6.8, 9, concreteDarkMat, '#57534e', 0, true);
  addBlock(48, -68, 11, 5.2, 8, rustMat, '#9a3412', 0, true);
  for (const sx of [72, 78, 84]) {
    const silo = new THREE.Mesh(new THREE.CylinderGeometry(2.6, 2.6, 12, 10), stadiumWhiteMat);
    silo.position.set(sx, 6, -74);
    silo.castShadow = true;
    group.add(silo);
    colliders.push({
      minX: sx - 2.6,
      maxX: sx + 2.6,
      minY: 0,
      maxY: 12,
      minZ: -76.6,
      maxZ: -71.4,
      blocksSight: true,
      isWalkableTop: true,
    });
  }

  // === 8. MILITARY BASE / KUVALDA ===
  addBlock(-18, -118, 16, 7.2, 11, steelMat, '#475569', 0, true);
  addBlock(8, -116, 14, 7.0, 10, steelMat, '#475569', 0, true);
  addBlock(-6, -98, 18, 4.5, 6.5, concreteMat, '#64748b', 0, true);
  // Radar dish tower
  const dishBase = new THREE.Mesh(new THREE.CylinderGeometry(1.1, 1.8, 16, 8), steelMat);
  dishBase.position.set(-28, 8, -104);
  const dish = new THREE.Mesh(new THREE.ConeGeometry(4.2, 1.8, 12), stadiumWhiteMat);
  dish.position.set(-28, 17, -104);
  dish.rotation.x = 0.7;
  group.add(dishBase, dish);

  // === 9. FARMLAND / KROVNIK ===
  addBlock(118, 46, 13, 6.8, 9, barnRedMat, '#7f1d1d', 0, true);
  addBlock(124, 68, 9, 5.2, 12, concreteMat, '#78716c', 0, true);
  addBlock(104, 58, 7, 4.4, 8, barnRedMat, '#7f1d1d', 0, true);
  const farmSilo = new THREE.Mesh(new THREE.CylinderGeometry(2.4, 2.4, 11, 10), concreteMat);
  farmSilo.position.set(126, 5.5, 39);
  group.add(farmSilo);

  // === 10. GORA DAM (Northwest Monumental Wall) ===
  addBlock(-96, -108, 42, 18, 7.5, concreteMat, '#cbd5e1', 0, true);

  // === 11. BROADCAST / TV STATION ===
  addBlock(16, -26, 13, 6.2, 10, concreteMat, '#64748b', 0, true);
  const mast = new THREE.Mesh(new THREE.CylinderGeometry(0.32, 1.35, 34, 6), rustMat);
  mast.position.set(16, 23, -26);
  group.add(mast);

  // Tactical low road-cover barriers scattered around central lanes
  const coverPositions: [number, number, boolean][] = [
    [0, 0, true],
    [-22, 14, false],
    [14, 16, true],
    [-28, -14, true],
    [32, -10, false],
    [-40, 42, true],
    [-18, 56, false],
    [-48, 86, true],
    [8, 96, true],
    [98, 22, false],
    [96, -24, true],
    [32, -52, false],
    [-36, -68, true],
    [-12, -32, false],
  ];
  for (const [cx, cz, horiz] of coverPositions) {
    addBlock(cx, cz, horiz ? 6.5 : 1.8, 1.35, horiz ? 1.8 : 6.5, concreteMat, '#9ca3af', 0, false, false);
  }

  // === REALISTIC NORTHERN SNOWDRIFTS, BOULDERS, TREES & DENSE GRASS TUFTS ===
  const dummy = new THREE.Object3D();
  const cTmp = new THREE.Color();

  // Deterministic pseudo-random helper so Verdansk layout stays identical across loads
  let seed = 4219;
  const rand = () => {
    seed = (seed * 1664525 + 1013904223) >>> 0;
    return seed / 4294967296;
  };
  const isNearBuilding = (x: number, z: number, pad = 2.6): boolean => {
    for (let i = 0; i < colliders.length; i++) {
      const c = colliders[i];
      if (x >= c.minX - pad && x <= c.maxX + pad && z >= c.minZ - pad && z <= c.maxZ + pad) {
        return true;
      }
    }
    return false;
  };
  // Southern coastal ocean mask (avoid placing grass/trees in the sea!)
  const isWaterArea = (x: number, z: number) => z > 128 || (x < -40 && z > 116);
  // Concrete Downtown / Airport / Superstore urban mask
  const isHeavyUrban = (x: number, z: number) =>
    (x > 10 && x < 58 && z > 28 && z < 88) ||
    (x > -98 && x < -44 && z > -55 && z < -20) ||
    (x > -98 && x < -50 && z > -10 && z < 26);
  // Northern alpine snow zone (Dam, Military Base, Quarry ridge)
  const isSnowZone = (x: number, z: number) => z < -86 || (x < -108 && z < -36) || (x > 96 && z < -68);

  // Sculpted 3D snow banks along northern alpine belt
  const snowDriftMat = new THREE.MeshStandardMaterial({
    color: 0xe7eef4,
    bumpMap: microBump,
    bumpScale: 0.08,
    roughness: 0.9,
    metalness: 0.02,
  });
  const driftGeo = new THREE.CylinderGeometry(7, 13, 1.35, 9);
  const snowDrifts: [number, number, number][] = [
    [-136, -124, 1.2], [-118, -138, 1.4], [-68, -136, 1.3], [-42, -142, 1.15],
    [18, -144, 1.4], [52, -138, 1.25], [96, -132, 1.35], [128, -126, 1.2],
    [142, -96, 1.1], [-146, -98, 1.2], [-144, -66, 1.0], [116, -104, 1.05],
  ];
  for (const [sx, sz, sc] of snowDrifts) {
    const drift = new THREE.Mesh(driftGeo, snowDriftMat);
    drift.position.set(sx, 0.25, sz);
    drift.scale.set(sc * 1.15, sc * 0.65, sc * 0.9);
    drift.rotation.y = rand() * Math.PI;
    drift.receiveShadow = true;
    group.add(drift);
  }

  // Natural mossy/granite boulders scattered along cliffs, Quarry, Dam & shoreline
  const boulderGeo = new THREE.DodecahedronGeometry(1.1, 1);
  const boulderMat = new THREE.MeshStandardMaterial({
    color: 0x7e7d75,
    bumpMap: microBump,
    bumpScale: 0.12,
    roughness: 0.96,
    metalness: 0.03,
  });
  const boulderPts: [number, number, number][] = [];
  for (let i = 0; i < 75; i++) {
    const x = -156 + rand() * 312;
    const z = -154 + rand() * 276;
    if (isHeavyUrban(x, z) || isNearBuilding(x, z, 3.2)) continue;
    const s = 0.65 + rand() * 1.45;
    boulderPts.push([x, z, s]);
  }
  const boulders = new THREE.InstancedMesh(boulderGeo, boulderMat, boulderPts.length);
  boulders.castShadow = true;
  boulders.receiveShadow = true;
  boulderPts.forEach(([bx, bz, s], i) => {
    dummy.position.set(bx, s * 0.36, bz);
    dummy.rotation.set(rand() * 1.4, rand() * Math.PI * 2, rand() * 0.8);
    dummy.scale.set(s * (1 + rand() * 0.35), s * (0.55 + rand() * 0.35), s * (0.9 + rand() * 0.3));
    dummy.updateMatrix();
    boulders.setMatrixAt(i, dummy.matrix);
    if (isSnowZone(bx, bz)) {
      cTmp.setRGB(0.76 + rand() * 0.12, 0.78 + rand() * 0.12, 0.8 + rand() * 0.1);
    } else {
      const sh = 0.44 + rand() * 0.18;
      cTmp.setRGB(sh, sh * 0.97, sh * 0.9);
    }
    boulders.setColorAt(i, cTmp);
  });
  boulders.computeBoundingSphere();
  group.add(boulders);

  // Build varied pine, snow-capped spruce, and deciduous trees across Verdansk
  const pineCoords: [number, number, boolean][] = [
    [-132, -88, true], [-126, -72, true], [-142, -52, true], [-138, -28, false], [-128, -8, false],
    [-42, -138, true], [-22, -142, true], [28, -138, true], [46, -124, true], [86, -118, true],
    [104, -106, true], [118, -86, true], [128, -56, false], [134, -22, false], [138, 12, false],
    [142, 34, false], [142, 74, false], [126, 98, false], [108, 114, false], [138, 118, false],
    [-48, -94, true], [-32, -84, false], [24, -84, false], [38, -94, true], [88, -32, false],
    [104, -12, false], [92, 22, false], [102, 76, false], [-32, 24, false], [-18, 12, false],
    [-64, 48, false], [-58, 68, false], [-82, 84, false], [-124, 88, false], [-138, 68, false],
    [-122, 12, false], [-108, -18, false], [4, -42, false], [28, -42, false], [68, -44, false],
    [82, 48, false], [6, 26, false], [-8, 42, false], [-4, 72, false], [58, 108, false],
  ];
  for (let i = 0; i < 145; i++) {
    const x = -156 + rand() * 312;
    const z = -152 + rand() * 274;
    if (isWaterArea(x, z) || isHeavyUrban(x, z) || isNearBuilding(x, z, 3.8)) continue;
    pineCoords.push([x, z, isSnowZone(x, z)]);
  }

  const trunkGeo = new THREE.CylinderGeometry(0.24, 0.42, 3.2, 6);
  const trunkMat = new THREE.MeshStandardMaterial({ color: 0x4b3626, roughness: 0.96 });
  const tierLowGeo = new THREE.ConeGeometry(2.55, 4.4, 7);
  const tierMidGeo = new THREE.ConeGeometry(1.9, 3.9, 7);
  const snowCapGeo = new THREE.ConeGeometry(1.35, 2.2, 7);

  const trunks = new THREE.InstancedMesh(trunkGeo, trunkMat, pineCoords.length);
  const crownsLow = new THREE.InstancedMesh(
    tierLowGeo,
    new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 0.92 }),
    pineCoords.length,
  );
  const crownsMid = new THREE.InstancedMesh(
    tierMidGeo,
    new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 0.9 }),
    pineCoords.length,
  );
  const snowyList = pineCoords.filter((p) => p[2]);
  const snowCaps = new THREE.InstancedMesh(snowCapGeo, snowDriftMat, Math.max(1, snowyList.length));
  trunks.castShadow = true;
  crownsLow.castShadow = true;
  crownsMid.castShadow = true;

  let snowIdx = 0;
  pineCoords.forEach(([tx, tz, snowy], i) => {
    const s = 0.78 + rand() * 0.65;
    const rotY = rand() * Math.PI * 2;
    dummy.position.set(tx, 1.6 * s, tz);
    dummy.scale.set(s, s, s);
    dummy.rotation.set(0, rotY, 0);
    dummy.updateMatrix();
    trunks.setMatrixAt(i, dummy.matrix);

    dummy.position.set(tx, 3.85 * s, tz);
    dummy.updateMatrix();
    crownsLow.setMatrixAt(i, dummy.matrix);
    cTmp.setHSL(snowy ? 0.36 : 0.28 + rand() * 0.08, snowy ? 0.18 : 0.28 + rand() * 0.1, snowy ? 0.19 + rand() * 0.06 : 0.18 + rand() * 0.08);
    crownsLow.setColorAt(i, cTmp);

    dummy.position.set(tx, 6.25 * s, tz);
    dummy.rotation.y = rotY + 0.5;
    dummy.updateMatrix();
    crownsMid.setMatrixAt(i, dummy.matrix);
    cTmp.offsetHSL(0, 0.02, 0.04);
    crownsMid.setColorAt(i, cTmp);

    if (snowy) {
      dummy.position.set(tx, 7.65 * s, tz);
      dummy.scale.set(s * 0.98, s * 0.95, s * 0.98);
      dummy.updateMatrix();
      snowCaps.setMatrixAt(snowIdx++, dummy.matrix);
    }
  });
  trunks.computeBoundingSphere();
  crownsLow.computeBoundingSphere();
  crownsMid.computeBoundingSphere();
  snowCaps.count = snowIdx;
  snowCaps.computeBoundingSphere();
  group.add(trunks, crownsLow, crownsMid, snowCaps);

  // Leafy deciduous trees around Farmland, coastal hills, and park clearings
  const decCoords: [number, number][] = [];
  for (let i = 0; i < 42; i++) {
    const x = -148 + rand() * 296;
    const z = -76 + rand() * 195;
    if (isWaterArea(x, z) || isHeavyUrban(x, z) || isNearBuilding(x, z, 3.6)) continue;
    decCoords.push([x, z]);
  }
  const decTrunkGeo = new THREE.CylinderGeometry(0.22, 0.36, 2.8, 6);
  const decCrownGeo = new THREE.DodecahedronGeometry(2.15, 1);
  const decTrunks = new THREE.InstancedMesh(decTrunkGeo, trunkMat, Math.max(1, decCoords.length));
  const decCrowns = new THREE.InstancedMesh(
    decCrownGeo,
    new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 0.9 }),
    Math.max(1, decCoords.length),
  );
  decCoords.forEach(([tx, tz], i) => {
    const s = 0.8 + rand() * 0.55;
    dummy.position.set(tx, 1.4 * s, tz);
    dummy.scale.set(s, s, s);
    dummy.rotation.set(0, rand() * Math.PI, 0);
    dummy.updateMatrix();
    decTrunks.setMatrixAt(i, dummy.matrix);

    dummy.position.set(tx, 3.9 * s, tz);
    dummy.scale.set(s * 1.12, s * 0.85, s * 1.12);
    dummy.updateMatrix();
    decCrowns.setMatrixAt(i, dummy.matrix);
    // Mix lush summer greens with warm autumn gold/olive accents
    cTmp.setHSL(rand() < 0.2 ? 0.14 + rand() * 0.04 : 0.24 + rand() * 0.09, 0.34 + rand() * 0.1, 0.26 + rand() * 0.09);
    decCrowns.setColorAt(i, cTmp);
  });
  decTrunks.count = decCoords.length;
  decCrowns.count = decCoords.length;
  decTrunks.computeBoundingSphere();
  decCrowns.computeBoundingSphere();
  group.add(decTrunks, decCrowns);

  // Dense multi-blade instanced grass tufts across open meadows, Farmland & hillsides
  const bladeGeo = new THREE.PlaneGeometry(0.95, 0.72);
  const posAttr = bladeGeo.attributes.position as THREE.BufferAttribute;
  for (let i = 0; i < posAttr.count; i++) {
    // Taper grass card top slightly and shift pivot cleanly to y=0
    const py = posAttr.getY(i);
    if (py > 0) posAttr.setX(i, posAttr.getX(i) * 0.42);
    posAttr.setY(i, py + 0.36);
  }
  bladeGeo.computeVertexNormals();
  const grassMat = new THREE.MeshStandardMaterial({
    color: 0xffffff,
    roughness: 0.94,
    metalness: 0.0,
    side: THREE.DoubleSide,
  });
  const grassPts: [number, number, number][] = [];
  for (let i = 0; i < 650; i++) {
    const x = -158 + rand() * 316;
    const z = -140 + rand() * 260;
    if (isWaterArea(x, z) || isHeavyUrban(x, z) || isSnowZone(x, z) || isNearBuilding(x, z, 2.0)) continue;
    grassPts.push([x, z, 0.75 + rand() * 0.95]);
  }
  const grassCount = grassPts.length * 2;
  const grassInst = new THREE.InstancedMesh(bladeGeo, grassMat, Math.max(1, grassCount));
  let gi = 0;
  for (const [gx, gz, gs] of grassPts) {
    const rot = rand() * Math.PI;
    cTmp.setHSL(0.22 + rand() * 0.08, 0.28 + rand() * 0.16, 0.27 + rand() * 0.12);
    for (let k = 0; k < 2; k++) {
      dummy.position.set(gx, 0, gz);
      dummy.rotation.set(0, rot + k * (Math.PI / 2), 0);
      dummy.scale.set(gs, gs, gs);
      dummy.updateMatrix();
      grassInst.setMatrixAt(gi, dummy.matrix);
      grassInst.setColorAt(gi, cTmp);
      gi++;
    }
  }
  grassInst.count = gi;
  grassInst.computeBoundingSphere();
  group.add(grassInst);

  // === 36 GLOWING WARZONE SUPPLY BOXES (random gun + random optic!) across Verdansk ===
  const boxCoords: [number, number][] = [
    [56, 8], [46, 16], [64, 0], [50, -6], // Stadium
    [32, 52], [18, 56], [42, 72], [28, 38], // Downtown
    [-68, -22], [-56, -38], [-82, -28], [-74, -44], // Airport
    [-78, -2], [-90, 12], [-66, 12], // Superstore
    [-104, 48], [-98, 52], [-114, 38], // Boneyard
    [76, 102], [72, 88], [84, 118], [62, 104], // Port
    [62, -74], [52, -62], [70, -86], // Quarry
    [-12, -108], [6, -108], [-22, -112], // Military Base
    [114, 52], [122, 62], [108, 44], // Farmland
    [14, -18], [-82, -96], // Broadcast & Dam
    [-4, 4], [-26, 22], [14, 22], // Central Verdansk drop spots
  ];
  const boxBaseMat = new THREE.MeshStandardMaterial({ color: 0x3b444e, roughness: 0.48, metalness: 0.55 });
  const boxGoldMat = new THREE.MeshStandardMaterial({
    color: 0xf59e0b,
    emissive: 0xd97706,
    emissiveIntensity: 0.45,
    roughness: 0.35,
    metalness: 0.45,
  });
  boxCoords.forEach(([bx, bz], i) => {
    const bg = new THREE.Group();
    bg.position.set(bx, 0, bz);
    const base = new THREE.Mesh(new THREE.BoxGeometry(1.55, 0.58, 0.95), boxBaseMat);
    base.position.y = 0.29;
    base.castShadow = true;
    bg.add(base);

    const lidPivot = new THREE.Group();
    lidPivot.position.set(0, 0.58, -0.475);
    const lid = new THREE.Mesh(new THREE.BoxGeometry(1.58, 0.26, 0.98), boxGoldMat);
    lid.position.set(0, 0.13, 0.475);
    lidPivot.add(lid);
    bg.add(lidPivot);

    const glow = new THREE.Mesh(
      new THREE.RingGeometry(0.9, 1.35, 16),
      new THREE.MeshBasicMaterial({
        color: 0xfbbf24,
        side: THREE.DoubleSide,
        transparent: true,
        opacity: 0.55,
      }),
    );
    glow.rotation.x = -Math.PI / 2;
    glow.position.y = 0.05;
    bg.add(glow);

    group.add(bg);
    supplyBoxes.push({
      id: i,
      pos: new THREE.Vector3(bx, 0, bz),
      opened: false,
      mesh: bg,
      lidPivot,
      glow,
    });
  });

  function resetSupplyBoxes() {
    for (const s of supplyBoxes) {
      s.opened = false;
      s.lidPivot.rotation.x = 0;
      s.glow.visible = true;
    }
  }

  function getPoiNameAt(x: number, z: number): string {
    let best = 'VERDANSK';
    let bestDist = 9999;
    for (const poi of VERDANSK_POIS) {
      const d = Math.hypot(x - poi.x, z - poi.z);
      if (d <= poi.radius && d < bestDist) {
        bestDist = d;
        best = poi.name;
      }
    }
    return best;
  }

  const spawnPoints = [
    new THREE.Vector3(56, 0, 8),
    new THREE.Vector3(34, 0, 56),
    new THREE.Vector3(-68, 0, -22),
    new THREE.Vector3(-82, 0, -4),
    new THREE.Vector3(-104, 0, 48),
    new THREE.Vector3(74, 0, 104),
    new THREE.Vector3(60, 0, -70),
    new THREE.Vector3(-10, 0, -108),
    new THREE.Vector3(114, 0, 52),
    new THREE.Vector3(14, 0, -16),
    new THREE.Vector3(-88, 0, -96),
    new THREE.Vector3(-24, 0, 32),
    new THREE.Vector3(18, 0, -68),
    new THREE.Vector3(-42, 0, 74),
  ];

  const waypoints = spawnPoints.map((p) => p.clone());

  function groundHeightAt(x: number, z: number, currentY = 0.5): number {
    let h = 0;
    for (let i = 0; i < colliders.length; i++) {
      const c = colliders[i];
      if (!c.isWalkableTop) continue;
      if (x >= c.minX - 0.15 && x <= c.maxX + 0.15 && z >= c.minZ - 0.15 && z <= c.maxZ + 0.15) {
        if (c.maxY > h && c.maxY <= currentY + 0.85) {
          h = c.maxY;
        }
      }
    }
    return h;
  }

  function raycastAABB(origin: THREE.Vector3, dir: THREE.Vector3, maxDist: number): number {
    let closest = maxDist;
    const invX = Math.abs(dir.x) > 1e-6 ? 1 / dir.x : 1e9;
    const invY = Math.abs(dir.y) > 1e-6 ? 1 / dir.y : 1e9;
    const invZ = Math.abs(dir.z) > 1e-6 ? 1 / dir.z : 1e9;
    for (let i = 0; i < colliders.length; i++) {
      const b = colliders[i];
      if (b.maxY < 0.05) continue;
      const t1 = (b.minX - origin.x) * invX;
      const t2 = (b.maxX - origin.x) * invX;
      const t3 = (b.minY - origin.y) * invY;
      const t4 = (b.maxY - origin.y) * invY;
      const t5 = (b.minZ - origin.z) * invZ;
      const t6 = (b.maxZ - origin.z) * invZ;
      const tmin = Math.max(Math.min(t1, t2), Math.min(t3, t4), Math.min(t5, t6));
      const tmax = Math.min(Math.max(t1, t2), Math.max(t3, t4), Math.max(t5, t6));
      if (tmax >= 0 && tmin <= tmax && tmin >= 0 && tmin < closest) {
        closest = tmin;
      }
    }
    return closest;
  }

  return {
    halfSize: VERDANSK_HALF,
    colliders,
    ramps,
    shootableMeshes,
    minimapObstacles,
    spawnPoints,
    playerSpawn: new THREE.Vector3(56, 0, 8),
    waypoints,
    group,
    groundHeightAt,
    raycastAABB,
    waterMesh,
    supplyBoxes,
    resetSupplyBoxes,
    getPoiNameAt,
  };
}

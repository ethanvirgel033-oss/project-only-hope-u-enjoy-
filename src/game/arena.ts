import * as THREE from 'three';
import { ProceduralTextureSet } from './textures';
import { MinimapObstacle } from './types';

export interface ColliderBox {
  minX: number;
  maxX: number;
  minY: number;
  maxY: number;
  minZ: number;
  maxZ: number;
  blocksSight: boolean;
  isWalkableTop?: boolean;
}

export interface WalkableRamp {
  minX: number;
  maxX: number;
  minZ: number;
  maxZ: number;
  axis: 'x' | 'z';
  startH: number;
  endH: number;
}

export interface ArenaData {
  halfSize: number;
  colliders: ColliderBox[];
  ramps: WalkableRamp[];
  shootableMeshes: THREE.Object3D[];
  minimapObstacles: MinimapObstacle[];
  spawnPoints: THREE.Vector3[];
  playerSpawn: THREE.Vector3;
  waypoints: THREE.Vector3[];
  group: THREE.Group;
  groundHeightAt: (x: number, z: number, currentY?: number) => number;
  raycastAABB: (origin: THREE.Vector3, dir: THREE.Vector3, maxDist: number) => number;
  waterMesh: THREE.Mesh;
}

export const ARENA_HALF = 34;

export function buildCoastalArena(tex: ProceduralTextureSet): ArenaData {
  const group = new THREE.Group();
  const colliders: ColliderBox[] = [];
  const ramps: WalkableRamp[] = [];
  const shootableMeshes: THREE.Object3D[] = [];
  const minimapObstacles: MinimapObstacle[] = [];

  // Materials with realistic roughness/metalness contrast
  const concreteMat = new THREE.MeshStandardMaterial({
    map: tex.concreteMap,
    bumpMap: tex.concreteBump,
    bumpScale: 0.04,
    roughness: 0.88,
    metalness: 0.04,
  });

  const asphaltMat = new THREE.MeshStandardMaterial({
    map: tex.asphaltMap,
    roughness: 0.92,
    metalness: 0.02,
    polygonOffset: true,
    polygonOffsetFactor: -1,
    polygonOffsetUnits: -1,
  });

  const barrierMat = new THREE.MeshStandardMaterial({
    color: 0xc2c5c4,
    bumpMap: tex.concreteBump,
    bumpScale: 0.03,
    roughness: 0.9,
    metalness: 0.05,
  });

  const hazardMat = new THREE.MeshStandardMaterial({
    map: tex.hazardMap,
    roughness: 0.65,
    metalness: 0.12,
    polygonOffset: true,
    polygonOffsetFactor: -1,
    polygonOffsetUnits: -1,
  });

  const steelDarkMat = new THREE.MeshStandardMaterial({
    color: 0x2c343d,
    roughness: 0.42,
    metalness: 0.78,
  });

  const steelMidMat = new THREE.MeshStandardMaterial({
    color: 0x56626e,
    roughness: 0.48,
    metalness: 0.68,
  });

  const deckSteelMat = new THREE.MeshStandardMaterial({
    color: 0x454e56,
    bumpMap: tex.concreteBump,
    bumpScale: 0.025,
    roughness: 0.62,
    metalness: 0.45,
  });

  const crateMat = new THREE.MeshStandardMaterial({
    map: tex.crateMap,
    bumpMap: tex.crateBump,
    bumpScale: 0.05,
    roughness: 0.86,
    metalness: 0.04,
  });

  const containerMaterials: Record<string, THREE.MeshStandardMaterial> = {};
  const containerHex: Record<string, string> = {
    oxide: '#9d3c2f',
    teal: '#26646e',
    ochre: '#b58233',
    navy: '#2f4156',
  };
  for (const key of Object.keys(tex.containerMaps)) {
    containerMaterials[key] = new THREE.MeshStandardMaterial({
      map: tex.containerMaps[key],
      bumpMap: tex.containerBump,
      bumpScale: 0.08,
      roughness: 0.56,
      metalness: 0.36,
    });
  }

  // ---- Ground & Outer Coastal Environment ----
  const mainDeckGeo = new THREE.BoxGeometry(ARENA_HALF * 2 + 12, 2.2, ARENA_HALF * 2 + 14);
  const mainDeck = new THREE.Mesh(mainDeckGeo, concreteMat);
  mainDeck.position.set(0, -1.1, 0);
  mainDeck.receiveShadow = true;
  group.add(mainDeck);
  shootableMeshes.push(mainDeck);

  // Extended pier aprons to keep the playfield anchored in the port
  const pierEast = new THREE.Mesh(new THREE.BoxGeometry(44, 2.0, 120), concreteMat);
  pierEast.position.set(ARENA_HALF + 28, -1.25, -4);
  pierEast.receiveShadow = true;
  group.add(pierEast);

  const pierNorth = new THREE.Mesh(new THREE.BoxGeometry(165, 2.0, 50), concreteMat);
  pierNorth.position.set(0, -1.25, -ARENA_HALF - 31);
  pierNorth.receiveShadow = true;
  group.add(pierNorth);

  // Surrounding harbor water plane
  const waterGeo = new THREE.PlaneGeometry(520, 520, 1, 1);
  const waterMat = new THREE.MeshStandardMaterial({
    color: 0x266580,
    roughness: 0.18,
    metalness: 0.42,
    envMapIntensity: 1.25,
  });
  const waterMesh = new THREE.Mesh(waterGeo, waterMat);
  waterMesh.rotation.x = -Math.PI / 2;
  waterMesh.position.y = -2.05;
  waterMesh.receiveShadow = true;
  group.add(waterMesh);

  // Asphalt service lanes crossing the arena (offset Y >= 0.02 to prevent Z-fighting)
  const laneZ = new THREE.Mesh(new THREE.PlaneGeometry(6.8, ARENA_HALF * 2), asphaltMat);
  laneZ.rotation.x = -Math.PI / 2;
  laneZ.position.set(0, 0.025, 0);
  laneZ.receiveShadow = true;
  group.add(laneZ);

  const laneX = new THREE.Mesh(new THREE.PlaneGeometry(6.4, ARENA_HALF * 2), asphaltMat);
  laneX.rotation.x = -Math.PI / 2;
  laneX.rotation.z = Math.PI / 2;
  laneX.position.set(0, 0.022, 0);
  laneX.receiveShadow = true;
  group.add(laneX);

  // Perimeter yellow dock curb stripes (with invisible containment wall)
  const curbN = new THREE.Mesh(new THREE.BoxGeometry(ARENA_HALF * 2 + 1.4, 0.45, 0.9), hazardMat);
  curbN.position.set(0, 0.225, -ARENA_HALF - 0.35);
  curbN.receiveShadow = true;
  group.add(curbN);

  const curbS = curbN.clone();
  curbS.position.z = ARENA_HALF + 0.35;
  group.add(curbS);

  const curbE = new THREE.Mesh(new THREE.BoxGeometry(0.9, 0.45, ARENA_HALF * 2 + 1.4), hazardMat);
  curbE.position.set(ARENA_HALF + 0.35, 0.225, 0);
  group.add(curbE);

  const curbW = curbE.clone();
  curbW.position.x = -ARENA_HALF - 0.35;
  group.add(curbW);

  // Perimeter chain-link style rail posts & low guardrails
  const postGeo = new THREE.BoxGeometry(0.18, 2.2, 0.18);
  const railGeoH = new THREE.BoxGeometry(ARENA_HALF * 2, 0.1, 0.1);
  const railGeoV = new THREE.BoxGeometry(0.1, 0.1, ARENA_HALF * 2);

  for (const side of [-1, 1]) {
    const zPos = side * (ARENA_HALF + 0.35);
    const railTop = new THREE.Mesh(railGeoH, steelMidMat);
    railTop.position.set(0, 1.35, zPos);
    group.add(railTop);
    const railMid = new THREE.Mesh(railGeoH, steelMidMat);
    railMid.position.set(0, 0.85, zPos);
    group.add(railMid);

    const xPos = side * (ARENA_HALF + 0.35);
    const railTopV = new THREE.Mesh(railGeoV, steelMidMat);
    railTopV.position.set(xPos, 1.35, 0);
    group.add(railTopV);
    const railMidV = new THREE.Mesh(railGeoV, steelMidMat);
    railMidV.position.set(xPos, 0.85, 0);
    group.add(railMidV);

    for (let p = -ARENA_HALF; p <= ARENA_HALF; p += 6.8) {
      const post1 = new THREE.Mesh(postGeo, steelDarkMat);
      post1.position.set(p, 1.1, zPos);
      post1.castShadow = true;
      group.add(post1);

      const post2 = new THREE.Mesh(postGeo, steelDarkMat);
      post2.position.set(xPos, 1.1, p);
      post2.castShadow = true;
      group.add(post2);
    }
  }

  // Helper: Shipping Container (composite multi-part prop!)
  function addContainer(
    cx: number,
    cy: number,
    cz: number,
    w: number,
    h: number,
    d: number,
    livery: 'oxide' | 'teal' | 'ochre' | 'navy',
    addToMinimap = true,
  ) {
    const cGroup = new THREE.Group();
    cGroup.position.set(cx, cy, cz);

    const mat = containerMaterials[livery];
    const body = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), mat);
    body.position.y = h / 2;
    body.castShadow = true;
    body.receiveShadow = true;
    cGroup.add(body);
    shootableMeshes.push(body);

    // Top steel corner castings & side trim rails
    const railThick = 0.22;
    const capTop = new THREE.Mesh(new THREE.BoxGeometry(w + 0.1, railThick, d + 0.1), steelDarkMat);
    capTop.position.y = h - railThick * 0.45;
    capTop.castShadow = true;
    cGroup.add(capTop);

    const capBot = new THREE.Mesh(new THREE.BoxGeometry(w + 0.1, railThick, d + 0.1), steelDarkMat);
    capBot.position.y = railThick * 0.45;
    cGroup.add(capBot);

    // Locking bars on shorter end face
    const alongX = w >= d;
    for (const endSign of [-1, 1]) {
      for (const offset of [-0.55, 0.55]) {
        const bar = new THREE.Mesh(new THREE.CylinderGeometry(0.055, 0.055, h * 0.86, 6), steelMidMat);
        if (alongX) {
          bar.position.set(endSign * (w / 2 + 0.06), h * 0.5, offset);
        } else {
          bar.position.set(offset, h * 0.5, endSign * (d / 2 + 0.06));
        }
        cGroup.add(bar);
      }
    }

    group.add(cGroup);
    colliders.push({
      minX: cx - w / 2,
      maxX: cx + w / 2,
      minY: cy,
      maxY: cy + h,
      minZ: cz - d / 2,
      maxZ: cz + d / 2,
      blocksSight: true,
      isWalkableTop: true,
    });
    if (addToMinimap) {
      minimapObstacles.push({ x: cx, z: cz, w, d, color: containerHex[livery], height: h });
    }
  }

  // Helper: Wooden Cargo Crate
  function addCrate(cx: number, cy: number, cz: number, s: number, rotY = 0) {
    const mesh = new THREE.Mesh(new THREE.BoxGeometry(s, s, s), crateMat);
    mesh.position.set(cx, cy + s / 2, cz);
    mesh.rotation.y = rotY;
    mesh.castShadow = true;
    mesh.receiveShadow = true;
    group.add(mesh);
    shootableMeshes.push(mesh);

    const half = s * 0.5;
    colliders.push({
      minX: cx - half,
      maxX: cx + half,
      minY: cy,
      maxY: cy + s,
      minZ: cz - half,
      maxZ: cz + half,
      blocksSight: s > 1.5,
      isWalkableTop: true,
    });
    minimapObstacles.push({ x: cx, z: cz, w: s, d: s, color: '#9c7548', height: s });
  }

  // Helper: Concrete Jersey Barrier
  function addBarrier(cx: number, cz: number, w: number, d: number, h = 1.25) {
    const bGroup = new THREE.Group();
    bGroup.position.set(cx, 0, cz);

    const base = new THREE.Mesh(new THREE.BoxGeometry(w, h * 0.45, d), barrierMat);
    base.position.y = h * 0.225;
    base.castShadow = true;
    base.receiveShadow = true;
    bGroup.add(base);
    shootableMeshes.push(base);

    const upper = new THREE.Mesh(new THREE.BoxGeometry(w * 0.98, h * 0.55, d * 0.58), barrierMat);
    upper.position.y = h * 0.725;
    upper.castShadow = true;
    upper.receiveShadow = true;
    bGroup.add(upper);
    shootableMeshes.push(upper);

    const stripe = new THREE.Mesh(new THREE.BoxGeometry(w * 0.99, 0.22, d * 0.62), hazardMat);
    stripe.position.y = h * 0.84;
    bGroup.add(stripe);

    group.add(bGroup);
    colliders.push({
      minX: cx - w / 2,
      maxX: cx + w / 2,
      minY: 0,
      maxY: h,
      minZ: cz - d / 2,
      maxZ: cz + d / 2,
      blocksSight: false,
      isWalkableTop: true,
    });
    minimapObstacles.push({ x: cx, z: cz, w, d, color: '#b0b5b8', height: h });
  }

  // ---- Tactical Arena Layout (3-lane symmetric port yard!) ----
  // Outer quadrant container stacks
  addContainer(-20, 0, -20, 9.6, 3.0, 3.2, 'oxide');
  addContainer(-20, 3.0, -20, 9.6, 3.0, 3.2, 'ochre', false);

  addContainer(20, 0, -20, 9.6, 3.0, 3.2, 'teal');
  addContainer(20, 3.0, -20, 9.6, 3.0, 3.2, 'navy', false);

  addContainer(-20, 0, 20, 9.6, 3.0, 3.2, 'navy');
  addContainer(-20, 3.0, 20, 9.6, 3.0, 3.2, 'teal', false);

  addContainer(20, 0, 20, 9.6, 3.0, 3.2, 'ochre');
  addContainer(20, 3.0, 20, 9.6, 3.0, 3.2, 'oxide', false);

  // Inner angled / flank cover containers
  addContainer(-15.5, 0, -4.5, 3.2, 3.0, 9.0, 'teal');
  addContainer(15.5, 0, 4.5, 3.2, 3.0, 9.0, 'oxide');
  addContainer(-15.5, 0, 8.5, 3.0, 3.0, 6.2, 'ochre');
  addContainer(15.5, 0, -8.5, 3.0, 3.0, 6.2, 'navy');

  // North & South spawn choke containers
  addContainer(-7.5, 0, -25.5, 6.8, 3.0, 3.0, 'navy');
  addContainer(7.5, 0, -25.5, 6.8, 3.0, 3.0, 'oxide');
  addContainer(-7.5, 0, 25.5, 6.8, 3.0, 3.0, 'ochre');
  addContainer(7.5, 0, 25.5, 6.8, 3.0, 3.0, 'teal');

  // Side yard extra containers
  addContainer(-27.5, 0, 0, 3.2, 3.0, 9.5, 'oxide');
  addContainer(27.5, 0, 0, 3.2, 3.0, 9.5, 'teal');

  // Central Raised Steel Loading Platform (y = 2.0m) with two walkable ramps!
  const platW = 9.0;
  const platD = 7.4;
  const platH = 2.0;
  const platMesh = new THREE.Mesh(new THREE.BoxGeometry(platW, 0.36, platD), deckSteelMat);
  platMesh.position.set(0, platH - 0.18, 0);
  platMesh.castShadow = true;
  platMesh.receiveShadow = true;
  group.add(platMesh);
  shootableMeshes.push(platMesh);

  // Corner steel support pillars
  const pillarGeo = new THREE.BoxGeometry(0.48, platH, 0.48);
  for (const px of [-platW / 2 + 0.35, platW / 2 - 0.35]) {
    for (const pz of [-platD / 2 + 0.35, platD / 2 - 0.35]) {
      const pil = new THREE.Mesh(pillarGeo, steelDarkMat);
      pil.position.set(px, platH / 2, pz);
      pil.castShadow = true;
      pil.receiveShadow = true;
      group.add(pil);
    }
  }
  // Low tactical railing/cover lip on north & south edges of central deck
  const deckGuardN = new THREE.Mesh(new THREE.BoxGeometry(platW - 0.4, 0.92, 0.24), hazardMat);
  deckGuardN.position.set(0, platH + 0.46, -platD / 2 + 0.15);
  deckGuardN.castShadow = true;
  group.add(deckGuardN);
  shootableMeshes.push(deckGuardN);

  const deckGuardS = deckGuardN.clone();
  deckGuardS.position.z = platD / 2 - 0.15;
  group.add(deckGuardS);
  shootableMeshes.push(deckGuardS);

  // Central deck top collider (walkable slab) & solid edge lips
  colliders.push({
    minX: -platW / 2,
    maxX: platW / 2,
    minY: platH - 0.36,
    maxY: platH,
    minZ: -platD / 2,
    maxZ: platD / 2,
    blocksSight: false,
    isWalkableTop: true,
  });
  minimapObstacles.push({ x: 0, z: 0, w: platW, d: platD, color: '#6b7785', height: platH });

  // Ramps leading up from West (-X) and East (+X) sides
  const rampLen = 5.4;
  const rampGeo = new THREE.BoxGeometry(rampLen, 0.22, 3.6);
  const rampSlope = Math.atan2(platH, rampLen);

  const rampW = new THREE.Mesh(rampGeo, deckSteelMat);
  rampW.position.set(-platW / 2 - rampLen / 2 + 0.12, platH / 2 - 0.06, 0);
  rampW.rotation.z = rampSlope;
  rampW.receiveShadow = true;
  rampW.castShadow = true;
  group.add(rampW);
  ramps.push({
    minX: -platW / 2 - rampLen,
    maxX: -platW / 2 + 0.1,
    minZ: -1.9,
    maxZ: 1.9,
    axis: 'x',
    startH: 0,
    endH: platH,
  });

  const rampE = new THREE.Mesh(rampGeo, deckSteelMat);
  rampE.position.set(platW / 2 + rampLen / 2 - 0.12, platH / 2 - 0.06, 0);
  rampE.rotation.z = -rampSlope;
  rampE.receiveShadow = true;
  rampE.castShadow = true;
  group.add(rampE);
  ramps.push({
    minX: platW / 2 - 0.1,
    maxX: platW / 2 + rampLen,
    minZ: -1.9,
    maxZ: 1.9,
    axis: 'x',
    startH: platH,
    endH: 0,
  });

  // Low cover jersey barriers across key sightlines
  addBarrier(0, -13.5, 5.2, 0.9);
  addBarrier(0, 13.5, 5.2, 0.9);
  addBarrier(-9.2, -11.5, 0.9, 4.0);
  addBarrier(9.2, 11.5, 0.9, 4.0);
  addBarrier(-9.2, 11.5, 4.2, 0.9);
  addBarrier(9.2, -11.5, 4.2, 0.9);
  addBarrier(-22.5, -9.5, 3.6, 0.9);
  addBarrier(22.5, 9.5, 3.6, 0.9);

  // Stacked timber supply crates
  addCrate(-7.5, 0, -17.5, 1.5);
  addCrate(-5.9, 0, -17.5, 1.5);
  addCrate(-6.7, 1.5, -17.5, 1.35);

  addCrate(7.5, 0, 17.5, 1.5);
  addCrate(5.9, 0, 17.5, 1.5);
  addCrate(6.7, 1.5, 17.5, 1.35);

  addCrate(-22.5, 0, 11.0, 1.65);
  addCrate(22.5, 0, -11.0, 1.65);
  addCrate(0, platH, 0, 1.25, 0.12);

  // ---- Port Floodlight Masts (tall landmarks with warm lamps) ----
  const poleGeo = new THREE.CylinderGeometry(0.16, 0.28, 12.5, 8);
  const headGeo = new THREE.BoxGeometry(2.6, 0.65, 0.7);
  const lampGlowMat = new THREE.MeshStandardMaterial({
    color: 0xfff3d1,
    emissive: 0xffd28a,
    emissiveIntensity: 1.5,
    roughness: 0.2,
  });
  const polePositions: [number, number][] = [
    [-31, -31],
    [31, -31],
    [-31, 31],
    [31, 31],
  ];
  for (const [px, pz] of polePositions) {
    const mast = new THREE.Group();
    mast.position.set(px, 0, pz);
    const pole = new THREE.Mesh(poleGeo, steelDarkMat);
    pole.position.y = 6.25;
    pole.castShadow = true;
    mast.add(pole);

    const head = new THREE.Mesh(headGeo, steelMidMat);
    head.position.y = 12.4;
    head.lookAt(0, 0, 0);
    mast.add(head);

    const bulb = new THREE.Mesh(new THREE.BoxGeometry(2.2, 0.36, 0.18), lampGlowMat);
    bulb.position.set(0, 0, 0.32);
    head.add(bulb);
    group.add(mast);
  }

  // ---- Background Harbor Gantry Cranes (iconic outdoor silhouette!) ----
  function addGantryCrane(cx: number, cz: number, rotY: number) {
    const g = new THREE.Group();
    g.position.set(cx, -0.4, cz);
    g.rotation.y = rotY;
    const craneMat = new THREE.MeshStandardMaterial({
      color: 0xb94a2d,
      roughness: 0.55,
      metalness: 0.55,
    });
    const legGeo = new THREE.BoxGeometry(1.8, 30, 1.8);
    for (const lx of [-8, 8]) {
      for (const lz of [-5, 5]) {
        const leg = new THREE.Mesh(legGeo, craneMat);
        leg.position.set(lx, 15, lz);
        g.add(leg);
      }
    }
    const cross = new THREE.Mesh(new THREE.BoxGeometry(18, 2.2, 12), craneMat);
    cross.position.set(0, 16, 0);
    g.add(cross);
    const boom = new THREE.Mesh(new THREE.BoxGeometry(48, 2.4, 3.2), craneMat);
    boom.position.set(8, 29, 0);
    g.add(boom);
    const mastTop = new THREE.Mesh(new THREE.BoxGeometry(2.2, 14, 2.2), steelMidMat);
    mastTop.position.set(0, 36, 0);
    g.add(mastTop);
    group.add(g);
  }
  addGantryCrane(58, -22, Math.PI * 0.5);
  addGantryCrane(58, 18, Math.PI * 0.5);
  addGantryCrane(-56, -54, 0.15);

  // Distant industrial port warehouses north of pier
  const whMat = new THREE.MeshStandardMaterial({ color: 0x67727c, roughness: 0.82, metalness: 0.18 });
  const whRoofMat = new THREE.MeshStandardMaterial({ color: 0x3b4854, roughness: 0.65, metalness: 0.45 });
  for (let i = -1; i <= 1; i++) {
    const wx = i * 44;
    const wh = new THREE.Mesh(new THREE.BoxGeometry(34, 14, 22), whMat);
    wh.position.set(wx, 6.5, -62);
    group.add(wh);
    const roof = new THREE.Mesh(new THREE.BoxGeometry(35.2, 1.4, 23.2), whRoofMat);
    roof.position.set(wx, 14, -62);
    group.add(roof);
  }

  // Coastal breakwater rocks around outer sea (InstancedMesh with scale + tint jitter!)
  const rockGeo = new THREE.DodecahedronGeometry(3.2, 1);
  const rockMat = new THREE.MeshStandardMaterial({ color: 0x8b8a82, roughness: 0.94, metalness: 0.04 });
  const rockCount = 46;
  const rockInst = new THREE.InstancedMesh(rockGeo, rockMat, rockCount);
  const dummy = new THREE.Object3D();
  const rockCol = new THREE.Color();
  for (let i = 0; i < rockCount; i++) {
    const angle = (i / rockCount) * Math.PI * 1.45 - Math.PI * 0.18;
    const dist = 76 + ((i * 37) % 24);
    const sx = 0.85 + ((i * 13) % 10) * 0.09;
    const sy = 0.55 + ((i * 7) % 8) * 0.09;
    const sz = 0.85 + ((i * 17) % 10) * 0.08;
    dummy.position.set(Math.cos(angle) * dist, -1.35 + sy * 1.2, Math.sin(angle) * dist + 14);
    dummy.rotation.set(i * 0.7, i * 1.3, i * 0.4);
    dummy.scale.set(sx, sy, sz);
    dummy.updateMatrix();
    rockInst.setMatrixAt(i, dummy.matrix);
    const shade = 0.82 + ((i * 19) % 10) * 0.036;
    rockCol.setRGB(shade * 0.62, shade * 0.61, shade * 0.58);
    rockInst.setColorAt(i, rockCol);
  }
  rockInst.computeBoundingSphere();
  group.add(rockInst);

  // Outer perimeter invisible barrier colliders for clean player clamping
  const wallH = 6;
  colliders.push(
    { minX: -ARENA_HALF - 1.2, maxX: ARENA_HALF + 1.2, minY: 0, maxY: wallH, minZ: -ARENA_HALF - 1.2, maxZ: -ARENA_HALF, blocksSight: false },
    { minX: -ARENA_HALF - 1.2, maxX: ARENA_HALF + 1.2, minY: 0, maxY: wallH, minZ: ARENA_HALF, maxZ: ARENA_HALF + 1.2, blocksSight: false },
    { minX: -ARENA_HALF - 1.2, maxX: -ARENA_HALF, minY: 0, maxY: wallH, minZ: -ARENA_HALF - 1.2, maxZ: ARENA_HALF + 1.2, blocksSight: false },
    { minX: ARENA_HALF, maxX: ARENA_HALF + 1.2, minY: 0, maxY: wallH, minZ: -ARENA_HALF - 1.2, maxZ: ARENA_HALF + 1.2, blocksSight: false },
  );

  // Spawn points & tactical bot patrol waypoints
  const playerSpawn = new THREE.Vector3(0, 0, 29.5);
  const spawnPoints = [
    new THREE.Vector3(-28, 0, -28),
    new THREE.Vector3(0, 0, -30),
    new THREE.Vector3(28, 0, -28),
    new THREE.Vector3(-28, 0, -14),
    new THREE.Vector3(28, 0, -14),
    new THREE.Vector3(-22, 0, 28),
    new THREE.Vector3(22, 0, 28),
  ];

  const waypoints = [
    new THREE.Vector3(0, 0, -19),
    new THREE.Vector3(-11, 0, -20),
    new THREE.Vector3(11, 0, -20),
    new THREE.Vector3(-21, 0, -13),
    new THREE.Vector3(21, 0, -13),
    new THREE.Vector3(-9.5, 0, 0),
    new THREE.Vector3(9.5, 0, 0),
    new THREE.Vector3(0, 2.0, 0),
    new THREE.Vector3(-21, 0, 14),
    new THREE.Vector3(21, 0, 14),
    new THREE.Vector3(-11, 0, 20),
    new THREE.Vector3(11, 0, 20),
    new THREE.Vector3(0, 0, 19),
  ];

  function groundHeightAt(x: number, z: number, currentY = 0.5): number {
    let h = 0;

    // Smooth walkable ramps
    for (let i = 0; i < ramps.length; i++) {
      const r = ramps[i];
      if (x >= r.minX && x <= r.maxX && z >= r.minZ && z <= r.maxZ) {
        const t =
          r.axis === 'x'
            ? THREE.MathUtils.clamp((x - r.minX) / (r.maxX - r.minX), 0, 1)
            : THREE.MathUtils.clamp((z - r.minZ) / (r.maxZ - r.minZ), 0, 1);
        const rh = THREE.MathUtils.lerp(r.startH, r.endH, t);
        if (rh > h && rh <= currentY + 0.85) h = rh;
      }
    }

    // Walkable flat tops (platform, crates, barriers)
    for (let i = 0; i < colliders.length; i++) {
      const c = colliders[i];
      if (!c.isWalkableTop) continue;
      if (x >= c.minX - 0.15 && x <= c.maxX + 0.15 && z >= c.minZ - 0.15 && z <= c.maxZ + 0.15) {
        if (c.maxY > h && c.maxY <= currentY + 0.65) {
          h = c.maxY;
        }
      }
    }

    return h;
  }

  // Fast slab ray-AABB intersection (returns nearest hit distance or maxDist)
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
    halfSize: ARENA_HALF,
    colliders,
    ramps,
    shootableMeshes,
    minimapObstacles,
    spawnPoints,
    playerSpawn,
    waypoints,
    group,
    groundHeightAt,
    raycastAABB,
    waterMesh,
  };
}

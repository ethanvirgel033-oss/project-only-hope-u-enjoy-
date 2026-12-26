import * as THREE from 'three';

function createCanvas(w: number, h: number): [HTMLCanvasElement, CanvasRenderingContext2D] {
  const canvas = document.createElement('canvas');
  canvas.width = w;
  canvas.height = h;
  const ctx = canvas.getContext('2d')!;
  return [canvas, ctx];
}

function finalizeTexture(
  canvas: HTMLCanvasElement,
  maxAnisotropy: number,
  isColor: boolean,
  repeatX = 1,
  repeatY = 1,
): THREE.CanvasTexture {
  const tex = new THREE.CanvasTexture(canvas);
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(repeatX, repeatY);
  tex.colorSpace = isColor ? THREE.SRGBColorSpace : THREE.NoColorSpace;
  tex.anisotropy = Math.min(8, maxAnisotropy);
  tex.needsUpdate = true;
  return tex;
}

// Deterministic pseudo-random helper
function hash2(n: number): number {
  const x = Math.sin(n * 127.1 + 311.7) * 43758.5453123;
  return x - Math.floor(x);
}

export interface ProceduralTextureSet {
  concreteMap: THREE.CanvasTexture;
  concreteBump: THREE.CanvasTexture;
  asphaltMap: THREE.CanvasTexture;
  hazardMap: THREE.CanvasTexture;
  crateMap: THREE.CanvasTexture;
  crateBump: THREE.CanvasTexture;
  containerBump: THREE.CanvasTexture;
  containerMaps: Record<string, THREE.CanvasTexture>;
  skyTexture: THREE.CanvasTexture;
  dispose: () => void;
}

function makeContainerTexture(
  baseHex: string,
  stripeHex: string,
  label: string,
  maxAniso: number,
): THREE.CanvasTexture {
  const [canvas, ctx] = createCanvas(512, 256);
  ctx.fillStyle = baseHex;
  ctx.fillRect(0, 0, 512, 256);

  // Subtle vertical corrugation shading
  const ribs = 24;
  const ribW = 512 / ribs;
  for (let i = 0; i < ribs; i++) {
    const x = i * ribW;
    ctx.fillStyle = 'rgba(255,255,255,0.08)';
    ctx.fillRect(x + 2, 16, ribW * 0.34, 224);
    ctx.fillStyle = 'rgba(0,0,0,0.16)';
    ctx.fillRect(x + ribW * 0.62, 16, ribW * 0.34, 224);
  }

  // Top & bottom frame rails
  ctx.fillStyle = 'rgba(0,0,0,0.28)';
  ctx.fillRect(0, 0, 512, 18);
  ctx.fillRect(0, 238, 512, 18);

  // Painted structural corner plates
  ctx.fillStyle = '#252a30';
  ctx.fillRect(0, 0, 22, 24);
  ctx.fillRect(490, 0, 22, 24);
  ctx.fillRect(0, 232, 22, 24);
  ctx.fillRect(490, 232, 22, 24);

  // Subtle weathered grime near bottom
  const grad = ctx.createLinearGradient(0, 175, 0, 256);
  grad.addColorStop(0, 'rgba(38,28,22,0)');
  grad.addColorStop(1, 'rgba(38,28,22,0.34)');
  ctx.fillStyle = grad;
  ctx.fillRect(0, 175, 512, 81);

  // Salt specks / scratches
  for (let i = 0; i < 180; i++) {
    const rx = hash2(i * 3.1) * 512;
    const ry = hash2(i * 7.7) * 256;
    const rw = 2 + hash2(i * 2.3) * 14;
    ctx.fillStyle = i % 2 === 0 ? 'rgba(255,248,235,0.06)' : 'rgba(20,16,14,0.09)';
    ctx.fillRect(rx, ry, rw, 1.5);
  }

  // Accent band & shipping stencil
  ctx.fillStyle = stripeHex;
  ctx.fillRect(36, 46, 152, 8);
  ctx.fillStyle = 'rgba(244,246,248,0.88)';
  ctx.font = '700 42px "Barlow Condensed", sans-serif';
  ctx.fillText(label, 38, 96);
  ctx.font = '600 14px "JetBrains Mono", monospace';
  ctx.fillStyle = 'rgba(244,246,248,0.68)';
  ctx.fillText('SP-40HC · MAX 32,500 KG', 40, 118);

  // Right-side warning placard
  ctx.fillStyle = 'rgba(245,158,11,0.86)';
  ctx.fillRect(436, 48, 36, 22);
  ctx.fillStyle = '#181d23';
  ctx.fillRect(442, 54, 24, 4);
  ctx.fillRect(442, 61, 16, 4);

  return finalizeTexture(canvas, maxAniso, true, 1, 1);
}

export function createProceduralTextures(maxAniso: number): ProceduralTextureSet {
  // 1. Concrete tarmac (warm coastal concrete with joints & grit)
  const [cCanvas, cCtx] = createCanvas(512, 512);
  cCtx.fillStyle = '#9aa0a3';
  cCtx.fillRect(0, 0, 512, 512);

  for (let i = 0; i < 4200; i++) {
    const x = hash2(i * 1.13) * 512;
    const y = hash2(i * 2.71) * 512;
    const s = 1 + hash2(i * 4.3) * 3.5;
    const v = 135 + Math.floor(hash2(i * 5.9) * 44);
    cCtx.fillStyle = `rgba(${v},${v + 1},${v - 2},0.22)`;
    cCtx.fillRect(x, y, s, s);
  }
  // Slab expansion joints
  cCtx.strokeStyle = 'rgba(60,64,68,0.45)';
  cCtx.lineWidth = 3;
  for (let p = 0; p <= 512; p += 128) {
    cCtx.beginPath();
    cCtx.moveTo(p, 0);
    cCtx.lineTo(p, 512);
    cCtx.stroke();
    cCtx.beginPath();
    cCtx.moveTo(0, p);
    cCtx.lineTo(512, p);
    cCtx.stroke();
  }
  // Subtle sunlit patches & tire dust
  for (let i = 0; i < 12; i++) {
    const x = hash2(i * 13.7) * 512;
    const y = hash2(i * 21.3) * 512;
    const r = 30 + hash2(i * 9.1) * 70;
    const g = cCtx.createRadialGradient(x, y, 4, x, y, r);
    g.addColorStop(0, i % 2 === 0 ? 'rgba(72,70,66,0.12)' : 'rgba(210,204,192,0.1)');
    g.addColorStop(1, 'rgba(0,0,0,0)');
    cCtx.fillStyle = g;
    cCtx.fillRect(x - r, y - r, r * 2, r * 2);
  }
  const concreteMap = finalizeTexture(cCanvas, maxAniso, true, 12, 12);

  // Concrete bump map
  const [cbCanvas, cbCtx] = createCanvas(256, 256);
  cbCtx.fillStyle = '#808080';
  cbCtx.fillRect(0, 0, 256, 256);
  for (let i = 0; i < 2400; i++) {
    const v = 100 + Math.floor(hash2(i * 8.1) * 60);
    cbCtx.fillStyle = `rgb(${v},${v},${v})`;
    cbCtx.fillRect(hash2(i * 1.9) * 256, hash2(i * 3.7) * 256, 2, 2);
  }
  cbCtx.strokeStyle = '#383838';
  cbCtx.lineWidth = 2;
  for (let p = 0; p <= 256; p += 64) {
    cbCtx.beginPath();
    cbCtx.moveTo(p, 0);
    cbCtx.lineTo(p, 256);
    cbCtx.stroke();
    cbCtx.beginPath();
    cbCtx.moveTo(0, p);
    cbCtx.lineTo(256, p);
    cbCtx.stroke();
  }
  const concreteBump = finalizeTexture(cbCanvas, maxAniso, false, 12, 12);

  // 2. Darker dock asphalt lane texture
  const [aCanvas, aCtx] = createCanvas(256, 256);
  aCtx.fillStyle = '#4c5258';
  aCtx.fillRect(0, 0, 256, 256);
  for (let i = 0; i < 3000; i++) {
    const v = 64 + Math.floor(hash2(i * 6.3) * 32);
    aCtx.fillStyle = `rgba(${v},${v + 2},${v + 4},0.3)`;
    aCtx.fillRect(hash2(i * 2.1) * 256, hash2(i * 4.9) * 256, 2, 2);
  }
  aCtx.fillStyle = 'rgba(242,190,66,0.52)';
  aCtx.fillRect(120, 0, 16, 86);
  aCtx.fillRect(120, 134, 16, 86);
  const asphaltMap = finalizeTexture(aCanvas, maxAniso, true, 1, 8);

  // 3. Caution / hazard stripe texture
  const [hCanvas, hCtx] = createCanvas(256, 64);
  hCtx.fillStyle = '#d99524';
  hCtx.fillRect(0, 0, 256, 64);
  hCtx.fillStyle = '#1f252b';
  for (let x = -64; x < 320; x += 36) {
    hCtx.beginPath();
    hCtx.moveTo(x, 64);
    hCtx.lineTo(x + 20, 64);
    hCtx.lineTo(x + 48, 0);
    hCtx.lineTo(x + 28, 0);
    hCtx.closePath();
    hCtx.fill();
  }
  const hazardMap = finalizeTexture(hCanvas, maxAniso, true, 3, 1);

  // 4. Timber cargo crate texture
  const [wCanvas, wCtx] = createCanvas(256, 256);
  wCtx.fillStyle = '#a67b4d';
  wCtx.fillRect(0, 0, 256, 256);
  for (let y = 0; y < 256; y += 32) {
    wCtx.fillStyle = y % 64 === 0 ? 'rgba(255,235,200,0.08)' : 'rgba(60,38,16,0.12)';
    wCtx.fillRect(0, y, 256, 30);
    wCtx.fillStyle = 'rgba(48,30,14,0.45)';
    wCtx.fillRect(0, y + 30, 256, 2);
  }
  // Frame & cross brace
  wCtx.strokeStyle = '#73502f';
  wCtx.lineWidth = 20;
  wCtx.strokeRect(10, 10, 236, 236);
  wCtx.beginPath();
  wCtx.moveTo(16, 16);
  wCtx.lineTo(240, 240);
  wCtx.stroke();
  wCtx.strokeStyle = 'rgba(40,26,12,0.55)';
  wCtx.lineWidth = 3;
  wCtx.strokeRect(20, 20, 216, 216);
  const crateMap = finalizeTexture(wCanvas, maxAniso, true, 1, 1);

  const [wbCanvas, wbCtx] = createCanvas(128, 128);
  wbCtx.fillStyle = '#808080';
  wbCtx.fillRect(0, 0, 128, 128);
  for (let y = 0; y < 128; y += 16) {
    wbCtx.fillStyle = '#555555';
    wbCtx.fillRect(0, y + 15, 128, 1);
  }
  wbCtx.strokeStyle = '#b0b0b0';
  wbCtx.lineWidth = 10;
  wbCtx.strokeRect(5, 5, 118, 118);
  const crateBump = finalizeTexture(wbCanvas, maxAniso, false, 1, 1);

  // 5. Corrugated container bump map
  const [cbmCanvas, cbmCtx] = createCanvas(256, 128);
  cbmCtx.fillStyle = '#808080';
  cbmCtx.fillRect(0, 0, 256, 128);
  const rCount = 24;
  const rWidth = 256 / rCount;
  for (let i = 0; i < rCount; i++) {
    cbmCtx.fillStyle = '#d4d4d4';
    cbmCtx.fillRect(i * rWidth + 1, 8, rWidth * 0.44, 112);
    cbmCtx.fillStyle = '#404040';
    cbmCtx.fillRect(i * rWidth + rWidth * 0.56, 8, rWidth * 0.4, 112);
  }
  const containerBump = finalizeTexture(cbmCanvas, maxAniso, false, 1, 1);

  // 6. Distinct shipping container liveries
  const containerMaps: Record<string, THREE.CanvasTexture> = {
    oxide: makeContainerTexture('#9d3c2f', '#f59e0b', 'PACIFIC 04', maxAniso),
    teal: makeContainerTexture('#26646e', '#e6e8ea', 'MAERSKLINE', maxAniso),
    ochre: makeContainerTexture('#b58233', '#232a32', 'CARGO 19', maxAniso),
    navy: makeContainerTexture('#2f4156', '#38bdf8', 'STRIKEPORT', maxAniso),
  };

  // 7. Warm coastal afternoon sky equirectangular canvas
  const [sCanvas, sCtx] = createCanvas(512, 256);
  const skyGrad = sCtx.createLinearGradient(0, 0, 0, 256);
  skyGrad.addColorStop(0.0, '#2e6392');
  skyGrad.addColorStop(0.32, '#5c93bf');
  skyGrad.addColorStop(0.49, '#c8d9e4');
  skyGrad.addColorStop(0.54, '#eadbc2');
  skyGrad.addColorStop(0.60, '#96a8b4');
  skyGrad.addColorStop(1.0, '#5a6e7c');
  sCtx.fillStyle = skyGrad;
  sCtx.fillRect(0, 0, 512, 256);

  // Soft sunlit coastal haze glow
  const sunGlow = sCtx.createRadialGradient(360, 108, 4, 360, 108, 92);
  sunGlow.addColorStop(0, 'rgba(255,244,214,0.92)');
  sunGlow.addColorStop(0.2, 'rgba(255,222,166,0.48)');
  sunGlow.addColorStop(1, 'rgba(255,222,166,0)');
  sCtx.fillStyle = sunGlow;
  sCtx.fillRect(0, 0, 512, 256);

  // Thin coastal wispy clouds
  for (let i = 0; i < 18; i++) {
    const cx = hash2(i * 19.3) * 512;
    const cy = 46 + hash2(i * 7.1) * 58;
    const cw = 36 + hash2(i * 5.2) * 84;
    const ch = 4 + hash2(i * 3.9) * 8;
    const cg = sCtx.createRadialGradient(cx, cy, 2, cx, cy, cw * 0.5);
    cg.addColorStop(0, 'rgba(255,250,242,0.28)');
    cg.addColorStop(1, 'rgba(255,250,242,0)');
    sCtx.fillStyle = cg;
    sCtx.fillRect(cx - cw, cy - ch * 2, cw * 2, ch * 4);
  }
  const skyTexture = new THREE.CanvasTexture(sCanvas);
  skyTexture.colorSpace = THREE.SRGBColorSpace;
  skyTexture.mapping = THREE.EquirectangularReflectionMapping;
  skyTexture.needsUpdate = true;

  return {
    concreteMap,
    concreteBump,
    asphaltMap,
    hazardMap,
    crateMap,
    crateBump,
    containerBump,
    containerMaps,
    skyTexture,
    dispose: () => {
      concreteMap.dispose();
      concreteBump.dispose();
      asphaltMap.dispose();
      hazardMap.dispose();
      crateMap.dispose();
      crateBump.dispose();
      containerBump.dispose();
      Object.values(containerMaps).forEach((t) => t.dispose());
      skyTexture.dispose();
    },
  };
}

export interface GunTextureSet {
  gunMetalMap: THREE.CanvasTexture;
  gunMetalBump: THREE.CanvasTexture;
  gunMetalRough: THREE.CanvasTexture;
  darkSteelMap: THREE.CanvasTexture;
  darkSteelBump: THREE.CanvasTexture;
  polymerMap: THREE.CanvasTexture;
  polymerBump: THREE.CanvasTexture;
  tanPolymerMap: THREE.CanvasTexture;
  woodMap: THREE.CanvasTexture;
  woodBump: THREE.CanvasTexture;
  brightSteelMap: THREE.CanvasTexture;
  railBump: THREE.CanvasTexture;
  armorPlateMap: THREE.CanvasTexture;
  armorPlateBump: THREE.CanvasTexture;
  karambitBladeMap: THREE.CanvasTexture;
  dispose: () => void;
}

export function createGunTextures(maxAniso: number): GunTextureSet {
  // 1. Parkerized / Anodized CNC Gunmetal (albedo, bump, roughness)
  const [gmC, gmX] = createCanvas(512, 512);
  gmX.fillStyle = '#333941';
  gmX.fillRect(0, 0, 512, 512);
  // Subtle directional brushed CNC micro-grain
  for (let i = 0; i < 1600; i++) {
    const y = hash2(i * 1.7) * 512;
    const x = hash2(i * 3.9) * 512;
    const len = 18 + hash2(i * 6.1) * 90;
    const b = i % 3 === 0 ? 78 : 34;
    gmX.fillStyle = `rgba(${b},${b + 4},${b + 9},${0.06 + hash2(i * 2.3) * 0.08})`;
    gmX.fillRect(x, y, len, 1);
  }
  // Faint oil patina patches
  for (let i = 0; i < 18; i++) {
    const x = hash2(i * 11.3) * 512;
    const y = hash2(i * 17.1) * 512;
    const r = 34 + hash2(i * 4.7) * 76;
    const g = gmX.createRadialGradient(x, y, 4, x, y, r);
    g.addColorStop(0, i % 2 === 0 ? 'rgba(90,102,118,0.12)' : 'rgba(18,22,26,0.18)');
    g.addColorStop(1, 'rgba(0,0,0,0)');
    gmX.fillStyle = g;
    gmX.fillRect(x - r, y - r, r * 2, r * 2);
  }
  // Fine receiver machining seams & rivets
  gmX.strokeStyle = 'rgba(14,17,21,0.58)';
  gmX.lineWidth = 2;
  gmX.strokeRect(24, 24, 464, 464);
  gmX.beginPath();
  gmX.moveTo(24, 256);
  gmX.lineTo(488, 256);
  gmX.stroke();
  // Subtle edge wear silvering near seams
  gmX.strokeStyle = 'rgba(165,175,186,0.15)';
  gmX.lineWidth = 1;
  gmX.strokeRect(26, 26, 460, 460);
  // Machined hex pins / rivets
  for (const [rx, ry] of [
    [48, 48],
    [464, 48],
    [48, 232],
    [464, 232],
    [48, 280],
    [464, 280],
    [48, 464],
    [464, 464],
  ]) {
    gmX.fillStyle = '#181c21';
    gmX.beginPath();
    gmX.arc(rx, ry, 7, 0, Math.PI * 2);
    gmX.fill();
    gmX.fillStyle = '#687380';
    gmX.beginPath();
    gmX.arc(rx - 1, ry - 1, 3.5, 0, Math.PI * 2);
    gmX.fill();
  }
  // Tiny micro-scratches for lived-in military realism
  for (let i = 0; i < 95; i++) {
    const x = hash2(i * 5.3) * 512;
    const y = hash2(i * 8.9) * 512;
    const dx = (hash2(i * 2.1) - 0.5) * 28;
    const dy = (hash2(i * 9.7) - 0.5) * 6;
    gmX.strokeStyle = 'rgba(182,192,202,0.13)';
    gmX.lineWidth = 0.8;
    gmX.beginPath();
    gmX.moveTo(x, y);
    gmX.lineTo(x + dx, y + dy);
    gmX.stroke();
  }
  // Subtle milled fire-selector dots (SAFE / SEMI / AUTO) like CODM rifles
  gmX.fillStyle = 'rgba(232,238,244,0.68)';
  gmX.font = '700 10px "JetBrains Mono", monospace';
  gmX.fillText('SAFE', 68, 224);
  gmX.fillText('SEMI', 112, 224);
  gmX.fillStyle = 'rgba(239,68,68,0.78)';
  gmX.fillText('AUTO', 158, 224);
  const gunMetalMap = finalizeTexture(gmC, maxAniso, true, 1, 1);

  const [gmbC, gmbX] = createCanvas(256, 256);
  gmbX.fillStyle = '#808080';
  gmbX.fillRect(0, 0, 256, 256);
  for (let i = 0; i < 2200; i++) {
    const v = 112 + Math.floor(hash2(i * 3.1) * 34);
    gmbX.fillStyle = `rgb(${v},${v},${v})`;
    gmbX.fillRect(hash2(i * 7.3) * 256, hash2(i * 1.9) * 256, 6, 1);
  }
  gmbX.strokeStyle = '#383838';
  gmbX.lineWidth = 1.5;
  gmbX.strokeRect(12, 12, 232, 232);
  gmbX.beginPath();
  gmbX.moveTo(12, 128);
  gmbX.lineTo(244, 128);
  gmbX.stroke();
  const gunMetalBump = finalizeTexture(gmbC, maxAniso, false, 1, 1);

  const [gmrC, gmrX] = createCanvas(256, 256);
  gmrX.fillStyle = '#686868';
  gmrX.fillRect(0, 0, 256, 256);
  for (let i = 0; i < 900; i++) {
    const v = 64 + Math.floor(hash2(i * 4.9) * 70);
    gmrX.fillStyle = `rgba(${v},${v},${v},0.35)`;
    gmrX.fillRect(hash2(i * 2.7) * 256, hash2(i * 6.5) * 256, 14, 3);
  }
  gmrX.strokeStyle = '#363636';
  gmrX.lineWidth = 2;
  gmrX.strokeRect(12, 12, 232, 232);
  const gunMetalRough = finalizeTexture(gmrC, maxAniso, false, 1, 1);

  // 2. Matte Forged Dark Steel (barrels, receivers, dust covers, suppressors)
  const [dsC, dsX] = createCanvas(256, 256);
  dsX.fillStyle = '#1f2328';
  dsX.fillRect(0, 0, 256, 256);
  for (let i = 0; i < 3200; i++) {
    const v = 24 + Math.floor(hash2(i * 2.3) * 28);
    dsX.fillStyle = `rgba(${v},${v + 2},${v + 4},0.42)`;
    dsX.fillRect(hash2(i * 4.1) * 256, hash2(i * 8.3) * 256, 2, 2);
  }
  for (let i = 0; i < 55; i++) {
    dsX.strokeStyle = 'rgba(130,140,152,0.12)';
    dsX.lineWidth = 1;
    const x = hash2(i * 5.7) * 256;
    const y = hash2(i * 9.1) * 256;
    dsX.beginPath();
    dsX.moveTo(x, y);
    dsX.lineTo(x + 14 + hash2(i * 1.3) * 18, y);
    dsX.stroke();
  }
  const darkSteelMap = finalizeTexture(dsC, maxAniso, true, 1, 1);

  const [dsbC, dsbX] = createCanvas(256, 256);
  dsbX.fillStyle = '#808080';
  dsbX.fillRect(0, 0, 256, 256);
  for (let i = 0; i < 3400; i++) {
    const v = 98 + Math.floor(hash2(i * 6.9) * 62);
    dsbX.fillStyle = `rgb(${v},${v},${v})`;
    dsbX.fillRect(hash2(i * 3.3) * 256, hash2(i * 5.1) * 256, 2, 2);
  }
  const darkSteelBump = finalizeTexture(dsbC, maxAniso, false, 1, 1);

  // 3. Stippled Tactical Polymer (stocks, grips, magazines)
  const [plC, plX] = createCanvas(256, 256);
  plX.fillStyle = '#202429';
  plX.fillRect(0, 0, 256, 256);
  const step = 8;
  for (let y = 0; y < 256; y += step) {
    for (let x = 0; x < 256; x += step) {
      const off = (y / step) % 2 === 0 ? 0 : step * 0.5;
      plX.fillStyle = 'rgba(255,255,255,0.045)';
      plX.fillRect((x + off) % 256, y, 3, 3);
      plX.fillStyle = 'rgba(0,0,0,0.28)';
      plX.fillRect((x + off + 3) % 256, y + 3, 3, 3);
    }
  }
  // Subtle fiber noise
  for (let i = 0; i < 1200; i++) {
    const v = 26 + Math.floor(hash2(i * 9.3) * 26);
    plX.fillStyle = `rgba(${v},${v},${v + 2},0.3)`;
    plX.fillRect(hash2(i * 1.1) * 256, hash2(i * 2.9) * 256, 2, 2);
  }
  const polymerMap = finalizeTexture(plC, maxAniso, true, 2, 2);

  const [plbC, plbX] = createCanvas(256, 256);
  plbX.fillStyle = '#6e6e6e';
  plbX.fillRect(0, 0, 256, 256);
  for (let y = 0; y < 256; y += step) {
    for (let x = 0; x < 256; x += step) {
      const off = (y / step) % 2 === 0 ? 0 : step * 0.5;
      plbX.fillStyle = '#c8c8c8';
      plbX.fillRect((x + off) % 256, y, 3.5, 3.5);
      plbX.fillStyle = '#3c3c3c';
      plbX.fillRect((x + off + 3) % 256, y + 3, 3, 3);
    }
  }
  const polymerBump = finalizeTexture(plbC, maxAniso, false, 2, 2);

  // 4. Flat Dark Earth (FDE) tactical polymer finish
  const [tanC, tanX] = createCanvas(256, 256);
  tanX.fillStyle = '#8b775b';
  tanX.fillRect(0, 0, 256, 256);
  for (let y = 0; y < 256; y += step) {
    for (let x = 0; x < 256; x += step) {
      const off = (y / step) % 2 === 0 ? 0 : step * 0.5;
      tanX.fillStyle = 'rgba(255,244,224,0.06)';
      tanX.fillRect((x + off) % 256, y, 3, 3);
      tanX.fillStyle = 'rgba(42,32,20,0.16)';
      tanX.fillRect((x + off + 3) % 256, y + 3, 3, 3);
    }
  }
  for (let i = 0; i < 60; i++) {
    tanX.fillStyle = 'rgba(54,42,28,0.09)';
    tanX.fillRect(hash2(i * 3.7) * 256, hash2(i * 7.3) * 256, 18, 4);
  }
  const tanPolymerMap = finalizeTexture(tanC, maxAniso, true, 1.5, 1.5);

  // 5. Varnished Laminated Russian Walnut Wood (AK-47 furniture)
  const [wdC, wdX] = createCanvas(512, 256);
  wdX.fillStyle = '#75391b';
  wdX.fillRect(0, 0, 512, 256);
  for (let y = 0; y < 256; y++) {
    const wave = Math.sin(y * 0.19) * 0.5 + Math.sin(y * 0.047) * 0.5;
    const tone = Math.floor(wave * 24);
    const r = Math.max(40, Math.min(168, 122 + tone));
    const g = Math.max(20, Math.min(100, 62 + Math.floor(tone * 0.6)));
    const b = Math.max(10, Math.min(54, 28 + Math.floor(tone * 0.35)));
    wdX.fillStyle = `rgb(${r},${g},${b})`;
    wdX.fillRect(0, y, 512, 1.5);
  }
  for (let i = 0; i < 220; i++) {
    const y = hash2(i * 4.3) * 256;
    const x = hash2(i * 1.9) * 512;
    wdX.fillStyle = i % 3 === 0 ? 'rgba(32,12,4,0.28)' : 'rgba(196,112,56,0.16)';
    wdX.fillRect(x, y, 42 + hash2(i * 6.7) * 140, 1 + hash2(i * 2.1) * 2.2);
  }
  const woodMap = finalizeTexture(wdC, maxAniso, true, 1, 1);

  const [wdbC, wdbX] = createCanvas(256, 128);
  wdbX.fillStyle = '#808080';
  wdbX.fillRect(0, 0, 256, 128);
  for (let y = 0; y < 128; y += 2) {
    const v = 104 + Math.floor((Math.sin(y * 0.34) * 0.5 + 0.5) * 48);
    wdbX.fillStyle = `rgb(${v},${v},${v})`;
    wdbX.fillRect(0, y, 256, 2);
  }
  const woodBump = finalizeTexture(wdbC, maxAniso, false, 1, 1);

  // 6. Brushed Stainless / Chrome Bolt Steel
  const [bsC, bsX] = createCanvas(256, 256);
  bsX.fillStyle = '#aeb6bf';
  bsX.fillRect(0, 0, 256, 256);
  for (let i = 0; i < 1100; i++) {
    const v = 135 + Math.floor(hash2(i * 3.7) * 78);
    bsX.fillStyle = `rgba(${v},${v + 2},${v + 4},0.35)`;
    bsX.fillRect(0, hash2(i * 7.1) * 256, 256, 1.2);
  }
  const brightSteelMap = finalizeTexture(bsC, maxAniso, true, 1, 1);

  // 7. Machined Picatinny Rail Cross-Slot Bump
  const [rlC, rlX] = createCanvas(64, 256);
  rlX.fillStyle = '#d8d8d8';
  rlX.fillRect(0, 0, 64, 256);
  for (let y = 0; y < 256; y += 16) {
    rlX.fillStyle = '#242424';
    rlX.fillRect(0, y + 8, 64, 7);
    rlX.fillStyle = '#f2f2f2';
    rlX.fillRect(0, y, 64, 2);
  }
  const railBump = finalizeTexture(rlC, maxAniso, false, 1, 2);

  // 8. Ceramic Ballistic Armor Plate (Cordura weave + strike-face stencil)
  const [apC, apX] = createCanvas(256, 320);
  apX.fillStyle = '#1b2026';
  apX.fillRect(0, 0, 256, 320);
  // Subtle ballistic Cordura diamond weave
  for (let y = 0; y < 320; y += 6) {
    for (let x = 0; x < 256; x += 6) {
      apX.fillStyle = (x + y) % 12 === 0 ? 'rgba(255,255,255,0.045)' : 'rgba(0,0,0,0.22)';
      apX.fillRect(x, y, 4, 4);
    }
  }
  // Heat-sealed beveled edge border
  apX.strokeStyle = '#333d48';
  apX.lineWidth = 14;
  apX.strokeRect(10, 10, 236, 300);
  apX.strokeStyle = '#0e1116';
  apX.lineWidth = 2;
  apX.setLineDash([7, 4]);
  apX.strokeRect(20, 20, 216, 280);
  apX.setLineDash([]);
  // Tactical sky-blue ceramic identification band across upper-mid
  apX.fillStyle = '#38bdf8';
  apX.fillRect(28, 72, 200, 10);
  // Realistic NIJ Level IV stencil markings
  apX.fillStyle = 'rgba(232,238,244,0.88)';
  apX.font = '700 22px "Barlow Condensed", sans-serif';
  apX.textAlign = 'center';
  apX.fillText('STRIKE FACE', 128, 126);
  apX.font = '600 13px "JetBrains Mono", monospace';
  apX.fillStyle = 'rgba(200,214,228,0.72)';
  apX.fillText('NIJ LEVEL IV · CERAMIC', 128, 150);
  apX.fillText('MULTI-HIT · 10×12"', 128, 170);
  // Subtle directional arrow
  apX.fillStyle = 'rgba(56,189,248,0.75)';
  apX.beginPath();
  apX.moveTo(128, 205);
  apX.lineTo(146, 226);
  apX.lineTo(134, 226);
  apX.lineTo(134, 250);
  apX.lineTo(122, 250);
  apX.lineTo(122, 226);
  apX.lineTo(110, 226);
  apX.closePath();
  apX.fill();
  const armorPlateMap = finalizeTexture(apC, maxAniso, true, 1, 1);

  const [apbC, apbX] = createCanvas(128, 160);
  apbX.fillStyle = '#808080';
  apbX.fillRect(0, 0, 128, 160);
  for (let y = 0; y < 160; y += 16) {
    for (let x = 0; x < 128; x += 16) {
      apbX.strokeStyle = '#626262';
      apbX.lineWidth = 1.5;
      apbX.strokeRect(x + 1, y + 1, 14, 14);
    }
  }
  apbX.strokeStyle = '#d0d0d0';
  apbX.lineWidth = 6;
  apbX.strokeRect(5, 5, 118, 150);
  const armorPlateBump = finalizeTexture(apbC, maxAniso, false, 1, 1);

  // 9. Forged Damascus / Tiger-Stripe Titanium Karambit Blade Texture
  const [kbC, kbX] = createCanvas(256, 256);
  const kbGrad = kbX.createLinearGradient(0, 0, 256, 256);
  kbGrad.addColorStop(0.0, '#1e242c');
  kbGrad.addColorStop(0.35, '#475261');
  kbGrad.addColorStop(0.55, '#c4cfd9');
  kbGrad.addColorStop(0.75, '#3b4450');
  kbGrad.addColorStop(1.0, '#141920');
  kbX.fillStyle = kbGrad;
  kbX.fillRect(0, 0, 256, 256);
  // Subtle flowing Damascus ripple layers
  for (let y = 0; y < 256; y += 6) {
    kbX.strokeStyle = y % 12 === 0 ? 'rgba(230,242,255,0.28)' : 'rgba(14,18,24,0.34)';
    kbX.lineWidth = 2.6;
    kbX.beginPath();
    for (let x = 0; x <= 256; x += 8) {
      const yy = y + Math.sin(x * 0.045 + y * 0.06) * 8 + Math.cos(x * 0.09) * 3;
      if (x === 0) kbX.moveTo(x, yy);
      else kbX.lineTo(x, yy);
    }
    kbX.stroke();
  }
  // Honed bright edge highlight along bottom-front sweep
  const edgeGrad = kbX.createLinearGradient(0, 196, 0, 256);
  edgeGrad.addColorStop(0, 'rgba(255,255,255,0)');
  edgeGrad.addColorStop(1, 'rgba(240,248,255,0.75)');
  kbX.fillStyle = edgeGrad;
  kbX.fillRect(0, 196, 256, 60);
  const karambitBladeMap = finalizeTexture(kbC, maxAniso, true, 1, 1);

  return {
    gunMetalMap,
    gunMetalBump,
    gunMetalRough,
    darkSteelMap,
    darkSteelBump,
    polymerMap,
    polymerBump,
    tanPolymerMap,
    woodMap,
    woodBump,
    brightSteelMap,
    railBump,
    armorPlateMap,
    armorPlateBump,
    karambitBladeMap,
    dispose: () => {
      gunMetalMap.dispose();
      gunMetalBump.dispose();
      gunMetalRough.dispose();
      darkSteelMap.dispose();
      darkSteelBump.dispose();
      polymerMap.dispose();
      polymerBump.dispose();
      tanPolymerMap.dispose();
      woodMap.dispose();
      woodBump.dispose();
      brightSteelMap.dispose();
      railBump.dispose();
      armorPlateMap.dispose();
      armorPlateBump.dispose();
      karambitBladeMap.dispose();
    },
  };
}

import { useEffect, useRef, useState } from 'react';
import { MinimapEntity, MinimapObstacle } from '../game/types';

export interface MinimapPlane {
  sx: number;
  sz: number;
  ex: number;
  ez: number;
  x: number;
  z: number;
  yaw: number;
  active: boolean;
}

export interface MinimapPoiLabel {
  name: string;
  x: number;
  z: number;
}

interface MinimapProps {
  obstacles: MinimapObstacle[];
  arenaHalf: number;
  entities: MinimapEntity[];
  playerX: number;
  playerZ: number;
  playerYaw: number;
  uavActive: boolean;
  brZone?: { radius: number; targetRadius: number; cx: number; cz: number };
  mapImageUrl?: string;
  brPlane?: MinimapPlane;
  size?: number;
  poiLabels?: MinimapPoiLabel[];
}

export function Minimap({
  obstacles,
  arenaHalf,
  entities,
  playerX,
  playerZ,
  playerYaw,
  uavActive,
  brZone,
  mapImageUrl,
  brPlane,
  size = 148,
  poiLabels,
}: MinimapProps) {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const imgRef = useRef<HTMLImageElement | null>(null);
  const imgUrlRef = useRef<string | undefined>(undefined);
  const [imgVersion, setImgVersion] = useState(0);

  useEffect(() => {
    if (!mapImageUrl) {
      imgRef.current = null;
      imgUrlRef.current = undefined;
      return;
    }
    if (imgUrlRef.current === mapImageUrl && imgRef.current?.complete) return;
    imgUrlRef.current = mapImageUrl;
    const img = new Image();
    img.src = mapImageUrl;
    img.onload = () => {
      if (imgUrlRef.current === mapImageUrl) {
        imgRef.current = img;
        setImgVersion((v) => v + 1);
      }
    };
  }, [mapImageUrl]);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    const half = size / 2;
    const mapImg = mapImageUrl && imgRef.current?.complete ? imgRef.current : null;
    const isLarge = size >= 280;
    const scale = mapImg ? size / (arenaHalf * 2) : (size - 14) / (arenaHalf * 2);

    ctx.clearRect(0, 0, size, size);

    if (mapImg) {
      ctx.drawImage(mapImg, 0, 0, size, size);
      // Slight contrast scrim so markers, flight line, and gas ring pop cleanly
      ctx.fillStyle = 'rgba(10, 14, 18, 0.14)';
      ctx.fillRect(0, 0, size, size);
    } else {
      // Dark tactical map backing
      ctx.fillStyle = 'rgba(13, 18, 24, 0.86)';
      ctx.fillRect(0, 0, size, size);

      // Subtle grid lines
      ctx.strokeStyle = 'rgba(255, 255, 255, 0.06)';
      ctx.lineWidth = 1;
      for (let p = 24; p < size; p += 25) {
        ctx.beginPath();
        ctx.moveTo(p, 0);
        ctx.lineTo(p, size);
        ctx.stroke();
        ctx.beginPath();
        ctx.moveTo(0, p);
        ctx.lineTo(size, p);
        ctx.stroke();
      }
    }

    // Center coordinate transform
    ctx.save();
    ctx.translate(half, half);

    // Non-map arenas render block obstacles
    if (!mapImg) {
      for (let i = 0; i < obstacles.length; i++) {
        const o = obstacles[i];
        ctx.fillStyle = o.color;
        ctx.globalAlpha = 0.72;
        ctx.fillRect((o.x - o.w / 2) * scale, (o.z - o.d / 2) * scale, o.w * scale, o.d * scale);
      }
      ctx.globalAlpha = 1;
    }

    // POI labels on expanded Tac-Map
    if (isLarge && poiLabels && poiLabels.length > 0) {
      ctx.save();
      ctx.font = '700 10px ui-monospace, SFMono-Regular, Menlo, monospace';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      for (const poi of poiLabels) {
        const lx = poi.x * scale;
        const lz = poi.z * scale;
        ctx.lineWidth = 3;
        ctx.strokeStyle = 'rgba(9, 13, 18, 0.88)';
        ctx.strokeText(poi.name.toUpperCase(), lx, lz);
        ctx.fillStyle = 'rgba(248, 250, 252, 0.92)';
        ctx.fillText(poi.name.toUpperCase(), lx, lz);
      }
      ctx.restore();
    }

    // Warzone Battle Royale toxic lime-green gas zone + target safe circle
    if (brZone) {
      const zcx = brZone.cx * scale;
      const zcz = brZone.cz * scale;
      const r = Math.max(2, brZone.radius * scale);

      // Subtle green toxic gas veil outside the safe circle
      ctx.save();
      ctx.beginPath();
      ctx.rect(-half, -half, size, size);
      ctx.arc(zcx, zcz, r, 0, Math.PI * 2, true);
      ctx.fillStyle = 'rgba(101, 163, 13, 0.22)';
      ctx.fill('evenodd');

      // Active gas boundary
      ctx.strokeStyle = 'rgba(163, 230, 53, 0.96)';
      ctx.lineWidth = isLarge ? 2.4 : 1.9;
      ctx.beginPath();
      ctx.arc(zcx, zcz, r, 0, Math.PI * 2);
      ctx.stroke();

      // Next safe zone target ring
      ctx.strokeStyle = 'rgba(255, 255, 255, 0.72)';
      ctx.setLineDash(isLarge ? [6, 5] : [3, 3]);
      ctx.lineWidth = isLarge ? 1.5 : 1;
      ctx.beginPath();
      ctx.arc(zcx, zcz, Math.max(2, brZone.targetRadius * scale), 0, Math.PI * 2);
      ctx.stroke();
      ctx.restore();
    }

    // C-130 Cargo Plane flight path + plane icon
    if (brPlane?.active) {
      const sx = brPlane.sx * scale;
      const sz = brPlane.sz * scale;
      const ex = brPlane.ex * scale;
      const ez = brPlane.ez * scale;
      const pxPlane = brPlane.x * scale;
      const pzPlane = brPlane.z * scale;

      ctx.save();
      ctx.strokeStyle = 'rgba(255, 255, 255, 0.85)';
      ctx.lineWidth = isLarge ? 2 : 1.3;
      ctx.setLineDash(isLarge ? [7, 5] : [4, 3]);
      ctx.beginPath();
      ctx.moveTo(sx, sz);
      ctx.lineTo(ex, ez);
      ctx.stroke();
      ctx.setLineDash([]);

      // Plane heading directly from flight vector so nose always aligns with path
      const heading = Math.atan2(ex - sx, -(ez - sz));
      ctx.translate(pxPlane, pzPlane);
      ctx.rotate(heading);
      const pScale = isLarge ? 1.35 : 0.92;
      ctx.scale(pScale, pScale);
      ctx.fillStyle = '#ffffff';
      ctx.strokeStyle = 'rgba(15, 23, 42, 0.9)';
      ctx.lineWidth = 1.2;
      ctx.beginPath();
      // Crisp top-down cargo plane silhouette
      ctx.moveTo(0, -8);
      ctx.lineTo(1.7, -2.5);
      ctx.lineTo(8.5, 0.5);
      ctx.lineTo(8.5, 2.4);
      ctx.lineTo(1.7, 1.4);
      ctx.lineTo(1.5, 5.5);
      ctx.lineTo(4.2, 7.2);
      ctx.lineTo(4.2, 8.5);
      ctx.lineTo(0, 7.3);
      ctx.lineTo(-4.2, 8.5);
      ctx.lineTo(-4.2, 7.2);
      ctx.lineTo(-1.5, 5.5);
      ctx.lineTo(-1.7, 1.4);
      ctx.lineTo(-8.5, 2.4);
      ctx.lineTo(-8.5, 0.5);
      ctx.lineTo(-1.7, -2.5);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();
      ctx.restore();
    }

    // Entities
    const dotBoost = isLarge ? 1.35 : 1;
    for (let i = 0; i < entities.length; i++) {
      const e = entities[i];
      const ex = e.x * scale;
      const ez = e.z * scale;
      if (e.kind === 'loot') {
        const s = 2.1 * dotBoost;
        ctx.fillStyle = e.alert ? '#38bdf8' : '#facc15';
        ctx.fillRect(ex - s, ez - s, s * 2, s * 2);
        ctx.strokeStyle = 'rgba(15, 23, 42, 0.75)';
        ctx.lineWidth = 0.8;
        ctx.strokeRect(ex - s, ez - s, s * 2, s * 2);
      } else if (e.kind === 'gunshop') {
        ctx.fillStyle = e.alert ? '#10b981' : '#64748b';
        ctx.fillRect(ex - 4.0, ez - 4.0, 8.0, 8.0);
        ctx.strokeStyle = e.alert ? 'rgba(52,211,153,0.92)' : 'rgba(148,163,184,0.6)';
        ctx.lineWidth = 1.4;
        ctx.strokeRect(ex - 5.4, ez - 5.4, 10.8, 10.8);
      } else if (e.kind === 'mysterybox') {
        ctx.fillStyle = e.alert ? '#22d3ee' : '#facc15';
        ctx.fillRect(ex - 3.6, ez - 3.6, 7.2, 7.2);
        ctx.strokeStyle = e.alert ? 'rgba(34,211,238,0.85)' : 'rgba(250,204,21,0.65)';
        ctx.lineWidth = 1.3;
        ctx.strokeRect(ex - 5, ez - 5, 10, 10);
      } else if (e.kind === 'ally') {
        ctx.fillStyle = '#38bdf8';
        ctx.beginPath();
        ctx.arc(ex, ez, 3.2 * dotBoost, 0, Math.PI * 2);
        ctx.fill();
      } else if (e.kind === 'zombie') {
        ctx.fillStyle = '#a3e635';
        ctx.beginPath();
        ctx.arc(ex, ez, 3.1 * dotBoost, 0, Math.PI * 2);
        ctx.fill();
      } else if (e.kind === 'enemy' && (e.alert || uavActive)) {
        ctx.fillStyle = '#ef4444';
        ctx.beginPath();
        ctx.arc(ex, ez, (uavActive ? 3.8 : 3.2) * dotBoost, 0, Math.PI * 2);
        ctx.fill();
        ctx.strokeStyle = 'rgba(239,68,68,0.45)';
        ctx.lineWidth = 1.5;
        ctx.beginPath();
        ctx.arc(ex, ez, 6.2 * dotBoost, 0, Math.PI * 2);
        ctx.stroke();
      }
    }

    // Player cone & chevron
    const px = playerX * scale;
    const pz = playerZ * scale;
    ctx.save();
    ctx.translate(px, pz);
    // yaw=PI faces -Z (up on minimap)
    ctx.rotate(-playerYaw + Math.PI);

    // Vision wedge
    ctx.fillStyle = uavActive ? 'rgba(56, 189, 248, 0.22)' : 'rgba(245, 158, 11, 0.2)';
    ctx.beginPath();
    ctx.moveTo(0, 0);
    ctx.arc(0, 0, isLarge ? 38 : 26, -Math.PI / 2 - 0.52, -Math.PI / 2 + 0.52);
    ctx.closePath();
    ctx.fill();

    // Crisp player chevron
    const cScale = isLarge ? 1.45 : 1;
    ctx.scale(cScale, cScale);
    ctx.fillStyle = '#f59e0b';
    ctx.strokeStyle = 'rgba(15, 23, 42, 0.9)';
    ctx.lineWidth = 1.1;
    ctx.beginPath();
    ctx.moveTo(0, -5.5);
    ctx.lineTo(4.2, 4.2);
    ctx.lineTo(0, 2.2);
    ctx.lineTo(-4.2, 4.2);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
    ctx.restore();

    ctx.restore();

    // Outer frame border
    ctx.strokeStyle = uavActive
      ? 'rgba(56, 189, 248, 0.85)'
      : brZone
      ? 'rgba(163, 230, 53, 0.55)'
      : 'rgba(255, 255, 255, 0.16)';
    ctx.lineWidth = 1.5;
    ctx.strokeRect(0.75, 0.75, size - 1.5, size - 1.5);
  }, [obstacles, arenaHalf, entities, playerX, playerZ, playerYaw, uavActive, brZone, mapImageUrl, brPlane, size, poiLabels, imgVersion]);

  return (
    <div
      className="relative rounded-md overflow-hidden shadow-lg"
      style={{ width: `${size}px`, height: `${size}px` }}
    >
      <canvas ref={canvasRef} width={size} height={size} className="block w-full h-full" />
      <span className="absolute top-1 left-2 text-[10px] font-mono font-bold tracking-wider text-white/85 drop-shadow pointer-events-none">
        N
      </span>
      {uavActive && (
        <span className="absolute bottom-1 right-1.5 text-[10px] font-mono font-bold tracking-wide text-sky-400 drop-shadow pointer-events-none">
          UAV
        </span>
      )}
    </div>
  );
}


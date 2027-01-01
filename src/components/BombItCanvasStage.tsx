import React, { useEffect, useMemo, useRef, useState } from 'react';
import { Crown } from 'lucide-react';
import { WorldAvatar } from './WorldAvatar';
import { BOMB_IT_MAPS } from '../game/bombIt/maps';
import type { BombItControlsMap } from '../game/bombIt/controls';
import {
  BOMB_IT_COLS,
  BOMB_IT_ROWS,
  POWER_UP_META,
  type BombItFighterSnapshot,
  type BombItMapId,
  type BombItPlayerInput,
  type BombItPowerUpKind,
  type BombItSnapshot,
} from '../game/bombIt/types';

interface BombItCanvasStageProps {
  snapshot: BombItSnapshot;
  selfId: string;
  soundEnabled: boolean;
  controls: BombItControlsMap;
  pauseInput?: boolean;
  spectatingId?: string | null;
  onInputChange: (input: BombItPlayerInput) => void;
  onTriggerAction: (action: 'bomb' | 'punch' | 'kick') => void;
}

const MAP_SPRITE_KEYS: Record<
  BombItMapId,
  {
    bg: string;
    floor: string;
    solid: string;
    crate: string;
    crateB: string;
    shardColor: string;
    shardColorB: string;
    shardEdge: string;
    popGlow: string;
    ambientColor: string;
    gridLine: string;
    gridHighlight: string;
  }
> = {
  excavation_ruins: {
    bg: '/assets/bomb_it/bg_ruins.jpg',
    floor: 'floor_ruins',
    solid: 'solid_ruins',
    crate: 'crate_ruins',
    crateB: 'crate_ruins_b',
    shardColor: '#F59E0B',
    shardColorB: '#38BDF8',
    shardEdge: '#451A03',
    popGlow: '#FEF08A',
    ambientColor: 'rgba(254, 243, 199, 0.58)',
    gridLine: 'rgba(92, 52, 18, 0.24)',
    gridHighlight: 'rgba(255, 248, 220, 0.22)',
  },
  crystal_vault: {
    bg: '/assets/bomb_it/bg_crystal.jpg',
    floor: 'floor_crystal',
    solid: 'solid_crystal',
    crate: 'crate_crystal',
    crateB: 'crate_crystal_b',
    shardColor: '#22D3EE',
    shardColorB: '#C084FC',
    shardEdge: '#083344',
    popGlow: '#E0F2FE',
    ambientColor: 'rgba(186, 230, 253, 0.78)',
    gridLine: 'rgba(14, 116, 144, 0.24)',
    gridHighlight: 'rgba(255, 255, 255, 0.30)',
  },
  jungle_courtyard: {
    bg: '/assets/bomb_it/bg_jungle.jpg',
    floor: 'floor_jungle',
    solid: 'solid_jungle',
    crate: 'crate_jungle',
    crateB: 'crate_jungle_b',
    shardColor: '#FBBF24',
    shardColorB: '#4ADE80',
    shardEdge: '#14532D',
    popGlow: '#DCFCE7',
    ambientColor: 'rgba(217, 249, 157, 0.75)',
    gridLine: 'rgba(22, 101, 52, 0.22)',
    gridHighlight: 'rgba(254, 249, 195, 0.22)',
  },
  lava_forge: {
    bg: '/assets/bomb_it/bg_forge.jpg',
    floor: 'floor_forge',
    solid: 'solid_forge',
    crate: 'crate_forge',
    crateB: 'crate_forge_b',
    shardColor: '#FB923C',
    shardColorB: '#F43F5E',
    shardEdge: '#450A0A',
    popGlow: '#FED7AA',
    ambientColor: 'rgba(253, 186, 116, 0.85)',
    gridLine: 'rgba(249, 115, 22, 0.24)',
    gridHighlight: 'rgba(255, 237, 213, 0.14)',
  },
  neon_bazaar: {
    bg: '/assets/bomb_it/bg_bazaar.jpg',
    floor: 'floor_bazaar',
    solid: 'solid_bazaar',
    crate: 'crate_bazaar',
    crateB: 'crate_bazaar_b',
    shardColor: '#FACC15',
    shardColorB: '#F472B6',
    shardEdge: '#4C1D95',
    popGlow: '#FCE7F3',
    ambientColor: 'rgba(253, 224, 71, 0.72)',
    gridLine: 'rgba(126, 34, 206, 0.20)',
    gridHighlight: 'rgba(255, 251, 235, 0.25)',
  },
};

export const POWER_UP_SPRITE_SRC: Record<BombItPowerUpKind, string> = {
  range: '/assets/bomb_it/pu_range.png',
  speed: '/assets/bomb_it/pu_speed.png',
  bombs: '/assets/bomb_it/pu_bombs.png',
  kick: '/assets/bomb_it/pu_kick.png',
  punch: '/assets/bomb_it/pu_punch.png',
  shield: '/assets/bomb_it/pu_shield.png',
  heart: '/assets/bomb_it/pu_heart.png',
  megahammer: '/assets/bomb_it/pu_hammer.png',
  lightning: '/assets/bomb_it/pu_lightning.png',
};

const SPRITE_URLS: Record<string, string> = {
  floor_ruins: '/assets/bomb_it/floor_ruins.jpg',
  floor_crystal: '/assets/bomb_it/floor_crystal.jpg',
  floor_jungle: '/assets/bomb_it/floor_jungle.jpg',
  floor_forge: '/assets/bomb_it/floor_forge.jpg',
  floor_bazaar: '/assets/bomb_it/floor_bazaar.jpg',
  bomb: '/assets/bomb_it/bomb.png',
  pu_range: '/assets/bomb_it/pu_range.png',
  pu_speed: '/assets/bomb_it/pu_speed.png',
  pu_bombs: '/assets/bomb_it/pu_bombs.png',
  pu_kick: '/assets/bomb_it/pu_kick.png',
  pu_punch: '/assets/bomb_it/pu_punch.png',
  pu_shield: '/assets/bomb_it/pu_shield.png',
  pu_heart: '/assets/bomb_it/pu_heart.png',
  pu_megahammer: '/assets/bomb_it/pu_hammer.png',
  pu_lightning: '/assets/bomb_it/pu_lightning.png',
  pu_coin: '/assets/bomb_it/pu_coin.png',
  solid_ruins: '/assets/bomb_it/solid_ruins.png?v=2',
  crate_ruins: '/assets/bomb_it/crate_ruins.png?v=2',
  crate_ruins_b: '/assets/bomb_it/crate_ruins_b.png?v=2',
  solid_jungle: '/assets/bomb_it/solid_jungle.png?v=2',
  crate_jungle: '/assets/bomb_it/crate_jungle.png?v=2',
  crate_jungle_b: '/assets/bomb_it/crate_jungle_b.png?v=2',
  solid_crystal: '/assets/bomb_it/solid_crystal.png?v=2',
  crate_crystal: '/assets/bomb_it/crate_crystal.png?v=2',
  crate_crystal_b: '/assets/bomb_it/crate_crystal_b.png?v=2',
  solid_forge: '/assets/bomb_it/solid_forge.png?v=2',
  crate_forge: '/assets/bomb_it/crate_forge.png?v=2',
  crate_forge_b: '/assets/bomb_it/crate_forge_b.png?v=2',
  solid_bazaar: '/assets/bomb_it/solid_bazaar.png?v=2',
  crate_bazaar: '/assets/bomb_it/crate_bazaar.png?v=2',
  crate_bazaar_b: '/assets/bomb_it/crate_bazaar_b.png?v=2',
  fx_explosion: '/assets/bomb_it/fx_explosion.png',
  fx_impact: '/assets/bomb_it/fx_impact.png',
};

let cachedSprites: Record<string, HTMLImageElement> | null = null;

function getSpriteBank(): Record<string, HTMLImageElement> {
  if (cachedSprites) return cachedSprites;
  const bank: Record<string, HTMLImageElement> = {};
  for (const [key, url] of Object.entries(SPRITE_URLS)) {
    const img = new Image();
    img.decoding = 'async';
    img.src = url;
    bank[key] = img;
  }
  cachedSprites = bank;
  return bank;
}

function isImgReady(img: HTMLImageElement | undefined): img is HTMLImageElement {
  return Boolean(img && img.complete && img.naturalWidth > 0);
}

// Deterministic pseudo-random helper for repeatable procedural textures
function hash2d(x: number, y: number): number {
  const s = Math.sin(x * 127.1 + y * 311.7) * 43758.5453;
  return s - Math.floor(s);
}

/** Pre-render rich Cartoon arena floor canvas (uses bespoke floor_*.jpg with crisp 1:1 grid overlay) */
function buildTexturedFloorCanvas(
  mapId: BombItMapId,
  width: number,
  height: number,
  dpr: number,
  floorImg?: HTMLImageElement,
): HTMLCanvasElement {
  const off = document.createElement('canvas');
  off.width = Math.max(1, Math.round(width * dpr));
  off.height = Math.max(1, Math.round(height * dpr));
  const ctx = off.getContext('2d');
  if (!ctx) return off;

  ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
  const tw = width / BOMB_IT_COLS;
  const th = height / BOMB_IT_ROWS;
  const theme = BOMB_IT_MAPS[mapId];
  const mapKeys = MAP_SPRITE_KEYS[mapId];

  // Rich base wash
  ctx.fillStyle = theme.floorB;
  ctx.fillRect(0, 0, width, height);

  if (isImgReady(floorImg)) {
    // Cover-crop the bespoke painted Cartoon floor texture cleanly so proportions never distort
    const srcRatio = floorImg.naturalWidth / Math.max(1, floorImg.naturalHeight);
    const dstRatio = width / Math.max(1, height);
    let sx = 0;
    let sy = 0;
    let sw = floorImg.naturalWidth;
    let sh = floorImg.naturalHeight;
    if (srcRatio > dstRatio) {
      sw = Math.round(floorImg.naturalHeight * dstRatio);
      sx = Math.round((floorImg.naturalWidth - sw) / 2);
    } else if (srcRatio < dstRatio) {
      sh = Math.round(floorImg.naturalWidth / dstRatio);
      sy = Math.round((floorImg.naturalHeight - sh) / 2);
    }
    ctx.imageSmoothingEnabled = true;
    ctx.imageSmoothingQuality = 'high';
    ctx.drawImage(floorImg, sx, sy, sw, sh, 0, 0, width, height);

    // Subtle 1:1 alternating tint & delicate bevelled seam grid so every walkable tile boundary is crystal clear
    for (let r = 0; r < BOMB_IT_ROWS; r += 1) {
      for (let c = 0; c < BOMB_IT_COLS; c += 1) {
        const x = c * tw;
        const y = r * th;
        const isAlt = (r + c) % 2 === 1;
        ctx.fillStyle = isAlt
          ? mapId === 'lava_forge'
            ? 'rgba(15, 10, 12, 0.16)'
            : 'rgba(15, 23, 42, 0.065)'
          : mapId === 'lava_forge'
            ? 'rgba(255, 237, 213, 0.05)'
            : 'rgba(255, 255, 255, 0.075)';
        ctx.fillRect(x, y, tw, th);

        // Delicate top-left inner highlight for cartoon depth
        ctx.strokeStyle = mapKeys.gridHighlight;
        ctx.lineWidth = 1;
        ctx.beginPath();
        ctx.moveTo(x + 1, y + th - 1);
        ctx.lineTo(x + 1, y + 1);
        ctx.lineTo(x + tw - 1, y + 1);
        ctx.stroke();

        // Crisp 1:1 tile border aligned strictly with logical grid
        ctx.strokeStyle = mapKeys.gridLine;
        ctx.lineWidth = 1;
        ctx.strokeRect(x + 0.5, y + 0.5, tw - 1, th - 1);
      }
    }

    // Soft warm vignette around outer border for lush arcade arena focus
    const vig = ctx.createRadialGradient(
      width / 2,
      height / 2,
      Math.min(width, height) * 0.3,
      width / 2,
      height / 2,
      Math.max(width, height) * 0.68,
    );
    vig.addColorStop(0, 'rgba(255,255,255,0)');
    vig.addColorStop(1, mapId === 'lava_forge' ? 'rgba(15, 6, 4, 0.36)' : 'rgba(15, 23, 42, 0.22)');
    ctx.fillStyle = vig;
    ctx.fillRect(0, 0, width, height);

    return off;
  }

  for (let r = 0; r < BOMB_IT_ROWS; r += 1) {
    for (let c = 0; c < BOMB_IT_COLS; c += 1) {
      const x = c * tw;
      const y = r * th;
      const n = hash2d(c + 3.1, r + 7.7);
      const isAlt = (r + c) % 2 === 1;

      // Subtle bevelled stone/mosaic base tile gradient
      const g = ctx.createLinearGradient(x, y, x + tw, y + th);
      if (mapId === 'excavation_ruins') {
        g.addColorStop(0, isAlt ? '#E9C484' : '#F2D399');
        g.addColorStop(1, isAlt ? '#CFA05C' : '#DCAC67');
      } else if (mapId === 'crystal_vault') {
        g.addColorStop(0, isAlt ? '#A9D5FB' : '#C6E6FF');
        g.addColorStop(1, isAlt ? '#7CB8F0' : '#96CBF8');
      } else if (mapId === 'jungle_courtyard') {
        g.addColorStop(0, isAlt ? '#B5DA74' : '#C8E88C');
        g.addColorStop(1, isAlt ? '#8AB84A' : '#9EC95B');
      } else if (mapId === 'lava_forge') {
        g.addColorStop(0, isAlt ? '#5A4A4F' : '#6A585D');
        g.addColorStop(1, isAlt ? '#3B2F34' : '#4A3C41');
      } else {
        g.addColorStop(0, isAlt ? '#F7D2A2' : '#FCE4BF');
        g.addColorStop(1, isAlt ? '#E3B279' : '#EEBF88');
      }
      ctx.fillStyle = g;
      ctx.fillRect(x, y, tw + 0.5, th + 0.5);

      // Grout inset highlight & shadow bevel
      ctx.strokeStyle =
        mapId === 'lava_forge'
          ? 'rgba(249, 115, 22, 0.24)'
          : mapId === 'crystal_vault'
            ? 'rgba(255, 255, 255, 0.48)'
            : 'rgba(255, 255, 255, 0.26)';
      ctx.lineWidth = 1.2;
      ctx.beginPath();
      ctx.moveTo(x + 2, y + th - 2);
      ctx.lineTo(x + 2, y + 2);
      ctx.lineTo(x + tw - 2, y + 2);
      ctx.stroke();

      ctx.strokeStyle =
        mapId === 'lava_forge'
          ? 'rgba(15, 10, 12, 0.55)'
          : 'rgba(60, 35, 15, 0.16)';
      ctx.beginPath();
      ctx.moveTo(x + tw - 1.5, y + 2);
      ctx.lineTo(x + tw - 1.5, y + th - 1.5);
      ctx.lineTo(x + 2, y + th - 1.5);
      ctx.stroke();

      // Theme-specific hand-painted surface details!
      if (mapId === 'excavation_ruins') {
        // Sand speckles & tiny weathered cracks
        ctx.fillStyle = 'rgba(130, 82, 32, 0.16)';
        for (let k = 0; k < 5; k += 1) {
          const sx = x + tw * (0.14 + hash2d(c * 11 + k, r * 5) * 0.72);
          const sy = y + th * (0.14 + hash2d(c * 7, r * 13 + k) * 0.72);
          ctx.beginPath();
          ctx.arc(sx, sy, 1 + hash2d(k, c + r) * 1.4, 0, Math.PI * 2);
          ctx.fill();
        }
        if (n > 0.62) {
          ctx.strokeStyle = 'rgba(120, 72, 24, 0.26)';
          ctx.lineWidth = 1;
          ctx.beginPath();
          ctx.moveTo(x + tw * 0.22, y + th * 0.28);
          ctx.lineTo(x + tw * 0.44, y + th * 0.48);
          ctx.lineTo(x + tw * 0.36, y + th * 0.68);
          ctx.stroke();
        }
        if (n < 0.24) {
          // Carved corner rosette
          ctx.strokeStyle = 'rgba(146, 94, 38, 0.22)';
          ctx.beginPath();
          ctx.arc(x + tw * 0.5, y + th * 0.5, Math.min(tw, th) * 0.18, 0, Math.PI * 2);
          ctx.stroke();
        }
      } else if (mapId === 'crystal_vault') {
        // Diagonal ice luster streak + diamond center inlay
        ctx.fillStyle = 'rgba(255, 255, 255, 0.24)';
        ctx.beginPath();
        ctx.moveTo(x + tw * 0.12, y + th * 0.82);
        ctx.lineTo(x + tw * 0.62, y + th * 0.14);
        ctx.lineTo(x + tw * 0.82, y + th * 0.14);
        ctx.lineTo(x + tw * 0.32, y + th * 0.82);
        ctx.closePath();
        ctx.fill();
        if ((r + c) % 2 === 0) {
          ctx.fillStyle = 'rgba(56, 189, 248, 0.22)';
          ctx.beginPath();
          ctx.moveTo(x + tw * 0.5, y + th * 0.28);
          ctx.lineTo(x + tw * 0.72, y + th * 0.5);
          ctx.lineTo(x + tw * 0.5, y + th * 0.72);
          ctx.lineTo(x + tw * 0.28, y + th * 0.5);
          ctx.closePath();
          ctx.fill();
        }
      } else if (mapId === 'jungle_courtyard') {
        // Tiny painterly grass blades & stone speckles
        if (n > 0.38) {
          ctx.strokeStyle = 'rgba(65, 118, 28, 0.36)';
          ctx.lineWidth = 1.4;
          const gx = x + tw * (0.2 + hash2d(c, r * 3) * 0.6);
          const gy = y + th * (0.25 + hash2d(c * 4, r) * 0.55);
          ctx.beginPath();
          ctx.moveTo(gx, gy);
          ctx.lineTo(gx - 3, gy - 6);
          ctx.moveTo(gx, gy);
          ctx.lineTo(gx + 3.5, gy - 5);
          ctx.stroke();
        }
        if (n < 0.2) {
          // Small cream blossom dot
          ctx.fillStyle = 'rgba(254, 249, 195, 0.72)';
          ctx.beginPath();
          ctx.arc(x + tw * 0.7, y + th * 0.32, 2.2, 0, Math.PI * 2);
          ctx.fill();
        }
      } else if (mapId === 'lava_forge') {
        // Riveted volcanic iron floor plates
        ctx.fillStyle = 'rgba(15, 23, 42, 0.5)';
        for (const [rx, ry] of [
          [0.14, 0.14],
          [0.86, 0.14],
          [0.14, 0.86],
          [0.86, 0.86],
        ]) {
          ctx.beginPath();
          ctx.arc(x + tw * rx, y + th * ry, 1.8, 0, Math.PI * 2);
          ctx.fill();
        }
        if (n > 0.65) {
          ctx.strokeStyle = 'rgba(251, 146, 60, 0.32)';
          ctx.lineWidth = 1.4;
          ctx.beginPath();
          ctx.moveTo(x + tw * 0.2, y + th * 0.65);
          ctx.lineTo(x + tw * 0.52, y + th * 0.44);
          ctx.lineTo(x + tw * 0.78, y + th * 0.56);
          ctx.stroke();
        }
      } else {
        // Ornate bazaar diamond medallion & gilded corner accents
        ctx.strokeStyle = isAlt ? 'rgba(190, 24, 93, 0.18)' : 'rgba(147, 51, 234, 0.16)';
        ctx.lineWidth = 1.3;
        ctx.beginPath();
        ctx.moveTo(x + tw * 0.5, y + th * 0.18);
        ctx.lineTo(x + tw * 0.82, y + th * 0.5);
        ctx.lineTo(x + tw * 0.5, y + th * 0.82);
        ctx.lineTo(x + tw * 0.18, y + th * 0.5);
        ctx.closePath();
        ctx.stroke();
        if ((r + c) % 2 === 0) {
          ctx.fillStyle = 'rgba(234, 179, 8, 0.24)';
          ctx.beginPath();
          ctx.arc(x + tw * 0.5, y + th * 0.5, Math.min(tw, th) * 0.09, 0, Math.PI * 2);
          ctx.fill();
        }
      }
    }
  }

  // Soft warm vignette around edges for rich arcade arena depth
  const vig = ctx.createRadialGradient(
    width / 2,
    height / 2,
    Math.min(width, height) * 0.28,
    width / 2,
    height / 2,
    Math.max(width, height) * 0.68,
  );
  vig.addColorStop(0, 'rgba(255,255,255,0)');
  vig.addColorStop(1, 'rgba(15, 23, 42, 0.28)');
  ctx.fillStyle = vig;
  ctx.fillRect(0, 0, width, height);

  return off;
}

/** Living animated Cartoon props positioned strictly on the outer border rim (zero interference with playable tiles) */
function drawMapBorderProps(
  ctx: CanvasRenderingContext2D,
  mapId: BombItMapId,
  tw: number,
  th: number,
  t: number,
  now: number,
): void {
  const corners: Array<[number, number]> = [
    [0.5 * tw, 0.5 * th],
    [(BOMB_IT_COLS - 0.5) * tw, 0.5 * th],
    [0.5 * tw, (BOMB_IT_ROWS - 0.5) * th],
    [(BOMB_IT_COLS - 0.5) * tw, (BOMB_IT_ROWS - 0.5) * th],
  ];
  const sideNodes: Array<[number, number]> = [
    [6.5 * tw, 0.45 * th],
    [6.5 * tw, (BOMB_IT_ROWS - 0.45) * th],
    [0.45 * tw, 5.5 * th],
    [(BOMB_IT_COLS - 0.45) * tw, 5.5 * th],
  ];

  ctx.save();
  if (mapId === 'excavation_ruins') {
    // Flickering warm archaeologist wall torches on corners + fluttering mini pennants on edges
    for (let i = 0; i < corners.length; i += 1) {
      const [cx, cy] = corners[i];
      const flick = Math.sin(now * 0.011 + i * 2.1) * 0.14 + Math.sin(now * 0.023 + i) * 0.07;
      const g = ctx.createRadialGradient(cx, cy - t * 0.05, t * 0.04, cx, cy - t * 0.05, t * (0.62 + flick));
      g.addColorStop(0, 'rgba(254, 240, 138, 0.72)');
      g.addColorStop(0.5, 'rgba(249, 115, 22, 0.34)');
      g.addColorStop(1, 'rgba(249, 115, 22, 0)');
      ctx.fillStyle = g;
      ctx.beginPath();
      ctx.arc(cx, cy - t * 0.05, t * (0.62 + flick), 0, Math.PI * 2);
      ctx.fill();

      // Flame droplet
      ctx.fillStyle = '#FB923C';
      ctx.beginPath();
      ctx.moveTo(cx, cy - t * (0.28 + flick * 0.3));
      ctx.quadraticCurveTo(cx + t * 0.15, cy - t * 0.05, cx, cy + t * 0.05);
      ctx.quadraticCurveTo(cx - t * 0.15, cy - t * 0.05, cx, cy - t * (0.28 + flick * 0.3));
      ctx.fill();
      ctx.fillStyle = '#FEF08A';
      ctx.beginPath();
      ctx.arc(cx, cy - t * 0.06, t * 0.065, 0, Math.PI * 2);
      ctx.fill();
    }
    // Small fluttering explorer pennants at mid top/bottom
    for (const [sx, sy] of sideNodes.slice(0, 2)) {
      const wave = Math.sin(now * 0.006 + sx) * t * 0.05;
      ctx.fillStyle = '#92400E';
      ctx.fillRect(sx - t * 0.03, sy - t * 0.25, t * 0.06, t * 0.42);
      ctx.fillStyle = '#EF4444';
      ctx.strokeStyle = '#7F1D1D';
      ctx.lineWidth = 1.3;
      ctx.beginPath();
      ctx.moveTo(sx + t * 0.02, sy - t * 0.24);
      ctx.lineTo(sx + t * 0.34, sy - t * 0.14 + wave);
      ctx.lineTo(sx + t * 0.02, sy - t * 0.04);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();
    }
  } else if (mapId === 'crystal_vault') {
    // Sparkling pulsing cyan/lavender gem clusters along corners & mid-edges
    const nodes = [...corners, ...sideNodes];
    for (let i = 0; i < nodes.length; i += 1) {
      const [cx, cy] = nodes[i];
      const pulse = 0.72 + Math.sin(now * 0.004 + i * 1.7) * 0.28;
      const g = ctx.createRadialGradient(cx, cy, t * 0.04, cx, cy, t * 0.46);
      g.addColorStop(0, `rgba(125, 211, 252, ${0.46 * pulse})`);
      g.addColorStop(1, 'rgba(56, 189, 248, 0)');
      ctx.fillStyle = g;
      ctx.beginPath();
      ctx.arc(cx, cy, t * 0.46, 0, Math.PI * 2);
      ctx.fill();

      // Twinkling 4-point star glint
      if (Math.sin(now * 0.0055 + i * 2.3) > 0.1) {
        const sr = t * (0.09 + 0.08 * pulse);
        ctx.fillStyle = 'rgba(255, 255, 255, 0.92)';
        ctx.beginPath();
        ctx.moveTo(cx, cy - sr);
        ctx.lineTo(cx + sr * 0.28, cy - sr * 0.28);
        ctx.lineTo(cx + sr, cy);
        ctx.lineTo(cx + sr * 0.28, cy + sr * 0.28);
        ctx.lineTo(cx, cy + sr);
        ctx.lineTo(cx - sr * 0.28, cy + sr * 0.28);
        ctx.lineTo(cx - sr, cy);
        ctx.lineTo(cx - sr * 0.28, cy - sr * 0.28);
        ctx.closePath();
        ctx.fill();
      }
    }
  } else if (mapId === 'jungle_courtyard') {
    // Swaying cartoon leaf tufts in corners + gently bobbing warm fireflies
    for (let i = 0; i < corners.length; i += 1) {
      const [cx, cy] = corners[i];
      const sway = Math.sin(now * 0.0028 + i * 1.4) * 0.14;
      for (let k = -1; k <= 1; k += 1) {
        ctx.save();
        ctx.translate(cx, cy);
        ctx.rotate(k * 0.65 + sway + (i % 2 === 0 ? 0.4 : -0.4));
        ctx.fillStyle = k === 0 ? '#4ADE80' : '#22C55E';
        ctx.strokeStyle = '#14532D';
        ctx.lineWidth = 1.6;
        ctx.beginPath();
        ctx.ellipse(0, -t * 0.22, t * 0.11, t * 0.24, 0, 0, Math.PI * 2);
        ctx.fill();
        ctx.stroke();
        ctx.restore();
      }
    }
    for (let i = 0; i < 6; i += 1) {
      const angle = now * 0.001 + i * 1.05;
      const fx =
        (i < 3 ? 0.45 + i * 0.05 : BOMB_IT_COLS - 0.55) * tw + Math.sin(angle * 1.4) * t * 0.18;
      const fy = (1.5 + (i % 3) * 3.4) * th + Math.cos(angle * 1.1) * t * 0.22;
      const glow = 0.55 + Math.sin(now * 0.008 + i * 2) * 0.4;
      ctx.fillStyle = `rgba(254, 240, 138, ${glow})`;
      ctx.beginPath();
      ctx.arc(fx, fy, t * 0.08, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = `rgba(217, 249, 157, ${glow * 0.45})`;
      ctx.beginPath();
      ctx.arc(fx, fy, t * 0.2, 0, Math.PI * 2);
      ctx.fill();
    }
  } else if (mapId === 'lava_forge') {
    // Glowing bubbling magma vents on edges & corners
    const nodes = [...corners, ...sideNodes];
    for (let i = 0; i < nodes.length; i += 1) {
      const [cx, cy] = nodes[i];
      const pulse = 0.65 + Math.sin(now * 0.0055 + i * 1.6) * 0.35;
      const g = ctx.createRadialGradient(cx, cy, t * 0.05, cx, cy, t * 0.56);
      g.addColorStop(0, `rgba(253, 224, 71, ${0.58 * pulse})`);
      g.addColorStop(0.5, `rgba(249, 115, 22, ${0.42 * pulse})`);
      g.addColorStop(1, 'rgba(239, 68, 68, 0)');
      ctx.fillStyle = g;
      ctx.beginPath();
      ctx.arc(cx, cy, t * 0.56, 0, Math.PI * 2);
      ctx.fill();

      // Tiny rising bubble popping inside vent
      const bubbleR = t * (0.05 + 0.07 * ((now * 0.0014 + i * 0.37) % 1));
      ctx.fillStyle = 'rgba(254, 240, 138, 0.72)';
      ctx.beginPath();
      ctx.arc(cx + Math.sin(i * 4.1) * t * 0.08, cy, bubbleR, 0, Math.PI * 2);
      ctx.fill();
    }
  } else {
    // Colorful swaying festival lanterns along bazaar borders
    const lanternColors = ['#F43F5E', '#FACC15', '#A855F7', '#06B6D4', '#FB923C', '#EC4899'];
    const positions: Array<[number, number]> = [
      [2.5 * tw, 0.48 * th],
      [6.5 * tw, 0.48 * th],
      [10.5 * tw, 0.48 * th],
      [2.5 * tw, (BOMB_IT_ROWS - 0.48) * th],
      [6.5 * tw, (BOMB_IT_ROWS - 0.48) * th],
      [10.5 * tw, (BOMB_IT_ROWS - 0.48) * th],
    ];
    for (let i = 0; i < positions.length; i += 1) {
      const [lx, ly] = positions[i];
      const swing = Math.sin(now * 0.0032 + i * 1.1) * 0.14;
      const color = lanternColors[i % lanternColors.length];
      ctx.save();
      ctx.translate(lx, ly - t * 0.12);
      ctx.rotate(swing);

      const g = ctx.createRadialGradient(0, t * 0.12, t * 0.04, 0, t * 0.12, t * 0.42);
      g.addColorStop(0, 'rgba(254, 240, 138, 0.55)');
      g.addColorStop(1, 'rgba(254, 240, 138, 0)');
      ctx.fillStyle = g;
      ctx.beginPath();
      ctx.arc(0, t * 0.12, t * 0.42, 0, Math.PI * 2);
      ctx.fill();

      ctx.fillStyle = color;
      ctx.strokeStyle = '#451A03';
      ctx.lineWidth = 1.6;
      ctx.beginPath();
      ctx.ellipse(0, t * 0.12, t * 0.15, t * 0.18, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();

      ctx.fillStyle = '#FDE047';
      ctx.fillRect(-t * 0.07, -t * 0.08, t * 0.14, t * 0.06);
      ctx.fillRect(-t * 0.06, t * 0.28, t * 0.12, t * 0.06);
      ctx.restore();
    }
  }
  ctx.restore();
}

interface LocalParticle {
  x: number;
  y: number;
  vx: number;
  vy: number;
  size: number;
  color: string;
  edge?: string;
  floorY?: number;
  bounced?: boolean;
  rot: number;
  vrot: number;
  life: number;
  maxLife: number;
  kind: 'spark' | 'shard' | 'smoke' | 'confetti' | 'ghost' | 'ambient' | 'star' | 'puff';
}

interface CrateBreakPop {
  x: number;
  y: number;
  useAlt: boolean;
  life: number;
  maxLife: number;
  glow: string;
  rotDir: number;
}

interface ScorchDecal {
  col: number;
  row: number;
  alpha: number;
}

function playSynthSfx(
  enabled: boolean,
  kind: 'place' | 'boom' | 'pickup' | 'kick' | 'punch' | 'ko' | 'win',
): void {
  if (!enabled) return;
  try {
    const AudioCtx =
      window.AudioContext ||
      (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
    if (!AudioCtx) return;
    const win = window as unknown as { __bombItAudioCtx?: AudioContext };
    if (!win.__bombItAudioCtx) win.__bombItAudioCtx = new AudioCtx();
    const ctx = win.__bombItAudioCtx;
    if (ctx.state === 'suspended') {
      void ctx.resume().catch(() => {});
    }
    const now = ctx.currentTime;
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.connect(gain);
    gain.connect(ctx.destination);

    if (kind === 'place') {
      osc.type = 'triangle';
      osc.frequency.setValueAtTime(280, now);
      osc.frequency.exponentialRampToValueAtTime(140, now + 0.09);
      gain.gain.setValueAtTime(0.11, now);
      gain.gain.exponentialRampToValueAtTime(0.001, now + 0.1);
      osc.start(now);
      osc.stop(now + 0.11);
    } else if (kind === 'boom') {
      osc.type = 'sawtooth';
      osc.frequency.setValueAtTime(160, now);
      osc.frequency.exponentialRampToValueAtTime(30, now + 0.34);
      gain.gain.setValueAtTime(0.2, now);
      gain.gain.exponentialRampToValueAtTime(0.001, now + 0.36);
      osc.start(now);
      osc.stop(now + 0.38);
    } else if (kind === 'pickup') {
      osc.type = 'sine';
      osc.frequency.setValueAtTime(520, now);
      osc.frequency.exponentialRampToValueAtTime(1020, now + 0.15);
      gain.gain.setValueAtTime(0.13, now);
      gain.gain.exponentialRampToValueAtTime(0.001, now + 0.18);
      osc.start(now);
      osc.stop(now + 0.19);
    } else if (kind === 'kick') {
      osc.type = 'square';
      osc.frequency.setValueAtTime(190, now);
      osc.frequency.exponentialRampToValueAtTime(420, now + 0.08);
      gain.gain.setValueAtTime(0.08, now);
      gain.gain.exponentialRampToValueAtTime(0.001, now + 0.09);
      osc.start(now);
      osc.stop(now + 0.1);
    } else if (kind === 'punch') {
      osc.type = 'sawtooth';
      osc.frequency.setValueAtTime(240, now);
      osc.frequency.exponentialRampToValueAtTime(75, now + 0.12);
      gain.gain.setValueAtTime(0.15, now);
      gain.gain.exponentialRampToValueAtTime(0.001, now + 0.13);
      osc.start(now);
      osc.stop(now + 0.14);
    } else if (kind === 'ko') {
      osc.type = 'triangle';
      osc.frequency.setValueAtTime(400, now);
      osc.frequency.exponentialRampToValueAtTime(85, now + 0.38);
      gain.gain.setValueAtTime(0.17, now);
      gain.gain.exponentialRampToValueAtTime(0.001, now + 0.4);
      osc.start(now);
      osc.stop(now + 0.42);
    } else if (kind === 'win') {
      osc.type = 'triangle';
      osc.frequency.setValueAtTime(523, now);
      osc.frequency.setValueAtTime(659, now + 0.11);
      osc.frequency.setValueAtTime(784, now + 0.22);
      osc.frequency.setValueAtTime(1046, now + 0.33);
      gain.gain.setValueAtTime(0.14, now);
      gain.gain.exponentialRampToValueAtTime(0.001, now + 0.62);
      osc.start(now);
      osc.stop(now + 0.64);
    }
  } catch {
    // Audio optional
  }
}

export const BombItCanvasStage: React.FC<BombItCanvasStageProps> = ({
  snapshot,
  selfId,
  soundEnabled,
  controls,
  pauseInput = false,
  spectatingId = null,
  onInputChange,
  onTriggerAction,
}) => {
  const outerRef = useRef<HTMLDivElement | null>(null);
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const [boardSize, setBoardSize] = useState<{ w: number; h: number }>({ w: 728, h: 616 });
  const [isTouchDevice, setIsTouchDevice] = useState(false);

  const particlesRef = useRef<LocalParticle[]>([]);
  const scorchRef = useRef<ScorchDecal[]>([]);
  const cratePopsRef = useRef<CrateBreakPop[]>([]);
  const seenEffectsRef = useRef<Set<string>>(new Set());
  const seenExplosionsRef = useRef<Set<string>>(new Set());
  const floorCacheRef = useRef<{ key: string; hasImg: boolean; canvas: HTMLCanvasElement } | null>(null);

  // Track SFX diffs & spawn rich layered particles for explosions, crates, pickups, KOs, confetti
  const prevCountsRef = useRef({
    bombs: 0,
    explosions: 0,
    alive: 4,
    pickups: 0,
    phase: snapshot.phase,
    matchId: snapshot.matchId,
  });

  useEffect(() => {
    const prev = prevCountsRef.current;
    if (prev.matchId !== snapshot.matchId) {
      particlesRef.current = [];
      scorchRef.current = [];
      cratePopsRef.current = [];
      seenEffectsRef.current.clear();
      seenExplosionsRef.current.clear();
    }

    const aliveNow = snapshot.fighters.filter((f) => f.alive).length;
    const totalPickups = snapshot.fighters.reduce((sum, f) => sum + f.itemsCollected, 0);

    if (snapshot.bombs.length > prev.bombs) playSynthSfx(soundEnabled, 'place');
    if (snapshot.explosions.length > prev.explosions) playSynthSfx(soundEnabled, 'boom');
    if (totalPickups > prev.pickups) playSynthSfx(soundEnabled, 'pickup');
    if (aliveNow < prev.alive) playSynthSfx(soundEnabled, 'ko');
    if (snapshot.phase === 'finished' && prev.phase !== 'finished') {
      const winner = snapshot.fighters.find((f) => f.slot === snapshot.winnerSlot);
      if (winner && winner.id === selfId) playSynthSfx(soundEnabled, 'win');
    }

    // Spawn scorch decals + lingering smoke puffs for newly added explosions
    const themeKeys = MAP_SPRITE_KEYS[snapshot.mapId];
    for (const ex of snapshot.explosions) {
      const ek = `${snapshot.matchId}_${ex.col}_${ex.row}_${ex.ownerSlot}_${Math.round(ex.maxTtlMs)}`;
      if (!seenExplosionsRef.current.has(ek)) {
        seenExplosionsRef.current.add(ek);
        if (scorchRef.current.length > 42) scorchRef.current.shift();
        scorchRef.current.push({ col: ex.col, row: ex.row, alpha: 0.55 });
        for (let i = 0; i < 3; i += 1) {
          particlesRef.current.push({
            x: ex.col + 0.5 + (Math.random() - 0.5) * 0.4,
            y: ex.row + 0.5 + (Math.random() - 0.5) * 0.4,
            vx: (Math.random() - 0.5) * 0.9,
            vy: -0.6 - Math.random() * 1.1,
            size: 0.24 + Math.random() * 0.16,
            color: '#475569',
            rot: Math.random() * Math.PI * 2,
            vrot: (Math.random() - 0.5) * 2.4,
            life: 0.55 + Math.random() * 0.35,
            maxLife: 0.9,
            kind: 'smoke',
          });
        }
        // Bright flying ember sparks
        for (let i = 0; i < 3; i += 1) {
          const ang = Math.random() * Math.PI * 2;
          const spd = 1.4 + Math.random() * 2.4;
          particlesRef.current.push({
            x: ex.col + 0.5,
            y: ex.row + 0.5,
            vx: Math.cos(ang) * spd,
            vy: Math.sin(ang) * spd - 0.5,
            size: 0.08 + Math.random() * 0.05,
            color: Math.random() > 0.4 ? '#FEF08A' : '#FB923C',
            rot: 0,
            vrot: 0,
            life: 0.32 + Math.random() * 0.22,
            maxLife: 0.54,
            kind: 'spark',
          });
        }
      }
    }

    // Spawn rich shards / confetti / ghost clouds from authoritative burst effects
    for (const fx of snapshot.effects) {
      if (seenEffectsRef.current.has(fx.id)) continue;
      seenEffectsRef.current.add(fx.id);
      if (fx.kind === 'crate') {
        const col = Math.floor(fx.x);
        const row = Math.floor(fx.y);
        const useAlt = hash2d(col + 1.3, row + 2.7) > 0.48;
        // Bouncy cartoon pop-break sprite animation right at the destroyed crate tile
        cratePopsRef.current.push({
          x: fx.x,
          y: fx.y,
          useAlt,
          life: 0.28,
          maxLife: 0.28,
          glow: themeKeys.popGlow,
          rotDir: Math.random() > 0.5 ? 1 : -1,
        });
        // Rounded dual-color bouncing cartoon fragments with thick ink outlines
        for (let i = 0; i < 9; i += 1) {
          const ang = (i / 9) * Math.PI * 2 + (Math.random() - 0.5) * 0.42;
          const spd = 1.1 + Math.random() * 2.1;
          particlesRef.current.push({
            x: fx.x + (Math.random() - 0.5) * 0.16,
            y: fx.y + (Math.random() - 0.5) * 0.14,
            vx: Math.cos(ang) * spd,
            vy: Math.sin(ang) * spd - 2.3,
            size: 0.15 + Math.random() * 0.09,
            color: i % 2 === 0 ? themeKeys.shardColor : themeKeys.shardColorB,
            edge: themeKeys.shardEdge,
            floorY: fx.y + 0.34 + Math.random() * 0.08,
            bounced: false,
            rot: Math.random() * Math.PI,
            vrot: (Math.random() - 0.5) * 11,
            life: 0.58 + Math.random() * 0.26,
            maxLife: 0.84,
            kind: 'shard',
          });
        }
        // Cute puffy white cartoon dust clouds around pop burst
        for (let i = 0; i < 5; i += 1) {
          const ang = (i / 5) * Math.PI * 2 + Math.random() * 0.4;
          const spd = 0.7 + Math.random() * 1.1;
          particlesRef.current.push({
            x: fx.x + Math.cos(ang) * 0.14,
            y: fx.y + Math.sin(ang) * 0.14,
            vx: Math.cos(ang) * spd,
            vy: Math.sin(ang) * spd - 0.5,
            size: 0.18 + Math.random() * 0.11,
            color: i % 2 === 0 ? '#FFFFFF' : themeKeys.popGlow,
            edge: themeKeys.shardEdge,
            rot: 0,
            vrot: 0,
            life: 0.38 + Math.random() * 0.14,
            maxLife: 0.52,
            kind: 'puff',
          });
        }
        // Playful golden 4-point cartoon burst stars
        for (let i = 0; i < 4; i += 1) {
          const ang = (i / 4) * Math.PI * 2 + Math.PI / 4 + (Math.random() - 0.5) * 0.3;
          const spd = 1.6 + Math.random() * 1.2;
          particlesRef.current.push({
            x: fx.x,
            y: fx.y,
            vx: Math.cos(ang) * spd,
            vy: Math.sin(ang) * spd - 1.0,
            size: 0.14 + Math.random() * 0.06,
            color: i % 2 === 0 ? '#FEF08A' : '#FFFFFF',
            edge: themeKeys.shardEdge,
            rot: Math.random() * Math.PI,
            vrot: (Math.random() - 0.5) * 6,
            life: 0.44 + Math.random() * 0.16,
            maxLife: 0.6,
            kind: 'star',
          });
        }
      } else if (fx.kind === 'pickup') {
        for (let i = 0; i < 8; i += 1) {
          const ang = (i / 8) * Math.PI * 2;
          particlesRef.current.push({
            x: fx.x,
            y: fx.y,
            vx: Math.cos(ang) * 1.6,
            vy: Math.sin(ang) * 1.2 - 1.1,
            size: 0.1,
            color: '#FEF08A',
            rot: 0,
            vrot: 4,
            life: 0.45,
            maxLife: 0.45,
            kind: 'spark',
          });
        }
      } else if (fx.kind === 'ko') {
        for (let i = 0; i < 10; i += 1) {
          const ang = (i / 10) * Math.PI * 2;
          particlesRef.current.push({
            x: fx.x,
            y: fx.y,
            vx: Math.cos(ang) * 1.8,
            vy: Math.sin(ang) * 1.5 - 0.8,
            size: 0.25 + Math.random() * 0.15,
            color: i % 2 === 0 ? '#FFFFFF' : '#E2E8F0',
            rot: Math.random() * 6,
            vrot: (Math.random() - 0.5) * 3,
            life: 0.72,
            maxLife: 0.72,
            kind: 'smoke',
          });
        }
        particlesRef.current.push({
          x: fx.x,
          y: fx.y - 0.1,
          vx: 0,
          vy: -1.4,
          size: 0.48,
          color: '#FFFFFF',
          rot: 0,
          vrot: 0,
          life: 1.15,
          maxLife: 1.15,
          kind: 'ghost',
        });
      } else if (fx.kind === 'shield_pop') {
        for (let i = 0; i < 12; i += 1) {
          const ang = (i / 12) * Math.PI * 2;
          particlesRef.current.push({
            x: fx.x,
            y: fx.y,
            vx: Math.cos(ang) * 2.4,
            vy: Math.sin(ang) * 2.2,
            size: 0.13,
            color: i % 2 === 0 ? '#7DD3FC' : '#FFFFFF',
            edge: '#0284C7',
            rot: 0,
            vrot: 6,
            life: 0.42,
            maxLife: 0.42,
            kind: 'star',
          });
        }
      } else if (fx.kind === 'coin' || fx.kind === 'zone') {
        const sparkColor = fx.kind === 'coin' ? '#FDE047' : '#4ADE80';
        for (let i = 0; i < 10; i += 1) {
          const ang = (i / 10) * Math.PI * 2;
          particlesRef.current.push({
            x: fx.x,
            y: fx.y,
            vx: Math.cos(ang) * 1.9,
            vy: Math.sin(ang) * 1.5 - 1.3,
            size: 0.12,
            color: i % 2 === 0 ? sparkColor : '#FFFFFF',
            edge: fx.kind === 'coin' ? '#92400E' : '#14532D',
            rot: 0,
            vrot: 5,
            life: 0.5,
            maxLife: 0.5,
            kind: 'star',
          });
        }
      } else if (fx.kind === 'confetti') {
        const colors = ['#FACC15', '#38BDF8', '#F472B6', '#34D399', '#FB923C', '#FFFFFF'];
        for (let i = 0; i < 28; i += 1) {
          const ang = Math.random() * Math.PI * 2;
          const spd = 1.4 + Math.random() * 3.1;
          particlesRef.current.push({
            x: fx.x,
            y: fx.y,
            vx: Math.cos(ang) * spd,
            vy: Math.sin(ang) * spd - 2.4,
            size: 0.13 + Math.random() * 0.08,
            color: colors[i % colors.length],
            rot: Math.random() * Math.PI,
            vrot: (Math.random() - 0.5) * 10,
            life: 1.4 + Math.random() * 0.8,
            maxLife: 2.2,
            kind: 'confetti',
          });
        }
      }
    }

    prevCountsRef.current = {
      bombs: snapshot.bombs.length,
      explosions: snapshot.explosions.length,
      alive: aliveNow,
      pickups: totalPickups,
      phase: snapshot.phase,
      matchId: snapshot.matchId,
    };
  }, [snapshot, selfId, soundEnabled]);

  useEffect(() => {
    const detectTouch = () => {
      setIsTouchDevice(
        window.matchMedia('(pointer: coarse)').matches ||
          'ontouchstart' in window ||
          window.innerWidth <= 860,
      );
    };
    detectTouch();
    window.addEventListener('resize', detectTouch);
    return () => window.removeEventListener('resize', detectTouch);
  }, []);

  useEffect(() => {
    const updateSize = () => {
      const el = outerRef.current;
      if (!el) return;
      const rect = el.getBoundingClientRect();
      const aspect = BOMB_IT_COLS / BOMB_IT_ROWS;
      const maxW = Math.max(260, rect.width - 10);
      const maxH = Math.max(220, rect.height - 10);
      let w = maxW;
      let h = w / aspect;
      if (h > maxH) {
        h = maxH;
        w = h * aspect;
      }
      setBoardSize({ w: Math.floor(w), h: Math.floor(h) });
    };
    updateSize();
    const ro = new ResizeObserver(updateSize);
    if (outerRef.current) ro.observe(outerRef.current);
    window.addEventListener('resize', updateSize);
    return () => {
      ro.disconnect();
      window.removeEventListener('resize', updateSize);
    };
  }, []);

  // Customizable Keyboard Listener — reads `controls` dynamically (WASD + Arrows BOTH default!)
  const controlsRef = useRef<BombItControlsMap>(controls);
  controlsRef.current = controls;
  const pressedCodesRef = useRef<Set<string>>(new Set());
  const touchVecRef = useRef({ up: false, down: false, left: false, right: false });

  const emitDirectional = () => {
    const c = controlsRef.current;
    const held = pressedCodesRef.current;
    onInputChange({
      up: c.up.some((k) => held.has(k)) || touchVecRef.current.up,
      down: c.down.some((k) => held.has(k)) || touchVecRef.current.down,
      left: c.left.some((k) => held.has(k)) || touchVecRef.current.left,
      right: c.right.some((k) => held.has(k)) || touchVecRef.current.right,
      placeBomb: false,
      punch: false,
      kick: false,
    });
  };

  useEffect(() => {
    if (pauseInput) {
      pressedCodesRef.current.clear();
      emitDirectional();
      return;
    }

    const onKeyDown = (e: KeyboardEvent) => {
      const tag = (e.target as HTMLElement | null)?.tagName;
      if (tag === 'INPUT' || tag === 'TEXTAREA') return;

      const c = controlsRef.current;
      const code = e.code;

      const isBoundMove =
        c.up.includes(code) ||
        c.down.includes(code) ||
        c.left.includes(code) ||
        c.right.includes(code);

      if (isBoundMove || code.startsWith('Arrow') || code === 'Space') {
        e.preventDefault();
      }

      if (isBoundMove) {
        if (!pressedCodesRef.current.has(code)) {
          pressedCodesRef.current.add(code);
          emitDirectional();
        }
        return;
      }

      if (!e.repeat) {
        if (c.bomb.includes(code)) {
          onTriggerAction('bomb');
        } else if (c.punch.includes(code)) {
          onTriggerAction('punch');
          playSynthSfx(soundEnabled, 'punch');
        } else if (c.kick.includes(code)) {
          onTriggerAction('kick');
          playSynthSfx(soundEnabled, 'kick');
        }
      }
    };

    const onKeyUp = (e: KeyboardEvent) => {
      if (pressedCodesRef.current.delete(e.code)) {
        emitDirectional();
      }
    };

    const onBlur = () => {
      pressedCodesRef.current.clear();
      emitDirectional();
    };

    window.addEventListener('keydown', onKeyDown);
    window.addEventListener('keyup', onKeyUp);
    window.addEventListener('blur', onBlur);
    return () => {
      window.removeEventListener('keydown', onKeyDown);
      window.removeEventListener('keyup', onKeyUp);
      window.removeEventListener('blur', onBlur);
    };
  }, [onInputChange, onTriggerAction, pauseInput, soundEnabled]);

  // Mobile virtual joystick
  const joyRef = useRef<HTMLDivElement | null>(null);
  const joyActiveIdRef = useRef<number | null>(null);
  const [joyKnob, setJoyKnob] = useState<{ x: number; y: number }>({ x: 0, y: 0 });

  const updateJoystickFromClientPoint = (clientX: number, clientY: number) => {
    const el = joyRef.current;
    if (!el) return;
    const rect = el.getBoundingClientRect();
    const cx = rect.left + rect.width / 2;
    const cy = rect.top + rect.height / 2;
    const maxR = rect.width * 0.34;
    const dx = clientX - cx;
    const dy = clientY - cy;
    const dist = Math.hypot(dx, dy);
    const clampedDist = Math.min(dist, maxR);
    const angle = Math.atan2(dy, dx);
    setJoyKnob({
      x: Math.cos(angle) * clampedDist,
      y: Math.sin(angle) * clampedDist,
    });
    const dead = maxR * 0.28;
    touchVecRef.current = {
      left: dx < -dead,
      right: dx > dead,
      up: dy < -dead,
      down: dy > dead,
    };
    emitDirectional();
  };

  const resetJoystick = () => {
    joyActiveIdRef.current = null;
    setJoyKnob({ x: 0, y: 0 });
    touchVecRef.current = { up: false, down: false, left: false, right: false };
    emitDirectional();
  };

  const theme = useMemo(() => BOMB_IT_MAPS[snapshot.mapId], [snapshot.mapId]);
  const snapshotRef = useRef(snapshot);
  snapshotRef.current = snapshot;

  // High-DPI Commercial Arcade Sprite Renderer
  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const dpr = Math.min(2, window.devicePixelRatio || 1);
    canvas.width = Math.round(boardSize.w * dpr);
    canvas.height = Math.round(boardSize.h * dpr);

    const sprites = getSpriteBank();
    const floorKey = `${snapshot.mapId}_${boardSize.w}_${boardSize.h}_${dpr}`;
    const initialFloorImg = sprites[MAP_SPRITE_KEYS[snapshot.mapId].floor];
    const initialHasImg = isImgReady(initialFloorImg);
    if (!floorCacheRef.current || floorCacheRef.current.key !== floorKey || floorCacheRef.current.hasImg !== initialHasImg) {
      floorCacheRef.current = {
        key: floorKey,
        hasImg: initialHasImg,
        canvas: buildTexturedFloorCanvas(snapshot.mapId, boardSize.w, boardSize.h, dpr, initialFloorImg),
      };
    }

    let raf = 0;
    let lastNow = performance.now();
    let fuseSparkAcc = 0;
    let ambientAcc = 0;

    const render = (now: number) => {
      const ctx = canvas.getContext('2d');
      if (!ctx) return;
      const dt = Math.min(0.05, Math.max(0.004, (now - lastNow) / 1000));
      lastNow = now;

      const snap = snapshotRef.current;
      const mapSprites = MAP_SPRITE_KEYS[snap.mapId];
      const floorImg = sprites[mapSprites.floor];
      const solidImg = sprites[mapSprites.solid];
      const crateImg = sprites[mapSprites.crate];
      const crateBImg = sprites[mapSprites.crateB];
      const bombImg = sprites.bomb;
      const expImg = sprites.fx_explosion;
      const impactImg = sprites.fx_impact;

      const tw = boardSize.w / BOMB_IT_COLS;
      const th = boardSize.h / BOMB_IT_ROWS;
      const t = Math.min(tw, th);

      // Rebuild offscreen floor cache the instant bespoke floor_*.jpg finishes loading!
      const liveFloorReady = isImgReady(floorImg);
      const liveFloorKey = `${snap.mapId}_${boardSize.w}_${boardSize.h}_${dpr}`;
      if (
        !floorCacheRef.current ||
        floorCacheRef.current.key !== liveFloorKey ||
        floorCacheRef.current.hasImg !== liveFloorReady
      ) {
        floorCacheRef.current = {
          key: liveFloorKey,
          hasImg: liveFloorReady,
          canvas: buildTexturedFloorCanvas(snap.mapId, boardSize.w, boardSize.h, dpr, floorImg),
        };
      }

      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      ctx.clearRect(0, 0, boardSize.w, boardSize.h);

      // Subtle camera shake on detonations
      const shake = snap.shakeIntensity * 8;
      if (shake > 0.25) {
        ctx.translate((Math.random() - 0.5) * shake, (Math.random() - 0.5) * shake);
      }

      // 1. Pre-rendered Cartoon arena floor canvas
      if (floorCacheRef.current) {
        ctx.drawImage(floorCacheRef.current.canvas, 0, 0, boardSize.w, boardSize.h);
      }

      // 1b. Crisp active-tile corner brackets under local player so true tile & bomb drop spot match 100% visually
      const selfLive = snap.fighters.find((f) => f.id === selfId && f.alive);
      if (selfLive && snap.phase === 'playing') {
        const sc = Math.max(0, Math.min(BOMB_IT_COLS - 1, Math.floor(selfLive.x)));
        const sr = Math.max(0, Math.min(BOMB_IT_ROWS - 1, Math.floor(selfLive.y)));
        const tx = sc * tw;
        const ty = sr * th;
        const pad = 2.5;
        const arm = Math.max(6, t * 0.22);
        const pulse = 0.52 + Math.sin(now * 0.008) * 0.16;
        ctx.save();
        ctx.fillStyle = `rgba(255, 255, 255, ${0.1 * pulse})`;
        ctx.fillRect(tx + 1, ty + 1, tw - 2, th - 2);
        ctx.strokeStyle = selfLive.accent;
        ctx.globalAlpha = pulse + 0.22;
        ctx.lineWidth = Math.max(2, t * 0.05);
        ctx.lineCap = 'round';
        ctx.beginPath();
        // TL
        ctx.moveTo(tx + pad, ty + pad + arm);
        ctx.lineTo(tx + pad, ty + pad);
        ctx.lineTo(tx + pad + arm, ty + pad);
        // TR
        ctx.moveTo(tx + tw - pad - arm, ty + pad);
        ctx.lineTo(tx + tw - pad, ty + pad);
        ctx.lineTo(tx + tw - pad, ty + pad + arm);
        // BL
        ctx.moveTo(tx + pad, ty + th - pad - arm);
        ctx.lineTo(tx + pad, ty + th - pad);
        ctx.lineTo(tx + pad + arm, ty + th - pad);
        // BR
        ctx.moveTo(tx + tw - pad - arm, ty + th - pad);
        ctx.lineTo(tx + tw - pad, ty + th - pad);
        ctx.lineTo(tx + tw - pad, ty + th - pad - arm);
        ctx.stroke();
        ctx.restore();
      }

      // 2. Lingering scorch decals from explosions (softly fade away)
      for (let i = scorchRef.current.length - 1; i >= 0; i -= 1) {
        const sc = scorchRef.current[i];
        sc.alpha -= dt * 0.04;
        if (sc.alpha <= 0.02) {
          scorchRef.current.splice(i, 1);
          continue;
        }
        const cx = (sc.col + 0.5) * tw;
        const cy = (sc.row + 0.5) * th;
        const sg = ctx.createRadialGradient(cx, cy, t * 0.04, cx, cy, t * 0.48);
        sg.addColorStop(0, `rgba(15, 10, 8, ${sc.alpha})`);
        sg.addColorStop(0.65, `rgba(38, 24, 16, ${sc.alpha * 0.45})`);
        sg.addColorStop(1, 'rgba(0,0,0,0)');
        ctx.fillStyle = sg;
        ctx.beginPath();
        ctx.arc(cx, cy, t * 0.48, 0, Math.PI * 2);
        ctx.fill();
      }

      // 2b. Bomb It 6 Mode: Glowing Green Zones (capture ring with progress arc & owner accent!)
      if (snap.greenZones && snap.greenZones.length > 0) {
        for (const z of snap.greenZones) {
          const cx = (z.col + 0.5) * tw;
          const cy = (z.row + 0.5) * th;
          const pulse = 0.85 + Math.sin(now * 0.007 + z.col * 2) * 0.15;
          const owner = z.ownerSlot !== null ? snap.fighters.find((f) => f.slot === z.ownerSlot) : undefined;
          const ringColor = owner ? owner.accent : '#22C55E';

          ctx.save();
          // Floor radial glow
          const zg = ctx.createRadialGradient(cx, cy, t * 0.08, cx, cy, t * 0.56);
          zg.addColorStop(0, 'rgba(74, 222, 128, 0.55)');
          zg.addColorStop(0.7, 'rgba(16, 185, 129, 0.25)');
          zg.addColorStop(1, 'rgba(16, 185, 129, 0)');
          ctx.fillStyle = zg;
          ctx.beginPath();
          ctx.arc(cx, cy, t * 0.56 * pulse, 0, Math.PI * 2);
          ctx.fill();

          // Glossy rounded square zone border
          ctx.strokeStyle = '#4ADE80';
          ctx.lineWidth = Math.max(2.5, t * 0.075);
          ctx.beginPath();
          ctx.roundRect(z.col * tw + 4, z.row * th + 4, tw - 8, th - 8, t * 0.22);
          ctx.stroke();

          // Radial capture progress arc
          ctx.strokeStyle = ringColor;
          ctx.lineWidth = Math.max(3.5, t * 0.095);
          ctx.beginPath();
          ctx.arc(cx, cy, t * 0.36, -Math.PI / 2, -Math.PI / 2 + Math.PI * 2 * Math.max(0.06, z.progress));
          ctx.stroke();

          // Center flag dot
          ctx.fillStyle = z.progress > 0 ? '#FEF08A' : '#DCFCE7';
          ctx.beginPath();
          ctx.arc(cx, cy, t * (0.1 + 0.04 * pulse), 0, Math.PI * 2);
          ctx.fill();
          ctx.restore();
        }
      }

      // 3. Emit live fuse sparks from bombs & ambient map motes
      fuseSparkAcc += dt;
      if (fuseSparkAcc > 0.045) {
        fuseSparkAcc = 0;
        for (const b of snap.bombs) {
          particlesRef.current.push({
            x: b.x + 0.16,
            y: b.y - 0.34,
            vx: (Math.random() - 0.5) * 1.4,
            vy: -0.9 - Math.random() * 1.2,
            size: 0.075,
            color: Math.random() > 0.4 ? '#FEF08A' : '#FB923C',
            rot: 0,
            vrot: 0,
            life: 0.24,
            maxLife: 0.24,
            kind: 'spark',
          });
          if (b.vx !== 0 || b.vy !== 0) {
            particlesRef.current.push({
              x: b.x,
              y: b.y + 0.2,
              vx: -b.vx * 0.08 + (Math.random() - 0.5) * 0.4,
              vy: -0.25,
              size: 0.18,
              color: 'rgba(255,255,255,0.55)',
              rot: 0,
              vrot: 1,
              life: 0.3,
              maxLife: 0.3,
              kind: 'smoke',
            });
          }
        }
      }

      ambientAcc += dt;
      if (ambientAcc > 0.28 && particlesRef.current.length < 140) {
        ambientAcc = 0;
        particlesRef.current.push({
          x: 1 + Math.random() * (BOMB_IT_COLS - 2),
          y: snap.mapId === 'lava_forge' ? BOMB_IT_ROWS - 1 : 1 + Math.random() * (BOMB_IT_ROWS - 2),
          vx: (Math.random() - 0.5) * 0.35,
          vy: snap.mapId === 'lava_forge' ? -0.9 - Math.random() * 0.5 : -0.18 - Math.random() * 0.22,
          size: 0.055 + Math.random() * 0.04,
          color: mapSprites.ambientColor,
          rot: 0,
          vrot: 0,
          life: 2.4,
          maxLife: 2.4,
          kind: 'ambient',
        });
      }

      // 4. Cute Cartoon Solid Pillars & Dual-Variation Destructible Crates (flush inside logical tile bounds!)
      for (let r = 0; r < BOMB_IT_ROWS; r += 1) {
        for (let c = 0; c < BOMB_IT_COLS; c += 1) {
          const tile = snap.grid[r]?.[c];
          if (tile === 'floor') continue;

          const x = c * tw;
          const y = r * th;
          const cx = x + tw / 2;
          const cy = y + th / 2;

          // Grounded contact shadow strictly inside tile footprint
          ctx.fillStyle = tile === 'solid' ? 'rgba(15, 23, 42, 0.33)' : 'rgba(15, 23, 42, 0.24)';
          ctx.beginPath();
          ctx.ellipse(
            cx,
            y + th * 0.90,
            tw * (tile === 'solid' ? 0.44 : 0.40),
            th * (tile === 'solid' ? 0.12 : 0.10),
            0,
            0,
            Math.PI * 2,
          );
          ctx.fill();

          if (tile === 'solid') {
            if (isImgReady(solidImg)) {
              const s = Math.min(tw, th) * 1.01;
              ctx.drawImage(solidImg, cx - s / 2, cy - s / 2 - 1, s, s);
            } else {
              ctx.fillStyle = theme.solidTop;
              ctx.fillRect(x + 1, y + 1, tw - 2, th - 2);
            }
          } else if (tile === 'crate') {
            // Deterministic per-tile variation so crates look varied and alive without flickering
            const useAlt = hash2d(c + 1.3, r + 2.7) > 0.48;
            const pickedCrateImg = useAlt && isImgReady(crateBImg) ? crateBImg : crateImg;
            if (isImgReady(pickedCrateImg)) {
              const s = Math.min(tw, th) * 0.96;
              ctx.drawImage(pickedCrateImg, cx - s / 2, cy - s / 2, s, s);
            } else {
              ctx.fillStyle = theme.crateTop;
              ctx.fillRect(x + 2, y + 2, tw - 4, th - 4);
            }
          }
        }
      }

      // 4b. Charming Cartoon Crate Pop-Break Animation (bouncy squash/flash before shards scatter)
      for (let i = cratePopsRef.current.length - 1; i >= 0; i -= 1) {
        const pop = cratePopsRef.current[i];
        pop.life -= dt;
        if (pop.life <= 0) {
          cratePopsRef.current.splice(i, 1);
          continue;
        }
        const p = 1 - pop.life / pop.maxLife; // 0 -> 1
        const px = pop.x * tw;
        const py = pop.y * th;
        const popImg = pop.useAlt && isImgReady(crateBImg) ? crateBImg : crateImg;

        ctx.save();
        // Expanding cartoon pop ring
        ctx.strokeStyle = pop.glow;
        ctx.globalAlpha = Math.max(0, (1 - p) * 0.9);
        ctx.lineWidth = Math.max(2, t * 0.07 * (1 - p));
        ctx.beginPath();
        ctx.arc(px, py, t * (0.28 + p * 0.44), 0, Math.PI * 2);
        ctx.stroke();

        // Bouncy squashing/expanding crate ghost fading out quickly
        if (isImgReady(popImg) && p < 0.72) {
          const gp = p / 0.72;
          const scaleX = gp < 0.35 ? 1 + gp * 0.75 : 1.26 - (gp - 0.35) * 1.1;
          const scaleY = gp < 0.35 ? 1 - gp * 0.42 : 0.85 + Math.sin((gp - 0.35) * Math.PI) * 0.38;
          ctx.translate(px, py - Math.sin(gp * Math.PI) * t * 0.14);
          ctx.rotate(pop.rotDir * gp * 0.24);
          ctx.scale(Math.max(0.2, scaleX), Math.max(0.2, scaleY));
          ctx.globalAlpha = Math.max(0, 1 - gp * gp);
          const s = Math.min(tw, th) * 0.96;
          ctx.drawImage(popImg, -s / 2, -s / 2, s, s);
        }
        ctx.restore();
      }

      // 5. Real Illustrated Power-Up Sprites with Rotating Sunbeam Halo
      for (const pu of snap.powerUps) {
        const meta = POWER_UP_META[pu.kind];
        const puImg = sprites[`pu_${pu.kind}`];
        const bob = Math.sin(now * 0.006 + pu.col * 1.4 + pu.row) * t * 0.065;
        const cx = (pu.col + 0.5) * tw;
        const cy = (pu.row + 0.5) * th + bob;
        const size = t * 0.88;

        ctx.save();
        // Ground shadow
        ctx.fillStyle = 'rgba(15, 23, 42, 0.28)';
        ctx.beginPath();
        ctx.ellipse(cx, (pu.row + 0.5) * th + t * 0.28, t * 0.26, t * 0.09, 0, 0, Math.PI * 2);
        ctx.fill();

        // Soft glowing aura
        const glowGrad = ctx.createRadialGradient(cx, cy, t * 0.08, cx, cy, t * 0.5);
        glowGrad.addColorStop(0, meta.glow);
        glowGrad.addColorStop(1, 'rgba(255,255,255,0)');
        ctx.fillStyle = glowGrad;
        ctx.beginPath();
        ctx.arc(cx, cy, t * 0.5, 0, Math.PI * 2);
        ctx.fill();

        // Rotating sunburst rays
        ctx.save();
        ctx.translate(cx, cy);
        ctx.rotate(now * 0.0018);
        ctx.fillStyle = 'rgba(254, 240, 138, 0.34)';
        for (let k = 0; k < 6; k += 1) {
          ctx.rotate(Math.PI / 3);
          ctx.beginPath();
          ctx.moveTo(0, 0);
          ctx.lineTo(-t * 0.07, -t * 0.44);
          ctx.lineTo(t * 0.07, -t * 0.44);
          ctx.closePath();
          ctx.fill();
        }
        ctx.restore();

        if (isImgReady(puImg)) {
          ctx.drawImage(puImg, cx - size / 2, cy - size / 2, size, size);
        }
        ctx.restore();
      }

      // 5b. Bomb It 6 Mode: Treasure Trail 3D Spinning Gold Coins
      if (snap.coins && snap.coins.length > 0) {
        const coinImg = sprites.pu_coin;
        for (const cn of snap.coins) {
          const cx = (cn.col + 0.5) * tw;
          const bob = Math.sin(now * 0.007 + cn.col * 1.7 + cn.row) * t * 0.08;
          const cy = (cn.row + 0.5) * th + bob;
          const spinScaleX = 0.65 + Math.abs(Math.cos(now * 0.005 + cn.col + cn.row)) * 0.35;
          ctx.save();
          ctx.fillStyle = 'rgba(15, 23, 42, 0.28)';
          ctx.beginPath();
          ctx.ellipse(cx, (cn.row + 0.5) * th + t * 0.28, t * 0.23, t * 0.08, 0, 0, Math.PI * 2);
          ctx.fill();

          const cg = ctx.createRadialGradient(cx, cy, t * 0.04, cx, cy, t * 0.46);
          cg.addColorStop(0, 'rgba(250, 204, 21, 0.68)');
          cg.addColorStop(1, 'rgba(250, 204, 21, 0)');
          ctx.fillStyle = cg;
          ctx.beginPath();
          ctx.arc(cx, cy, t * 0.46, 0, Math.PI * 2);
          ctx.fill();

          ctx.translate(cx, cy);
          ctx.scale(spinScaleX, 1);
          const sz = t * 0.78;
          if (isImgReady(coinImg)) {
            ctx.drawImage(coinImg, -sz / 2, -sz / 2, sz, sz);
          } else {
            ctx.fillStyle = '#FACC15';
            ctx.strokeStyle = '#92400E';
            ctx.lineWidth = 2;
            ctx.beginPath();
            ctx.arc(0, 0, sz * 0.35, 0, Math.PI * 2);
            ctx.fill();
            ctx.stroke();
          }
          ctx.restore();
        }
      }

      // 5c. Bomb It 6 Mode: Survive Falling Sky-Bomb Warning Reticles & Dropping Bombs!
      if (snap.skyBombs && snap.skyBombs.length > 0) {
        for (const sky of snap.skyBombs) {
          const p = 1 - Math.max(0, Math.min(1, sky.timerMs / sky.maxTimerMs)); // 0 -> 1
          const cx = (sky.col + 0.5) * tw;
          const cy = (sky.row + 0.5) * th;
          ctx.save();
          // Pulsing red danger ring on ground
          const blink = 0.55 + Math.sin(now * (0.015 + p * 0.04)) * 0.35;
          ctx.strokeStyle = `rgba(239, 68, 68, ${blink})`;
          ctx.fillStyle = `rgba(239, 68, 68, ${0.18 + p * 0.24})`;
          ctx.lineWidth = Math.max(2.5, t * 0.065);
          ctx.beginPath();
          ctx.arc(cx, cy, t * (0.48 - p * 0.14), 0, Math.PI * 2);
          ctx.fill();
          ctx.stroke();

          // Crosshair ticks
          ctx.beginPath();
          ctx.moveTo(cx - t * 0.42, cy);
          ctx.lineTo(cx + t * 0.42, cy);
          ctx.moveTo(cx, cy - t * 0.42);
          ctx.lineTo(cx, cy + t * 0.42);
          ctx.stroke();

          // Falling bomb sprite dropping smoothly from sky
          const dropY = cy - (1 - p) * (1 - p) * t * 3.8;
          const bSize = t * (0.62 + p * 0.32);
          if (isImgReady(bombImg)) {
            ctx.globalAlpha = 0.45 + p * 0.55;
            ctx.drawImage(bombImg, cx - bSize / 2, dropY - bSize / 2, bSize, bSize);
          }
          ctx.restore();
        }
      }

      // 6. Real Illustrated Bomb Sprite with Squash-Stretch Pulse, Danger Halo & Arc Lift
      for (const b of snap.bombs) {
        const fuseFrac = Math.max(0, Math.min(1, b.fuseMs / b.maxFuseMs));
        const urgent = fuseFrac < 0.32;
        const pulseRate = urgent ? 0.028 : 0.011;
        const squash = Math.sin(now * pulseRate) * (urgent ? 0.14 : 0.06);
        const arcLift =
          b.arcProgress !== undefined ? Math.sin(b.arcProgress * Math.PI) * t * 1.4 : 0;

        const bx = b.x * tw;
        const by = b.y * th;
        const owner = snap.fighters.find((f) => f.slot === b.ownerSlot);

        // Ground shadow & player accent ring
        ctx.fillStyle = 'rgba(15, 23, 42, 0.38)';
        ctx.beginPath();
        ctx.ellipse(
          bx,
          by + t * 0.25,
          t * 0.30 * (arcLift > 0 ? 0.68 : 1),
          t * 0.12,
          0,
          0,
          Math.PI * 2,
        );
        ctx.fill();

        if (owner) {
          ctx.save();
          ctx.strokeStyle = urgent && Math.sin(now * 0.04) > 0 ? '#EF4444' : owner.accent;
          ctx.lineWidth = Math.max(2, t * 0.06);
          ctx.beginPath();
          ctx.ellipse(bx, by + t * 0.25, t * 0.36, t * 0.15, 0, 0, Math.PI * 2);
          ctx.stroke();
          ctx.restore();
        }

        // Urgent danger heat strobe
        if (urgent) {
          const dangerGrad = ctx.createRadialGradient(bx, by - arcLift, t * 0.08, bx, by - arcLift, t * 0.62);
          dangerGrad.addColorStop(0, `rgba(239, 68, 68, ${0.35 + Math.sin(now * 0.045) * 0.2})`);
          dangerGrad.addColorStop(1, 'rgba(239, 68, 68, 0)');
          ctx.fillStyle = dangerGrad;
          ctx.beginPath();
          ctx.arc(bx, by - arcLift, t * 0.62, 0, Math.PI * 2);
          ctx.fill();
        }

        ctx.save();
        ctx.translate(bx, by - arcLift);
        ctx.scale(1 + squash, 1 - squash * 0.85);
        const s = t * 0.94;
        if (isImgReady(bombImg)) {
          ctx.drawImage(bombImg, -s / 2, -s * 0.56, s, s);
          if (urgent && Math.sin(now * 0.05) > 0.25) {
            ctx.globalCompositeOperation = 'source-atop';
            ctx.fillStyle = 'rgba(239,68,68,0.38)';
            ctx.fillRect(-s / 2, -s / 2, s, s);
          }
        }
        ctx.restore();
      }

      // 7. Layered Animated Fireball Explosions (real fx_explosion.png + animated flame tongues!)
      for (const ex of snap.explosions) {
        const life = Math.max(0, Math.min(1, ex.ttlMs / ex.maxTtlMs));
        const cx = (ex.col + 0.5) * tw;
        const cy = (ex.row + 0.5) * th;

        ctx.save();
        ctx.globalAlpha = Math.min(1, life * 1.6);

        if (ex.dir === 'center') {
          if (isImgReady(expImg)) {
            const s = t * (1.2 + Math.sin((1 - life) * Math.PI) * 0.35);
            ctx.translate(cx, cy);
            ctx.rotate((1 - life) * 0.35);
            ctx.drawImage(expImg, -s / 2, -s / 2, s, s);
          }
        } else {
          // Layered glowing flame jet + starburst sprite at tip
          const isHoriz = ex.dir === 'left' || ex.dir === 'right';
          const thickness = t * (0.5 + 0.32 * Math.sin(life * Math.PI * 0.85));
          const len = (isHoriz ? tw : th) * 1.06;

          ctx.translate(cx, cy);
          const ang =
            ex.dir === 'right' ? 0 : ex.dir === 'down' ? Math.PI / 2 : ex.dir === 'left' ? Math.PI : -Math.PI / 2;
          ctx.rotate(ang);

          const flameGrad = ctx.createLinearGradient(0, -thickness / 2, 0, thickness / 2);
          flameGrad.addColorStop(0, '#DC2626');
          flameGrad.addColorStop(0.24, '#F97316');
          flameGrad.addColorStop(0.5, '#FEF9C3');
          flameGrad.addColorStop(0.76, '#F97316');
          flameGrad.addColorStop(1, '#DC2626');
          ctx.fillStyle = flameGrad;
          ctx.beginPath();
          ctx.roundRect(-len / 2, -thickness / 2, len, thickness, thickness * 0.44);
          ctx.fill();

          // White hot inner streak
          ctx.fillStyle = 'rgba(255, 255, 255, 0.82)';
          ctx.beginPath();
          ctx.roundRect(-len * 0.46, -thickness * 0.16, len * 0.92, thickness * 0.32, thickness * 0.16);
          ctx.fill();

          // Illustrated fireball puff overlapping cell end / center for rich organic look
          if (isImgReady(expImg)) {
            const puff = t * (ex.isEnd ? 0.96 : 0.72) * (0.85 + 0.2 * life);
            ctx.globalAlpha = Math.min(0.92, life * 1.35);
            ctx.drawImage(expImg, (ex.isEnd ? len * 0.06 : 0) - puff / 2, -puff / 2, puff, puff);
          }
        }
        ctx.restore();
      }

      // 8. Real Comic Starburst FX for Punch / Kick / KO
      for (const fx of snap.effects) {
        if (fx.kind !== 'punch' && fx.kind !== 'kick' && fx.kind !== 'ko') continue;
        const p = 1 - Math.max(0, fx.ttlMs / fx.maxTtlMs);
        const cx = fx.x * tw;
        const cy = fx.y * th;
        ctx.save();
        ctx.globalAlpha = Math.max(0, 1 - p * 1.05);
        ctx.translate(cx, cy);
        ctx.rotate(p * 0.8);
        const s = t * (fx.kind === 'ko' ? 1.45 : 0.95) * (0.65 + p * 0.6);
        if (isImgReady(impactImg)) {
          ctx.drawImage(impactImg, -s / 2, -s / 2, s, s);
        }
        ctx.restore();
      }

      // 8b. Bomb It 6 Special Weapon FX: Megahammer Shockwave Ring & Lightning Blaster Beam!
      if (snap.beams && snap.beams.length > 0) {
        for (const bm of snap.beams) {
          const p = 1 - Math.max(0, Math.min(1, bm.ttlMs / bm.maxTtlMs));
          const x1 = bm.x1 * tw;
          const y1 = bm.y1 * th;
          const x2 = bm.x2 * tw;
          const y2 = bm.y2 * th;
          ctx.save();
          if (bm.kind === 'hammer') {
            const rad = t * (0.45 + p * 1.45);
            ctx.strokeStyle = '#C084FC';
            ctx.globalAlpha = Math.max(0, 1 - p);
            ctx.lineWidth = Math.max(4, t * 0.24 * (1 - p * 0.5));
            ctx.beginPath();
            ctx.arc(x1, y1, rad, 0, Math.PI * 2);
            ctx.stroke();

            ctx.strokeStyle = '#FEF08A';
            ctx.lineWidth = Math.max(2, t * 0.1 * (1 - p * 0.4));
            ctx.beginPath();
            ctx.arc(x1, y1, rad * 0.84, 0, Math.PI * 2);
            ctx.stroke();
          } else {
            // Crackling jagged cyan + yellow lightning bolt
            const steps = 8;
            const dx = x2 - x1;
            const dy = y2 - y1;
            const len = Math.max(1, Math.hypot(dx, dy));
            const nx = -dy / len;
            const ny = dx / len;
            ctx.globalAlpha = Math.max(0, 1 - p * 0.9);
            const drawBolt = (color: string, width: number, jitter: number) => {
              ctx.strokeStyle = color;
              ctx.lineWidth = width;
              ctx.lineCap = 'round';
              ctx.lineJoin = 'round';
              ctx.beginPath();
              ctx.moveTo(x1, y1);
              for (let s = 1; s < steps; s += 1) {
                const frac = s / steps;
                const off = (Math.sin(now * 0.09 + s * 4.7) * jitter);
                ctx.lineTo(x1 + dx * frac + nx * off, y1 + dy * frac + ny * off);
              }
              ctx.lineTo(x2, y2);
              ctx.stroke();
            };
            drawBolt('#38BDF8', Math.max(8, t * 0.24), t * 0.18);
            drawBolt('#FEF08A', Math.max(4, t * 0.11), t * 0.12);
            drawBolt('#FFFFFF', Math.max(2, t * 0.05), t * 0.06);
          }
          ctx.restore();
        }
      }

      // 9. Physics Particle Engine (shards, smoke, fuse sparks, ghost, confetti, ambient)
      for (let i = particlesRef.current.length - 1; i >= 0; i -= 1) {
        const pt = particlesRef.current[i];
        pt.life -= dt;
        if (pt.life <= 0) {
          particlesRef.current.splice(i, 1);
          continue;
        }
        pt.x += pt.vx * dt;
        pt.y += pt.vy * dt;
        pt.rot += pt.vrot * dt;

        if (pt.kind === 'shard') {
          pt.vy += 7.2 * dt; // bouncy cartoon gravity
          if (pt.floorY !== undefined && pt.y > pt.floorY && pt.vy > 0 && !pt.bounced) {
            pt.y = pt.floorY;
            pt.vy *= -0.44;
            pt.vx *= 0.65;
            pt.vrot *= 0.5;
            pt.bounced = true;
          }
        } else if (pt.kind === 'confetti') {
          pt.vy += 6.2 * dt;
        } else if (pt.kind === 'smoke' || pt.kind === 'puff') {
          pt.vx *= 0.92;
          pt.vy *= 0.92;
        } else if (pt.kind === 'star') {
          pt.vx *= 0.94;
          pt.vy *= 0.94;
        }

        const alpha = Math.max(0, pt.life / pt.maxLife);
        const px = pt.x * tw;
        const py = pt.y * th;
        const sz = pt.size * t;

        ctx.save();
        ctx.globalAlpha = pt.kind === 'ambient' ? alpha * 0.65 : alpha;
        ctx.translate(px, py);
        ctx.rotate(pt.rot);

        if (pt.kind === 'shard') {
          // Cute rounded Cartoon chunk with glossy highlight & bold outline
          const w = sz * 1.1;
          const h = sz * 0.78;
          ctx.fillStyle = pt.color;
          ctx.strokeStyle = pt.edge || '#1E293B';
          ctx.lineWidth = Math.max(1.6, sz * 0.14);
          ctx.beginPath();
          ctx.roundRect(-w / 2, -h / 2, w, h, Math.min(w, h) * 0.36);
          ctx.fill();
          ctx.stroke();
          ctx.fillStyle = 'rgba(255, 255, 255, 0.55)';
          ctx.beginPath();
          ctx.roundRect(-w * 0.32, -h * 0.34, w * 0.42, h * 0.26, h * 0.14);
          ctx.fill();
        } else if (pt.kind === 'puff') {
          const r = sz * (0.72 + (1 - alpha) * 0.58);
          ctx.fillStyle = pt.color;
          ctx.strokeStyle = pt.edge || 'rgba(15,23,42,0.35)';
          ctx.lineWidth = 1.4;
          ctx.beginPath();
          ctx.arc(0, 0, r, 0, Math.PI * 2);
          ctx.fill();
          ctx.stroke();
        } else if (pt.kind === 'star') {
          const r = sz * (0.65 + alpha * 0.45);
          ctx.fillStyle = pt.color;
          ctx.strokeStyle = pt.edge || '#451A03';
          ctx.lineWidth = 1.3;
          ctx.beginPath();
          ctx.moveTo(0, -r);
          ctx.lineTo(r * 0.3, -r * 0.3);
          ctx.lineTo(r, 0);
          ctx.lineTo(r * 0.3, r * 0.3);
          ctx.lineTo(0, r);
          ctx.lineTo(-r * 0.3, r * 0.3);
          ctx.lineTo(-r, 0);
          ctx.lineTo(-r * 0.3, -r * 0.3);
          ctx.closePath();
          ctx.fill();
          ctx.stroke();
        } else if (pt.kind === 'smoke') {
          ctx.fillStyle = pt.color;
          ctx.beginPath();
          ctx.arc(0, 0, sz * (1.2 - alpha * 0.4), 0, Math.PI * 2);
          ctx.fill();
        } else if (pt.kind === 'spark' || pt.kind === 'ambient') {
          ctx.fillStyle = pt.color;
          ctx.beginPath();
          ctx.arc(0, 0, sz, 0, Math.PI * 2);
          ctx.fill();
        } else if (pt.kind === 'confetti') {
          ctx.fillStyle = pt.color;
          ctx.fillRect(-sz * 0.55, -sz * 0.3, sz * 1.1, sz * 0.6);
        } else if (pt.kind === 'ghost') {
          // Cute cartoon KO cloud spirit puff floating upward
          ctx.fillStyle = 'rgba(255,255,255,0.92)';
          ctx.strokeStyle = '#94A3B8';
          ctx.lineWidth = 1.8;
          ctx.beginPath();
          ctx.arc(0, -sz * 0.12, sz * 0.36, Math.PI, 0);
          ctx.lineTo(sz * 0.36, sz * 0.32);
          ctx.quadraticCurveTo(sz * 0.18, sz * 0.18, 0, sz * 0.32);
          ctx.quadraticCurveTo(-sz * 0.18, sz * 0.18, -sz * 0.36, sz * 0.32);
          ctx.closePath();
          ctx.fill();
          ctx.stroke();
          // Tiny sleepy eyes
          ctx.fillStyle = '#334155';
          ctx.beginPath();
          ctx.arc(-sz * 0.12, -sz * 0.08, sz * 0.055, 0, Math.PI * 2);
          ctx.arc(sz * 0.12, -sz * 0.08, sz * 0.055, 0, Math.PI * 2);
          ctx.fill();
        }
        ctx.restore();
      }

      // 10. Animated per-map Cartoon border props (never block walkable tiles!)
      drawMapBorderProps(ctx, snap.mapId, tw, th, t, now);

      raf = window.requestAnimationFrame(render);
    };

    raf = window.requestAnimationFrame(render);
    return () => window.cancelAnimationFrame(raf);
  }, [boardSize, snapshot.mapId, selfId, theme]);

  const tileSize = Math.min(boardSize.w / BOMB_IT_COLS, boardSize.h / BOMB_IT_ROWS);
  const avatarScale = Math.max(0.72, Math.min(1.95, (tileSize * 1.44) / 46));
  const selfFighter: BombItFighterSnapshot | undefined = snapshot.fighters.find((f) => f.id === selfId);

  return (
    <div
      ref={outerRef}
      className="relative flex w-full flex-1 items-center justify-center overflow-hidden rounded-2xl select-none"
    >
      {/* Full-bleed Panoramic Bomb It 6 Cartoon Surrounding Scenery Backdrop */}
      <img
        src={MAP_SPRITE_KEYS[snapshot.mapId].bg}
        alt=""
        aria-hidden="true"
        className="pointer-events-none absolute inset-0 h-full w-full scale-105 object-cover"
      />
      <div
        aria-hidden="true"
        className="pointer-events-none absolute inset-0"
        style={{
          background:
            'radial-gradient(ellipse at center, rgba(15,23,42,0.14) 0%, rgba(7,12,26,0.52) 100%)',
        }}
      />

      {/* Framed Illustrated Arena Board */}
      <div
        className="relative z-10 overflow-hidden rounded-2xl border-[5px] shadow-[0_24px_64px_rgba(2,6,23,0.8)]"
        style={{
          width: boardSize.w,
          height: boardSize.h,
          borderColor: theme.borderInner,
          boxShadow: `0 24px 64px rgba(2,6,23,0.82), inset 0 0 0 3px rgba(255,255,255,0.34), 0 0 52px ${theme.ambientGlow}`,
        }}
      >
        <canvas ref={canvasRef} className="block h-full w-full" />

        {/* Real GAMEZONE Avatars — ground-contact feet pinned strictly to logical (f.x, f.y) */}
        <div className="pointer-events-none absolute inset-0 overflow-hidden">
          {snapshot.fighters
            .slice()
            .sort((a, b) => a.y - b.y)
            .map((f) => {
              if (!f.alive) return null;
              const isRespawning = (f.respawnMs ?? 0) > 0;
              const isInvuln = (f.invulnMs ?? 0) > 0;
              const px = (f.x / BOMB_IT_COLS) * boardSize.w;
              const py = (f.y / BOMB_IT_ROWS) * boardSize.h;
              const isSelf = f.id === selfId;
              const isSpectated = Boolean(spectatingId && f.id === spectatingId);
              const isHit = f.action === 'hit' || f.stunMs > 0;
              const isAction = f.action === 'place' || f.action === 'punch' || f.action === 'kick' || f.action === 'weapon';
              const isWin = f.action === 'win';
              const ringW = Math.max(26, Math.round(tileSize * 0.78));
              const ringH = Math.max(12, Math.round(tileSize * 0.30));
              const avatarFeetLiftPx = Math.round(avatarScale * 51.5);

              return (
                <div
                  key={f.id}
                  className="pointer-events-none absolute h-0 w-0 will-change-transform"
                  style={{
                    left: px,
                    top: py,
                    zIndex: Math.round(py) + (isSpectated ? 55 : isSelf ? 40 : 10),
                    opacity: isRespawning ? 0.35 : 1,
                  }}
                >
                  {/* Golden Pulsing Spectator Spotlight Ring */}
                  {isSpectated && (
                    <>
                      <div
                        className="pointer-events-none absolute animate-ping rounded-full border-2 border-amber-300"
                        style={{
                          width: Math.round(ringW * 1.48),
                          height: Math.round(ringH * 1.75),
                          left: 0,
                          top: 0,
                          transform: 'translate(-50%, -50%)',
                          opacity: 0.75,
                        }}
                      />
                      <div
                        className="pointer-events-none absolute h-28 w-20 rounded-full blur-md"
                        style={{
                          left: 0,
                          bottom: 2,
                          transform: 'translateX(-50%)',
                          background:
                            'radial-gradient(ellipse at center, rgba(253,224,71,0.36) 0%, transparent 72%)',
                        }}
                      />
                    </>
                  )}

                  {/* Grounded player ring centered EXACTLY on logical coordinate (f.x, f.y) */}
                  <div
                    className="pointer-events-none absolute rounded-full"
                    style={{
                      width: ringW,
                      height: ringH,
                      left: 0,
                      top: 0,
                      transform: 'translate(-50%, -50%)',
                      background: 'rgba(15,23,42,0.34)',
                      border: `2.5px solid ${isSpectated ? '#FACC15' : f.accent}`,
                      boxShadow: isSpectated
                        ? '0 0 18px rgba(250,204,21,0.9)'
                        : isSelf
                          ? `0 0 14px ${f.accent}`
                          : undefined,
                    }}
                  />

                  {/* Energy Bubble Shield Aura when Shield power-up is active! */}
                  {f.hasShield && !isRespawning && (
                    <div
                      className="pointer-events-none absolute animate-pulse rounded-full border-2 border-sky-200"
                      style={{
                        width: Math.max(52, Math.round(tileSize * 1.28)),
                        height: Math.max(58, Math.round(tileSize * 1.40)),
                        left: 0,
                        bottom: -4,
                        transform: 'translateX(-50%)',
                        background:
                          'radial-gradient(ellipse at 35% 30%, rgba(255,255,255,0.48) 0%, rgba(56,189,248,0.22) 55%, rgba(14,165,233,0.4) 100%)',
                        boxShadow: '0 0 18px rgba(56,189,248,0.68)',
                      }}
                    />
                  )}

                  {/* Winner Golden Spotlight Cone */}
                  {isWin && (
                    <div
                      className="pointer-events-none absolute h-28 w-16 animate-pulse rounded-full blur-md"
                      style={{
                        left: 0,
                        bottom: 4,
                        transform: 'translateX(-50%)',
                        background:
                          'radial-gradient(ellipse at center, rgba(253,224,71,0.58) 0%, transparent 72%)',
                      }}
                    />
                  )}

                  {/* Avatar body anchored strictly UP from its feet at (0, 0) */}
                  <div
                    className={
                      isHit
                        ? 'opacity-85 brightness-125'
                        : isInvuln && !isRespawning
                          ? 'animate-pulse opacity-90'
                          : ''
                    }
                    style={{
                      position: 'absolute',
                      left: 0,
                      bottom: 0,
                      transformOrigin: '50% 96%',
                      transform: `translate(-50%, 4%) scale(${avatarScale}) ${
                        isWin
                          ? 'translateY(-4px)'
                          : f.action === 'place'
                            ? 'scaleY(0.88) scaleX(1.1)'
                            : isAction
                              ? 'scale(1.12)'
                              : ''
                      }`,
                    }}
                  >
                    <WorldAvatar
                      username={f.username}
                      level={f.appearance.level}
                      avatarSpecies={f.appearance.avatarSpecies}
                      avatarColor={f.appearance.avatarColor}
                      avatarEyeColor={f.appearance.avatarEyeColor}
                      avatarEyes={f.appearance.avatarEyes}
                      avatarExpression={f.appearance.avatarExpression}
                      avatarHat={f.appearance.avatarHat}
                      avatarOutfit={f.appearance.avatarOutfit}
                      avatarShirt={f.appearance.avatarShirt}
                      avatarPants={f.appearance.avatarPants}
                      avatarShoes={f.appearance.avatarShoes}
                      avatarGlasses={f.appearance.avatarGlasses}
                      avatarCostume={f.appearance.avatarCostume}
                      avatarAccessory={f.appearance.avatarAccessory}
                      personalTransforms={f.appearance.personalTransforms}
                      facing={f.facing}
                      walking={f.moving}
                      isSelf={isSelf}
                      size="xs"
                      showLabel={false}
                    />
                  </div>

                  {/* Floating nameplate positioned independently ABOVE avatar (never shifts foot anchor!) */}
                  <div
                    className="pointer-events-none absolute flex items-center gap-1 rounded-full border px-1.5 py-0.5 text-[9px] font-black whitespace-nowrap shadow-md"
                    style={{
                      left: 0,
                      bottom: Math.max(34, avatarFeetLiftPx - 1),
                      transform: 'translateX(-50%) scale(0.95)',
                      background: isSpectated
                        ? 'rgba(120,53,15,0.95)'
                        : isSelf
                          ? 'rgba(15,23,42,0.92)'
                          : 'rgba(15,23,42,0.8)',
                      borderColor: isSpectated ? '#FACC15' : f.accent,
                      color: isSpectated ? '#FEF08A' : '#FFFFFF',
                    }}
                  >
                    {isWin && <Crown className="h-2.5 w-2.5 text-amber-300" />}
                    {isSpectated && <span className="text-[8px]">👁</span>}
                    <span>{f.username}</span>
                  </div>

                  {/* Spinning dizzy star halo when stunned */}
                  {isHit && (
                    <div
                      className="pointer-events-none absolute h-6 w-12 animate-spin"
                      style={{
                        left: 0,
                        bottom: Math.max(28, avatarFeetLiftPx - 8),
                        transform: 'translateX(-50%)',
                      }}
                    >
                      <span className="absolute left-0 top-1 h-2.5 w-2.5 rotate-45 bg-amber-300 shadow-[0_0_6px_#fde047]" />
                      <span className="absolute right-0 top-1 h-2.5 w-2.5 rotate-45 bg-sky-200 shadow-[0_0_6px_#bae6fd]" />
                    </div>
                  )}
                </div>
              );
            })}
        </div>

        {/* Loading Countdown Banner with Real Emblem Art */}
        {snapshot.phase === 'loading' && (
          <div className="absolute inset-0 z-50 flex flex-col items-center justify-center bg-slate-950/60 backdrop-blur-[2px]">
            <div className="relative flex flex-col items-center">
              <img
                src="/assets/bomb_it/title_emblem.png"
                alt="פוצץ אותה"
                className="w-[300px] max-w-[85%] object-contain drop-shadow-[0_14px_30px_rgba(0,0,0,0.6)]"
              />
              <div className="absolute inset-x-0 top-[53%] -translate-y-1/2 text-center">
                <div className="text-[11px] font-black text-amber-900">{theme.name}</div>
                <div className="text-xl font-black text-slate-950">מתכוננים לקרב!</div>
              </div>
            </div>
          </div>
        )}
      </div>

      {/* Mobile Touch Controls (virtual joystick + illustrated sprite action buttons) */}
      {isTouchDevice && !pauseInput && snapshot.phase === 'playing' && selfFighter?.alive && (
        <>
          <div
            ref={joyRef}
            onTouchStart={(e) => {
              const t0 = e.changedTouches[0];
              if (!t0) return;
              joyActiveIdRef.current = t0.identifier;
              updateJoystickFromClientPoint(t0.clientX, t0.clientY);
            }}
            onTouchMove={(e) => {
              for (let i = 0; i < e.changedTouches.length; i += 1) {
                const tc = e.changedTouches[i];
                if (tc.identifier === joyActiveIdRef.current) {
                  updateJoystickFromClientPoint(tc.clientX, tc.clientY);
                  break;
                }
              }
            }}
            onTouchEnd={resetJoystick}
            onTouchCancel={resetJoystick}
            className="absolute bottom-3 left-3 z-40 flex h-28 w-28 touch-none items-center justify-center rounded-full border-2 border-amber-200/50 bg-slate-950/45 shadow-xl backdrop-blur-sm"
          >
            <div
              className="h-12 w-12 rounded-full border-2 border-white/90 bg-gradient-to-b from-sky-300 to-blue-600 shadow-lg transition-transform duration-75"
              style={{ transform: `translate(${joyKnob.x}px, ${joyKnob.y}px)` }}
            />
          </div>

          <div className="absolute right-3 bottom-3 z-40 flex flex-col items-end gap-2 touch-none">
            <div className="flex items-center gap-2">
              <button
                type="button"
                onTouchStart={(e) => {
                  e.preventDefault();
                  onTriggerAction('punch');
                  playSynthSfx(soundEnabled, 'punch');
                }}
                onClick={() => onTriggerAction('punch')}
                disabled={!selfFighter.canPunch && !selfFighter.weapon}
                className={`relative flex h-15 w-15 flex-col items-center justify-center rounded-full border-2 p-1.5 shadow-lg active:scale-95 ${
                  selfFighter.weapon === 'lightning'
                    ? 'border-yellow-200 bg-sky-600/95'
                    : selfFighter.weapon === 'megahammer'
                      ? 'border-yellow-200 bg-purple-600/95'
                      : selfFighter.canPunch
                        ? 'border-fuchsia-200 bg-purple-700/90'
                        : 'border-white/20 bg-slate-900/60 opacity-45'
                }`}
              >
                <img
                  src={
                    selfFighter.weapon === 'lightning'
                      ? '/assets/bomb_it/pu_lightning.png'
                      : selfFighter.weapon === 'megahammer'
                        ? '/assets/bomb_it/pu_hammer.png'
                        : '/assets/bomb_it/pu_punch.png'
                  }
                  alt="נשק / אגרוף"
                  className="h-9 w-9 object-contain"
                />
                {selfFighter.weapon && selfFighter.weaponCharges > 0 && (
                  <span className="absolute -top-1 -right-1 flex h-5 min-w-5 items-center justify-center rounded-full border border-white bg-amber-400 px-1 text-[10px] font-black text-slate-950">
                    {selfFighter.weaponCharges}
                  </span>
                )}
              </button>
              <button
                type="button"
                onTouchStart={(e) => {
                  e.preventDefault();
                  onTriggerAction('kick');
                  playSynthSfx(soundEnabled, 'kick');
                }}
                onClick={() => onTriggerAction('kick')}
                disabled={!selfFighter.canKick}
                className={`flex h-15 w-15 flex-col items-center justify-center rounded-full border-2 p-1.5 shadow-lg active:scale-95 ${
                  selfFighter.canKick
                    ? 'border-emerald-200 bg-emerald-700/90'
                    : 'border-white/20 bg-slate-900/60 opacity-45'
                }`}
              >
                <img
                  src="/assets/bomb_it/pu_kick.png"
                  alt="בעיטה"
                  className="h-9 w-9 object-contain"
                />
              </button>
            </div>
            <button
              type="button"
              onTouchStart={(e) => {
                e.preventDefault();
                onTriggerAction('bomb');
              }}
              onClick={() => onTriggerAction('bomb')}
              className="flex h-20 w-20 items-center justify-center rounded-full border-4 border-amber-200 bg-gradient-to-b from-orange-500 to-red-600 p-2 shadow-[0_8px_24px_rgba(239,68,68,0.6)] active:scale-95"
            >
              <img
                src="/assets/bomb_it/bomb.png"
                alt="פצצה"
                className="h-14 w-14 object-contain drop-shadow-md"
              />
            </button>
          </div>
        </>
      )}
    </div>
  );
};

export const BombItPowerBadgeRow: React.FC<{ fighter: BombItFighterSnapshot | undefined }> = ({
  fighter,
}) => {
  if (!fighter) return null;
  const activeBombs = fighter.activeBombs ?? 0;
  const availableBombs = Math.max(0, fighter.bombLimit - activeBombs);

  return (
    <div className="flex flex-wrap items-center gap-1.5 text-[11px] font-black">
      {/* Hearts / Lives */}
      <div
        title={`לבבות חיים: ${fighter.lives}`}
        className="flex items-center gap-1 rounded-xl border border-rose-300/75 bg-rose-950/75 px-2 py-0.5 text-rose-100"
      >
        <img src="/assets/bomb_it/pu_heart.png" alt="חיים" className="h-5 w-5 object-contain" />
        <span className="tabular-nums">{fighter.lives}</span>
      </div>

      {/* Shield Status */}
      {fighter.hasShield && (
        <div
          title="מגן כוכב פעיל!"
          className="flex items-center gap-1 rounded-xl border border-sky-200 bg-sky-600/85 px-2 py-0.5 text-white shadow-[0_0_12px_rgba(56,189,248,0.65)]"
        >
          <img src="/assets/bomb_it/pu_shield.png" alt="מגן" className="h-5 w-5 object-contain" />
        </div>
      )}

      {/* Special Equipped Weapon + Charges */}
      {fighter.weapon && fighter.weaponCharges > 0 && (
        <div
          title={fighter.weapon === 'megahammer' ? 'פטיש מגה (הפעל במקש אגרוף)' : 'רובה ברק (הפעל במקש אגרוף)'}
          className={`flex items-center gap-1 rounded-xl border-2 px-2 py-0.5 text-white shadow-md ${
            fighter.weapon === 'megahammer'
              ? 'border-yellow-200 bg-purple-700/90'
              : 'border-yellow-200 bg-sky-700/90'
          }`}
        >
          <img
            src={
              fighter.weapon === 'megahammer'
                ? '/assets/bomb_it/pu_hammer.png'
                : '/assets/bomb_it/pu_lightning.png'
            }
            alt="נשק מיוחד"
            className="h-5 w-5 object-contain"
          />
          <span className="tabular-nums">{fighter.weaponCharges}</span>
        </div>
      )}

      <div
        title={`פצצות זמינות: ${availableBombs} מתוך ${fighter.bombLimit}`}
        className={`flex items-center gap-1 rounded-xl border px-2 py-0.5 transition ${
          availableBombs > 0
            ? 'border-amber-300/75 bg-amber-950/75 text-amber-100 shadow-[0_0_10px_rgba(251,191,36,0.22)]'
            : 'border-red-400/55 bg-slate-900/85 text-red-200/85'
        }`}
      >
        <img src="/assets/bomb_it/pu_bombs.png" alt="פצצות" className="h-5 w-5 object-contain" />
        <span className="tabular-nums" dir="ltr">
          {availableBombs}/{fighter.bombLimit}
        </span>
      </div>
      <div
        title={`טווח פיצוץ: ${fighter.blastRange}`}
        className="flex items-center gap-1 rounded-xl border border-orange-300/45 bg-slate-900/85 px-2 py-0.5 text-orange-200"
      >
        <img src="/assets/bomb_it/pu_range.png" alt="טווח" className="h-5 w-5 object-contain" />
        <span className="tabular-nums">{fighter.blastRange}</span>
      </div>
      <div
        title={`מהירות: ${fighter.speedTier}`}
        className="flex items-center gap-1 rounded-xl border border-sky-300/45 bg-slate-900/85 px-2 py-0.5 text-sky-200"
      >
        <img src="/assets/bomb_it/pu_speed.png" alt="מהירות" className="h-5 w-5 object-contain" />
        <span className="tabular-nums">{fighter.speedTier}</span>
      </div>
      <div
        title={fighter.canKick ? 'בעיטת פצצות פעילה' : 'בעיטת פצצות נעולה'}
        className={`flex items-center gap-1 rounded-xl border px-2 py-0.5 transition ${
          fighter.canKick
            ? 'border-emerald-300 bg-emerald-950/90 opacity-100'
            : 'border-white/10 bg-slate-950/55 opacity-35 grayscale'
        }`}
      >
        <img src="/assets/bomb_it/pu_kick.png" alt="בעיטה" className="h-5 w-5 object-contain" />
      </div>
      <div
        title={fighter.canPunch ? 'אגרוף פצצות פעיל' : 'אגרוף פצצות נעול'}
        className={`flex items-center gap-1 rounded-xl border px-2 py-0.5 transition ${
          fighter.canPunch
            ? 'border-fuchsia-300 bg-purple-950/90 opacity-100'
            : 'border-white/10 bg-slate-950/55 opacity-35 grayscale'
        }`}
      >
        <img src="/assets/bomb_it/pu_punch.png" alt="אגרוף" className="h-5 w-5 object-contain" />
      </div>
    </div>
  );
};

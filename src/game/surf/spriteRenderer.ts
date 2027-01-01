import { drawSurfboardArt, getOranSurfboardImage } from './boards';
import type { SurfAvatarProfile, SurfboardDef, SurferAnimState } from './types';

type OranPoseKey =
  | 'idle'
  | 'lean_right'
  | 'lean_left'
  | 'crouch'
  | 'jump_launch'
  | 'jump_apex'
  | 'trick_frontflip'
  | 'trick_backflip'
  | 'trick_grab'
  | 'tube_ride'
  | 'trick_spin_back'
  | 'land_absorb'
  | 'wobble'
  | 'wipeout'
  | 'recover'
  | 'celebrate';

interface SpriteMeta {
  src: string;
  /** Rendered target height in local units (base ~96px for standing upright). */
  height: number;
  /** Vertical offset relative to surfboard deck center (positive = lower, closer onto deck). */
  footOffsetY: number;
  /** Horizontal offset relative to surfboard center (positive = toward nose/right). */
  offsetX: number;
}

const ORAN_SPRITE_META: Record<OranPoseKey, SpriteMeta> = {
  idle: { src: '/assets/surf/oran_idle.png', height: 96, footOffsetY: 9, offsetX: 0 },
  lean_right: { src: '/assets/surf/oran_lean_right.png', height: 94, footOffsetY: 10, offsetX: 4 },
  lean_left: { src: '/assets/surf/oran_lean_left.png', height: 94, footOffsetY: 10, offsetX: -4 },
  crouch: { src: '/assets/surf/oran_crouch.png', height: 84, footOffsetY: 11, offsetX: 2 },
  jump_launch: { src: '/assets/surf/oran_jump_launch.png', height: 98, footOffsetY: 8, offsetX: 0 },
  jump_apex: { src: '/assets/surf/oran_jump_apex.png', height: 92, footOffsetY: 7, offsetX: 0 },
  trick_frontflip: { src: '/assets/surf/oran_trick_frontflip.png', height: 78, footOffsetY: 10, offsetX: 0 },
  trick_backflip: { src: '/assets/surf/oran_trick_backflip.png', height: 94, footOffsetY: 8, offsetX: 0 },
  trick_grab: { src: '/assets/surf/oran_trick_grab.png', height: 90, footOffsetY: 11, offsetX: 2 },
  tube_ride: { src: '/assets/surf/oran_tube_ride.png', height: 86, footOffsetY: 11, offsetX: 3 },
  trick_spin_back: { src: '/assets/surf/oran_trick_spin_back.png', height: 96, footOffsetY: 9, offsetX: 0 },
  land_absorb: { src: '/assets/surf/oran_land_absorb.png', height: 86, footOffsetY: 11, offsetX: 0 },
  wobble: { src: '/assets/surf/oran_wobble.png', height: 96, footOffsetY: 10, offsetX: 0 },
  wipeout: { src: '/assets/surf/oran_wipeout.png', height: 94, footOffsetY: 4, offsetX: 0 },
  recover: { src: '/assets/surf/oran_recover.png', height: 88, footOffsetY: 10, offsetX: 4 },
  celebrate: { src: '/assets/surf/oran_celebrate.png', height: 100, footOffsetY: 8, offsetX: 0 },
};

const spriteCache: Partial<Record<OranPoseKey, HTMLImageElement>> = {};
const spriteReady: Partial<Record<OranPoseKey, boolean>> = {};
let preloaded = false;

export function preloadOranSurfAssets(): void {
  if (typeof Image === 'undefined' || preloaded) return;
  preloaded = true;
  // Also kick off uploaded surfboard preload immediately
  getOranSurfboardImage();
  (Object.keys(ORAN_SPRITE_META) as OranPoseKey[]).forEach((key) => {
    const img = new Image();
    img.onload = () => {
      spriteReady[key] = true;
    };
    img.src = ORAN_SPRITE_META[key].src;
    spriteCache[key] = img;
  });
}

function getSprite(key: OranPoseKey): HTMLImageElement | null {
  if (!preloaded) preloadOranSurfAssets();
  const img = spriteCache[key];
  if (img && spriteReady[key] && img.naturalWidth > 0) return img;
  // Gentle fallback to idle sprite if a specific pose is still decoding
  const idle = spriteCache.idle;
  if (idle && spriteReady.idle && idle.naturalWidth > 0) return idle;
  return null;
}

function lerp(a: number, b: number, t: number): number {
  return a + (b - a) * t;
}

interface RigMotion {
  spriteKey: OranPoseKey;
  // Character transform relative to board deck center (0, 0)
  charX: number;
  charY: number;
  charAngle: number;
  charSX: number;
  charSY: number;
  // Whole board+character rotation for flip arcs
  flipAngle: number;
  // Board transform
  boardX: number;
  boardY: number;
  boardAngle: number;
  boardSX: number;
  boardSY: number;
  // Character drawn below surface water clipping during wipeout dunk
  waterClipY: number | null;
  // Visual effects
  motionArc: 'frontflip' | 'backflip' | 'spin' | null;
  sweatDrops: boolean;
  dizzyStars: boolean;
  splashRing: number; // 0..1 intensity
  grabSparkle: boolean;
  speedLines: boolean;
  celebrateSparkles: boolean;
}

function sampleMotion(state: SurferAnimState, phase: number, timeSec: number): RigMotion {
  const s = Math.sin(phase * Math.PI * 2);
  const c = Math.cos(phase * Math.PI * 2);

  const m: RigMotion = {
    spriteKey: 'idle',
    charX: 0,
    charY: 0,
    charAngle: 0.04,
    charSX: 1,
    charSY: 1,
    flipAngle: 0,
    boardX: 0,
    boardY: 0,
    boardAngle: 0,
    boardSX: 1,
    boardSY: 1,
    waterClipY: null,
    motionArc: null,
    sweatDrops: false,
    dizzyStars: false,
    splashRing: 0,
    grabSparkle: false,
    speedLines: false,
    celebrateSparkles: false,
  };

  switch (state) {
    case 'idle': {
      // Rhythmic athletic knee-bounce balance synchronized with board rocker
      const bob = Math.sin(timeSec * 5.2) * 2.6;
      const sway = Math.sin(timeSec * 2.6) * 0.045;
      m.spriteKey = 'idle';
      m.charY = bob;
      m.charAngle = 0.03 + sway;
      m.charSX = 1 - bob * 0.012;
      m.charSY = 1 + bob * 0.014;
      m.boardY = bob * 0.45;
      m.boardAngle = sway * 0.65;
      break;
    }

    case 'lean_right': {
      // Forward acceleration carve with spray & speed streaks
      const pump = Math.sin(phase * Math.PI * 2);
      m.spriteKey = 'lean_right';
      m.charX = 5 + pump * 1.5;
      m.charY = 2 + pump * 1.5;
      m.charAngle = 0.14 + pump * 0.03;
      m.charSX = 1.03;
      m.charSY = 0.97;
      m.boardAngle = 0.14;
      m.boardY = 2;
      m.speedLines = true;
      break;
    }

    case 'lean_left': {
      // Braking carve leaning back with nose lifted up
      const pump = Math.sin(phase * Math.PI * 2);
      m.spriteKey = 'lean_left';
      m.charX = -5 - pump * 1.5;
      m.charY = 1 + pump * 1.5;
      m.charAngle = -0.15 - pump * 0.03;
      m.charSX = 1.02;
      m.charSY = 0.97;
      m.boardAngle = -0.22;
      m.boardY = 1;
      break;
    }

    case 'crouch': {
      // Coiled spring knee-bend charging jump power
      const q = Math.min(1, Math.max(0.2, phase));
      m.spriteKey = 'crouch';
      m.charY = lerp(0, 6, q);
      m.charAngle = lerp(0.05, 0.14, q);
      m.charSX = lerp(1.0, 1.12, q);
      m.charSY = lerp(1.0, 0.86, q);
      m.boardY = q * 4;
      m.boardAngle = -0.05 * q;
      break;
    }

    case 'jump_launch': {
      // Explosive upward pop off the wave face
      m.spriteKey = 'jump_launch';
      m.charY = -4 - Math.sin(phase * Math.PI) * 5;
      m.charAngle = -0.08;
      m.charSX = 0.92;
      m.charSY = 1.1;
      m.boardY = 3;
      m.boardAngle = -0.34;
      break;
    }

    case 'jump_apex': {
      // Smooth floating mid-air hang-time pose
      const bob = Math.sin(phase * Math.PI * 2) * 2.5;
      m.spriteKey = 'jump_apex';
      m.charY = -3 + bob;
      m.charAngle = 0.05 + Math.sin(phase * Math.PI) * 0.08;
      m.boardAngle = -0.18 + Math.sin(phase * Math.PI) * 0.24;
      break;
    }

    case 'trick_frontflip': {
      // Coordinated full 360° forward somersault (אורן tucked + board locked to feet!)
      m.spriteKey = 'trick_frontflip';
      m.flipAngle = phase * Math.PI * 2;
      m.charY = 4;
      m.charAngle = 0.08;
      m.charSX = 1.03;
      m.charSY = 0.96;
      m.boardY = 2;
      m.boardAngle = 0.06;
      m.motionArc = 'frontflip';
      break;
    }

    case 'trick_backflip': {
      // Coordinated full 360° backward flip (arched layout + board locked!)
      m.spriteKey = 'trick_backflip';
      m.flipAngle = -phase * Math.PI * 2;
      m.charY = 2;
      m.charAngle = -0.12;
      m.boardY = 1;
      m.boardAngle = -0.1;
      m.motionArc = 'backflip';
      break;
    }

    case 'trick_spin': {
      // Genuine pseudo-3D 360° turnaround using BOTH front & real back-view sprites!
      const angle = phase * Math.PI * 2;
      const cosA = Math.cos(angle);
      const sinA = Math.sin(angle);
      const absCos = Math.max(0.24, Math.abs(cosA));
      m.spriteKey = cosA < -0.12 ? 'trick_spin_back' : 'idle';
      m.charSX = absCos * (cosA < 0 ? 1.0 : 1.0);
      m.charSY = 1.02 - Math.abs(sinA) * 0.04;
      m.charY = -4 - Math.sin(phase * Math.PI) * 5;
      m.charAngle = sinA * 0.14;
      m.boardSX = Math.max(0.28, Math.abs(cosA));
      m.boardSY = 1 + Math.abs(sinA) * 0.14;
      m.boardAngle = sinA * 0.16;
      m.motionArc = 'spin';
      break;
    }

    case 'trick_grab': {
      // Stylish mid-air grab holding the board rail
      const hold = Math.sin(phase * Math.PI);
      m.spriteKey = 'trick_grab';
      m.charX = 3 * hold;
      m.charY = 5 + hold * 2;
      m.charAngle = 0.08 + hold * 0.08;
      m.boardAngle = -0.34 * (0.65 + 0.35 * hold);
      m.boardY = 1;
      m.grabSparkle = true;
      break;
    }

    case 'tube_ride': {
      // Low crouched barrel ride skimming the curling tunnel
      const sway = Math.sin(phase * Math.PI * 2);
      m.spriteKey = 'tube_ride';
      m.charX = 2;
      m.charY = 4 + sway * 1.5;
      m.charAngle = 0.06 + sway * 0.03;
      m.charSX = 1.04;
      m.charSY = 0.94;
      m.boardY = 2;
      m.boardAngle = 0.04;
      m.speedLines = true;
      break;
    }

    case 'land_absorb': {
      // Deep shock-absorption squat flexing right down onto the board deck
      const damp = Math.sin(phase * Math.PI);
      m.spriteKey = 'land_absorb';
      m.charY = lerp(0, 7, damp);
      m.charSX = lerp(1.0, 1.14, damp);
      m.charSY = lerp(1.0, 0.82, damp);
      m.boardY = damp * 5;
      m.boardAngle = damp * 0.06;
      m.splashRing = damp * 0.5;
      break;
    }

    case 'wobble': {
      // Frantic rocking side-to-side fighting for balance
      const w = s;
      m.spriteKey = 'wobble';
      m.charX = w * 9;
      m.charY = Math.abs(c) * 2.5;
      m.charAngle = w * 0.24;
      m.boardAngle = -w * 0.22;
      m.sweatDrops = true;
      break;
    }

    case 'wipeout': {
      // Two-stage dramatic wipeout:
      // 1) Tumble off board while surfboard shoots sideways
      // 2) Plunge into splashing ocean foam with dizzy stars!
      if (phase < 0.38) {
        const q = phase / 0.38;
        m.spriteKey = 'wipeout';
        m.boardX = lerp(0, -44, q);
        m.boardY = lerp(0, -24, q);
        m.boardAngle = lerp(0, -1.65, q);
        m.charX = lerp(0, 16, q);
        m.charY = lerp(0, 10, q);
        m.charAngle = q * 1.15;
        m.splashRing = q * 0.75;
      } else {
        const q = (phase - 0.38) / 0.62;
        m.spriteKey = 'wipeout';
        m.boardX = -46 + Math.sin(q * Math.PI * 2) * 5;
        m.boardY = 7 + Math.sin(q * Math.PI * 3.5) * 4;
        m.boardAngle = -0.35 + Math.sin(q * Math.PI * 2.5) * 0.16;
        // Bobbing down in the splashing ocean water
        m.charX = 8 + Math.sin(q * Math.PI * 4) * 5;
        m.charY = 30 - Math.sin(q * Math.PI) * 14;
        m.charAngle = -0.25 + Math.sin(q * Math.PI * 5) * 0.22;
        m.waterClipY = 12;
        m.dizzyStars = true;
        m.splashRing = 1 - q * 0.35;
      }
      break;
    }

    case 'recover': {
      // Surging forward pop-up climb back onto the surfboard
      const hop = Math.sin(phase * Math.PI);
      m.spriteKey = 'recover';
      m.charX = lerp(-10, 0, phase);
      m.charY = lerp(18, -2, phase) - hop * 8;
      m.charAngle = lerp(0.18, 0.04, phase);
      m.boardX = lerp(-16, 0, phase);
      m.boardY = lerp(4, 0, phase);
      m.boardAngle = lerp(-0.18, 0, phase);
      m.splashRing = (1 - phase) * 0.65;
      break;
    }

    case 'celebrate': {
      // Joyful victory hops cheering on the wave!
      const hop = Math.abs(Math.sin(phase * Math.PI * 2));
      m.spriteKey = 'celebrate';
      m.charY = -2 - hop * 18;
      m.charAngle = Math.sin(phase * Math.PI * 2) * 0.07;
      m.charSX = 1 - hop * 0.04;
      m.charSY = 1 + hop * 0.06;
      m.boardY = -hop * 3;
      m.boardAngle = Math.sin(phase * Math.PI * 2) * 0.05;
      m.celebrateSparkles = true;
      break;
    }
  }

  return m;
}

function drawMotionArc(ctx: CanvasRenderingContext2D, motion: RigMotion): void {
  if (motion.motionArc === 'frontflip' || motion.motionArc === 'backflip') {
    const dir = motion.motionArc === 'frontflip' ? 1 : -1;
    ctx.save();
    ctx.translate(0, -44);
    ctx.strokeStyle = 'rgba(255, 255, 255, 0.82)';
    ctx.lineWidth = 6.5;
    ctx.lineCap = 'round';
    ctx.beginPath();
    ctx.arc(0, 0, 62, motion.flipAngle - dir * 1.95, motion.flipAngle - dir * 0.25, dir < 0);
    ctx.stroke();
    ctx.strokeStyle = 'rgba(253, 224, 71, 0.78)';
    ctx.lineWidth = 3.2;
    ctx.beginPath();
    ctx.arc(0, 0, 53, motion.flipAngle - dir * 1.55, motion.flipAngle - dir * 0.15, dir < 0);
    ctx.stroke();
    ctx.restore();
  } else if (motion.motionArc === 'spin') {
    ctx.save();
    ctx.translate(0, -34);
    ctx.strokeStyle = 'rgba(255, 255, 255, 0.78)';
    ctx.lineWidth = 4.5;
    ctx.lineCap = 'round';
    ctx.beginPath();
    ctx.ellipse(0, 0, 64, 18, 0, 0, Math.PI * 1.55);
    ctx.stroke();
    ctx.strokeStyle = 'rgba(103, 232, 249, 0.75)';
    ctx.lineWidth = 2.5;
    ctx.beginPath();
    ctx.ellipse(0, 4, 56, 13, 0, Math.PI * 0.25, Math.PI * 1.85);
    ctx.stroke();
    ctx.restore();
  }
}

function drawWipeoutSplash(ctx: CanvasRenderingContext2D, ring: number, timeSec: number): void {
  if (ring <= 0.04) return;
  const r = 34 + (1 - ring * 0.35) * 44;
  ctx.save();
  // Outer expanding white foam ellipse
  ctx.strokeStyle = `rgba(240, 253, 255, ${(ring * 0.92).toFixed(2)})`;
  ctx.lineWidth = 5.5;
  ctx.beginPath();
  ctx.ellipse(6, 8, r, r * 0.28, 0, 0, Math.PI * 2);
  ctx.stroke();

  // Dynamic splashing crest plumes left & right around אורן!
  for (let i = 0; i < 6; i += 1) {
    const side = i % 2 === 0 ? -1 : 1;
    const spread = 18 + (i >> 1) * 14;
    const lift = 12 + Math.abs(Math.sin(timeSec * 11 + i * 1.7)) * 22 * ring;
    ctx.fillStyle = i % 3 === 0 ? 'rgba(255,255,255,0.92)' : 'rgba(186,230,253,0.88)';
    ctx.beginPath();
    ctx.ellipse(6 + side * spread, 6 - lift * 0.45, 9 + ring * 6, 12 + ring * 8, side * 0.35, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.restore();
}

function drawSpeedLines(ctx: CanvasRenderingContext2D, timeSec: number): void {
  ctx.save();
  ctx.strokeStyle = 'rgba(255, 255, 255, 0.55)';
  ctx.lineWidth = 2.6;
  ctx.lineCap = 'round';
  for (let i = 0; i < 4; i += 1) {
    const y = -16 - i * 18;
    const drift = ((timeSec * 180 + i * 23) % 34);
    const x1 = -44 - drift;
    const len = 18 + (i % 2) * 12;
    ctx.beginPath();
    ctx.moveTo(x1, y);
    ctx.lineTo(x1 - len, y);
    ctx.stroke();
  }
  ctx.restore();
}

function drawSweatDrops(ctx: CanvasRenderingContext2D, timeSec: number): void {
  const dropBob = (timeSec * 20) % 12;
  ctx.save();
  ctx.fillStyle = '#38BDF8';
  ctx.strokeStyle = '#0F2B46';
  ctx.lineWidth = 1.6;
  for (const side of [-1, 1]) {
    ctx.beginPath();
    ctx.ellipse(side * 34, -68 + dropBob, 3.6, 6, side * 0.4, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
  }
  ctx.restore();
}

function drawDizzyStars(ctx: CanvasRenderingContext2D, timeSec: number): void {
  ctx.save();
  ctx.translate(10, -64);
  for (let i = 0; i < 3; i += 1) {
    const a = timeSec * 5.2 + (i * Math.PI * 2) / 3;
    const sx = Math.cos(a) * 26;
    const sy = Math.sin(a) * 8;
    ctx.fillStyle = i === 1 ? '#FDE047' : '#FFFFFF';
    ctx.strokeStyle = '#713F12';
    ctx.lineWidth = 1.4;
    ctx.beginPath();
    for (let k = 0; k < 8; k += 1) {
      const sa = (k * Math.PI) / 4;
      const r = k % 2 === 0 ? 6.5 : 2.6;
      const px = sx + Math.cos(sa) * r;
      const py = sy + Math.sin(sa) * r;
      if (k === 0) ctx.moveTo(px, py);
      else ctx.lineTo(px, py);
    }
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
  }
  ctx.restore();
}

function drawGrabSparkle(ctx: CanvasRenderingContext2D, timeSec: number): void {
  ctx.save();
  ctx.strokeStyle = '#FEF08A';
  ctx.lineWidth = 3;
  ctx.lineCap = 'round';
  const gx = 16;
  const gy = -6;
  for (let i = 0; i < 6; i += 1) {
    const a = (i * Math.PI) / 3 + timeSec * 5;
    ctx.beginPath();
    ctx.moveTo(gx + Math.cos(a) * 7, gy + Math.sin(a) * 7);
    ctx.lineTo(gx + Math.cos(a) * 16, gy + Math.sin(a) * 16);
    ctx.stroke();
  }
  ctx.restore();
}

function drawCelebrateSparkles(ctx: CanvasRenderingContext2D, timeSec: number): void {
  ctx.save();
  for (let i = 0; i < 4; i += 1) {
    const a = timeSec * 3.1 + (i * Math.PI) / 2;
    const sx = Math.cos(a) * 44;
    const sy = -58 + Math.sin(a * 1.4) * 28;
    const r = 4 + Math.abs(Math.sin(timeSec * 6 + i)) * 3.5;
    ctx.fillStyle = i % 2 === 0 ? '#FEF08A' : '#67E8F9';
    ctx.beginPath();
    for (let k = 0; k < 8; k += 1) {
      const sa = (k * Math.PI) / 4;
      const rad = k % 2 === 0 ? r : r * 0.36;
      const px = sx + Math.cos(sa) * rad;
      const py = sy + Math.sin(sa) * rad;
      if (k === 0) ctx.moveTo(px, py);
      else ctx.lineTo(px, py);
    }
    ctx.closePath();
    ctx.fill();
  }
  ctx.restore();
}

/**
 * Draws "אורן הגולש" riding the user's exact uploaded wave surfboard, coordinated as one
 * fluid cartoon surfing rig with distinct poses and animations for every game state.
 */
export function drawAnimatedSurfer(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  board: SurfboardDef,
  _profile: SurfAvatarProfile,
  animState: SurferAnimState,
  animPhase: number,
  waveSlopeAngle: number,
  timeSec: number,
  scale = 1.0,
): void {
  const m = sampleMotion(animState, animPhase, timeSec);
  const meta = ORAN_SPRITE_META[m.spriteKey];
  const img = getSprite(m.spriteKey);

  ctx.save();
  ctx.translate(x, y);
  ctx.scale(scale, scale);

  // Speed streaks behind acceleration/tube ride
  if (m.speedLines) {
    drawSpeedLines(ctx, timeSec);
  }

  // Flip/spin swoosh motion arcs
  drawMotionArc(ctx, m);

  // Wave slope tilt (gentler while airborne flipping so arcs stay crisp and readable)
  const baseTilt = waveSlopeAngle * (animState.startsWith('trick_') || animState === 'jump_launch' ? 0.32 : 0.85);
  ctx.rotate(baseTilt);

  // Coordinated flip rotation around the combined surfer + surfboard center of mass
  if (m.flipAngle !== 0) {
    ctx.translate(0, -40);
    ctx.rotate(m.flipAngle);
    ctx.translate(0, 40);
  }

  // 1. User's EXACT uploaded wave surfboard underneath אורן's feet
  ctx.save();
  ctx.translate(m.boardX, m.boardY);
  ctx.rotate(m.boardAngle);
  ctx.scale(m.boardSX, m.boardSY);
  drawSurfboardArt(ctx, board, 132, 42, { glowPhase: timeSec });
  ctx.restore();

  // Back splash ring on ocean wipeout/landing
  if (m.splashRing > 0 && animState === 'wipeout') {
    drawWipeoutSplash(ctx, m.splashRing, timeSec);
  }

  // 2. אורן הגולש sprite pose (anchored by his flip-flops right onto the surfboard deck!)
  ctx.save();
  if (m.waterClipY !== null) {
    ctx.beginPath();
    ctx.rect(-140, -200, 280, 200 + m.waterClipY);
    ctx.clip();
  }

  ctx.translate(m.charX + meta.offsetX, m.charY + m.boardY + meta.footOffsetY);
  // Subtle deck-matched board angle influence so feet stay planted with the surfboard
  ctx.rotate(m.charAngle + m.boardAngle * 0.45);
  ctx.scale(m.charSX, m.charSY);

  if (img) {
    const aspect = img.naturalWidth / Math.max(1, img.naturalHeight);
    const drawH = meta.height;
    const drawW = drawH * aspect;
    ctx.drawImage(img, -drawW * 0.5, -drawH, drawW, drawH);
  } else {
    // Minimal loading placeholder (no old monster character!)
    ctx.fillStyle = '#0EA5E9';
    ctx.beginPath();
    ctx.ellipse(0, -44, 24, 38, 0, 0, Math.PI * 2);
    ctx.fill();
  }

  ctx.restore();

  // Foreground splash plumes when submerged in wipeout
  if (m.splashRing > 0 && animState === 'wipeout' && m.waterClipY !== null) {
    ctx.save();
    ctx.translate(0, 6);
    drawWipeoutSplash(ctx, m.splashRing * 0.85, timeSec + 0.5);
    ctx.restore();
  } else if (m.splashRing > 0 && animState !== 'wipeout') {
    ctx.save();
    ctx.globalAlpha = Math.min(1, m.splashRing);
    ctx.strokeStyle = 'rgba(240, 253, 255, 0.85)';
    ctx.lineWidth = 4;
    ctx.beginPath();
    ctx.ellipse(0, 6, 48 + (1 - m.splashRing) * 28, 11, 0, 0, Math.PI * 2);
    ctx.stroke();
    ctx.restore();
  }

  // Expressive cartoon overlays synced to אורן's poses
  if (m.sweatDrops) drawSweatDrops(ctx, timeSec);
  if (m.dizzyStars) drawDizzyStars(ctx, timeSec);
  if (m.grabSparkle) drawGrabSparkle(ctx, timeSec);
  if (m.celebrateSparkles) drawCelebrateSparkles(ctx, timeSec);

  ctx.restore();
}

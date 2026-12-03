import * as THREE from 'three';
import type { ArchitecturalStyle, TimeOfDay } from '../../types/city';

interface FacadeTextureSet {
  map: THREE.CanvasTexture;
  roughnessMap: THREE.CanvasTexture;
  emissiveMap: THREE.CanvasTexture;
}

const textureCache = new Map<string, FacadeTextureSet>();
let asphaltTexture: THREE.CanvasTexture | null = null;
let sidewalkTexture: THREE.CanvasTexture | null = null;
let grassTexture: THREE.CanvasTexture | null = null;

function createCanvas(w: number, h: number): [HTMLCanvasElement, CanvasRenderingContext2D] {
  const canvas = document.createElement('canvas');
  canvas.width = w;
  canvas.height = h;
  const ctx = canvas.getContext('2d')!;
  return [canvas, ctx];
}

function configureColorTexture(canvas: HTMLCanvasElement, repeatX = 1, repeatY = 1): THREE.CanvasTexture {
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(repeatX, repeatY);
  tex.anisotropy = 4;
  tex.needsUpdate = true;
  return tex;
}

function configureDataTexture(canvas: HTMLCanvasElement, repeatX = 1, repeatY = 1): THREE.CanvasTexture {
  const tex = new THREE.CanvasTexture(canvas);
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(repeatX, repeatY);
  tex.needsUpdate = true;
  return tex;
}

export function getFacadeTextures(style: ArchitecturalStyle, primaryColor: string, glassTint: string): FacadeTextureSet {
  const key = `${style}:${primaryColor}:${glassTint}`;
  const existing = textureCache.get(key);
  if (existing) return existing;

  const size = 256;
  const [albedoC, aCtx] = createCanvas(size, size);
  const [roughC, rCtx] = createCanvas(size, size);
  const [emissiveC, eCtx] = createCanvas(size, size);

  // Base wall fill
  aCtx.fillStyle = primaryColor;
  aCtx.fillRect(0, 0, size, size);

  rCtx.fillStyle = style === 'modern_curtain_wall' ? '#383838' : '#b8b8b8';
  rCtx.fillRect(0, 0, size, size);

  eCtx.fillStyle = '#000000';
  eCtx.fillRect(0, 0, size, size);

  // Subtle surface weathering / grain
  for (let i = 0; i < 450; i++) {
    const gx = (i * 73) % size;
    const gy = (i * 137) % size;
    aCtx.fillStyle = i % 2 === 0 ? 'rgba(0,0,0,0.04)' : 'rgba(255,255,255,0.04)';
    aCtx.fillRect(gx, gy, 3, 3);
  }

  const cols = style === 'modern_curtain_wall' ? 8 : style === 'machiya_timber' ? 4 : 6;
  const rows = style === 'modern_curtain_wall' ? 8 : 6;
  const cellW = size / cols;
  const cellH = size / rows;

  for (let r = 0; r < rows; r++) {
    // Horizontal floor band / cornice
    aCtx.fillStyle = 'rgba(0,0,0,0.14)';
    aCtx.fillRect(0, r * cellH, size, 3);

    for (let c = 0; c < cols; c++) {
      const padX = style === 'modern_curtain_wall' ? 3 : 6;
      const padY = style === 'modern_curtain_wall' ? 5 : 7;
      const wx = c * cellW + padX;
      const wy = r * cellH + padY;
      const ww = cellW - padX * 2;
      const wh = cellH - padY * 2;

      // Window frame recess
      aCtx.fillStyle = 'rgba(15,23,42,0.45)';
      aCtx.fillRect(wx - 1, wy - 1, ww + 2, wh + 2);

      // Glass pane
      const grad = aCtx.createLinearGradient(wx, wy, wx, wy + wh);
      grad.addColorStop(0, glassTint);
      grad.addColorStop(1, '#1e293b');
      aCtx.fillStyle = grad;
      aCtx.fillRect(wx, wy, ww, wh);

      // Glossy glass roughness (low roughness = bright reflection)
      rCtx.fillStyle = '#181818';
      rCtx.fillRect(wx, wy, ww, wh);

      // Deterministic lit office/apartment windows for night & dusk
      const litHash = ((r * 31 + c * 17 + style.length * 13) % 11) / 11;
      if (litHash > 0.42) {
        const warm = litHash > 0.7 ? '#fde68a' : '#fef3c7';
        eCtx.fillStyle = warm;
        eCtx.fillRect(wx + 1, wy + 1, ww - 2, wh - 2);
      }

      // Mullion detail for Beaux-Arts / Haussmann / Victorian
      if (style === 'beaux_arts' || style === 'haussmann' || style === 'victorian_bay') {
        aCtx.fillStyle = 'rgba(255,255,255,0.22)';
        aCtx.fillRect(wx + ww * 0.48, wy, 1.5, wh);
        aCtx.fillRect(wx, wy + wh * 0.5, ww, 1.5);
      }
    }
  }

  // Timber vertical slats for Kyoto Machiya
  if (style === 'machiya_timber') {
    aCtx.fillStyle = '#291d14';
    for (let x = 0; x < size; x += 12) {
      aCtx.fillRect(x, 0, 2, size);
    }
  }

  const set: FacadeTextureSet = {
    map: configureColorTexture(albedoC),
    roughnessMap: configureDataTexture(roughC),
    emissiveMap: configureColorTexture(emissiveC),
  };

  textureCache.set(key, set);
  return set;
}

export function getAsphaltTexture(): THREE.CanvasTexture {
  if (asphaltTexture) return asphaltTexture;
  const [c, ctx] = createCanvas(256, 256);
  ctx.fillStyle = '#2b3038';
  ctx.fillRect(0, 0, 256, 256);
  for (let i = 0; i < 1800; i++) {
    const x = (i * 53) % 256;
    const y = (i * 97) % 256;
    ctx.fillStyle = i % 3 === 0 ? 'rgba(255,255,255,0.045)' : 'rgba(0,0,0,0.09)';
    ctx.fillRect(x, y, 2, 2);
  }
  asphaltTexture = configureColorTexture(c, 4, 4);
  return asphaltTexture;
}

export function getSidewalkTexture(): THREE.CanvasTexture {
  if (sidewalkTexture) return sidewalkTexture;
  const [c, ctx] = createCanvas(256, 256);
  ctx.fillStyle = '#8b8e93';
  ctx.fillRect(0, 0, 256, 256);
  ctx.strokeStyle = 'rgba(40,44,52,0.28)';
  ctx.lineWidth = 2;
  for (let i = 0; i <= 256; i += 32) {
    ctx.beginPath();
    ctx.moveTo(i, 0);
    ctx.lineTo(i, 256);
    ctx.stroke();
    ctx.beginPath();
    ctx.moveTo(0, i);
    ctx.lineTo(256, i);
    ctx.stroke();
  }
  sidewalkTexture = configureColorTexture(c, 8, 8);
  return sidewalkTexture;
}

export function getGrassTexture(): THREE.CanvasTexture {
  if (grassTexture) return grassTexture;
  const [c, ctx] = createCanvas(256, 256);
  ctx.fillStyle = '#33593a';
  ctx.fillRect(0, 0, 256, 256);
  for (let i = 0; i < 1400; i++) {
    const x = (i * 41) % 256;
    const y = (i * 83) % 256;
    ctx.fillStyle = i % 2 === 0 ? '#3d6945' : '#2a4a30';
    ctx.fillRect(x, y, 3, 3);
  }
  grassTexture = configureColorTexture(c, 16, 16);
  return grassTexture;
}

export function getNightWindowIntensity(timeOfDay: TimeOfDay): number {
  switch (timeOfDay) {
    case 'night':
      return 1.35;
    case 'sunset':
      return 0.65;
    case 'morning':
      return 0.12;
    case 'afternoon':
    default:
      return 0.04;
  }
}

import * as THREE from 'three';

export interface ProceduralTextureSet {
  roadAlbedo: THREE.CanvasTexture;
  roadRoughness: THREE.CanvasTexture;
  roadEmissive: THREE.CanvasTexture;
  buildingFacades: THREE.CanvasTexture[];
  billboards: THREE.CanvasTexture[];
  hazardStripe: THREE.CanvasTexture;
  overheadWarning: THREE.CanvasTexture;
  contactShadow: THREE.CanvasTexture;
  cyanUnderglow: THREE.CanvasTexture;
  dispose: () => void;
}

function makeCanvas(w: number, h: number): [HTMLCanvasElement, CanvasRenderingContext2D] {
  const canvas = document.createElement('canvas');
  canvas.width = w;
  canvas.height = h;
  const ctx = canvas.getContext('2d')!;
  return [canvas, ctx];
}

function finalizeColorTex(
  canvas: HTMLCanvasElement,
  anisotropy: number,
  repeat = false,
): THREE.CanvasTexture {
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = anisotropy;
  if (repeat) {
    tex.wrapS = THREE.RepeatWrapping;
    tex.wrapT = THREE.RepeatWrapping;
  }
  tex.needsUpdate = true;
  return tex;
}

function finalizeDataTex(
  canvas: HTMLCanvasElement,
  anisotropy: number,
  repeat = false,
): THREE.CanvasTexture {
  const tex = new THREE.CanvasTexture(canvas);
  tex.anisotropy = anisotropy;
  if (repeat) {
    tex.wrapS = THREE.RepeatWrapping;
    tex.wrapT = THREE.RepeatWrapping;
  }
  tex.needsUpdate = true;
  return tex;
}

function createRoadTextures(anisotropy: number): {
  albedo: THREE.CanvasTexture;
  roughness: THREE.CanvasTexture;
  emissive: THREE.CanvasTexture;
} {
  const W = 512;
  const H = 512;

  // 1. Albedo: dark rain-slick asphalt with subtle tire-track sheen & shoulder markings
  const [cAlb, ctxAlb] = makeCanvas(W, H);
  ctxAlb.fillStyle = '#0e101c';
  ctxAlb.fillRect(0, 0, W, H);

  // Subtle asphalt grain + wet longitudinal streaks
  for (let i = 0; i < 1800; i++) {
    const x = Math.random() * W;
    const y = Math.random() * H;
    const v = 14 + Math.floor(Math.random() * 20);
    ctxAlb.fillStyle = `rgb(${v}, ${v + 2}, ${v + 12})`;
    ctxAlb.fillRect(x, y, 2, 4 + Math.random() * 14);
  }

  // Subtle dark wet puddle patches with midnight indigo specular depth
  for (let i = 0; i < 18; i++) {
    const px = 55 + Math.random() * (W - 110);
    const py = Math.random() * H;
    const rx = 24 + Math.random() * 48;
    const ry = 40 + Math.random() * 75;
    const g = ctxAlb.createRadialGradient(px, py, 4, px, py, Math.max(rx, ry));
    g.addColorStop(0, 'rgba(10, 14, 34, 0.72)');
    g.addColorStop(1, 'rgba(8, 10, 20, 0)');
    ctxAlb.fillStyle = g;
    ctxAlb.beginPath();
    ctxAlb.ellipse(px, py, rx, ry, 0, 0, Math.PI * 2);
    ctxAlb.fill();
  }

  // Outer shoulder strips
  ctxAlb.fillStyle = '#121526';
  ctxAlb.fillRect(0, 0, 38, H);
  ctxAlb.fillRect(W - 38, 0, 38, H);

  // Lane divider lines at x = 36% and 64% (3 lanes across 11.4m road: -1.6m and +1.6m)
  const lane1X = Math.round(W * (0.5 - 1.6 / 11.4));
  const lane2X = Math.round(W * (0.5 + 1.6 / 11.4));

  ctxAlb.fillStyle = '#00f0ff';
  for (let y = 16; y < H; y += 96) {
    ctxAlb.fillRect(lane1X - 4, y, 8, 50);
    ctxAlb.fillRect(lane2X - 4, y, 8, 50);
  }

  // Outer magenta edge lines
  ctxAlb.fillStyle = '#ff2a85';
  ctxAlb.fillRect(42, 0, 7, H);
  ctxAlb.fillRect(W - 49, 0, 7, H);

  // 2. Roughness map: dark = glossy wet puddles (0.14), lighter = damp asphalt (0.62)
  const [cRough, ctxRough] = makeCanvas(W, H);
  ctxRough.fillStyle = '#929292';
  ctxRough.fillRect(0, 0, W, H);
  for (let i = 0; i < 650; i++) {
    const x = Math.random() * W;
    const y = Math.random() * H;
    const v = 115 + Math.floor(Math.random() * 45);
    ctxRough.fillStyle = `rgb(${v},${v},${v})`;
    ctxRough.fillRect(x, y, 3, 18);
  }
  // Glossy rain puddles
  for (let i = 0; i < 20; i++) {
    const px = 50 + Math.random() * (W - 100);
    const py = Math.random() * H;
    const rx = 20 + Math.random() * 46;
    const ry = 42 + Math.random() * 82;
    const g = ctxRough.createRadialGradient(px, py, 2, px, py, Math.max(rx, ry));
    g.addColorStop(0, 'rgb(36, 36, 36)');
    g.addColorStop(0.7, 'rgb(64, 64, 64)');
    g.addColorStop(1, 'rgba(146, 146, 146, 0)');
    ctxRough.fillStyle = g;
    ctxRough.beginPath();
    ctxRough.ellipse(px, py, rx, ry, 0, 0, Math.PI * 2);
    ctxRough.fill();
  }

  // 3. Emissive map: glowing cyan dashed dividers + magenta edge lines + wet neon puddle glints
  const [cEmis, ctxEmis] = makeCanvas(W, H);
  ctxEmis.fillStyle = '#000000';
  ctxEmis.fillRect(0, 0, W, H);

  // Subtle wet neon reflections in road puddles (magenta on right, cyan on left)
  for (let i = 0; i < 16; i++) {
    const px = 65 + Math.random() * (W - 130);
    const py = Math.random() * H;
    const rx = 18 + Math.random() * 34;
    const ry = 36 + Math.random() * 64;
    const g = ctxEmis.createRadialGradient(px, py, 2, px, py, Math.max(rx, ry));
    const isRight = px > W * 0.5;
    g.addColorStop(0, isRight ? 'rgba(255, 38, 130, 0.14)' : 'rgba(0, 230, 255, 0.14)');
    g.addColorStop(1, 'rgba(0, 0, 0, 0)');
    ctxEmis.fillStyle = g;
    ctxEmis.beginPath();
    ctxEmis.ellipse(px, py, rx, ry, 0, 0, Math.PI * 2);
    ctxEmis.fill();
  }

  // Cyan lane dividers with bloom halo
  for (let y = 16; y < H; y += 96) {
    ctxEmis.fillStyle = 'rgba(0, 240, 255, 0.28)';
    ctxEmis.fillRect(lane1X - 11, y - 4, 22, 58);
    ctxEmis.fillRect(lane2X - 11, y - 4, 22, 58);
    ctxEmis.fillStyle = '#38f8ff';
    ctxEmis.fillRect(lane1X - 4, y, 8, 50);
    ctxEmis.fillRect(lane2X - 4, y, 8, 50);
  }

  // Magenta highway edge strips
  ctxEmis.fillStyle = 'rgba(255, 36, 130, 0.32)';
  ctxEmis.fillRect(36, 0, 19, H);
  ctxEmis.fillRect(W - 55, 0, 19, H);
  ctxEmis.fillStyle = '#ff3694';
  ctxEmis.fillRect(42, 0, 7, H);
  ctxEmis.fillRect(W - 49, 0, 7, H);

  // Subtle center speed chevrons
  ctxEmis.strokeStyle = 'rgba(0, 220, 255, 0.16)';
  ctxEmis.lineWidth = 4;
  for (let y = 64; y < H; y += 256) {
    ctxEmis.beginPath();
    ctxEmis.moveTo(W * 0.5 - 24, y + 18);
    ctxEmis.lineTo(W * 0.5, y);
    ctxEmis.lineTo(W * 0.5 + 24, y + 18);
    ctxEmis.stroke();
  }

  return {
    albedo: finalizeColorTex(cAlb, anisotropy, true),
    roughness: finalizeDataTex(cRough, anisotropy, true),
    emissive: finalizeColorTex(cEmis, anisotropy, true),
  };
}

function createBuildingFacade(
  palette: { base: string; litA: string; litB: string; trim: string },
  seed: number,
  anisotropy: number,
): THREE.CanvasTexture {
  const [canvas, ctx] = makeCanvas(256, 512);
  ctx.fillStyle = palette.base;
  ctx.fillRect(0, 0, 256, 512);

  // Brutalist concrete horizontal floor slabs
  ctx.fillStyle = 'rgba(0, 0, 0, 0.36)';
  for (let y = 0; y < 512; y += 24) {
    ctx.fillRect(0, y, 256, 6);
  }

  // Deterministic pseudo-random window grid
  let s = seed * 9187;
  const rnd = () => {
    s = (s * 16807) % 2147483647;
    return (s - 1) / 2147483646;
  };

  for (let row = 0; row < 20; row++) {
    const floorLitProb = 0.25 + rnd() * 0.5;
    for (let col = 0; col < 10; col++) {
      const wx = 12 + col * 24;
      const wy = 10 + row * 24;
      const r = rnd();
      if (r < floorLitProb * 0.65) {
        ctx.fillStyle = r < floorLitProb * 0.42 ? palette.litA : palette.litB;
        ctx.fillRect(wx, wy, 15, 11);
      } else {
        ctx.fillStyle = '#0c1022';
        ctx.fillRect(wx, wy, 15, 11);
      }
    }
  }

  // Vertical neon accent rib on building edges
  ctx.fillStyle = palette.trim;
  ctx.fillRect(2, 0, 5, 512);
  ctx.fillRect(249, 0, 5, 512);

  return finalizeColorTex(canvas, anisotropy, true);
}

function createBillboardTexture(
  config: {
    bgTop: string;
    bgBot: string;
    border: string;
    title: string;
    sub: string;
    jp: string;
    accent: string;
    hasSlice?: boolean;
  },
  anisotropy: number,
): THREE.CanvasTexture {
  const [canvas, ctx] = makeCanvas(512, 256);

  const grad = ctx.createLinearGradient(0, 0, 0, 256);
  grad.addColorStop(0, config.bgTop);
  grad.addColorStop(1, config.bgBot);
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, 512, 256);

  // Subtle holographic scanlines
  ctx.fillStyle = 'rgba(255, 255, 255, 0.05)';
  for (let y = 0; y < 256; y += 6) {
    ctx.fillRect(0, y, 512, 2);
  }

  // Neon outer frame
  ctx.strokeStyle = config.border;
  ctx.lineWidth = 8;
  ctx.strokeRect(10, 10, 492, 236);
  ctx.strokeStyle = config.accent;
  ctx.lineWidth = 2;
  ctx.strokeRect(20, 20, 472, 216);

  // Optional glowing cyber pizza slice emblem
  if (config.hasSlice) {
    ctx.save();
    ctx.translate(82, 128);
    ctx.fillStyle = config.accent;
    ctx.beginPath();
    ctx.moveTo(0, -54);
    ctx.lineTo(48, 44);
    ctx.lineTo(-48, 44);
    ctx.closePath();
    ctx.fill();
    ctx.fillStyle = '#ff2a85';
    ctx.beginPath();
    ctx.arc(-8, 6, 9, 0, Math.PI * 2);
    ctx.arc(14, 22, 8, 0, Math.PI * 2);
    ctx.arc(4, -18, 7, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
  }

  const textX = config.hasSlice ? 148 : 38;
  ctx.fillStyle = config.accent;
  ctx.font = 'bold 34px "Chakra Petch", sans-serif';
  ctx.fillText(config.jp, textX, 76);

  ctx.fillStyle = '#ffffff';
  ctx.font = '900 54px "Chakra Petch", sans-serif';
  ctx.fillText(config.title, textX, 146);

  ctx.fillStyle = config.border;
  ctx.font = 'bold 26px "JetBrains Mono", monospace';
  ctx.fillText(config.sub, textX, 200);

  return finalizeColorTex(canvas, anisotropy, false);
}

function createHazardStripeTexture(anisotropy: number): THREE.CanvasTexture {
  const [canvas, ctx] = makeCanvas(256, 64);
  ctx.fillStyle = '#14111c';
  ctx.fillRect(0, 0, 256, 64);
  ctx.fillStyle = '#ff9500';
  for (let x = -64; x < 320; x += 48) {
    ctx.beginPath();
    ctx.moveTo(x, 64);
    ctx.lineTo(x + 24, 64);
    ctx.lineTo(x + 48, 0);
    ctx.lineTo(x + 24, 0);
    ctx.closePath();
    ctx.fill();
  }
  return finalizeColorTex(canvas, anisotropy, true);
}

function createOverheadWarningTexture(anisotropy: number): THREE.CanvasTexture {
  const [canvas, ctx] = makeCanvas(512, 128);
  ctx.fillStyle = '#1a0714';
  ctx.fillRect(0, 0, 512, 128);
  ctx.strokeStyle = '#ff2a5f';
  ctx.lineWidth = 8;
  ctx.strokeRect(4, 4, 504, 120);

  // Hazard chevrons at top and bottom
  ctx.fillStyle = '#ff2a5f';
  for (let x = 0; x < 512; x += 32) {
    ctx.fillRect(x, 8, 18, 12);
    ctx.fillRect(x + 12, 108, 18, 12);
  }

  ctx.fillStyle = '#ffdfe8';
  ctx.font = '900 44px "Chakra Petch", sans-serif';
  ctx.textAlign = 'center';
  ctx.fillText('LOW CLEARANCE // DUCK', 256, 78);
  return finalizeColorTex(canvas, anisotropy, false);
}

function createContactShadowTexture(): THREE.CanvasTexture {
  const [canvas, ctx] = makeCanvas(128, 128);
  const g = ctx.createRadialGradient(64, 64, 8, 64, 64, 60);
  g.addColorStop(0, 'rgba(2, 2, 10, 0.85)');
  g.addColorStop(0.55, 'rgba(2, 2, 10, 0.42)');
  g.addColorStop(1, 'rgba(2, 2, 10, 0)');
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, 128, 128);
  const tex = new THREE.CanvasTexture(canvas);
  tex.needsUpdate = true;
  return tex;
}

function createCyanUnderglowTexture(): THREE.CanvasTexture {
  const [canvas, ctx] = makeCanvas(128, 128);
  const g = ctx.createRadialGradient(64, 64, 4, 64, 64, 60);
  g.addColorStop(0, 'rgba(0, 245, 255, 0.72)');
  g.addColorStop(0.45, 'rgba(0, 210, 255, 0.28)');
  g.addColorStop(1, 'rgba(0, 180, 255, 0)');
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, 128, 128);
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.needsUpdate = true;
  return tex;
}

export function createProceduralTextures(renderer: THREE.WebGLRenderer): ProceduralTextureSet {
  const anisotropy = Math.min(8, renderer.capabilities.getMaxAnisotropy());
  const road = createRoadTextures(anisotropy);

  const buildingFacades = [
    createBuildingFacade(
      { base: '#0c1024', litA: '#38f8ff', litB: '#ffb703', trim: '#00e5ff' },
      11,
      anisotropy,
    ),
    createBuildingFacade(
      { base: '#140c24', litA: '#ff3b9a', litB: '#7c6bff', trim: '#ff2a85' },
      27,
      anisotropy,
    ),
    createBuildingFacade(
      { base: '#0e1320', litA: '#ff8a3d', litB: '#38f8ff', trim: '#ff7b00' },
      43,
      anisotropy,
    ),
  ];

  const billboards = [
    createBillboardTexture(
      {
        bgTop: '#24072b',
        bgBot: '#09071a',
        border: '#ff2a85',
        title: 'PIZZA 2099',
        sub: 'THERMAL EXPRESS // 8X',
        jp: '熱々スライス',
        accent: '#ff8c00',
        hasSlice: true,
      },
      anisotropy,
    ),
    createBillboardTexture(
      {
        bgTop: '#062033',
        bgBot: '#09071a',
        border: '#00f0ff',
        title: 'NEO-NAPOLI',
        sub: '30 SEC OR IT IS FREE',
        jp: 'ネオ・ナポリ宅配',
        accent: '#38f8ff',
        hasSlice: true,
      },
      anisotropy,
    ),
    createBillboardTexture(
      {
        bgTop: '#2b0d1e',
        bgBot: '#0c0820',
        border: '#ffaa00',
        title: 'TURBO SLICE',
        sub: 'SECTOR 9 HYPER-OVEN',
        jp: '灼熱配達特急',
        accent: '#ff4d00',
        hasSlice: true,
      },
      anisotropy,
    ),
    createBillboardTexture(
      {
        bgTop: '#160a33',
        bgBot: '#080618',
        border: '#d946ef',
        title: 'CYBER RAMEN',
        sub: 'OPEN 24/7 // LEVEL 42',
        jp: '電脳夜食街',
        accent: '#00f0ff',
        hasSlice: false,
      },
      anisotropy,
    ),
    createBillboardTexture(
      {
        bgTop: '#08222a',
        bgBot: '#09071a',
        border: '#00f5d4',
        title: 'VESPA HOVER',
        sub: 'MAG-LEV MARK IV',
        jp: '浮遊二輪工業',
        accent: '#ff2a85',
        hasSlice: false,
      },
      anisotropy,
    ),
  ];

  const hazardStripe = createHazardStripeTexture(anisotropy);
  const overheadWarning = createOverheadWarningTexture(anisotropy);
  const contactShadow = createContactShadowTexture();
  const cyanUnderglow = createCyanUnderglowTexture();

  return {
    roadAlbedo: road.albedo,
    roadRoughness: road.roughness,
    roadEmissive: road.emissive,
    buildingFacades,
    billboards,
    hazardStripe,
    overheadWarning,
    contactShadow,
    cyanUnderglow,
    dispose: () => {
      road.albedo.dispose();
      road.roughness.dispose();
      road.emissive.dispose();
      buildingFacades.forEach((t) => t.dispose());
      billboards.forEach((t) => t.dispose());
      hazardStripe.dispose();
      overheadWarning.dispose();
      contactShadow.dispose();
      cyanUnderglow.dispose();
    },
  };
}

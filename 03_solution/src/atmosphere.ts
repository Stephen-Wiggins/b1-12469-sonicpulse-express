import { bgImage, logicalHalfWidth } from "./backdrop";
import { type C, sin, cos, TAU, exp, rand, abs } from "./drawing";
import { fractal } from "./paper";

const cloudCache = new Map<string, HTMLCanvasElement>();
const foliageCache = new Map<string, HTMLCanvasElement>();
const spriteCache = new Map<string, HTMLCanvasElement>();
let bgSampleData: { w: number; h: number; data: Uint8ClampedArray } | null = null;

function ensureSampleData() {
  if (bgSampleData) return bgSampleData;
  const w = 320;
  const h = 180;
  const c = document.createElement("canvas");
  c.width = w;
  c.height = h;
  const cx = c.getContext("2d", { willReadFrequently: true })!;
  cx.drawImage(bgImage, 0, 0, w, h);
  const img = cx.getImageData(0, 0, w, h);
  bgSampleData = { w, h, data: img.data };
  return bgSampleData;
}

/** Sample actual Muse background color in 1280x720 scene coordinates. */
export function sampleBgRgb(x: number, y: number): [number, number, number] {
  const s = ensureSampleData();
  const u = Math.max(0, Math.min(1, (x + 640) / 1280));
  const v = Math.max(0, Math.min(1, (y + 360) / 720));
  const px = Math.min(s.w - 1, Math.round(u * (s.w - 1)));
  const py = Math.min(s.h - 1, Math.round(v * (s.h - 1)));
  const idx = (py * s.w + px) * 4;
  return [s.data[idx], s.data[idx + 1], s.data[idx + 2]];
}

export interface CloudMatteOpts {
  tag: string;
  yMin: number;
  yMax: number;
  alphaFn: (r: number, g: number, b: number, luma: number, sceneX: number, sceneY: number) => number;
}

/**
 * Extracts a crisp full-HD raster occlusion matte directly from Muse's bgImage pixels
 * so celestial elements sit cleanly BEHIND Muse's painted clouds and foliage.
 */
export function drawCloudOcclusion(
  g: C,
  opts: CloudMatteOpts,
  transform?: { zoom?: number; panX?: number; panY?: number },
) {
  let layer = cloudCache.get(opts.tag);
  if (!layer) {
    const w = 1440;
    const srcY0 = Math.max(0, Math.floor(((opts.yMin + 360) / 720) * 1080));
    const srcY1 = Math.min(1080, Math.ceil(((opts.yMax + 360) / 720) * 1080));
    const h = Math.max(16, Math.round(((opts.yMax - opts.yMin) / 720) * 810));
    const c = document.createElement("canvas");
    c.width = w;
    c.height = h;
    const ctx = c.getContext("2d", { willReadFrequently: true })!;
    ctx.imageSmoothingEnabled = true;
    ctx.imageSmoothingQuality = "high";
    ctx.drawImage(bgImage, 0, srcY0, 1920, Math.max(1, srcY1 - srcY0), 0, 0, w, h);
    const img = ctx.getImageData(0, 0, w, h);
    const d = img.data;
    const spanY = opts.yMax - opts.yMin;
    for (let py = 0; py < h; py++) {
      const sy = opts.yMin + (py / h) * spanY;
      const edgeFade = Math.min(1, py / 18) * Math.min(1, (h - 1 - py) / 18);
      for (let px = 0; px < w; px++) {
        const i = (py * w + px) * 4;
        const r = d[i];
        const gr = d[i + 1];
        const b = d[i + 2];
        const luma = 0.299 * r + 0.587 * gr + 0.114 * b;
        const sx = (px / w - 0.5) * 1280;
        const a = Math.max(0, Math.min(1, opts.alphaFn(r, gr, b, luma, sx, sy)));
        d[i + 3] = Math.round(a * edgeFade * 255);
      }
    }
    ctx.putImageData(img, 0, 0);
    cloudCache.set(opts.tag, c);
    layer = c;
  }

  const zoom = transform?.zoom ?? 1;
  const panX = transform?.panX ?? 0;
  const panY = transform?.panY ?? 0;
  const edge = logicalHalfWidth(g);
  const baseScale = Math.max((edge * 2) / 1920, 720 / 1080) * zoom;
  const dw = 1920 * baseScale;
  const scaleY = (1080 * baseScale) / 720;

  g.save();
  g.imageSmoothingEnabled = true;
  g.imageSmoothingQuality = "high";
  g.translate(panX, panY);
  g.drawImage(
    layer,
    -dw / 2,
    opts.yMin * scaleY,
    dw,
    (opts.yMax - opts.yMin) * scaleY,
  );
  g.restore();
}

export interface FoliageSwayOpts {
  tag: string;
  x: number;
  y: number;
  w: number;
  h: number;
  t: number;
  swayX?: number;
  swayY?: number;
  phase?: number;
  speed?: number;
  anchor?: "bottom" | "top" | "left" | "right";
  lumaMax?: number;
  lumaFeather?: number;
  alpha?: number;
}

/**
 * Extracts a crisp native-1920p foreground plant/branch silhouette from bgImage
 * and animates it cleanly via anchored wind shear strips without blurring edges.
 */
export function drawFoliageWindSway(
  g: C,
  opts: FoliageSwayOpts,
  transform?: { zoom?: number; panX?: number; panY?: number },
) {
  let patch = foliageCache.get(opts.tag);
  if (!patch) {
    const sx0 = Math.max(0, Math.floor(((opts.x + 640) / 1280) * 1920));
    const sy0 = Math.max(0, Math.floor(((opts.y + 360) / 720) * 1080));
    const sw = Math.max(16, Math.min(1920 - sx0, Math.ceil((opts.w / 1280) * 1920)));
    const sh = Math.max(16, Math.min(1080 - sy0, Math.ceil((opts.h / 720) * 1080)));
    const cw = sw;
    const ch = sh;
    const c = document.createElement("canvas");
    c.width = cw;
    c.height = ch;
    const ctx = c.getContext("2d", { willReadFrequently: true })!;
    ctx.drawImage(bgImage, sx0, sy0, sw, sh, 0, 0, cw, ch);
    const img = ctx.getImageData(0, 0, cw, ch);
    const d = img.data;
    const lMax = opts.lumaMax ?? 105;
    const feather = Math.max(6, opts.lumaFeather ?? 24);

    for (let py = 0; py < ch; py++) {
      const ny = py / (ch - 1);
      const ey = Math.min(1, ny / 0.14) * Math.min(1, (1 - ny) / 0.14);
      for (let px = 0; px < cw; px++) {
        const nx = px / (cw - 1);
        const ex = Math.min(1, nx / 0.14) * Math.min(1, (1 - nx) / 0.14);
        const i = (py * cw + px) * 4;
        const luma = 0.299 * d[i] + 0.587 * d[i + 1] + 0.114 * d[i + 2];
        const lMask =
          luma <= lMax - feather
            ? 1
            : luma >= lMax + feather
              ? 0
              : 1 - (luma - (lMax - feather)) / (2 * feather);
        d[i + 3] = Math.round(Math.min(1, ex * ey) * lMask * 255);
      }
    }
    ctx.putImageData(img, 0, 0);
    foliageCache.set(opts.tag, c);
    patch = c;
  }

  const zoom = transform?.zoom ?? 1;
  const panX = transform?.panX ?? 0;
  const panY = transform?.panY ?? 0;
  const edge = logicalHalfWidth(g);
  const baseScale = Math.max((edge * 2) / 1920, 720 / 1080) * zoom;
  const sx = (1920 * baseScale) / 1280;
  const sy = (1080 * baseScale) / 720;

  const swayX = (opts.swayX ?? 2.2) * 0.72;
  const swayY = (opts.swayY ?? 0.6) * 0.72;
  const speed = opts.speed ?? 1.45;
  const phase = opts.phase ?? 0;
  const anchor = opts.anchor ?? "bottom";
  const strips = 10;
  const srcH = patch.height;
  const dstH = (opts.h * sy) / strips;
  const dstW = opts.w * sx;

  g.save();
  g.imageSmoothingEnabled = true;
  g.imageSmoothingQuality = "high";
  g.translate(panX, panY);
  g.globalAlpha = opts.alpha ?? 0.9;
  for (let i = 0; i < strips; i++) {
    const f = (i + 0.5) / strips;
    const tipWeight =
      anchor === "bottom"
        ? 1 - f
        : anchor === "top"
          ? f
          : anchor === "left"
            ? f
            : 1 - f;
    const w = tipWeight * tipWeight;
    const gust =
      sin(opts.t * speed + phase + f * 1.9) * 0.65 +
      sin(opts.t * speed * 2.15 + phase * 1.7 + f * 3.1) * 0.35;
    const dx = gust * swayX * w;
    const dy = cos(opts.t * speed * 1.2 + phase + f * 1.5) * swayY * w;
    const sySlice = (i / strips) * srcH;
    const shSlice = srcH / strips;
    g.drawImage(
      patch,
      0,
      sySlice,
      patch.width,
      shSlice + 1,
      opts.x * sx + dx,
      opts.y * sy + i * dstH + dy,
      dstW,
      dstH + 0.9,
    );
  }
  g.restore();
}

export function getPainterlyWash(
  tag: string,
  size: number,
  colorStops: Array<[number, string]>,
  turbulence = 0.22,
  seed = 1,
): HTMLCanvasElement {
  const cached = spriteCache.get(tag);
  if (cached) return cached;
  const c = document.createElement("canvas");
  c.width = size;
  c.height = size;
  const ctx = c.getContext("2d", { willReadFrequently: true })!;
  const half = size / 2;

  const grad = ctx.createRadialGradient(half, half, 0, half, half, half);
  for (const [pos, col] of colorStops) grad.addColorStop(pos, col);
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, size, size);

  const img = ctx.getImageData(0, 0, size, size);
  const d = img.data;
  for (let y = 0; y < size; y++) {
    const dy = (y - half) / half;
    for (let x = 0; x < size; x++) {
      const dx = (x - half) / half;
      const r = Math.hypot(dx, dy);
      if (r >= 1) {
        d[(y * size + x) * 4 + 3] = 0;
        continue;
      }
      const ang = Math.atan2(dy, dx);
      const n = fractal(ang * 2.2 + seed * 3.1, 4) * 0.55 + fractal(r * 5.2 + seed, 3) * 0.45;
      const grainNoise = (rand(y * size + x + seed * 997) - 0.5) * 0.14;
      const edgeWarp = 1 - r / Math.max(0.25, 1 + n * turbulence);
      const fade = Math.max(0, Math.min(1, edgeWarp * 1.45));
      const i = (y * size + x) * 4;
      d[i + 3] = Math.round(d[i + 3] * fade * Math.max(0.25, 1 + grainNoise));
    }
  }
  ctx.putImageData(img, 0, 0);
  spriteCache.set(tag, c);
  return c;
}

export function drawValleyMistBand(
  g: C,
  t: number,
  progress: number,
  yCenter: number,
  tintHex: string,
  density = 0.06,
) {
  g.save();
  g.globalCompositeOperation = "screen";
  for (let layer = 0; layer < 3; layer++) {
    const yBase = yCenter + layer * 10;
    const drift = (layer % 2 ? 1 : -1) * (t * (4.5 + layer * 1.5) + progress * 14);
    for (let k = 0; k < 6; k++) {
      const mx =
        ((((k * 260 + drift + rand(layer * 37 + k) * 90) % 1560) + 1560) % 1560) - 780;
      const my = yBase + fractal(mx * 0.006 + layer * 7, 4) * 8;
      const rx = 145 + rand(k * 13 + layer) * 130;
      const ry = 12 + layer * 3.2;
      g.globalAlpha = density * (0.75 + 0.25 * sin(t * 0.65 + k + layer));
      const mg = g.createRadialGradient(mx, my, 2, mx, my, rx);
      mg.addColorStop(0, tintHex);
      mg.addColorStop(1, tintHex.slice(0, 7) + "00");
      g.fillStyle = mg;
      g.save();
      g.translate(mx, my);
      g.scale(1, ry / rx);
      g.beginPath();
      g.arc(0, 0, rx, 0, TAU);
      g.fill();
      g.restore();
    }
  }
  g.restore();
}

export function softPulse(phase: number, sharp = 2): number {
  return exp(-sharp * abs(sin(phase)));
}

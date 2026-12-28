import { bgImage, projection } from "./backdrop";
import { type C, sin, cos } from "./drawing";

interface WaterLayer {
  w: number;
  h: number;
  src: Uint8ClampedArray;
  dst: ImageData;
  canvas: HTMLCanvasElement;
  ctx: CanvasRenderingContext2D;
}

const layers = new Map<string, WaterLayer>();

function getLayer(tag: string, yMin: number, yMax: number): WaterLayer {
  let l = layers.get(tag);
  if (l) return l;
  // Full 1280x720-grade native resolution buffer (4x pixel count vs old 640px blur!).
  const w = 1280;
  const srcY0 = Math.max(0, Math.floor(((yMin + 360) / 720) * 1080));
  const srcY1 = Math.min(1080, Math.ceil(((yMax + 360) / 720) * 1080));
  const h = Math.max(24, Math.round(yMax - yMin));
  const canvas = document.createElement("canvas");
  canvas.width = w;
  canvas.height = h;
  const ctx = canvas.getContext("2d", { willReadFrequently: true })!;
  ctx.imageSmoothingEnabled = true;
  ctx.imageSmoothingQuality = "high";
  ctx.drawImage(
    bgImage,
    0,
    srcY0,
    1920,
    Math.max(1, srcY1 - srcY0),
    0,
    0,
    w,
    h,
  );
  const img = ctx.getImageData(0, 0, w, h);
  l = {
    w,
    h,
    src: new Uint8ClampedArray(img.data),
    dst: ctx.createImageData(w, h),
    canvas,
    ctx,
  };
  layers.set(tag, l);
  return l;
}

export interface RippleOpts {
  tag: string;
  yMin: number;
  yMax: number;
  t: number;
  ampX: number;
  ampY: number;
  freqX: number;
  freqY: number;
  speed: number;
  shimmer?: number;
  shimmerCenterX?: number;
  shimmerTint?: [number, number, number];
  stereoShift?: number;
}

export function drawWaterDisplacement(g: C, opts: RippleOpts) {
  const { w, h, src, dst, canvas, ctx } = getLayer(
    opts.tag,
    opts.yMin,
    opts.yMax,
  );
  const out = dst.data;
  const {
    t,
    ampX,
    ampY,
    freqX,
    freqY,
    speed,
    shimmer = 0,
    shimmerCenterX = 0,
    shimmerTint = [255, 240, 200],
    stereoShift = 0,
  } = opts;
  const cxNorm = (shimmerCenterX + 640) / 1280;
  // Normalize wave frequencies for crisp 1280px logical grid cleanly!
  const fx = freqX * 0.5;
  const fy = freqY * 0.5;
  const ax = ampX * 1.45;
  const ay = ampY * 1.45;

  // Compute periodic terms once per column and row to keep the pond responsive.
  const columns = new Float32Array(w * 9);
  for (let x = 0; x < w; x++) {
    const u = x * fx,
      k = x * 9;
    columns[k] = sin(u);
    columns[k + 1] = cos(u);
    columns[k + 2] = sin(u * 1.3 + t * speed) * ay * 0.4;
    columns[k + 3] = sin(u * 0.95);
    columns[k + 4] = cos(u * 0.95);
    columns[k + 5] = cos(-u * 0.72);
    columns[k + 6] = sin(-u * 0.72);
    columns[k + 7] = sin(u * 1.45);
    columns[k + 8] = cos(u * 1.45);
  }
  for (let y = 0; y < h; y++) {
    const a = y * fy * 0.45 - t * speed * 1.2,
      b = y * fy * 0.45 - t * speed * 1.15,
      c = y * fy * 0.68 + t * speed * 0.85,
      d = -y * fy * 0.35 - t * speed * 1.5;
    const ca = cos(a),
      sa = sin(a),
      cb = cos(b),
      sb = sin(b),
      cc = cos(c),
      sc = sin(c),
      cd = cos(d),
      sd = sin(d);
    const fade = Math.min(1, y / 12, (h - 1 - y) / 12);
    const v = y / h;
    const persp = 0.25 + 0.75 * v;
    const rowWave =
      sin(y * fy - t * speed) * ax * persp +
      cos(y * (fy * 0.53) + t * speed * 0.7) * ax * 0.45 * persp;
    const vertWave = cos(y * (fy * 0.8) - t * speed * 1.1) * ay * persp;

    for (let x = 0; x < w; x++) {
      const u = x / w,
        k = x * 9;
      const localWave =
        (columns[k] * ca + columns[k + 1] * sa) * ax * 0.45 * persp;
      const sx = Math.max(
        0,
        Math.min(w - 1, Math.round(x + rowWave + localWave)),
      );
      const sy = Math.max(
        0,
        Math.min(h - 1, Math.round(y + vertWave + columns[k + 2] * persp)),
      );

      const di = (y * w + x) * 4;
      const si = (sy * w + sx) * 4;

      let r = src[si];
      let gr = src[si + 1];
      let b = src[si + 2];

      if (stereoShift > 0.2) {
        const sOff = Math.round(stereoShift * 1.5 * persp);
        const sL = (sy * w + Math.max(0, sx - sOff)) * 4;
        const sR = (sy * w + Math.min(w - 1, sx + sOff)) * 4;
        r = (r * 3 + src[sR]) * 0.25;
        b = (b * 3 + src[sL]) * 0.25;
      }

      if (shimmer > 0) {
        const w1 = columns[k + 3] * cb + columns[k + 4] * sb;
        const w2 = columns[k + 5] * cc - columns[k + 6] * sc;
        const w3 = columns[k + 7] * cd + columns[k + 8] * sd;
        const cell = w1 * w2 + 0.55 * w3;
        const crest = cell > 0.78 ? (cell - 0.78) / 0.77 : 0;
        const dist = Math.abs(u - cxNorm);
        const path = Math.max(0.18, 1 - dist * (2.2 - v * 0.9));
        const gl = crest * crest * shimmer * path * (0.42 + 0.58 * v);
        r = Math.min(255, r + shimmerTint[0] * gl);
        gr = Math.min(255, gr + shimmerTint[1] * gl);
        b = Math.min(255, b + shimmerTint[2] * gl);
      }

      out[di] = r;
      out[di + 1] = gr;
      out[di + 2] = b;
      const water =
        opts.tag === "seto-sea"
          ? Math.min(
              1,
              Math.max(
                0,
                (src[di + 2] - src[di] + src[di + 1] - src[di] - 12) / 77,
              ),
            )
          : 1;
      out[di + 3] = fade * water * 236;
    }
  }
  ctx.putImageData(dst, 0, 0);

  g.save();
  g.imageSmoothingEnabled = true;
  g.imageSmoothingQuality = "high";
  // Keep the refraction layer registered to the camera, including ultrawide viewports.
  g.translate(projection.x, projection.y);
  g.scale(projection.k, projection.k);
  g.drawImage(canvas, -640, opts.yMin, 1280, opts.yMax - opts.yMin);
  g.restore();
}

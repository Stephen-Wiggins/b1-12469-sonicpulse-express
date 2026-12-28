import { type C, rand, cos, sin, TAU, PI, floor } from "./drawing";
export type Pt = [number, number];
export function shape(g: C, fill: string | CanvasGradient, ...vs: Pt[]) {
  g.fillStyle = fill;
  g.beginPath();
  for (const [x, y] of vs) g.lineTo(x, y);
  g.closePath();
  g.fill();
}
export function grad(g: C, y0: number, y1: number, ...cols: string[]) {
  const paint = g.createLinearGradient(0, y0, 0, y1);
  cols.forEach((c, i) => paint.addColorStop(i / (cols.length - 1), c));
  return paint;
}
export function oval(
  g: C,
  x: number,
  y: number,
  a: number,
  b: number,
  color: string | CanvasGradient,
  angle = 0,
) {
  g.fillStyle = color;
  g.beginPath();
  g.ellipse(x, y, a, b, angle, 0, TAU);
  g.fill();
}
export function smooth(x: number) {
  const i = floor(x),
    d = x - i;
  return (
    rand(i) * (1 - d * d * (3 - 2 * d)) + rand(i + 1) * d * d * (3 - 2 * d)
  );
}
export function fractal(x: number, n = 6) {
  let r = 0;
  for (let i = 0; i < n; i++)
    r += (smooth(x * (1 << i) + 101 * i) - 0.5) * 0.56 ** i;
  return r;
}
let pattern: CanvasPattern | null;
export function grain(g: C, alpha = 0.105) {
  if (!pattern) {
    const c = document.createElement("canvas");
    c.width = 397;
    c.height = 367;
    const p = c.getContext("2d", { willReadFrequently: true })!,
      image = p.createImageData(c.width, c.height);
    let seed = 15573;
    for (let i = 0; i < image.data.length; i += 4) {
      seed = (Math.imul(seed, 1664525) + 1013904223) | 0;
      const v = seed >>> 24;
      image.data[i] = image.data[i + 1] = image.data[i + 2] = v;
      image.data[i + 3] = 255;
    }
    p.putImageData(image, 0, 0);
    pattern = g.createPattern(c, "repeat");
  }
  g.save();
  g.globalAlpha = alpha;
  g.globalCompositeOperation = "overlay";
  g.fillStyle = pattern!;
  g.fillRect(-g.canvas.width / 2, -360, g.canvas.width, 720);
  g.restore();
}
// Offscreen plates retain the costliest fine line work. They are regenerated on palette changes.
const cache = new Map<string, HTMLCanvasElement>();
export function plate(
  g: C,
  key: string,
  tag: string,
  fn: (ctx: C) => void,
  dx = 0,
  dy = 0,
) {
  const label = key + tag;
  let el = cache.get(label);
  if (!el) {
    el = document.createElement("canvas");
    el.width = 2496;
    el.height = 840;
    const b = el.getContext("2d", { willReadFrequently: true })!;
    b.translate(1248, 420);
    fn(b);
    if (cache.size >= 13) cache.delete(cache.keys().next().value!);
    cache.set(label, el);
  }
  g.drawImage(el, dx - 1248, dy - 420);
}

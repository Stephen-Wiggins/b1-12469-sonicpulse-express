import { type C, type State, sin, cos, TAU, dot } from "./drawing";
// Captured at the actual drawing calls. The regression suite checks all 64
// frequency bins rather than inferring their presence from different pixels.
export const beams: {
  bin: number;
  level: number;
  length: number;
  base: number;
  gain: number;
}[] = [];
export function ray(i: number, v: number, base: number, gain: number) {
  const length = base + v * gain;
  beams.push({ bin: i, level: v, length, base, gain });
  return length;
}
// A radial fan projected onto a plane. The highlight tapers to a sunlit point.
export function radiance(
  g: C,
  s: State,
  x: number,
  y: number,
  r: number,
  tilt: number,
  gain: number,
  phase: number,
  colors: string[],
  opacity: number,
) {
  g.save();
  g.translate(x, y);
  g.scale(1, tilt);
  g.globalCompositeOperation = "screen";
  for (let i = 0; i < 64; i++) {
    const v = s.levels[i],
      a = (TAU * i) / 64 + phase;
    const len = ray(i, v, 4, gain);
    const ca = cos(a),
      sa = sin(a);
    const sx = r * ca,
      sy = r * sa,
      tx = (r + len) * ca,
      ty = (r + len) * sa;
    const c = colors[i % colors.length];
    const grad = g.createLinearGradient(sx, sy, tx, ty);
    grad.addColorStop(0, c + "90");
    grad.addColorStop(0.27, c);
    grad.addColorStop(1, c + "25");
    g.globalAlpha = opacity * (0.52 + 0.48 * v);
    const w = Math.min(r * 0.039, 1.65 + v * 0.92);
    g.fillStyle = grad;
    g.beginPath();
    g.moveTo(sx - w * sa, sy + w * ca);
    g.lineTo(tx, ty);
    g.lineTo(sx + w * sa, sy - w * ca);
    g.closePath();
    g.fill();
    if (v > 0.35) dot(g, tx, ty, 1.42 * v, c);
  }
  g.restore();
}

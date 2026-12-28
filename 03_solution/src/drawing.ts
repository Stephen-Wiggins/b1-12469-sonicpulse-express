import { spec } from "./data";
import type { analyse } from "./fft_ring";
import type { beatAt } from "./beat_detector";
import type { theme } from "./theme_palettes";
export type State = ReturnType<typeof analyse> &
  ReturnType<typeof beatAt> & {
    pcm: Float32Array[];
    at: number;
    t: number;
    progress: number;
    value: number;
    mode: number;
    mask: number;
    theme?: number;
    p: ReturnType<typeof theme>;
  };
export type C = CanvasRenderingContext2D;
export const { sin, cos, PI, exp, sqrt, abs, floor } = Math,
  TAU = 2 * PI;
export const rand = (i: number) => {
  const n = sin(i * 13.517 + spec.seed) * 23571.33;
  return n - floor(n);
};
export function line(
  g: C,
  x: number,
  y: number,
  u: number,
  v: number,
  color: string,
  w = 1,
) {
  g.beginPath();
  g.moveTo(x, y);
  g.lineTo(u, v);
  g.strokeStyle = color;
  g.lineWidth = w;
  g.stroke();
}
export function dot(
  g: C,
  x: number,
  y: number,
  r: number,
  color: string | CanvasGradient,
) {
  g.beginPath();
  g.arc(x, y, r, 0, TAU);
  g.fillStyle = color;
  g.fill();
}
export function glow(g: C, x: number, y: number, r: number, color: string) {
  const gradient = g.createRadialGradient(x, y, 0, x, y, r);
  gradient.addColorStop(0, color);
  gradient.addColorStop(1, color.slice(0, 7) + "00");
  g.fillStyle = gradient;
  g.fillRect(x - r, y - r, 2 * r, 2 * r);
}
export function ring(g: C, s: State, r: number, h: number, angle = 0) {
  g.save();
  g.rotate(angle);
  s.levels.forEach((v, i) => {
    const a = (i * TAU) / 64 - PI / 2,
      x = cos(a),
      y = sin(a),
      top = r + 2 + h * v;
    line(
      g,
      x * r,
      y * r,
      x * top,
      y * top,
      v < 0.18 ? s.p.fg + "43" : v > 0.55 ? s.p.c : s.p.a,
      Math.max(1, r * 0.026),
    );
  });
  g.restore();
}
export function dust(
  g: C,
  s: State,
  count: number,
  radius: number,
  col: string,
) {
  for (let i = 0; i < count; i++) {
    const a = rand(i) * TAU + s.t * (rand(i + 88) - 0.5) * 0.15;
    const r = radius * Math.sqrt(rand(i + 453)) * (1 + s.energy * 0.18);
    const f = rand(i - 5);
    g.globalAlpha = 0.15 + 0.7 * abs(sin(s.beat * 0.7 + 20 * f));
    dot(
      g,
      cos(a) * r,
      sin(a) * r,
      0.4 + f * f * (1.2 + s.levels[i % 64] * 2),
      col,
    );
  }
  g.globalAlpha = 1;
}

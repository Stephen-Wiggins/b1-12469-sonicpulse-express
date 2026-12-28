import {
  type C,
  type State,
  sin,
  cos,
  exp,
  rand,
  line,
  dot,
  glow,
  TAU,
} from "./drawing";
import { shape, grad, type Pt } from "./paper";

// World metres on a viaduct. Trackside objects share one camera and vanishing point.
export function cab(g: C, s: State) {
  const { value, beat, t, pulse, energy } = s;
  const f = value * 13.5,
    travel = beat * 7.35,
    eye = 2.56 + 0.016 * sin(beat * TAU);
  const near = 1.3,
    far = 620,
    horizon = 41 + 4 * sin(t * 0.68);
  const curve = 67 * sin(t * 0.48 + 0.94);
  function P(x: number, y: number, z: number): Pt {
    const k = f / z;
    return [
      (x + 0.06 * sin(0.81 * t)) * k + curve * (1 - exp(-z / 52)),
      horizon + (eye - y) * k,
    ];
  }
  function strip(
    x: number,
    y: number,
    width: number,
    c: string | CanvasGradient,
  ) {
    const path: Pt[] = [];
    for (let i = 0; i <= 60; i++)
      path.push(P(x - width / 2, y, near * (far / near) ** (i / 60)));
    for (let i = 60; i >= 0; i--)
      path.push(P(x + width / 2, y, near * (far / near) ** (i / 60)));
    shape(g, c, ...path);
  }
  function beam(
    z: number,
    x: number,
    y: number,
    u: number,
    v: number,
    w: number,
    col: string,
  ) {
    const [a, b] = P(x, y, z),
      [c, d] = P(u, v, z);
    line(g, a, b, c, d, col, Math.max(0.48, (w * f) / z));
  }
  const ink = "#282648",
    rim = "#efb397",
    steel = "#56496b";
  strip(0, 0, 7.92, grad(g, horizon, 359, "#ad86a0", "#4e486e", "#312d50"));
  strip(0, 0.005, 3.6, grad(g, horizon, 359, "#856887", "#393359", "#27213c"));
  for (let i = 240; i > 0; i--) {
    const z = i * 0.93 - (travel % 0.93);
    if (z < near) continue;
    shape(
      g,
      "#74617c",
      P(-1.46, 0.02, z),
      P(1.46, 0.02, z),
      P(1.46, 0.02, z + 0.29),
      P(-1.46, 0.02, z + 0.29),
    );
    beam(z, -1.45, 0.02, 1.45, 0.02, 0.032, "#bb8692");
    for (const side of [-1, 1]) {
      beam(z, side * 0.72, 0.055, side * 0.99, 0.055, 0.07, "#191b37");
      if (i % 2)
        beam(z, side * 2.24, 0.01, side * 3.67, 0.01, 0.026, "#30243d");
    }
  }
  for (const d of [-1, 1]) {
    for (const x of [0.84, 1.77, 3.65]) {
      strip(d * x, 0.11, 0.19, ink);
      strip(d * x, 0.147, 0.116, steel);
      strip(d * x, 0.153, 0.052, rim);
    }
    for (const h of [0.44, 0.78, 1.06]) {
      strip(d * 3.56, h, 0.086, ink);
      strip(d * 3.56, h + 0.012, 0.041, "#e49992");
    }
    for (let i = 100; i > 0; i--) {
      const z = i * 3 - (travel % 3);
      if (z > near) beam(z, d * 3.56, 0.09, d * 3.56, 1.11, 0.075, "#413c63");
    }
    strip(d * 3.34, 5.24, 0.023, ink);
  }
  strip(0, 5.14, 0.022, ink);
  strip(0.16, 5.58, 0.015, "#413654");
  for (let i = 20; i > 0; i--) {
    const z = i * 24 - (travel % 24);
    if (z <= near) continue;
    g.save();
    g.globalAlpha = 0.34 + 0.66 * exp(-z / 345);
    for (const d of [-1, 1]) {
      const x = d * 3.23;
      beam(z, x, 0.02, x, 6.45, 0.144, ink);
      beam(z, x + 0.045, 0, x + 0.045, 6.38, 0.034, rim);
      beam(z, x, 0.08, x, 0.64, 0.34, steel);
      beam(z, x, 4.31, d * 1.56, 5.78, 0.065, ink);
      beam(z, x, 5.78, s.mode ? 0 : d * 0.02, 5.78, 0.078, ink);
      beam(z, d * 0.42, 5.78, d * 0.42, 5.14, 0.027, ink);
      for (let k = 0; k < 4; k++)
        beam(
          z,
          d * 0.34,
          5.6 - 0.075 * k,
          d * 0.5,
          5.6 - 0.075 * k,
          0.047,
          "#998498",
        );
      if (s.mode) {
        beam(z, x, 6.27, 0, 6.27, 0.16, ink);
        beam(z, x, 5.8, 0, 5.8, 0.14, ink);
        for (let k = 0; k < 6; k++)
          beam(
            z,
            d * 0.54 * k,
            k % 2 ? 5.8 : 6.24,
            d * 0.54 * (k + 1),
            k % 2 ? 6.24 : 5.8,
            0.066,
            steel,
          );
      }
      const [a, b] = P(x, 1.76, z),
        size = (0.175 * f) / z;
      dot(g, a, b, size * 1.52, ink);
      const lit = s.mask & 1 ? pulse : 0;
      dot(g, a, b, size * 0.74, lit > 0.16 ? "#ffedb8" : "#dd8170");
      if (lit > 0.01) {
        g.globalCompositeOperation = "screen";
        glow(g, a, b, size * (3 + 5 * lit), "#ff9943a9");
        g.globalCompositeOperation = "source-over";
      }
    }
    g.restore();
  }
  for (let i = 0; i < 86; i++) {
    const d = (rand(i + 2) + t * 0.75) % 1,
      a = rand(i) * TAU;
    const r = 246 + 487 * d * d,
      h = (6 + energy * 132) * d;
    line(
      g,
      r * cos(a),
      horizon + r * sin(a) * 0.47,
      (r + h) * cos(a),
      horizon + (r + h) * sin(a) * 0.47,
      "#ffe6c23b",
      0.8,
    );
  }
}

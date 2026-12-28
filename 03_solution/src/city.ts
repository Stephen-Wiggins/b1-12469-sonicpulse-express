import {
  type State,
  type C,
  TAU,
  cos,
  sin,
  rand,
  line,
  dot,
  ring,
  glow,
} from "./drawing";
import { type Pt, grad, shape, oval, plate, fractal } from "./paper";
function nimbus(g: C, s: State, x: number, y: number, w: number, k: number) {
  const { p } = s;
  for (let l = 0; l < 4; l++)
    for (let j = 0; j < 45; j++) {
      const a = rand(j + k * 45) - 0.5;
      const h = Math.exp(-18 * a * a) * 0.38 + 0.11;
      const u = x + w * a,
        v = y + w * (-h * (rand(j + 1.73 * k) * 0.46 + 0.25) + l * 0.049);
      const r = w * (0.075 + 0.091 * rand(j + k * 79));
      oval(
        g,
        u,
        v,
        r,
        Math.max(4, r * h * 1.67),
        ["#fff9da", "#fff4dd", "#ffe1c7", "#eab1b9"][l],
        0,
      );
    }
}
function buildings(g: C, s: State, layer: number) {
  const { p } = s;
  for (let i = 0; i < 116; i++) {
    const key = i + layer * 411,
      x = -1300 + i * 23,
      j = rand(key + 34);
    const w = 14 + rand(key + 59) * 37,
      h = 20 + j ** 3 * (0.61 + 0.39 * cos(x * 0.012)) * 198 + 25 * layer;
    const u = 99 - h,
      ink = [p.a, p.fg, p.fg][layer];
    g.globalAlpha = [0.4, 0.73, 1][layer];
    g.fillStyle = ink;
    g.fillRect(x, u, w, h);
    g.fillRect(x + 4, u - 6, w * 0.47, 8);
    if (j > 0.77) line(g, x + w * 0.26, u, x + w * 0.26, u - 36, ink, 1.25);
    g.fillStyle = layer === 2 ? "#c47476" : p.b;
    g.fillRect(x + w * 0.73, u, w * 0.27, h);
    for (let r = 0; r < h / 8 - 1; r++)
      for (let c = 0; c < 3; c++) {
        const v = rand(i + r * c + 57 * r + c);
        g.fillStyle =
          v > 0.72 ? "#ffeeb1" : v < 0.33 ? p.b + "b3" : p.bg + "5c";
        g.fillRect(x + w * (0.09 + 0.2 * c), u + 6 + r * 8, w * 0.128, 3.8);
      }
  }
  g.globalAlpha = 1;
}
function wheel(g: C, s: State, x: number, y: number) {
  const { p, t } = s;
  g.save();
  g.translate(x, y);
  for (const d of [-1, 1]) line(g, 0, 0, d * 62, 195, p.fg, 7);
  for (let i = 0; i < 36; i++) {
    const a = (TAU * i) / 36 + t * 0.18;
    line(g, 0, 0, 119 * cos(a), 119 * sin(a), p.fg + "96", 1);
    line(
      g,
      98 * cos(a + 0.174),
      98 * sin(a + 0.174),
      119 * cos(a),
      119 * sin(a),
      p.fg + "a5",
      1.7,
    );
  }
  for (let i of [27, 99, 119]) {
    g.beginPath();
    g.arc(0, 0, i, 0, TAU);
    g.strokeStyle = p.fg;
    g.lineWidth = 2;
    g.stroke();
  }
  ring(g, { ...s, p: { ...p, a: p.c, c: p.fg } }, 49, 48, t * 0.18);
  for (let i = 0; i < 18; i++) {
    const a = (TAU * i) / 18 + t * 0.18,
      x = 119 * cos(a),
      y = 119 * sin(a);
    dot(g, x, y + 7, 9, i % 2 ? p.c : p.a);
    g.fillStyle = p.bg;
    g.fillRect(x - 6, y + 1, 12, 6);
    line(g, x, y, x, y + 8, p.fg, 1.5);
  }
  dot(g, 0, 0, 11, p.c);
  g.restore();
}
export function coast(g: C, s: State, w: number, shot: number) {
  const { p, t, progress } = s;
  const sky = grad(g, -385, 110, p.a, p.b, "#ffdcc3", "#ffab72");
  g.fillStyle = sky;
  g.fillRect(-w, -600, 2 * w, 840);
  plate(
    g,
    p.a,
    "cumuli",
    (b) => {
      for (let j = 0; j < 24; j++)
        nimbus(
          b,
          s,
          rand(j) * 2300 - 1150,
          rand(j + 2) * 175 - 97,
          298 + rand(j + 15) * 219,
          j,
        );
      for (let j = 0; j < 131; j++) {
        const x = 2300 * rand(3 * j) - 1150,
          y = rand(j) * 220 - 315;
        oval(
          b,
          x,
          y,
          rand(j + 129) * 171,
          1.2 + rand(j + 100) ** 3 * 6,
          "#ffebd497",
          -0.082,
        );
      }
    },
    120 * progress - 60,
  );
  if (shot === 3) {
    g.fillStyle = "#ff623c43";
    g.fillRect(-w, -560, w * 2, 670);
  }
  const px = -390 + progress * 831,
    py = -237 + progress * 98;
  for (let k = 0; k < 2; k++)
    line(g, px - 430, py - 61 + k * 4, px, py + k * 4, p.bg + "cc", 2.4);
  shape(
    g,
    p.fg,
    [px - 14, py - 3],
    [px + 18, py + 3],
    [px + 2, py + 5],
    [px - 4, py + 12],
    [px - 7, py + 4],
    [px - 15, py + 3],
  );
  for (let k = 0; k < 3; k++) {
    const bank: Pt[] = [];
    for (let x = -1560; x <= 1560; x += 8)
      bank.push([
        x,
        24 + k * 32 + fractal(0.005 * x + k * 71 + t * 0.091) * 65,
      ]);
    shape(g, p.a + ["79", "95", "ca"][k], ...bank, [1560, 140], [-1560, 140]);
  }
  for (let j = 0; j < 3; j++) {
    const off = (progress - 0.5) * (j + 1) * 136;
    if (j === 2) wheel(g, s, -324 + off, -67);
    if (j < 2) plate(g, p.a, "skyline" + j, (b) => buildings(b, s, j), off);
  }
  plate(
    g,
    p.a,
    "skyline2",
    (b) => {
      buildings(b, s, 2);
    },
    (progress - 0.5) * 408,
    100,
  );
  const x = 315 + 77 * cos(t * 0.24);
  // Red lattice observation mast. White bands occupy every third span.
  for (let j = 0; j < 12; j++) {
    const h = 88 - 20 * j,
      r = 48 * (1 - j / 12) ** 2 + 4;
    for (let d of [-1, 1]) {
      const c = j % 3 === 1 ? p.bg : p.c;
      line(g, x + d * r, h, x + d * (r - 3), h - 20, c, 4);
      line(g, x - d * r, h, x + d * (r - 3), h - 20, c, 1.85);
      if (j === 4 || j === 9) {
        g.fillStyle = p.fg;
        g.fillRect(x - 1.7 * r, h, 3.4 * r, 10);
        g.fillStyle = "#ffe4b4";
        g.fillRect(x - 1.7 * r, h + 1, 3.4 * r, 4);
      }
    }
  }
  line(g, x, -152, x, -219, p.c, 4);
  dot(g, x, -219, 3 + pulse(s), p.c);
  g.fillStyle = grad(g, 98, 523, p.fg, p.b, p.a, p.fg);
  g.fillRect(-w, 98, 2 * w, 692);
  for (let i = 0; i < 1560; i++) {
    const d = (rand(i) + 0.23 * t) % 1,
      u = (rand(i - 72) - 0.5) * (2450 + 1100 * d),
      v = 99 + d * d * 460;
    line(
      g,
      u,
      v,
      u + d * 71 * rand(12 + i),
      v,
      i % 4 ? p.bg + "85" : "#ffba72",
      0.6 + rand(i + 71) * 2,
    );
  }
}
const pulse = (s: State) => s.energy * 12;
export function passing(
  g: C,
  s: State,
  project: (x: number, h: number, z: number) => Pt,
) {
  const { beat, p } = s;
  const first = 144 - beat * 11;
  // Riveted steel double track and an opposing five-car local.
  function quad(
    x: number,
    z0: number,
    z1: number,
    y0: number,
    y1: number,
    c: string,
  ) {
    if (z1 <= 1.5) return;
    const a = Math.max(1.5, z0);
    shape(
      g,
      c,
      project(x, y0, a),
      project(x, y0, z1),
      project(x, y1, z1),
      project(x, y1, a),
    );
  }
  for (let j = 60; j > 0; j--) {
    const z = j * 5 - ((beat * 6) % 5);
    if (z < 1.6) continue;
    quad(-4.75, z, z + 5, -0.65, 0.15, p.fg);
    quad(-4.78, z, z + 5, 0.14, 0.25, p.bg);
    quad(-5, z, z + 0.41, -10, 0.16, p.fg);
  }
  quad(-4.75, 1.5, 7, -0.62, 0.18, p.fg);
  for (let i = 4; i >= 0; i--) {
    const z = first + i * 16.5;
    quad(-4.97, z, z + 16, -0.11, 0.32, p.fg);
    quad(-4.97, z, z + 16, 0.23, 4.05, p.c);
    quad(-4.96, z, z + 16, 1.38, 3.76, "#fff4cd");
    quad(-4.97, z, z + 16, 3.77, 4.12, p.fg);
    for (let j = 0; j < 7; j++) {
      const u = z + 0.51 + j * 2.18;
      quad(-4.95, u, u + 1.62, 1.9, 3.34, p.fg);
      quad(-4.95, u + 0.12, u + 0.74, 2.11, 3.27, p.a);
      quad(-4.95, u + 0.16, u + 1.55, 3.07, 3.25, "#ffeab3");
      if (j % 3 === 0) quad(-4.95, u + 1.8, u + 1.9, 0.42, 3.64, p.fg);
    }
  }
  if (first > 1.55) {
    const front = (h: number, v: number, c: string) =>
      shape(
        g,
        c,
        project(-8.2, h, first),
        project(-4.97, h, first),
        project(-4.97, v, first),
        project(-8.2, v, first),
      );
    front(0.23, 4.07, p.c);
    front(1.33, 3.77, p.bg);
    front(1.8, 3.39, p.fg);
    for (const xx of [-7.71, -5.43]) {
      const [x, y] = project(xx, 1.03, first);
      dot(g, x, y, 98 / first, p.bg);
      glow(g, x, y, 254 / first, "#fff5aba0");
    }
  }
}

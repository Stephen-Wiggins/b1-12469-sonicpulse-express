import { type C, type State } from "./drawing";

export const bgImage = document.getElementById("muse-bg") as HTMLImageElement;

export interface BackdropOpts {
  zoom?: number;
  panX?: number;
  panY?: number;
  rotate?: number;
  theme?: number;
  tintStrength?: number;
  horizonGlowY?: number;
  vignette?: number;
  deferFinish?: boolean;
}

export function logicalHalfWidth(g: C): number {
  return Math.max(
    640,
    Math.round((360 * g.canvas.width) / Math.max(1, g.canvas.height)),
  );
}

export const projection = { x: 0, y: 0, k: 1 };
export function drawBackdrop(g: C, s: State, opts: BackdropOpts = {}) {
  const edge = logicalHalfWidth(g);
  const zoom = opts.zoom ?? 1;
  const panX = opts.panX ?? 0;
  const panY = opts.panY ?? 0;
  const baseScale = Math.max((edge * 2) / 1920, 720 / 1080) * zoom;
  const dw = 1920 * baseScale;
  const dh = 1080 * baseScale;
  projection.x = panX;
  projection.y = panY;
  projection.k = dw / 1280;

  g.save();
  g.imageSmoothingEnabled = true;
  g.imageSmoothingQuality = "high";
  if (opts.rotate) g.rotate(opts.rotate);
  g.translate(panX, panY);
  g.drawImage(bgImage, -dw / 2, -dh / 2, dw, dh);
  g.restore();

  if (!opts.deferFinish) {
    applyBackdropFinish(g, s, opts);
  }
}

export function applyBackdropFinish(g: C, s: State, opts: BackdropOpts = {}) {
  const { p } = s;
  const edge = logicalHalfWidth(g);

  // Subtle atmosphere palette grading while preserving Muse anime linework and light.
  const theme = opts.theme ?? 0;
  const strength = opts.tintStrength ?? 0.24;
  if (theme > 0) {
    g.save();
    g.globalCompositeOperation = "color";
    g.globalAlpha = Math.min(0.42, strength + 0.14);
    const cg = g.createLinearGradient(0, -360, 0, 360);
    cg.addColorStop(0, p.a);
    cg.addColorStop(0.52, p.b);
    cg.addColorStop(1, p.fg);
    g.fillStyle = cg;
    g.fillRect(-edge, -360, edge * 2, 720);
    g.restore();

    g.save();
    g.globalCompositeOperation = "soft-light";
    g.globalAlpha = 0.22;
    const sg = g.createLinearGradient(0, -360, 0, 360);
    sg.addColorStop(0, p.b);
    sg.addColorStop(0.48, p.c);
    sg.addColorStop(1, p.fg);
    g.fillStyle = sg;
    g.fillRect(-edge, -360, edge * 2, 720);
    g.restore();
  }

  // Feather-light horizon airglow (reduced opacity to preserve dark foreground ink crispness).
  const hy = opts.horizonGlowY ?? -20;
  g.save();
  g.globalCompositeOperation = "screen";
  g.globalAlpha = 0.032 + s.energy * 0.038;
  const hgrad = g.createLinearGradient(0, hy - 120, 0, hy + 100);
  hgrad.addColorStop(0, p.c + "00");
  hgrad.addColorStop(0.5, p.c + "42");
  hgrad.addColorStop(1, p.b + "00");
  g.fillStyle = hgrad;
  g.fillRect(-edge, hy - 120, edge * 2, 220);
  g.restore();

  if ((opts.vignette ?? 0.22) > 0) {
    g.save();
    g.globalAlpha = (opts.vignette ?? 0.22) * 0.72;
    const vig = g.createRadialGradient(0, -30, 380, 0, 0, Math.max(edge, 780));
    vig.addColorStop(0, "#00000000");
    vig.addColorStop(1, p.fg + "98");
    g.fillStyle = vig;
    g.fillRect(-edge, -360, edge * 2, 720);
    g.restore();
  }
}

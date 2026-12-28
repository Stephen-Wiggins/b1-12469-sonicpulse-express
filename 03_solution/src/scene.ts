import { cab } from "./cab";
import { radiance } from "./light";
import {
  type C,
  type State,
  PI,
  sin,
  cos,
  floor,
  abs,
  line,
  rand,
  glow,
  dot,
  exp,
} from "./drawing";
import { grain, fractal, shape } from "./paper";
import { drawBackdrop, applyBackdropFinish } from "./backdrop";
import { drawWaterDisplacement } from "./water";
import { drawCloudOcclusion, drawValleyMistBand } from "./atmosphere";

export const readout = (s: State) => s.value + " mm";

interface TrackSpan {
  x0: number;
  y0: number;
  s0: number;
  x1: number;
  y1: number;
  s1: number;
  curveArc: number;
  dir: 1 | -1;
}

function getCutGeometry(
  shot: number,
  focalMm: number,
  progress: number,
  t: number,
): TrackSpan {
  const tele = (focalMm - 35) * 0.48;
  const swayY = sin(t * 0.7) * 2.0;
  if (shot === 0) {
    return {
      x0: -690,
      y0: 212 + tele * 0.16 + swayY,
      s0: 1.08 + focalMm * 0.0052,
      x1: 690,
      y1: 146 - tele * 0.12 + swayY,
      s1: 0.4 + focalMm * 0.0024,
      curveArc: 32,
      dir: 1,
    };
  }
  if (shot === 1) {
    return {
      x0: 690,
      y0: 196 + tele * 0.18 + swayY,
      s0: 0.98 + focalMm * 0.0046,
      x1: -690,
      y1: 138 - tele * 0.1 + swayY,
      s1: 0.36 + focalMm * 0.0022,
      curveArc: 26,
      dir: -1,
    };
  }
  if (shot === 2) {
    return {
      x0: -690,
      y0: 228 + tele * 0.14 - progress * 6 + swayY,
      s0: 1.15 + focalMm * 0.0054,
      x1: 690,
      y1: 172 - tele * 0.14 + swayY,
      s1: 0.46 + focalMm * 0.0028,
      curveArc: 28,
      dir: 1,
    };
  }
  return {
    x0: 690,
    y0: 214 + tele * 0.15 + swayY,
    s0: 1.04 + focalMm * 0.0048,
    x1: -690,
    y1: 152 - tele * 0.12 + swayY,
    s1: 0.4 + focalMm * 0.0024,
    curveArc: 30,
    dir: -1,
  };
}

function evalSpan(sp: TrackSpan, u: number) {
  const ease =
    u < 0 ? 0.64 * u : u > 1 ? 1 + 1.36 * (u - 1) : u * (0.64 + 0.36 * u);
  const x = sp.x0 + (sp.x1 - sp.x0) * ease;
  // Sweeping graceful coastal perspective arc across harbor bay (zero flat straight ruler!).
  const sag = sin(u * PI) * sp.curveArc - u * (1 - u) * 8;
  const y = sp.y0 + (sp.y1 - sp.y0) * ease + sag;
  const sc = Math.max(0.31, sp.s0 + (sp.s1 - sp.s0) * ease);
  const haze = exp(-Math.max(0, u - 0.6) * 3.0);
  return { x, y, sc, haze };
}

function harborAtmosphere(
  g: C,
  s: State,
  zoom: number,
  panX: number,
  panY: number,
) {
  const { t, energy, levels, pulse, progress } = s;
  const edge = Math.max(
    640,
    Math.round((360 * g.canvas.width) / Math.max(1, g.canvas.height)),
  );

  g.save();

  g.save();
  g.beginPath();
  g.rect(-edge, 58, edge * 2, 320);
  g.clip();
  drawWaterDisplacement(g, {
    tag: "express-harbor",
    yMin: 58,
    yMax: 365,
    t,
    ampX: 2.3 + energy * 1.35,
    ampY: 0.65,
    freqX: 0.085,
    freqY: 0.42,
    speed: 2.1,
    shimmer: 0.22 + energy * 0.18,
    shimmerCenterX: 185,
    shimmerTint: [255, 210, 175],
  });
  g.restore();

  g.translate(panX, panY);
  g.scale(zoom, zoom);
  drawValleyMistBand(g, t, progress, 18, "#f0c9c0", 0.042);

  g.globalCompositeOperation = "screen";
  const beacon = 0.28 + 0.58 * abs(sin(t * 2.2)) ** 2 + pulse * 0.28;
  g.globalAlpha = beacon;
  glow(g, 74, -14, 14 + energy * 9, "#ff684a");
  dot(g, 74, -14, 1.7, "#fff5db");

  for (let i = 0; i < 28; i++) {
    const wx = -350 + rand(i * 13 + 9) * 670;
    const wy = 2 + rand(i * 17 + 3) * 30;
    const blink = abs(sin(t * 1.8 + i * 2.4));
    if (blink < 0.65) continue;
    g.globalAlpha = 0.2 + 0.3 * blink;
    dot(g, wx, wy, 0.75 + rand(i) * 0.8, "#ffe9b8");
  }

  for (let i = 0; i < 48; i++) {
    const rx = -520 + (i / 47) * 1040;
    const h = 7 + levels[Math.floor((i * 64) / 48)] * 24;
    g.globalAlpha = 0.028 + levels[Math.floor((i * 64) / 48)] * 0.055;
    const sg = g.createLinearGradient(rx, 36, rx, 36 - h);
    sg.addColorStop(0, "#ffd4b068");
    sg.addColorStop(1, "#ffd4b000");
    line(g, rx, 36, rx, 36 - h, sg as unknown as string, 14);
  }
  g.restore();
}

function drawSlicedWaterReflection(
  g: C,
  x: number,
  waterY: number,
  w: number,
  h: number,
  t: number,
  seed: number,
  color: string,
  alpha: number,
) {
  const strips = 18;
  const sh = h / strips;
  g.save();
  for (let sIdx = 0; sIdx < strips; sIdx++) {
    const frac = sIdx / strips;
    const breakWave = sin(sIdx * 1.45 + seed * 3.1 + t * 2.9);
    if (breakWave < -0.28) continue;
    const fade = (1 - frac * 0.86) * (0.55 + 0.45 * breakWave) * alpha;
    const dx =
      sin(sIdx * 0.9 + t * 3.4 + seed) * (1.8 + frac * 5.8) +
      fractal(sIdx * 1.7 + seed, 2) * 3.5;
    const sw =
      w * (0.65 + 0.45 * abs(sin(sIdx * 1.1 + seed))) * (1 - frac * 0.22);
    g.globalAlpha = Math.max(0, fade);
    g.fillStyle = color;
    g.beginPath();
    g.ellipse(
      x + dx,
      waterY + (sIdx + 0.5) * sh,
      sw * 0.5,
      sh * 0.42,
      0,
      0,
      PI * 2,
    );
    g.fill();
  }
  g.restore();
}

function drawCoastalRailway(g: C, s: State, sp: TrackSpan, shot: number) {
  const { beat, mode, mask, pulse, t } = s;

  // 1) Arched concrete harbor piers + shattered vertical water reflections!
  const pierCount = mode ? 11 : 10;
  const pierList: Array<{
    x: number;
    y: number;
    sc: number;
    haze: number;
    waterY: number;
  }> = [];
  for (let i = 0; i < pierCount; i++) {
    const u = (i + 0.35) / pierCount;
    const { x, y, sc, haze } = evalSpan(sp, u);
    const pierW = (mode ? 14 : 10) * sc;
    const pierH = (mode ? 54 : 28) * sc;
    const waterY = y + pierH;
    pierList.push({ x, y, sc, haze, waterY });

    // Broken sliced water reflection descending from pier waterline into harbor ripples!
    drawSlicedWaterReflection(
      g,
      x,
      waterY,
      pierW * 1.12,
      pierH * 1.55,
      t,
      i * 1.7,
      "#232148",
      0.42 * haze,
    );

    // Softly sunlit water gleam right beside pier shadow base.
    drawSlicedWaterReflection(
      g,
      x + pierW * 0.45,
      waterY + 1,
      pierW * 0.38,
      pierH * 1.1,
      t,
      i * 2.3,
      "#f2b49a",
      0.16 * haze,
    );

    // Weathered concrete pier silhouette: indigo dusk body + subtle darkened waterline moss stain + sunset rim.
    g.save();
    g.globalAlpha = 0.88 * haze;
    g.fillStyle = "#323056";
    g.fillRect(x - pierW / 2, y + 6 * sc, pierW, pierH);
    g.fillStyle = "rgba(22, 20, 44, 0.55)";
    g.fillRect(x - pierW / 2, waterY - 6 * sc, pierW, 6 * sc); // damp tidal waterline stain
    g.fillStyle = "rgba(224, 158, 146, 0.44)";
    g.fillRect(x + pierW * 0.2, y + 6 * sc, pierW * 0.26, pierH - 5 * sc);
    g.restore();

    if (mode && i % 2 === 0) {
      const lampH = 22 * sc;
      g.save();
      g.globalAlpha = 0.72 * haze;
      line(g, x, y, x, y - lampH, "#4b4674", Math.max(0.9, 1.7 * sc));
      line(
        g,
        x,
        y - lampH,
        x + sp.dir * 6 * sc,
        y - lampH - 1 * sc,
        "#4b4674",
        Math.max(0.8, 1.3 * sc),
      );
      const lit = mask & 1 && pulse > 0.16;
      const lx = x + sp.dir * 6 * sc;
      const ly = y - lampH - 1 * sc;
      if (lit) {
        g.globalCompositeOperation = "screen";
        glow(g, lx, ly, 16 * sc, "#ffb27a90");
      }
      dot(g, lx, ly, 1.9 * sc, lit ? "#ffd59e" : "#dcd0df");
      g.restore();
    }
  }

  // 2) Graceful arched bridge deck spans + weathered stone coping (zero flat ruler slab!).
  const samples = 42;
  const topPts: Array<{ x: number; y: number; sc: number; haze: number }> = [];
  for (let j = 0; j <= samples; j++) {
    const u = j / samples;
    const p = evalSpan(sp, u);
    const grit = fractal(u * 22, 3) * 0.8 * p.sc;
    topPts.push({ x: p.x, y: p.y + grit, sc: p.sc, haze: p.haze });
  }

  const p0 = topPts[0];
  const p1 = topPts[topPts.length - 1];
  const deckH = mode ? 15 : 10;

  const deckGrad = g.createLinearGradient(p0.x, p0.y, p1.x, p1.y);
  deckGrad.addColorStop(0, "rgba(40, 38, 68, 0.94)");
  deckGrad.addColorStop(0.6, "rgba(52, 48, 82, 0.84)");
  deckGrad.addColorStop(1, "rgba(116, 102, 138, 0.08)");

  // Subtle bridge arch soffit curve between consecutive piers for organic architectural profile!
  g.save();
  g.beginPath();
  g.moveTo(topPts[0].x, topPts[0].y - 2 * topPts[0].sc);
  for (let j = 1; j < topPts.length; j++)
    g.lineTo(topPts[j].x, topPts[j].y - 2 * topPts[j].sc);
  for (let j = topPts.length - 1; j >= 0; j--) {
    const u = j / samples;
    // Arched soffit scalloping aligned cleanly to pier spacing!
    const bayPhase = abs(sin(u * pierCount * PI));
    const archDepth = bayPhase * (mode ? 9 : 4.5) * topPts[j].sc;
    g.lineTo(
      topPts[j].x,
      topPts[j].y + deckH * topPts[j].sc - archDepth * 0.55,
    );
  }
  g.closePath();
  g.fillStyle = deckGrad;
  g.fill();

  // Warm peach-sunset curb gleam brushing upper steel rail edge.
  const railGrad = g.createLinearGradient(p0.x, p0.y, p1.x, p1.y);
  railGrad.addColorStop(0, "rgba(246, 194, 164, 0.86)");
  railGrad.addColorStop(0.62, "rgba(232, 168, 148, 0.6)");
  railGrad.addColorStop(1, "rgba(232, 168, 148, 0.04)");
  g.beginPath();
  g.moveTo(topPts[0].x, topPts[0].y - 2 * topPts[0].sc);
  for (let j = 1; j < topPts.length; j++)
    g.lineTo(topPts[j].x, topPts[j].y - 2 * topPts[j].sc);
  g.strokeStyle = railGrad;
  g.lineWidth = 2.0 * sp.s0 * 0.72;
  g.stroke();

  if (mode) {
    g.beginPath();
    g.moveTo(topPts[0].x, topPts[0].y - 10 * topPts[0].sc);
    for (let j = 1; j < topPts.length; j++)
      g.lineTo(topPts[j].x, topPts[j].y - 10 * topPts[j].sc);
    g.strokeStyle = "rgba(86, 76, 114, 0.56)";
    g.lineWidth = 1.2;
    g.stroke();
    for (let j = 0; j < 24; j++) {
      const u = j / 24;
      const pt = evalSpan(sp, u);
      g.globalAlpha = 0.54 * pt.haze;
      line(
        g,
        pt.x,
        pt.y - 1 * pt.sc,
        pt.x,
        pt.y - 9.5 * pt.sc,
        "#5b5280",
        Math.max(0.6, 1.05 * pt.sc),
      );
    }
  }
  g.restore();

  // 3) Unified 4-car Coastal Express linked smoothly with dark gangway bellows (zero split gaps!).
  // Advance once along the full span. Never wrap, clamp or shorten a car mid-shot.
  const cycle =
    [0.12, 0.08, 0.32, 0.05][shot] +
    ([1.26, 1.36, 1.17, 1.48][shot] * (beat - shot * 12)) / 12;
  trainHead = cycle;
  const cars = 4;
  const carLenU = 0.125;
  const carStepU = carLenU + 0.004;

  // Continuous recessed dark gangway connectors bridging every pair of adjacent cars.
  for (let c = 0; c < cars - 1; c++) {
    const uGapHead = cycle - c * carStepU - carLenU;
    const uGapTail = uGapHead - 0.0045;
    if (uGapHead < -0.02 || uGapTail > 1.02) continue;
    const G0 = evalSpan(sp, uGapTail - 0.006);
    const G1 = evalSpan(sp, uGapHead + 0.006);
    const avgHaze = (G0.haze + G1.haze) * 0.5;
    if (avgHaze < 0.04) continue;
    g.save();
    g.globalAlpha = 0.92 * avgHaze;
    shape(
      g,
      "#242240",
      [G0.x, G0.y - 3 * G0.sc],
      [G1.x, G1.y - 3 * G1.sc],
      [G1.x, G1.y - 23 * G1.sc],
      [G0.x, G0.y - 23 * G0.sc],
    );
    g.restore();
  }

  for (let c = 0; c < cars; c++) {
    const uHead = cycle - c * carStepU;
    const uTail = uHead - carLenU;
    if (uHead < -0.02 || uTail > 1.02) continue;
    const ua = uTail;
    const ub = uHead;

    const A = evalSpan(sp, ua);
    const B = evalSpan(sp, ub);
    const avgHaze = (A.haze + B.haze) * 0.5;
    if (avgHaze < 0.04) continue;

    const avgSc = (A.sc + B.sc) * 0.5;
    const hA = 25 * A.sc;
    const hB = 25 * B.sc;
    const isLead = c === 0;
    const dirSign = B.x >= A.x ? 1 : -1;
    const nosePull = isLead ? (B.x - A.x) * 0.18 : (B.x - A.x) * 0.03;
    const waterLineY = (A.y + B.y) * 0.5 + 32 * avgSc;

    // A) Broken vertical harbor water reflection of dark train body & glowing cabin windows!
    const midCarX = (A.x + B.x) * 0.5;
    const carWidthPx = abs(B.x - A.x);
    drawSlicedWaterReflection(
      g,
      midCarX,
      waterLineY,
      carWidthPx * 0.96,
      58 * avgSc,
      t,
      c * 3.1,
      "#24224a",
      0.34 * avgHaze,
    );
    // Warm amber window glow broken into shimmering harbor light columns!
    for (let w = 0; w < 5; w++) {
      const wMid = evalSpan(sp, ua + (ub - ua) * (0.14 + w * 0.165));
      drawSlicedWaterReflection(
        g,
        wMid.x,
        waterLineY + 2 * wMid.sc,
        (carWidthPx / 7) * 0.9,
        52 * wMid.sc,
        t,
        c * 7 + w * 1.9,
        "#ffbe7a",
        0.48 * avgHaze,
      );
    }

    // B) Subtle anime speed motion-blur streak trailing behind each car!
    g.save();
    g.globalCompositeOperation = "screen";
    const trailLen = carWidthPx * 0.42;
    const tx0 = A.x;
    const tx1 = A.x - dirSign * trailLen;
    const tGrad = g.createLinearGradient(tx0, A.y, tx1, A.y);
    tGrad.addColorStop(
      0,
      `rgba(255, 206, 158, ${(0.22 * avgHaze).toFixed(3)})`,
    );
    tGrad.addColorStop(1, "rgba(255, 206, 158, 0)");
    shape(
      g,
      tGrad,
      [tx0, A.y - 11 * A.sc],
      [tx1, A.y - 11 * A.sc],
      [tx1, A.y - 19 * A.sc],
      [tx0, A.y - 19 * A.sc],
    );
    const rGrad = g.createLinearGradient(tx0, A.y, tx1 * 0.6 + tx0 * 0.4, A.y);
    rGrad.addColorStop(
      0,
      `rgba(244, 178, 152, ${(0.18 * avgHaze).toFixed(3)})`,
    );
    rGrad.addColorStop(1, "rgba(244, 178, 152, 0)");
    line(
      g,
      tx0,
      A.y - hA * 0.95,
      tx0 - dirSign * trailLen * 0.6,
      A.y - hA * 0.95,
      rGrad as unknown as string,
      2.0 * A.sc,
    );
    g.restore();

    // C) Detailed Express silhouette: recessed dark wheel bogies, indigo lower skirt, curved cream-lavender body,
    //    rooftop AC units & pantograph + warm sunset coral roof crown!
    g.save();
    g.globalAlpha = 0.94 * avgHaze;
    // Undercarriage shadow gap & wheel trucks
    for (const bx of [0.22, 0.78]) {
      const bp = evalSpan(sp, ua + (ub - ua) * bx);
      shape(
        g,
        "#232142",
        [bp.x - 10 * bp.sc, bp.y - 0.5 * bp.sc],
        [bp.x + 10 * bp.sc, bp.y - 0.5 * bp.sc],
        [bp.x + 9 * bp.sc, bp.y - 4.2 * bp.sc],
        [bp.x - 9 * bp.sc, bp.y - 4.2 * bp.sc],
      );
    }

    // Main twilight indigo lower chassis + curved sloped commuter cab nose
    shape(
      g,
      "#36345c",
      [A.x, A.y - 3.5 * A.sc],
      [B.x, B.y - 3.5 * B.sc],
      [B.x - nosePull, B.y - hB * 0.92],
      [A.x + (B.x - A.x) * 0.02, A.y - hA * 0.92],
    );
    // Dusk lilac-lavender commuter body panel
    shape(
      g,
      "#8b7d9a",
      [A.x + (B.x - A.x) * 0.01, A.y - hA * 0.4],
      [B.x - nosePull * 0.45, B.y - hB * 0.4],
      [B.x - nosePull * 0.88, B.y - hB * 0.88],
      [A.x + (B.x - A.x) * 0.02, A.y - hA * 0.88],
    );
    // Softly chamfered coral-peach sunlit twilight roof crown + AC pods
    shape(
      g,
      "rgba(238, 174, 148, 0.76)",
      [A.x + (B.x - A.x) * 0.03, A.y - hA * 0.88],
      [B.x - nosePull * 0.88, B.y - hB * 0.88],
      [B.x - nosePull * 1.15, B.y - hB * 1.02],
      [A.x + (B.x - A.x) * 0.05, A.y - hA * 1.02],
    );
    const roofMidX = (A.x + B.x) * 0.5;
    const roofMidY = (A.y + B.y) * 0.5 - (hA + hB) * 0.51;
    shape(
      g,
      "#47436e",
      [roofMidX - 11 * avgSc, roofMidY],
      [roofMidX + 11 * avgSc, roofMidY],
      [roofMidX + 9 * avgSc, roofMidY - 2.6 * avgSc],
      [roofMidX - 9 * avgSc, roofMidY - 2.6 * avgSc],
    );

    if (c === 1) {
      line(
        g,
        roofMidX - 5 * avgSc,
        roofMidY,
        roofMidX,
        roofMidY - 6.5 * avgSc,
        "#4c4874",
        Math.max(0.8, 1.1 * avgSc),
      );
      line(
        g,
        roofMidX + 5 * avgSc,
        roofMidY,
        roofMidX,
        roofMidY - 6.5 * avgSc,
        "#4c4874",
        Math.max(0.8, 1.1 * avgSc),
      );
      line(
        g,
        roofMidX - 6 * avgSc,
        roofMidY - 6.5 * avgSc,
        roofMidX + 6 * avgSc,
        roofMidY - 6.5 * avgSc,
        "#dba49e",
        Math.max(0.7, 1.0 * avgSc),
      );
    }

    // Deep continuous smoked-glass window belt with warm recessed glowing cabin pockets & vertical door/mullion lines!
    shape(
      g,
      "#2d2b50",
      [A.x + (B.x - A.x) * 0.04, A.y - 11.5 * A.sc],
      [B.x - nosePull * 0.65, B.y - 11.5 * B.sc],
      [B.x - nosePull * 0.85, B.y - 19.2 * B.sc],
      [A.x + (B.x - A.x) * 0.04, A.y - 19.2 * A.sc],
    );

    for (let w = 0; w < 5; w++) {
      // Break symmetry with a darkened passenger doorway bay at w === 2!
      const isDoor = w === 2;
      const wu0 = ua + (ub - ua) * (0.09 + w * 0.165);
      const wu1 = ua + (ub - ua) * (0.21 + w * 0.165);
      const wA = evalSpan(sp, wu0);
      const wB = evalSpan(sp, wu1);
      const dim = isDoor ? 0.56 : 0.85 + 0.15 * sin(c * 2.1 + w * 1.7);
      const winGrad = g.createLinearGradient(
        0,
        wA.y - 18.4 * wA.sc,
        0,
        wA.y - 12.2 * wA.sc,
      );
      winGrad.addColorStop(
        0,
        `rgba(255, 224, 174, ${(0.92 * dim).toFixed(2)})`,
      );
      winGrad.addColorStop(
        1,
        `rgba(240, 160, 118, ${(0.76 * dim).toFixed(2)})`,
      );
      shape(
        g,
        winGrad,
        [wA.x, wA.y - (isDoor ? 10.6 : 12.2) * wA.sc],
        [wB.x, wB.y - (isDoor ? 10.6 : 12.2) * wB.sc],
        [wB.x, wB.y - 18.4 * wB.sc],
        [wA.x, wA.y - 18.4 * wA.sc],
      );
      const wmX = (wA.x + wB.x) * 0.5;
      const wmY0 = (wA.y + wB.y) * 0.5 - 12.2 * wA.sc;
      const wmY1 = (wA.y + wB.y) * 0.5 - 18.4 * wA.sc;
      line(
        g,
        wmX,
        wmY0,
        wmX,
        wmY1,
        "rgba(48, 42, 74, 0.58)",
        Math.max(0.6, 0.9 * wA.sc),
      );
      if (!isDoor && (c + w) % 2 === 0) {
        dot(
          g,
          wmX - (wB.x - wA.x) * 0.2,
          wmY0 - 2.2 * wA.sc,
          1.45 * wA.sc,
          "rgba(62, 48, 80, 0.5)",
        );
      }
      g.save();
      g.globalCompositeOperation = "screen";
      g.globalAlpha = 0.2 * dim * avgHaze;
      glow(g, wmX, wmY0 - 3 * wA.sc, 9 * wA.sc, "#ffc688");
      g.restore();
    }

    // Lead car warm twin dusk headlamp cone & trailing ruby taillights!
    if (isLead) {
      g.save();
      g.globalCompositeOperation = "screen";
      const beamX = B.x + dirSign * 65 * B.sc;
      const hCone = g.createLinearGradient(
        B.x,
        B.y - 8 * B.sc,
        beamX,
        B.y - 6 * B.sc,
      );
      hCone.addColorStop(0, "rgba(255, 240, 196, 0.46)");
      hCone.addColorStop(1, "rgba(255, 240, 196, 0)");
      shape(
        g,
        hCone,
        [B.x, B.y - 6.5 * B.sc],
        [B.x, B.y - 10 * B.sc],
        [beamX, B.y - 16 * B.sc],
        [beamX, B.y - 2 * B.sc],
      );
      glow(g, B.x, B.y - 8 * B.sc, 24 * B.sc, "#ffe5a690");
      dot(g, B.x, B.y - 8 * B.sc, 2.5 * B.sc, "#fffbe8");
      g.restore();
    }
    if (c === cars - 1) {
      g.save();
      g.globalCompositeOperation = "screen";
      glow(g, A.x, A.y - 8 * A.sc, 14 * A.sc, "#ff5c5c75");
      dot(g, A.x, A.y - 8 * A.sc, 1.8 * A.sc, "#ff9e9e");
      g.restore();
    }
    g.restore();
  }
}

export let trainHead: number | null = null;
export function draw(g: C, s: State) {
  const { t, beat, value, progress } = s;
  const theme = s.theme ?? 0;
  const shot = floor(beat / 12);
  const phase = (beat % 12) / 12;

  const bgZoom = 1.02 + (value - 20) * 0.0048 + 0.012 * sin(progress * PI);
  const bgPanX = [-12, 12, -8, 10][shot] + sin(t * 0.55) * 4;
  const bgPanY = [-4, 2, -6, 4][shot] + cos(t * 0.5) * 2;
  const roll = 0.005 * sin(t * 0.85);

  const bgOpts = {
    zoom: bgZoom,
    panX: bgPanX,
    panY: bgPanY,
    theme,
    tintStrength: 0.22,
    horizonGlowY: 36 + bgPanY,
    vignette: 0.1,
    deferFinish: true,
  };

  g.save();
  g.rotate(roll);
  drawBackdrop(g, s, bgOpts);
  harborAtmosphere(g, s, bgZoom, bgPanX, bgPanY);

  const span = getCutGeometry(shot, value, progress, t);
  // The sun sits above the low cloud layer. Its atmospheric rays sample the mix.
  g.save();
  const sx = 182 * bgZoom + bgPanX,
    sy = -76 * bgZoom + bgPanY;
  g.globalCompositeOperation = "screen";
  glow(g, sx, sy, 102, "#ff8e36a9");
  glow(g, sx, sy, 44, "#ffd9a0b8");
  dot(g, sx, sy, 22, "#ffe0abde");
  g.restore();
  radiance(
    g,
    s,
    sx,
    sy,
    25,
    1,
    31,
    s.t * 0.044,
    ["#ffd199", "#ffddaf", "#ffaf90"],
    0.86,
  );
  // Keep support geometry outside the full visible aperture even on ultrawide displays.
  const extent = Math.max(720, g.canvas.width / 3 + 86);
  span.x0 = -extent * span.dir;
  span.x1 = extent * span.dir;
  trainHead = null;
  if (shot === 1) cab(g, s);
  else drawCoastalRailway(g, s, span, shot);

  drawCloudOcclusion(
    g,
    {
      tag: "express-cloud-rim",
      yMin: -360,
      yMax: 20,
      alphaFn: (r, _gr, b, luma) => {
        const warm = r - b;
        return warm > 24 && luma > 130 ? Math.min(0.18, (warm - 24) / 140) : 0;
      },
    },
    { zoom: bgZoom, panX: bgPanX, panY: bgPanY },
  );

  g.restore();

  applyBackdropFinish(g, s, bgOpts);
  grain(g, 0.01);

  // Minimal hairline filmstrip cut indicator (keeps water unobstructed & exact click targets at (i-1.5)*104, y=305).
  g.save();
  g.fillStyle = "rgba(25, 24, 47, 0.68)";
  g.beginPath();
  g.roundRect(-200, 290, 400, 30, 15);
  g.fill();
  g.textAlign = "center";
  g.font = "600 13px monospace";
  for (let i = 0; i < 4; i++) {
    const x = (i - 1.5) * 104;
    g.fillStyle = i === shot ? "#ffe6cf" : "rgba(245, 240, 247, 0.88)";
    g.fillText("0" + (i + 1), x, 308);
    if (i === shot)
      line(g, x - 20, 314, x - 20 + 40 * phase, 314, "#f09072", 1.8);
  }
  g.restore();
}

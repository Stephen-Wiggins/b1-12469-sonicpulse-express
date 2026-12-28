import { SR } from "./beat_detector";
const { sin, cos, exp, min, max, PI, round } = Math,
  tau = 2 * PI;
export type Patch =
  | "felt"
  | "bow"
  | "bass"
  | "harp"
  | "bell"
  | "tine"
  | "nylon"
  | "zither"
  | "flute"
  | "pad"
  | "saw"
  | "guitar"
  | "kick"
  | "snare"
  | "brush"
  | "hat"
  | "rim"
  | "shaker"
  | "ride"
  | "swell"
  | "mallet";
const samples = new Map<string, Float32Array>();
// Each patch is synthesized at first use. Modal pitch stretch and unequal decay
// keep the high overtones of a struck string short and its body resonant.
export function voice(
  patch: Patch,
  key: number,
  seconds: number,
  variant: number,
) {
  const id = patch + "-" + key + "-" + variant;
  const existing = samples.get(id);
  const count = Math.ceil(seconds * SR);
  if (existing && existing.length >= count) return existing;
  const len = Math.max(count, SR * 0.42);
  const x = new Float32Array(len);
  let r = 93179 + round(key * 302) + variant * 78;
  const noise = () =>
    (r = (Math.imul(r, 1664525) + 1013904223) | 0) / 2147483648;
  const f = 440 * 2 ** ((key - 69) / 12);
  function mode(freq: number, gain: number, decay: number, phase = 0) {
    if (freq > 10500) return;
    const rate = (tau * freq) / SR,
      d = exp(-1 / (SR * decay)),
      a = 2 * cos(rate) * d,
      b = d * d;
    let last = (sin(phase - rate) * gain) / d,
      now = sin(phase) * gain;
    for (let i = 0; i < min(len, decay * SR * 8); i++) {
      x[i] += now;
      const t = a * now - b * last;
      last = now;
      now = t;
    }
  }
  switch (patch) {
    case "felt":
    case "nylon":
    case "zither":
    case "guitar":
    case "harp":
    case "tine":
    case "bass": {
      const piano = patch === "felt",
        z = patch === "zither",
        bass = patch === "bass",
        tine = patch === "tine",
        guitar = patch === "guitar";
      const life =
        (piano
          ? 1.62
          : z
            ? 0.84
            : tine
              ? 1.25
              : bass
                ? 0.68
                : guitar
                  ? 0.39
                  : 0.8) *
        Math.sqrt(270 / max(130, f)) *
        (piano ? 1.28 : 1);
      const partials = piano
        ? [
            0.77, 0.54, 0.29, 0.14, 0.18, 0.102, 0.056, 0.04, 0.071, 0.023,
            0.012, 0.017, 0.008,
          ]
        : tine
          ? [1, 0.19, 0.084, 0.026, 0.02]
          : bass
            ? [0.93, 0.45, 0.19, 0.17, 0.035, 0.038, 0.021, 0.019]
            : z
              ? [
                  0.82, 0.55, 0.3, 0.17, 0.28, 0.124, 0.03, 0.12, 0.041, 0.032,
                  0.036,
                ]
              : guitar
                ? [
                    0.56, 0.48, 0.34, 0.26, 0.119, 0.061, 0.082, 0.04, 0.071,
                    0.04, 0.022,
                  ]
                : [
                    0.98, 0.42, 0.235, 0.047, 0.074, 0.091, 0.065, 0.024, 0.047,
                    0.02,
                  ];
      partials.forEach((vol, j) => {
        const k = j + 1,
          w =
            f *
            k *
            Math.sqrt(1 + (piano ? 0.00015 : z ? 0.00032 : 0.000018) * k * k);
        const d = life / (1 + j * (piano ? 0.62 : 0.8));
        const level = vol * (j ? 1 + variant * 0.045 : 1);
        const ph = 0.7 * sin(k * 7.34 + key);
        mode(w, level * (piano ? 0.53 : 0.77), d, ph);
        if (!bass)
          mode(
            w * (1 + (piano ? 0.0011 : 0.00079)),
            level * 0.21,
            d * 0.8,
            0.3 + ph,
          );
        if (piano) mode(w * 0.9991, level * 0.19, d * 1.16, ph - 0.22);
      });
      if (tine) {
        mode(f * 5.97, 0.075, 0.095);
        mode(f * 2.99, 0.12, 0.13);
      }
      const attack = piano ? 0.007 : tine ? 0.006 : 0.0016;
      let a = 0,
        body = 0;
      for (let i = 0; i < len; i++) {
        const t = i / SR;
        a = 0.62 * a + 0.38 * noise();
        body += (x[i] - body) * (piano ? 0.26 + 0.16 * exp(-t * 21) : 1);
        x[i] =
          body * min(1, t / attack) +
          (a * 0.11 + 0.095 * sin((piano ? 108 : 225) * tau * t)) *
            exp(-t * 124);
      }
      break;
    }
    case "bell":
    case "mallet": {
      const wood = patch === "mallet";
      [
        1,
        wood ? 3.97 : 2.017,
        wood ? 9.84 : 2.72,
        4.15,
        5.4,
        6.83,
        8.65,
      ].forEach((k, i) =>
        mode(
          f * k,
          [0.9, 0.19, 0.1, 0.086, 0.034, 0.03, 0.02][i],
          (wood ? 0.28 : 0.67) / (1 + i * 0.65),
        ),
      );
      for (let i = 0; i < min(len, 120); i++) x[i] *= i / 120;
      break;
    }
    case "bow":
    case "pad":
    case "saw":
    case "flute": {
      const flute = patch === "flute",
        saw = patch === "saw",
        pad = patch === "pad";
      const voices = flute ? 1 : saw ? 3 : 5;
      const table = new Float32Array(4096);
      for (let h = 1; h < min(30, 9300 / f); h++) {
        const amp = flute
          ? [1, 0.38, 0.13, 0.056, 0.027, 0.042, 0.014, 0.006][h - 1] || 0
          : (1 / h ** (saw ? 1.08 : pad ? 1.72 : 1.22)) *
            (0.73 + 0.43 * sin(h * 3.1 + key * 0.11) ** 2);
        for (let k = 0; k < 4096; k++)
          table[k] += amp * sin((tau * k * h) / 4096 + 0.52 * sin(h * 10));
      }
      for (let v = 0; v < voices; v++) {
        const tune = f * (1 + (v - (voices - 1) / 2) * (saw ? 0.004 : 0.0024)),
          phase = noise() * 3;
        let q = (0.5 + 0.47 * noise()) * 4096;
        for (let i = 0; i < len; i++) {
          const t = i / SR;
          q +=
            ((4096 * tune) / SR) *
            (1 +
              (flute ? 0.005 : 0.0028) *
                sin(t * (31 + v) + phase) *
                min(1, t * 4) -
              (flute ? 0.032 : saw ? 0.01 : 0.006) * exp(-t * 34));
          x[i] +=
            (table[(q | 0) & 4095] * (0.88 + 0.12 * sin(t * 4 + phase))) /
            Math.sqrt(voices);
        }
      }
      let low = 0,
        last = 0;
      for (let i = 0; i < len; i++) {
        const t = i / SR;
        const k = flute
          ? 0.5
          : saw
            ? 0.22 + 0.56 * exp(-6 * t)
            : pad
              ? 0.104
              : 0.33;
        const n = noise();
        low += k * (x[i] - low);
        x[i] =
          (low + (n - last) * (flute ? 0.022 : 0.003)) *
          min(1, t / (flute ? 0.047 : saw ? 0.012 : pad ? 0.31 : 0.227)) *
          (saw ? 0.52 + 0.46 * exp(-6 * t) : 0.92 + 0.07 * sin(3.1 * t));
        last = n;
      }
      break;
    }
    case "kick":
    case "snare":
    case "rim":
    case "shaker":
    case "brush":
    case "ride":
    case "swell":
    case "hat": {
      const rim = patch === "rim",
        sn = patch === "snare",
        kick = patch === "kick",
        sw = patch === "swell",
        ride = patch === "ride",
        brush = patch === "brush";
      if (rim) {
        mode(457, 0.69, 0.019);
        mode(1187, 0.41, 0.014);
        mode(1738, 0.32, 0.011);
      }
      if (sn) {
        mode(187, 0.62, 0.062);
        mode(329, 0.34, 0.037);
        mode(442, 0.13, 0.048);
      }
      if (ride || patch === "hat")
        for (const h of [3102, 3721, 4368, 5132, 6239, 6891, 7357, 8400])
          mode(h + 14 * variant, 0.055, ride ? 0.38 : 0.047, noise());
      let old = 0,
        l = 0,
        hp = 0;
      for (let i = 0; i < len; i++) {
        const t = i / SR,
          n = noise();
        l += 0.38 * (n - l);
        hp += 0.05 * (l - hp);
        if (kick)
          x[i] =
            sin(
              tau *
                (f * t +
                  2.03 * (1 - exp(-52 * t)) +
                  0.24 * (1 - exp(-292 * t))),
            ) *
              exp(-10 * t) +
            0.14 * n * exp(-266 * t);
        else if (sn)
          x[i] +=
            ((l - hp) * 1.24 + 0.23 * n) *
            (exp(-16 * t) + 0.45 * exp(-100 * Math.abs(t - 0.016)));
        else if (rim) x[i] += (n - old) * 0.36 * exp(-164 * t);
        else if (sw || brush)
          x[i] +=
            (brush ? 0.57 * (l - hp) + 0.08 * n : l - hp) *
            (0.58 - 0.42 * cos((tau * t) / seconds));
        else
          x[i] +=
            (n - old) *
            0.62 *
            (patch === "shaker" ? min(1, t * 72) : 1) *
            exp(-(ride ? 6 : patch === "hat" ? 34 : 23) * t);
        old = n;
      }
      break;
    }
  }
  if (patch !== "brush" && patch !== "swell") samples.set(id, x);
  return x;
}
// Cross-fed damped delay bank. Each stem has its own tail so solo stays isolated.
export function room(pair: Float32Array[], amount: number, feedback: number) {
  if (!amount) return;
  const [l, r] = pair;
  const delays = [877, 1031, 1223, 1559].map((n) => new Float32Array(n));
  const lp = [0, 0, 0, 0];
  for (let i = 0; i < l.length; i++) {
    const u = (lp[0] + lp[1] + lp[2] + lp[3]) * 0.5;
    for (let j = 0; j < 4; j++) {
      const buf = delays[j],
        k = i % buf.length;
      const v = buf[k];
      buf[k] = (j % 2 ? r[i] : l[i]) + feedback * (lp[j] - u);
      lp[j] += 0.56 * (v - lp[j]);
    }
    l[i] += amount * (lp[0] + lp[2] * 0.68 - lp[3] * 0.47);
    r[i] += amount * (lp[1] + lp[3] * 0.68 - lp[2] * 0.47);
  }
}

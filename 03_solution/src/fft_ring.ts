import { SR } from "./beat_detector";
const N = 2048,
  bins = 64,
  tau = 2 * Math.PI;
const windowFn = Float64Array.from(
  { length: N },
  (_, i) => 0.5 - 0.5 * Math.cos((tau * i) / (N - 1)),
);
const edges = [1];
for (let i = 1; i <= bins; i++)
  edges.push(Math.max(edges[i - 1] + 1, Math.round(Math.pow(910, i / bins))));
// Centred Hann window, radix-2 FFT and disjoint frequency bands, in Hz.
export function analyse(left: Float32Array, right: Float32Array, s: number) {
  const x = new Float64Array(N),
    y = new Float64Array(N);
  let ll = 0,
    lr = 0,
    rr = 0;
  for (let i = 0; i < N; i++) {
    const j = i + s - (N >> 1),
      a = left[j] || 0,
      b = right[j] || 0;
    ll += a * a;
    lr += a * b;
    rr += b * b;
    x[i] = (a + b) * 0.5 * windowFn[i];
  }
  for (let i = 1, j = 0; i < N; i++) {
    let bit = N >> 1;
    for (; j & bit; bit >>= 1) j ^= bit;
    j ^= bit;
    if (i < j) [x[i], x[j]] = [x[j], x[i]];
  }
  for (let d = 2; d <= N; d *= 2) {
    for (let k = 0; k < d / 2; k++) {
      const c = Math.cos((-tau * k) / d),
        h = Math.sin((-tau * k) / d);
      for (let a = k; a < N; a += d) {
        const b = a + d / 2,
          u = x[b] * c - y[b] * h,
          v = y[b] * c + x[b] * h;
        x[b] = x[a] - u;
        y[b] = y[a] - v;
        x[a] += u;
        y[a] += v;
      }
    }
  }
  let peak = 0,
    max = 0;
  const levels = Array.from({ length: bins }, (_, i) => {
    let top = 0;
    for (let k = edges[i]; k < edges[i + 1]; k++) {
      const p = x[k] * x[k] + y[k] * y[k];
      if (p > max) {
        max = p;
        peak = k;
      }
      top = Math.max(top, p);
    }
    return Math.max(
      0,
      Math.min(
        1,
        (20 * Math.log10((Math.sqrt(top) * 4) / N + 1e-10) + 62) / 56,
      ),
    );
  });
  return {
    levels,
    peakHz: Math.round((peak * SR) / N),
    active: levels.filter((v) => v >= 0.18).length,
    correlation: lr / Math.sqrt(ll * rr || 1),
    energy: Math.sqrt((ll + rr) / (2 * N)),
  };
}

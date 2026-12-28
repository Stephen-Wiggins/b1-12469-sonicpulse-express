import { voice, room, type Patch } from "./instruments";
import { spec } from "./data";
import { SR, step, samples } from "./beat_detector";
import { arrange, processBus } from "./score";
export const tau = 2 * Math.PI;
export type Pair = [Float32Array, Float32Array];
export function pair(): Pair {
  return [new Float32Array(samples), new Float32Array(samples)];
}
export function synthesize(value: number) {
  const stems = [pair(), pair(), pair(), pair()];
  function note(
    channel: number,
    patch: Patch,
    beat: number,
    key: number,
    duration: number,
    level: number,
    pan = 0,
    release = 0.082,
  ) {
    const start = Math.round(beat * step),
      n = Math.min(samples - start, Math.round(duration * step));
    if (n <= 0) return;
    const src = voice(patch, key, n / SR, (Math.round(beat * 8) + channel) % 4);
    const [l, r] = stems[channel];
    const len = Math.max(1, Math.min(n * 0.62, release * SR));
    for (let i = 0; i < n; i++) {
      const v = src[i] * level * Math.min(1, (n - i) / len);
      l[start + i] += v * (1 - pan);
      r[start + i] += v * (1 + pan);
    }
  }
  arrange(note, value);
  for (let i = 0; i < 4; i++) room(stems[i], spec.room[i], spec.feedback);
  processBus(stems, value);
  return stems;
}
export type Voice = (
  channel: number,
  patch: Patch,
  beat: number,
  key: number,
  duration: number,
  level: number,
  pan?: number,
  release?: number,
) => void;
export function mix(stems: Pair[], mask: number) {
  const pairOut = pair();
  for (const ch of [0, 1]) {
    const out = pairOut[ch];
    for (let i = 0; i < samples; i++) {
      let sum = 0;
      for (let j = 0; j < 4; j++) if (mask & (1 << j)) sum += stems[j][ch][i];
      out[i] =
        Math.round(
          Math.tanh(sum * spec.trim) *
            0.88 *
            Math.min(1, (samples - i) / 15500) *
            32768,
        ) / 32768;
    }
  }
  return pairOut;
}
export function wav(p: Pair) {
  const bytes = new Uint8Array(44 + samples * 4),
    view = new DataView(bytes.buffer);
  const str = (s: number, t: string) =>
    bytes.set(new TextEncoder().encode(t), s);
  const put = (i: number, n: number) => view.setUint32(i, n, true);
  str(0, "RIFF");
  put(4, bytes.length - 8);
  str(8, "WAVEfmt ");
  put(16, 16);
  put(20, 0x20001);
  put(24, SR);
  put(28, SR * 4);
  put(32, 0x100004);
  str(36, "data");
  put(40, samples * 4);
  for (let i = 0; i < samples; i++)
    for (let c = 0; c < 2; c++)
      view.setInt16(44 + i * 4 + c * 2, p[c][i] * 32768, true);
  let b = "";
  for (let i = 0; i < bytes.length; i += 16384)
    b += String.fromCharCode(...bytes.subarray(i, i + 16384));
  return btoa(b);
}

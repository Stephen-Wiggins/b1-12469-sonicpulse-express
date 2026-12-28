// Sample-accurate conductor. Beat timestamps, not amplitude peaks, define the metrical grid.
import { spec } from "./data";
export const SR = 24000,
  fps = 24,
  step = (SR * 60) / spec.bpm,
  samples = step * spec.bars * 4,
  frames = (samples * fps) / SR;
export const beats = Array.from({ length: spec.bars * 4 + 1 }, (_, i) =>
  Math.round(i * step),
);
export function beatAt(cursor: number) {
  const i = Math.max(0, Math.min(beats.length - 2, Math.floor(cursor / step)));
  const length = beats[i + 1] - beats[i];
  return {
    bpm: Math.round((SR * 60) / length),
    beat: i + (cursor - beats[i]) / length,
    bar: 1 + (i >> 2),
    pulse: Math.exp((-6 * (cursor - beats[i])) / length),
  };
}

// Independent DFT reference, using only stereo PCM16 from the exported WAV.
export function oracle(wav, frame, spec) {
  const n = 2048,
    rate = wav.readUInt32LE(24),
    cursor = (frame * rate) / spec.fps;
  const data = Float64Array.from({ length: n }, (_, i) => {
    const at = 44 + (cursor + i - 1024) * 4;
    if (at < 44 || at + 3 >= wav.length) return 0;
    return (
      ((wav.readInt16LE(at) + wav.readInt16LE(at + 2)) / 65536) *
      Math.sin((Math.PI * i) / 2047) ** 2
    );
  });
  let best = 0,
    hz = 0,
    active = 0,
    k = 1;
  for (let b = 1; b <= 64; b++) {
    const end = Math.max(k + 1, Math.round(910 ** (b / 64)));
    let top = 0;
    for (; k < end; k++) {
      const theta = (Math.PI * k) / 1024,
        cs = Math.cos(theta),
        sn = Math.sin(theta);
      let a = 1,
        c = 0,
        x = 0,
        y = 0;
      for (const v of data) {
        x += a * v;
        y += c * v;
        const t = a * cs - c * sn;
        c = a * sn + c * cs;
        a = t;
      }
      const amp = Math.hypot(x, y) / 512;
      if (amp > best) {
        best = amp;
        hz = Math.round((k * rate) / n);
      }
      top = Math.max(top, amp);
    }
    if (top >= 10 ** ((0.18 * 56 - 62) / 20) - 1e-10) active++;
  }
  return {
    frame,
    bpm: Math.round((spec.bars * 4 * 60 * rate) / ((wav.length - 44) / 4)),
    peakHz: hz,
    active,
  };
}

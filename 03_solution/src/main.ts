import { trainHead } from "./scene";
import { beams } from "./light";
import "./style.css";
import { spec } from "./data";
import { setTheme } from "./theme_palettes";
import { synthesize, mix, wav } from "./audio_synth";
import { beatAt, SR, samples, fps, frames } from "./beat_detector";
import { analyse } from "./fft_ring";
import { draw, readout } from "./scene";

const el = (id: string) => document.getElementById(id)!;
const input = (id: string) => el(id) as HTMLInputElement;
const canvas = el("art") as HTMLCanvasElement,
  g = canvas.getContext("2d", { alpha: false, willReadFrequently: true })!;
const panorama = el("panorama") as HTMLCanvasElement;
const view = panorama.getContext("2d", {
  alpha: false,
  willReadFrequently: true,
})!;
const bleed = document.createElement("canvas");
bleed.id = "bleed";
bleed.width = 480;
bleed.height = 300;
bleed.setAttribute("aria-hidden", "true");
document.body.prepend(bleed);
const haze = bleed.getContext("2d")!;
const wave = (el("envelope") as HTMLCanvasElement).getContext("2d")!;
document.title = spec.title + " · SonicPulse Canvas";
el("song").textContent =
  spec.title + "  " + spec.en[0] + spec.en.slice(1).toLowerCase();
el("genre").textContent = spec.style;
el("tip").textContent = spec.hint;
const desk = el("desk");
document.body.dataset.track = spec.en;
const narrow = matchMedia("(max-width:1030px),(max-height:590px)");
function dock() {
  if (narrow.matches) document.querySelector("footer")!.before(desk);
  else document.querySelector("footer")!.append(desk);
}
dock();
narrow.addEventListener("change", dock);
function tune(on: boolean) {
  desk.hidden = !on;
  el("mix").setAttribute("aria-expanded", String(on));
}
el("mix").onclick = () => tune(desk.hidden);
el("closeDesk").onclick = () => tune(false);
addEventListener("pointerdown", (e) => {
  if (!(e.target as HTMLElement).closest("#desk,#mix,footer")) tune(false);
});
addEventListener("keydown", (e) => {
  if (e.key === "Escape") tune(false);
});
const icon = (d: string, fill = false) =>
  '<svg aria-hidden="true" viewBox="0 0 24 24"><path ' +
  (fill ? 'fill="currentColor" ' : "") +
  'd="' +
  d +
  '"/></svg>';
el("prev").innerHTML = icon("M5 5V19 M18 6L9 12L18 18Z", true);
el("next").innerHTML = icon("M19 5V19 M6 6L15 12L6 18Z", true);
el("capture").insertAdjacentHTML(
  "afterbegin",
  icon("M3 7H7L9 4H15L17 7H21V20H3Z M16 13A4 4 0 1 1 8 13A4 4 0 1 1 16 13"),
);
el("fullscreen").insertAdjacentHTML(
  "afterbegin",
  icon("M3 9V3H9M15 3H21V9M21 15V21H15M9 21H3V15"),
);
let frame = 0,
  themeIndex = 0,
  mode = 0,
  mask = 15,
  muted = false,
  running = false,
  value = spec.control.initial;
let stems = synthesize(value),
  pcm = mix(stems, mask),
  p = setTheme(0);
let ctx: AudioContext | undefined,
  source: AudioBufferSourceNode | undefined,
  gain: GainNode | undefined,
  origin = 0,
  clockStart = 0,
  usingAudio = false;
let envelope: number[] = [];
const fmt = (n: number) => String(n).padStart(2, "0");
const time = (i: number) =>
  fmt(Math.floor(i / fps / 60)) +
  ":" +
  fmt(Math.floor(i / fps) % 60) +
  "." +
  fmt(i % fps);
function refreshWave() {
  envelope = Array.from({ length: 320 }, (_, k) => {
    let v = 0;
    for (
      let i = Math.floor((k * samples) / 320);
      i < ((k + 1) * samples) / 320;
      i += 4
    )
      v = Math.max(v, Math.abs(pcm[0][i]));
    return Math.max(1, Math.round(v * 35));
  });
}
let lenses = spec.lenses.slice();
const cut = () => Math.floor(frame / 108);
function paint() {
  value = lenses[cut()];
  input("parameter").value = String(value);

  const at = (frame * SR) / fps;
  const s = {
    ...analyse(...pcm, at),
    ...beatAt(at),
    pcm,
    at,
    t: frame / fps,
    progress: frame / (frames - 1),
    p,
    mask,
    value,
    mode,
    theme: themeIndex,
  };
  const width = Math.max(
    1920,
    Math.round(
      (540 * panorama.clientWidth) / Math.max(1, panorama.clientHeight),
    ) * 2,
  );
  if (panorama.width !== width) panorama.width = width;
  if (panorama.height !== 1080) panorama.height = 1080;
  view.save();
  view.imageSmoothingEnabled = true;
  view.imageSmoothingQuality = "high";
  view.fillStyle = p.bg;
  view.fillRect(0, 0, width, 1080);
  view.translate(width / 2, 540);
  view.scale(1.5, 1.5);
  beams.length = 0;
  draw(view, s);
  view.restore();
  g.imageSmoothingEnabled = true;
  g.imageSmoothingQuality = "high";
  g.drawImage(panorama, (width - 1920) / 2, 0, 1920, 1080, 0, 0, 1280, 720);
  el("vinyl").style.transform = "rotate(" + frame * 7 + "deg)";
  // Mirror canvas bottom edge smoothly downward below panorama so the scene continues seamlessly behind Liquid Glass!
  haze.drawImage(canvas, 0, 0, 480, 270);
  haze.save();
  haze.translate(0, 540);
  haze.scale(1, -1);
  haze.drawImage(canvas, 0, 0, 480, 270);
  haze.restore();
  el("clock").textContent = time(frame >= frames - 1 ? frames : frame);
  el("bpm").textContent = String(s.bpm);
  el("peak").textContent = String(s.peakHz);
  el("bars").textContent = String(s.active);
  el("value").textContent = readout(s);
  input("seek").value = String(frame);
  wave.clearRect(0, 0, 1600, 72);
  envelope.forEach((v, i) => {
    const h = Math.max(2, v * 0.68);
    wave.fillStyle =
      i / 320 <= s.progress
        ? "rgba(246, 248, 255, 0.78)"
        : "rgba(232, 238, 252, 0.22)";
    if (i % 2 === 0) wave.fillRect(i * 5 + 1, 36 - h, 2.8, h * 2);
  });
  wave.fillStyle = "rgba(255, 255, 255, 0.94)";
  wave.fillRect(s.progress * 1597, 8, 2.5, 56);
}
function update() {
  for (const id of ["modes", "palette", "channels"]) {
    Array.from(el(id).children).forEach((b, i) =>
      b.setAttribute(
        "aria-pressed",
        String(
          id === "modes"
            ? mode === i
            : id === "palette"
              ? themeIndex === i
              : !!(mask & (1 << i)),
        ),
      ),
    );
  }
  el("play").innerHTML = running
    ? icon("M6 4H10V20H6Z M14 4H18V20H14Z", true)
    : icon("M6 4L20 12L6 20Z", true);
  el("play").setAttribute("aria-label", running ? "暂停" : "播放");
  el("mute").innerHTML = icon(
    "M3 9H7L12 5V19L7 15H3Z " +
      (muted ? "M16 9L22 15M22 9L16 15" : "M16 8Q20 12 16 16M19 5Q25 12 19 19"),
  );
  el("mute").setAttribute("aria-pressed", String(muted));
  input("parameter").value = String(value);
  paint();
}
function stop() {
  source?.stop();
  source?.disconnect();
  source = undefined;
}
function start() {
  stop();
  usingAudio = !!ctx && ctx.state === "running";
  if (usingAudio && ctx && gain) {
    const buffer = ctx.createBuffer(2, samples, SR);
    pcm.forEach((d, c) => buffer.getChannelData(c).set(d));
    source = ctx.createBufferSource();
    source.buffer = buffer;
    source.connect(gain);
    source.onended = () => {
      if (
        running &&
        ctx &&
        ctx.currentTime - clockStart >= (frames - origin - 1) / fps
      ) {
        running = false;
        frame = frames - 1;
        update();
      }
    };
    source.start(0, frame / fps);
  }
  origin = frame;
  clockStart = usingAudio ? ctx!.currentTime : performance.now() / 1000;
}
function tick() {
  if (!running) return;
  if (usingAudio && ctx?.state !== "running") start();
  const next =
    origin +
    Math.floor(
      ((usingAudio ? ctx!.currentTime : performance.now() / 1000) -
        clockStart) *
        fps,
    );
  if (next >= frames) {
    running = false;
    frame = frames - 1;
    stop();
    update();
    return;
  }
  if (frame !== next) {
    frame = Math.max(0, next);
    paint();
  }
  requestAnimationFrame(tick);
}
function pause() {
  running = false;
  stop();
  update();
}
function play() {
  if (running) {
    pause();
    return;
  }
  if (frame === frames - 1) frame = 0;
  running = true;
  try {
    if (!ctx) {
      ctx = new AudioContext();
      gain = ctx.createGain();
      gain.connect(ctx.destination);
    }
    gain!.gain.value = muted ? 0 : 0.68;
    if (ctx.state !== "running")
      ctx
        .resume()
        .then(() => {
          if (running && !usingAudio) start();
        })
        .catch(() => {});
  } catch {
    /* A suspended or unavailable device never prevents the sample clock. */
  }
  start();
  update();
  requestAnimationFrame(tick);
}
function jump(i: number) {
  frame = Math.max(
    0,
    Math.min(frames - 1, Number.isFinite(i) ? Math.round(i) : 0),
  );
  if (running) start();
  paint();
}
function seekFrame(i: number) {
  if (running) pause();
  jump(i);
}
function remix(rebuild: boolean) {
  const began = performance.now();
  if (rebuild) stems = synthesize(value);
  pcm = mix(stems, mask);
  refreshWave();
  if (running) {
    frame = Math.min(
      frames - 1,
      frame + Math.round(((performance.now() - began) * fps) / 1000),
    );
    start();
  }
  update();
}
function choices(id: string, names: string[], fn: (i: number) => void) {
  names.forEach((name, i) => {
    const b = document.createElement("button");
    b.title = name;
    b.setAttribute("aria-label", name);
    if (id === "palette")
      b.style.background =
        "linear-gradient(130deg," +
        spec.palettes[i][3] +
        " 50%," +
        spec.palettes[i][4] +
        " 50%)";
    else b.textContent = name;
    b.onclick = () => fn(i);
    el(id).append(b);
  });
}
choices("modes", spec.modes, (i) => {
  mode = i;
  update();
});
choices(
  "palette",
  spec.palettes.map((v) => v[0]),
  (i) => {
    themeIndex = i;
    p = setTheme(i);
    update();
  },
);
choices("channels", spec.channels, (i) => {
  mask ^= 1 << i;
  remix(false);
});
const ctrl = input("parameter");
el("label").textContent = spec.control.label;
ctrl.min = String(spec.control.min);
ctrl.max = String(spec.control.max);
ctrl.step = "1";
let pending = 0;
ctrl.oninput = () => {
  lenses[cut()] = Number(ctrl.value);
  paint();
};
input("seek").max = String(frames - 1);
input("seek").oninput = () => jump(Number(input("seek").value));
el("total").textContent = time(frames);
el("play").onclick = play;
el("prev").onclick = () => seekFrame(frame - 1);
el("next").onclick = () => seekFrame(frame + 1);
el("mute").onclick = () => {
  muted = !muted;
  if (gain) gain.gain.value = muted ? 0 : 0.68;
  update();
};
el("reset").onclick = () => {
  cancelAnimationFrame(pending);
  pause();
  frame = mode = themeIndex = 0;
  p = setTheme(0);
  muted = false;
  mask = 15;
  lenses = spec.lenses.slice();
  value = spec.control.initial;
  remix(true);
};
el("capture").onclick = () => {
  const link = document.createElement("a");
  link.download = spec.en + "-" + frame + ".png";
  link.href = canvas.toDataURL();
  link.click();
};
const stage = el("stage");
const exitBtn = document.createElement("button");
exitBtn.id = "closeFilm";
exitBtn.setAttribute("aria-label", "退出全屏");
exitBtn.textContent = "×";
stage.append(exitBtn);
const full = async () => {
  if (document.fullscreenElement) {
    await document.exitFullscreen().catch(() => {});
    return;
  }
  if (stage.classList.contains("expand")) {
    stage.classList.remove("expand");
    return;
  }
  try {
    await stage.requestFullscreen();
  } catch {
    stage.classList.add("expand");
  }
};
exitBtn.onclick = full;
window.addEventListener("keydown", (e) => {
  if (e.key === "Escape") stage.classList.remove("expand");
});
el("fullscreen").onclick = full;
panorama.ondblclick = full;
window.addEventListener("keydown", (e) => {
  if (
    e.target instanceof HTMLInputElement ||
    e.ctrlKey ||
    e.metaKey ||
    e.altKey
  )
    return;
  if (e.code === "Space" && !(e.target instanceof HTMLButtonElement)) {
    e.preventDefault();
    play();
  } else if (e.key === "ArrowLeft" || e.key === "ArrowRight") {
    e.preventDefault();
    seekFrame(frame + (e.key === "ArrowLeft" ? -1 : 1));
  }
});
new ResizeObserver(() => paint()).observe(el("stage"));
refreshWave();
update();
function probe() {
  const at = (frame * SR) / fps;
  const { peakHz, active, energy, correlation } = analyse(...pcm, at);
  return Object.freeze({
    trainHead,
    cut: cut(),
    lenses: Object.freeze([...lenses]),
    seed: spec.seed,
    frame,
    frames,
    fps,
    peakHz,
    active,
    energy,
    correlation,
    ...beatAt(at),
    mode,
    theme: themeIndex,
    mask,
    value,
    muted,
    running,
  });
}
Object.defineProperties(window, {
  __SONIC__: { get: probe },
  __spectrum__: { get: () => beams.map((b) => ({ ...b })) },
  seekMs: { value: (ms: number) => seekFrame((ms * fps) / 1000) },
  seekFrame: { value: seekFrame },
  audioWav: { value: () => wav(pcm) },
});

function cueAt(e: MouseEvent) {
  const r = panorama.getBoundingClientRect(),
    scale = Math.min((r.width * 1.5) / panorama.width, r.height / 720);
  const x = (e.clientX - r.left - r.width / 2) / scale,
    y = (e.clientY - r.top - r.height / 2) / scale;
  return Math.abs(y - 305) < 25 && Math.abs(x) < 208
    ? Math.floor((x + 208) / 104)
    : -1;
}
panorama.addEventListener("click", (e) => {
  const i = cueAt(e);
  if (i >= 0) seekFrame(i * 108);
});
panorama.ondblclick = (e) => {
  if (cueAt(e) < 0) void full();
};
panorama.title = "点击 01–04 跳转，调节当前分镜焦距";

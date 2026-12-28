import { readFileSync, writeFileSync, readdirSync, mkdirSync } from "node:fs";
import { createHash } from "node:crypto";
import { resolve } from "node:path";
import { pathToFileURL } from "node:url";
import { preview } from "../03_solution/node_modules/vite/dist/node/index.js";
import { launch } from "../03_solution/browser.mjs";
import { oracle } from "./oracle.mjs";
import { special } from "./specific.mjs";
const args = process.argv,
  report = args.includes("--report")
    ? args[args.indexOf("--report") + 1]
    : "04_rubric/rubric_report.json";
const input =
  "02_inputs/" + readdirSync("02_inputs").find((v) => v.startsWith("spec_"));
const spec = JSON.parse(readFileSync(input));
const out = {
  id: spec.id,
  seed: spec.seed,
  checks: [],
  frames: [],
  errors: [],
  pass: false,
};
const check = (name, ok, detail = "") => {
  out.checks.push({ name, ok: Boolean(ok), detail });
  if (!ok) throw Error(name + " " + JSON.stringify(detail));
};
const digest = (x) => createHash("sha256").update(x).digest("hex");
const server = await preview({
  root: resolve("03_solution"),
  configFile: false,
  preview: { host: "127.0.0.1", port: 0 },
  logLevel: "silent",
});
let browser;
try {
  browser = await launch();
  out.browser = browser.version();
  mkdirSync("04_rubric/screenshots", { recursive: true });
  const p = await browser.newPage({ offline: false });
  p.on("console", (m) => {
    if (m.type() === "error") out.errors.push(m.text());
  });
  p.on("pageerror", (e) => out.errors.push(e.message));
  await p.route("**/*", (r) => {
    const u = new URL(r.request().url());
    if (u.hostname === "127.0.0.1" || u.protocol === "file:")
      return r.continue();
    out.errors.push(u.hostname);
    return r.abort();
  });
  await p.goto("http://127.0.0.1:" + server.httpServer.address().port);
  const state = () => p.evaluate(() => window.__SONIC__);
  const seek = (i) => p.evaluate((i) => window.seekFrame(i), i);
  const shot = async () =>
    digest(await p.evaluate(() => document.querySelector("#art").toDataURL()));
  const pcm = async () =>
    Buffer.from(await p.evaluate(() => window.audioWav()), "base64");
  const click = async (id) => {
    if (
      /^(channels|modes|palette)/.test(id) &&
      !(await p.locator("#desk").isVisible())
    )
      await p.click("#mix");
    await p.locator("#" + id).click();
  };
  const set = async (v) => {
    if (!(await p.locator("#desk").isVisible())) await p.click("#mix");
    await p.locator("#parameter").evaluate((e, v) => {
      e.value = v;
      e.dispatchEvent(new Event("input"));
    }, v);
    await p.waitForFunction((v) => window.__SONIC__.value === v, v);
  };
  const origin = await state(),
    image0 = await shot(),
    audio = await pcm(),
    count = origin.frames;
  const ff = [0, Math.floor(count / 2), count - 1];
  const truth = ff.map((i) => oracle(audio, i, spec));
  check(
    "Q1 音轨采样数与帧数",
    origin.seed === spec.seed &&
      count === (spec.bars * 4 * 60 * 24) / spec.bpm &&
      audio.length === 44 + count * 4000,
  );
  check(
    "Q2 固化独立真值",
    JSON.stringify(truth) === JSON.stringify(spec.expected),
    truth,
  );
  for (const [width, height] of [
    [1440, 900],
    [1280, 720],
  ]) {
    await p.setViewportSize({ width, height });
    const hashes = [];
    for (const target of truth) {
      await seek(target.frame);
      const s = await state(),
        h = await shot();
      hashes.push(h);
      const rays = await p.evaluate(() => window.__spectrum__);
      check(
        "V4 " + width + " F" + s.frame + " 逐频段径向映射",
        rays.length === 64 &&
          rays.every(
            (b, i) =>
              b.bin === i &&
              b.gain > 0 &&
              b.level >= 0 &&
              b.level <= 1 &&
              b.length > 0 &&
              Math.abs((b.length - b.base) / b.gain - b.level) < 1e-6,
          ) &&
          rays.filter((b) => b.level >= 0.18).length === target.active,
      );

      out.frames.push({ width, ...target, hash: h });
      const view = await p.evaluate(() => {
        const q = (s) => document.querySelector(s),
          r = (e) => e.getBoundingClientRect();
        const stage = r(q("#panorama")),
          h = r(q("header")),
          f = r(q("footer"));
        const items = [
          ...document.querySelectorAll(
            "button, label, output, time, .numbers span,input",
          ),
        ].map(r);
        const overlap = items.some((a, i) =>
          items
            .slice(i + 1)
            .some(
              (b) =>
                Math.min(a.right, b.right) - Math.max(a.left, b.left) > 1 &&
                Math.min(a.bottom, b.bottom) - Math.max(a.top, b.top) > 1,
            ),
        );
        const c = q("#art").getContext("2d").getImageData(0, 0, 1280, 720).data;
        let ink = 0;
        for (let i = 0; i < c.length; i += 64)
          if (
            Math.abs(c[i] - c[0]) +
              Math.abs(c[i + 1] - c[1]) +
              Math.abs(c[i + 2] - c[2]) >
            55
          )
            ink++;
        return {
          ink,
          ok:
            !overlap &&
            Math.abs(stage.left + stage.width / 2 - innerWidth / 2) < 1 &&
            stage.top >= h.bottom - 1 &&
            stage.bottom <= f.top + 1 &&
            items.every(
              (b) =>
                b.left >= 0 &&
                b.right <= innerWidth + 1 &&
                b.top >= 0 &&
                b.bottom <= innerHeight + 1,
            ) &&
            document.documentElement.scrollWidth <= innerWidth,
          readings: ["bpm", "peak", "bars"].map((id) =>
            Number(q("#" + id).textContent),
          ),
        };
      });
      check(
        "V1 " + width + " F" + s.frame + " 画面与控件",
        view.ok && view.ink > 500,
        view,
      );
      check(
        "Q3 " + width + " F" + s.frame + " DFT 及 UI",
        Object.keys(target).every((k) => s[k] === target[k]) &&
          view.readings.join() ===
            [target.bpm, target.peakHz, target.active].join(),
      );
      await p.screenshot({
        path: "04_rubric/screenshots/" + width + "-F" + s.frame + ".png",
      });
    }
    check("V2 三帧异构 " + width, new Set(hashes).size === 3);
  }
  await click("mix");
  check("U1 调音面板", await p.locator("#desk").isVisible());
  await p.screenshot({ path: "04_rubric/screenshots/mixer.png" });
  for (const [width, height] of [
    [1440, 900],
    [1280, 720],
    [390, 844],
  ]) {
    await p.setViewportSize({ width, height });
    await p.evaluate(
      () =>
        new Promise((r) =>
          requestAnimationFrame(() => requestAnimationFrame(() => r(0))),
        ),
    );
    const visible = await p.evaluate((id) => {
      const c = document.querySelector("#panorama"),
        r = c.getBoundingClientRect(),
        scale = Math.min((r.width * 1.5) / c.width, r.height / 720);
      const coords =
        id === 12470
          ? [2, 3, 4, 5].map((i) => [534, (i - 3.5) * 68 - 20])
          : id === 12467
            ? Array.from({ length: 16 }, (_, i) => [(i - 7.5) * 32, 312])
            : id === 12469
              ? [-156, -52, 52, 156].map((x) => [x, 305])
              : [[0, 0]];
      return (
        coords.every(
          ([x, y]) =>
            document.elementFromPoint(
              r.x + r.width / 2 + x * scale,
              r.y + r.height / 2 + y * scale,
            ) === c,
        ) &&
        document.documentElement.scrollWidth <= innerWidth &&
        r.height > 80
      );
    }, spec.id);
    check("U4 调音时画面触点可见 " + width, visible);
  }
  await p.setViewportSize({ width: 1280, height: 720 });

  await p.keyboard.press("Escape");
  check("U2 隐藏调音面板", !(await p.locator("#desk").isVisible()));
  await click("reset");
  await seek(count - 10);
  await click("play");
  await p.waitForFunction(() => !window.__SONIC__.running);
  check(
    "U3 自然播放至结尾",
    await p.evaluate(
      () =>
        document.querySelector("#clock").textContent ===
          document.querySelector("#total").textContent &&
        document.querySelector("#seek").value ===
          document.querySelector("#seek").max,
    ),
  );
  await click("reset");
  await click("mute");
  await click("play");
  await p.waitForFunction(() => window.__SONIC__.frame >= 3, null, {
    timeout: 5000,
  });
  await click("play");
  const stopped = await state();
  await p.waitForTimeout(100);
  check(
    "F1 静音播放和暂停",
    stopped.muted &&
      !stopped.running &&
      stopped.frame === (await state()).frame,
  );
  await click("next");
  check("F2 下一帧", (await state()).frame === stopped.frame + 1);
  await click("prev");
  check("F3 上一帧", (await state()).frame === stopped.frame);
  await p.evaluate(() => window.seekMs(1000));
  const before = await shot();
  check("F4 毫秒跳转", (await state()).frame === 24);
  await click("modes button:nth-child(2)");
  check("F5 场景切换", before !== (await shot()));
  for (let i = 2; i <= 4; i++)
    await click("palette button:nth-child(" + i + ")");
  await click("modes button:first-child");
  await click("palette button:first-child");
  check("V3 切回无残影", before === (await shot()));
  for (let i = 1; i <= 4; i++)
    await click("channels button:nth-child(" + i + ")");
  const zero = await state();
  check(
    "V5 静音后所有径向柱回到底长",
    await p.evaluate(
      () =>
        window.__spectrum__.length === 64 &&
        window.__spectrum__.every((b) => b.level === 0 && b.length === b.base),
    ),
  );

  check(
    "Q4 空混音",
    zero.active === 0 &&
      zero.peakHz === 0 &&
      zero.energy === 0 &&
      (await pcm()).subarray(44).every((v) => v === 0),
  );
  await seek(-10);
  check("F6 下界", (await state()).frame === 0);
  await seek(count + 99);
  check("F7 上界", (await state()).frame === count - 1);
  await click("reset");
  await seek(67);
  await special({ page: p, set, pcm, state, click, check, shot, seek, spec });
  check("F8 参数不移动播放头", (await state()).frame === 67);
  await click("reset");
  check(
    "F9a 一键复位状态",
    JSON.stringify(origin) === JSON.stringify(await state()),
  );
  check("F9b 一键复位画面", image0 === (await shot()));
  check("F9c 一键复位声轨", digest(audio) === digest(await pcm()));
  await p.goto(pathToFileURL(resolve("03_solution/dist/offline.html")).href);
  check("F10 独立离线同帧", image0 === (await shot()));
  await p.evaluate(() => {
    window.AudioContext = class {
      constructor() {
        throw Error("simulated no output");
      }
    };
  });
  await click("play");
  await p.waitForFunction(() => window.__SONIC__.frame >= 3, null, {
    timeout: 5000,
  });
  await click("play");
  check("F11 无设备播放", (await state()).frame >= 3);
  check("F12 console / pageerror / 外链", out.errors.length === 0, out.errors);
  out.pass = true;
} catch (e) {
  out.errors.push(e.message);
  process.exitCode = 1;
  console.error(e);
} finally {
  writeFileSync(report, JSON.stringify(out, null, 2) + "\n");
  console.log(spec.id, out.pass, out.checks.length);
  server.httpServer.close();
  let timer;
  try {
    await Promise.race([browser?.close(), new Promise(resolve => {
      timer = setTimeout(resolve, 4500)
    })]);
  } finally { clearTimeout(timer) }
  process.exit(out.pass ? 0 : 1);
}

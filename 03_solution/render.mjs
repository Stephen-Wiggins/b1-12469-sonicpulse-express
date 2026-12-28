import { launch } from "./browser.mjs";
import { spawn } from "node:child_process";
import { once } from "node:events";
import { mkdtempSync, writeFileSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
const dir = mkdtempSync(join(tmpdir(), "pulse-"));
const browser = await launch();
try {
  const page = await browser.newPage();
  await page.goto(new URL("dist/offline.html", import.meta.url).href);
  const { fps, frames } = await page.evaluate(() => window.__SONIC__);
  writeFileSync(
    join(dir, "mix.wav"),
    Buffer.from(await page.evaluate(() => audioWav()), "base64"),
  );
  const child = spawn(
    "ffmpeg",
    [
      "-y",
      "-v",
      "error",
      "-f",
      "image2pipe",
      "-framerate",
      String(fps),
      "-c:v",
      "mjpeg",
      "-i",
      "pipe:0",
      "-i",
      join(dir, "mix.wav"),
      "-c:v",
      "libx264",
      "-preset",
      "veryfast",
      "-crf",
      "18",
      "-maxrate",
      "3300k",
      "-bufsize",
      "3300k",
      "-pix_fmt",
      "yuv420p",
      "-c:a",
      "aac",
      "-b:a",
      "144k",
      "-ar",
      "48000",
      "-movflags",
      "+faststart",
      process.argv[2] || "film.mp4",
    ],
    { stdio: ["pipe", "inherit", "inherit"] },
  );
  const closed = once(child, "close");
  for (let i = 0; i < frames; i++) {
    const b = await page.evaluate((n) => {
      seekFrame(n);
      return document
        .querySelector("#art")
        .toDataURL("image/jpeg", 0.96)
        .split(",")[1];
    }, i);
    if (!child.stdin.write(Buffer.from(b, "base64")))
      await once(child.stdin, "drain");
  }
  child.stdin.end();
  if ((await closed)[0]) throw Error("FFmpeg failed");
  console.log(frames + " frames @ " + fps);
} finally {
  // When concurrent exports finish, the browser may already have closed its pipe.
  // The encoder has exited and the file is closed at this point.
  let timer;
  try {
    await Promise.race([browser.close(), new Promise(resolve => {
      timer = setTimeout(resolve, 4500)
    })]);
  } finally { clearTimeout(timer) }
  rmSync(dir, { recursive: true, force: true });
}

process.exit(0)

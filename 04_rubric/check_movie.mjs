import { execFileSync } from "node:child_process";
import { readdirSync, readFileSync } from "node:fs";
import assert from "node:assert/strict";
const spec = JSON.parse(
  readFileSync(
    "02_inputs/" + readdirSync("02_inputs").find((v) => v.startsWith("spec_")),
  ),
);
const { streams } = JSON.parse(
  execFileSync("ffprobe", [
    "-v",
    "error",
    "-of",
    "json",
    "-show_streams",
    spec.en + ".mp4",
  ]),
);
const v = streams.find((x) => x.codec_type === "video"),
  a = streams.find((x) => x.codec_type === "audio");
const duration = (spec.bars * 4 * 60) / spec.bpm;
assert(
  v.width === 1280 &&
    v.height === 720 &&
    v.avg_frame_rate === "24/1" &&
    Number(v.nb_frames) === 24 * duration,
);
assert(
  a.channels === 2 &&
    Math.abs(a.duration - duration) < 1 / 24 &&
    Math.abs(v.duration - duration) < 1 / 24,
);
console.log(
  "PASS",
  spec.en,
  "1280×720",
  v.nb_frames,
  "frames",
  duration,
  "s",
  v.codec_name,
  a.codec_name,
);

import { readFileSync as read, readdirSync, existsSync } from "node:fs";
import { createHash } from "node:crypto";
import { strict as assert } from "node:assert";
const hash = (f) => createHash("sha256").update(read(f)).digest("hex");
const entries = JSON.parse(read("04_rubric/catalog.json"));
const spec = JSON.parse(
  read(
    "02_inputs/" + readdirSync("02_inputs").find((f) => f.startsWith("spec_")),
  ),
);
const self = entries.find((x) => x.id === spec.id);
assert(self);
assert.equal(self.en, spec.en);
assert.equal(self.title, spec.title);
for (const key of ["id", "en", "title", "feature", "algorithm"])
  assert.equal(new Set(entries.map((x) => x[key])).size, entries.length, key);
for (const key of ["score", "scene"]) {
  const f = "03_solution/src/" + key + ".ts";
  assert.equal(hash(f), self[key]);
  for (const e of entries)
    if (e.id !== self.id) {
      const peer =
        "../SonicPulse-0" + (e.id - 9011) + "/03_solution/src/" + key + ".ts";
      if (existsSync(peer)) assert.notEqual(hash(f), hash(peer));
      if (e[key]) assert.notEqual(hash(f), e[key]);
    }
}
const list = read("02_inputs/SHA256SUMS", "utf8").trim().split("\n");
assert.equal(list.length, 2);
for (const l of list) {
  const [sha, f] = l.split("  ");
  assert.equal(hash("02_inputs/" + f), sha);
}
assert(existsSync("02_inputs/blueprint_" + self.id + ".svg"));
for (const f of [
  "README.md",
  "01_prompt/prompt.md",
  "04_rubric/RUBRIC.md",
  "PROVENANCE_AND_LICENSE.md",
]) {
  const s = read(f, "utf8");
  assert(s.includes(self.title) && s.includes(String(self.id)));
}
const license = read("PROVENANCE_AND_LICENSE.md", "utf8");
for (const term of ["MIT", "CC0-1.0", "训练", "评测", "改写"])
  assert(license.includes(term));
assert(read("01_prompt/prompt.md", "utf8").includes(self.feature));
assert(
  read("01_prompt/prompt.md", "utf8").includes(
    "B1 Visual Coding 代码生成视频·音乐可视化·" +
      (self.id === 12464 ? "困难" : "专家"),
  ),
);
assert(license.includes(hash("03_solution/src/bg.webp")));
assert.equal(hash(spec.en+".html"),hash("03_solution/dist/offline.html"));
console.log(
  "PASS",
  spec.id,
  "inputs, identity, license, reference catalog",
  entries.length,
);

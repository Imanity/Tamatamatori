// The rendering library's landmark models as this application uses them, and their agreement
// with the photo evidence kept here. The library tests the shapes themselves.
import test from "node:test";
import assert from "node:assert/strict";
import { createHash } from "node:crypto";
import { readFileSync } from "node:fs";
import { landmarkDistance, landmarks, landmarksInRange } from "../../src/domain/buildings/landmarks.ts";

const read = (path) => readFileSync(new URL(`../../${path}`, import.meta.url));

/** Made in the library, which keeps their photo evidence too (landmarks/photos). */
const CHECKED_IN_LIBRARY = [
  "akiya-tateishi", "cape-egmont-lighthouse", "cape-palliser-bluff", "cape-palliser-lighthouse",
  "cape-reinga-lighthouse", "castlepoint-lighthouse", "castlepoint-reef", "christmas-tree",
  "church-good-shepherd", "chureito-pagoda", "cosmo-clock-21", "east-cape-lighthouse", "engetsu-island",
  "hashigui-iwa", "hinomisaki-lighthouse", "inubosaki-lighthouse", "itsukushima-torii", "ken-mary-tree",
  "meoto-iwa", "miracle-pine", "moeraki-boulders", "nagoya-tv-tower", "nugget-point-lighthouse",
  "nugget-point-rocks", "nusamai-bridge", "oarai-torii", "rosoku-jima", "sakurai-futamigaura",
  "seigantoji-pagoda", "senganmon", "seven-stars-tree", "shirahige-torii", "split-apple-rock",
  "tadami-daiichi-bridge", "tokyo-gate-bridge", "toyokoro-harunire", "tsumekizaki-lighthouse",
  "tsunoshima-lighthouse", "ushitsuki-iwa", "waipapa-point-lighthouse", "wanaka-tree", "wharariki",
  "yasaka-pagoda",
];

test("实拍复核记录对应渲染库现在的模型与坐标", () => {
  const checked = landmarks.filter(({ id }) => !CHECKED_IN_LIBRARY.includes(id));
  assert.equal(checked.length, 22);
  assert.equal(landmarks.length, checked.length + CHECKED_IN_LIBRARY.length);
  for (const { id, latitude, longitude } of checked) {
    const folder = id === "tokyo-skytree" ? "skytree-v2" : id;
    const report = JSON.parse(read(`docs/plan/${folder}-evidence/calibration.json`));
    const model = read(`node_modules/keshiki-engine/public/data/landmarks/${id}.bin`);
    const sha256 = createHash("sha256").update(model).digest("hex");
    assert.ok([report, ...Object.values(report)].some((entry) => entry?.sha256 === sha256), `${id} 的模型已改变，须重新用照片复核`);
    if (report.latitude === undefined) continue;
    assert.ok(Math.abs(report.latitude - latitude) < 1e-7 && Math.abs(report.longitude - longitude) < 1e-7, id);
  }
});

test("地标目录以度与米给出，附近的由近到远", () => {
  const tower = landmarks.find(({ id }) => id === "tokyo-tower");
  assert.deepEqual([tower.name, tower.height], ["东京塔", 333]);
  assert.ok(Math.abs(tower.latitude - 35.6586) < 1e-4 && Math.abs(tower.longitude - 139.7454) < 1e-4);
  const shanghai = landmarks.find(({ id }) => id === "shanghai-tower");
  const near = landmarksInRange(shanghai);
  assert.deepEqual(near.map(({ target }) => target.id), ["shanghai-tower", "shanghai-wfc", "oriental-pearl"]);
  assert.deepEqual(near[0].target, shanghai);
  for (const { target, distance } of near) assert.ok(Math.abs(landmarkDistance(shanghai, target) - distance) < 0.01);
  assert.deepEqual(landmarksInRange({ latitude: 0, longitude: 0 }), []);
});

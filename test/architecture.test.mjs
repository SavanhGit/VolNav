import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { gunzipSync } from "node:zlib";
import places from "../data/places.json" with { type: "json" };

const data = gunzipSync(
  readFileSync(new URL("../public/architecture.bin", import.meta.url)),
);
const count = data.readUInt32LE(4);
const points = data.readUInt32LE(8);
const indices = data.readUInt32LE(12);
const ids = Array.from({ length: count }, (_, i) =>
  Number(data.readBigInt64LE(32 + 8 * i)),
);
const start = 32 + 8 * count,
  end = start + points * 16;

test("illustrated geometry covers only the matched UTK footprints, once each", () => {
  const expected = new Set(places.map((p) => p.osm).filter(Boolean));
  assert.equal(data.toString("ascii", 0, 4), "VNA1");
  assert.equal(count, expected.size);
  assert.deepEqual(new Set(ids), expected);
  assert.equal(end + indices * 4, data.length);
  assert.equal(indices % 3, 0);
  for (let i = end; i < data.length; i += 4)
    assert.ok(data.readUInt32LE(i) < points);
});

test("the model has walls, a single clock per tower face and separate roof heights", () => {
  const heights = new Map(ids.map((id) => [id, new Set()]));
  let clock = 0;
  for (let i = start; i < end; i += 16) {
    const material = data[i + 13];
    const owner = data[i + 14];
    if (material === 4) {
      assert.equal(owner, 0);
      continue;
    }
    const id = ids[owner - 1];
    heights.get(id).add(data.readInt16LE(i + 4) / 20);
    if (material === 3) {
      assert.equal(id, 155024517);
      assert.ok(
        data.readInt16LE(i + 6) <= 100 && data.readInt16LE(i + 8) <= 100,
      );
      clock++;
    }
  }
  assert.ok(clock > 0);
  for (const [id, levels] of heights) assert.ok(levels.size >= 2, String(id));
  assert.ok(heights.get(-21459078).has(29));
  assert.ok(heights.get(-12930066).has(9.6));
  assert.ok(heights.get(155024530).size >= 6);
});

test("campus framing includes the building pin and all reported doors", () => {
  for (const place of places.filter((p) => p.osm)) {
    const [[west, south], [east, north]] = place.bounds;
    assert.ok(west < east && south < north, place.id);
    for (const [lon, lat] of [
      place.xy,
      ...(place.entrances ?? []).map((door) => door.xy),
    ]) {
      assert.ok(
        lon >= west - 1e-7 &&
          lon <= east + 1e-7 &&
          lat >= south - 1e-7 &&
          lat <= north + 1e-7,
        place.id,
      );
    }
  }
});

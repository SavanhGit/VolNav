import { all, search } from "../src/directory.mjs";
import { route } from "../src/route.mjs";
import graph from "../public/paths.json" with { type: "json" };
import assert from "node:assert/strict";
import test from "node:test";
test("keeps ambiguous classroom and building choices distinct", () => {
  assert.deepEqual(
    search("HSS-103").map((h) => h.room),
    ["103A", "103B"],
  );
  assert.ok(search("Haslam").length >= 2);
  assert.equal(search("Ayres g003")[0].room, "G003");
  assert.equal(search("HSS 999").length, 0);
});
test("catalogue integrity and connected walking previews", () => {
  assert.equal(new Set(all.map((p) => p.id)).size, all.length);
  const enabled = all.filter((b) => b.entries.length);
  assert.ok(enabled.length >= 5);
  for (const b of enabled)
    for (const end of enabled)
      if (b !== end) {
        const walk = route(graph, b.entries, end.entries);
        assert.ok(walk && walk.meters > 0);
        assert.ok(
          end.entries.some(
            (i) => String(graph[i].slice(0, 2)) === String(walk.points.at(-1)),
          ),
        );
      }
});
import codes from "../data/codes.json" with { type: "json" };
import { findClassroom } from "../src/search.mjs";
test("each building code returns its assigned building, including collisions", () => {
  for (const { code, id } of codes) {
    const results = search(code.toLowerCase());
    assert.ok(
      results.some((h) => h.b.id === id),
      code,
    );
    assert.ok(
      results.every((h) => h.b.codes.includes(code)),
      code,
    );
  }
  assert.equal(search("FSB").length, 2);
  assert.equal(search("ZEC")[0].b.id, "zec");
  assert.equal(search(" L.I.B. ")[0].b.id, "hodges");
  assert.equal(search("HBB-102")[0].b.id, "haslam");
  assert.equal(findClassroom("ayrg003").room, "G003");
  assert.equal(search("HSS 103A")[0].room, "103A");
});

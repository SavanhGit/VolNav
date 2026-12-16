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

test("Hodges has six marked approaches and stairs at B only", () => {
  const lib = search("LIB")[0].b;
  assert.deepEqual(
    lib.entrances.map(({ label, stairs, node }) => [
      label,
      stairs,
      graph[node][2].length,
    ]),
    [
      ["A", false, 2],
      ["B", true, 3],
      ["C", false, 1],
    ],
  );
  const union = all.find((p) => p.id === "student-union");
  for (const { node, label, stairs } of lib.entrances) {
    assert.ok(lib.entries.includes(node));
    const arrival = route(graph, union.entries, [node]);
    const departure = route(graph, [node], union.entries);
    assert.equal(arrival.endEntrance.label, label);
    assert.equal(arrival.endEntrance.stairs, stairs);
    assert.deepEqual(departure.startEntrance, arrival.endEntrance);
    for (const neighbor of graph[node][2]) {
      assert.ok(graph[neighbor][2].includes(node));
    }
  }
});

test("Haslam uses the four marked doors and the corrected stair approach", () => {
  const hbb = search("HBB 102")[0].b;
  assert.deepEqual(
    hbb.entrances?.map((d) => d.label),
    ["A", "B", "C", "D"],
  );
  const [a, b, c, d] = hbb.entrances;
  assert.deepEqual(
    hbb.entries,
    hbb.entrances.map((e) => e.node).sort((l, r) => l - r),
  );
  assert.deepEqual(b.xy, [-83.9289908, 35.9555883]);
  assert.ok(a.xy[0] > -83.9285172, "A is east of the crossed-out door");
  assert.equal(a.stairsOnArrival, "down");
  assert.equal(a.stairs, true);
  assert.ok(c.xy[1] > hbb.xy[1] && d.xy[1] < hbb.xy[1]);
  for (const door of [b, c, d]) assert.equal(door.stairs, null);
  const union = all.find((place) => place.id === "student-union");
  for (const door of hbb.entrances) {
    const arrival = route(graph, union.entries, [door.node]);
    const departure = route(graph, [door.node], union.entries);
    assert.deepEqual(arrival.points.at(-1), door.xy);
    assert.deepEqual(departure.points[0], door.xy);
    assert.equal(arrival.endEntrance.label, door.label);
    assert.deepEqual(arrival.endEntrance, departure.startEntrance);
    assert.equal(graph[door.node][2].length, 1);
  }
});

test("HSS keeps the bridge and lower sidewalk separate at the same wall", () => {
  const hss = search("HSS 103A")[0].b;
  assert.deepEqual(
    hss.entrances?.map((e) => e.label),
    ["A", "B", "C", "D", "E", "F", "G"],
  );
  const [bridge, lower] = hss.entrances.slice(-2);
  assert.deepEqual(bridge.xy, lower.xy);
  assert.notEqual(bridge.node, lower.node);
  assert.notEqual(graph[bridge.node][2][0], graph[lower.node][2][0]);
  assert.deepEqual(
    graph[graph[bridge.node][2][0]].slice(0, 2),
    [-83.9293618, 35.9537943],
  );
  const between = route(graph, [bridge.node], [lower.node]);
  assert.ok(between === null || between.meters > 20);
  const lib = search("LIB")[0].b;
  for (const d of hss.entrances) {
    assert.equal(
      route(graph, lib.entries, [d.node]).endEntrance.label,
      d.label,
    );
    assert.equal(
      route(graph, [d.node], lib.entries).startEntrance.label,
      d.label,
    );
    assert.equal(d.stairs, null);
  }
});

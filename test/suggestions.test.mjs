import assert from "node:assert/strict";
import test from "node:test";
import { search, suggest } from "../src/directory.mjs";

test("one missing, extra, replaced or swapped letter suggests a building", () => {
  const { b } = search("LIB")[0];
  for (const query of ["hodgs", "hodgges", "hxdges", " HoDgSe "]) {
    assert.deepEqual(search(query), [], query);
    assert.deepEqual(suggest(query), [{ b, room: "" }], query);
  }
  assert.deepEqual(suggest("hxdgxs"), []);
});

test("alias words work without adding codes to the spelling index", () => {
  assert.deepEqual(
    suggest("nataliee").map(({ b }) => b.id),
    ["haslam-music"],
  );
  assert.deepEqual(suggest("wgolff"), []);
});

test("ambiguous suggestions are distinct, category filtered and capped at three", () => {
  const ids = (category) => suggest("hasalm", category).map(({ b }) => b.id);
  assert.deepEqual(ids(), ["haslam", "haslam-music", "ut-50129400"]);
  assert.deepEqual(ids("Academic"), ["haslam", "haslam-music"]);
  assert.deepEqual(ids("Libraries"), []);
  assert.deepEqual(suggest("hodgs", "Academic"), []);

  assert.ok(search("Library").length > 3);
  const hits = suggest("libray");
  assert.equal(hits.length, 3);
  assert.equal(new Set(hits.map(({ b }) => b.id)).size, 3);
  assert.ok(hits.every(({ b }) => b.name.includes("Library")));
});

test("regular matches, codes and rooms never trigger spelling suggestions", () => {
  for (const [query, rooms] of [
    ["HBB 102", ["102"]],
    ["AYR G003", ["G003"]],
    ["FSB", ["", ""]],
    ["HSS 103", ["103A", "103B"]],
    ["HSS 999", []],
    ["TRECS", [""]],
    ["hodge", [""]],
  ]) {
    assert.deepEqual(
      search(query).map((hit) => hit.room),
      rooms,
      query,
    );
    assert.deepEqual(suggest(query), [], query);
  }
});

test("only single alphabetic queries of at least five letters qualify", () => {
  for (const query of ["", "ayrs", "hodg5s", "hod-gs", "hod gs", "hodgs!"])
    assert.deepEqual(suggest(query), [], query);
});

test("legend categories combine in search and suggestions, and clearing restores all", () => {
  const categories = ["Dining", "Libraries"];
  const results = search("", categories);
  assert.deepEqual(
    new Set(results.map(({ b }) => b.category)),
    new Set(categories),
  );
  assert.deepEqual(search("HSS 103A", categories), []);
  assert.deepEqual(suggest("hodgs", categories), suggest("hodgs"));
  assert.deepEqual(suggest("hasalm", categories), []);
  assert.deepEqual(search("HSS 103A", []), search("HSS 103A"));
  assert.deepEqual(suggest("hasalm", []), suggest("hasalm"));
});

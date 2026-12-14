import assert from "node:assert/strict";
import test from "node:test";
import buildings from "../data/buildings.json" with { type: "json" };
import { findClassroom } from "../src/search.mjs";

test("matches aliases and preserves letters and leading zeros", () => {
  assert.equal(findClassroom("hss-103a").room, "103A");
  assert.equal(findClassroom("Ayres G003").room, "G003");
  assert.equal(findClassroom("Haslam102").building, "Haslam Business Building");
});

test("requires a building and an exact listed room", () => {
  for (const query of ["", "102", "HSS", "HSS 103", "Ayres 999"]) {
    assert.equal(findClassroom(query), null);
  }
});

test("every listed room resolves to its UT directory page", () => {
  assert.ok(buildings.length);
  for (const { name, source, rooms } of buildings) {
    assert.equal(new URL(source).origin, "https://classrooms.utk.edu");
    assert.ok(Object.keys(rooms).length);
    for (const [room, url] of Object.entries(rooms)) {
      assert.ok(url.startsWith(source));
      assert.deepEqual(findClassroom(name + " " + room), {
        building: name,
        room,
        url,
      });
    }
  }
});

import test from "node:test";
import assert from "node:assert/strict";
import { route } from "../src/route.mjs";
const graph = [
  [0, 0, [1, 2]],
  [0.001, 0, [3]],
  [0.001, 0.001, [3]],
  [0.002, 0, []],
  [0.003, 0, []],
];
test("route chooses connected shortest path and nearest endpoint", () => {
  assert.deepEqual(route(graph, [0], [3]).points, [
    [0, 0],
    [0.001, 0],
    [0.002, 0],
  ]);
  assert.equal(route(graph, [0], [1, 3]).meters, 90);
});
test("unavailable entrances, disconnections and one-way paths stay unavailable", () => {
  assert.equal(route(graph, [], [3]), null);
  assert.equal(route(graph, [0], [4]), null);
  assert.equal(route(graph, [3], [0]), null);
});

test("a library door cannot act as a shortcut between two sidewalks", () => {
  const door = { label: "B", stairs: true };
  const paths = [
    [0, 0, [1]],
    [1, 0, [0, 2], door],
    [2, 0, [1]],
  ];
  assert.equal(route(paths, [0], [2]), null);
  assert.equal(route(paths, [0], [1]).endEntrance, door);
  assert.equal(route(paths, [1], [2]).startEntrance, door);
});

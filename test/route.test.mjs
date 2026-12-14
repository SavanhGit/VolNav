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

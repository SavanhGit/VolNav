export function distance(a, b) {
  return Math.hypot((a[0] - b[0]) * 90100, (a[1] - b[1]) * 111200);
}
// Nodes are [longitude, latitude, neighbor indices, optional entrance details].
export function route(graph, start, targets) {
  if (!targets.length || !start.length) return null;
  const goal = new Set(targets);
  const cost = new Map(),
    prev = new Map(),
    open = new Map();
  function add(id, meters, from) {
    if (meters >= (cost.get(id) ?? Infinity)) return;
    cost.set(id, meters);
    prev.set(id, from);
    open.set(
      id,
      meters + Math.min(...targets.map((t) => distance(graph[id], graph[t]))),
    );
  }
  for (const id of start) add(id, 0, null);
  while (open.size) {
    let best = Infinity,
      node;
    for (const [id, f] of open)
      if (f < best) {
        best = f;
        node = id;
      }
    if (goal.has(node)) {
      const points = [];
      let first = node;
      for (let n = node; n !== null; n = prev.get(n)) {
        points.push(graph[n].slice(0, 2));
        first = n;
      }
      return {
        points: points.reverse(),
        meters: Math.round(cost.get(node)),
        startEntrance: graph[first][3],
        endEntrance: graph[node][3],
      };
    }
    open.delete(node);
    // Multiple approaches to a door do not imply a through path.
    if (graph[node][3] && prev.get(node) !== null) continue;
    for (const neighbor of graph[node][2])
      add(
        neighbor,
        cost.get(node) + distance(graph[node], graph[neighbor]),
        node,
      );
  }
  return null;
}

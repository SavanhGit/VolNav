import { route, distance } from "./route.mjs";
let data;
self.onmessage = async ({ data: { id, start, end, position } }) => {
  try {
    data ??= fetch("/paths.json").then((r) => r.json());
    const graph = await data;
    if (position) {
      let min = 35;
      start = [];
      graph.forEach((point, n) => {
        const d = distance(position, point);
        if (d < min) {
          min = d;
          start = [n];
        }
      });
    }
    self.postMessage({ id, result: route(graph, start, end) });
  } catch {
    data = null;
    self.postMessage({ id, error: true });
  }
};

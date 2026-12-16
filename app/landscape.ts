import type {
  ExpressionSpecification,
  FilterSpecification,
  LayerSpecification,
  LineLayerSpecification,
} from "maplibre-gl";

const source = { source: "campus", "source-layer": "campus" };

function kind(value: string): FilterSpecification {
  return ["==", "kind", value];
}

function walkWith(flag: string): FilterSpecification {
  return ["all", ["==", "kind", "walk"], ["==", flag, 1]];
}

function width(size: number, close: number): ExpressionSpecification {
  return [
    "interpolate",
    ["exponential", 2],
    ["zoom"],
    12,
    size / 16,
    16,
    size,
    20,
    close,
  ];
}

export function landscape(dark: boolean): LayerSpecification[] {
  const color = (light: string, night: string) => (dark ? night : light);
  const layers: LayerSpecification[] = [];
  const fill = (id: string, fillColor: string) => {
    layers.push({
      ...source,
      id,
      type: "fill",
      filter: kind(id),
      paint: { "fill-color": fillColor },
    });
  };

  fill("campus", color("#e9eee1", "#2b3732"));
  fill("parking", color("#e4e3df", "#394048"));
  fill("green", color("#d2dfc6", "#35493b"));
  fill("pitch", color("#bdd3ae", "#405b46"));
  fill("water", color("#aad4e5", "#234458"));

  layers.push(
    {
      ...source,
      id: "tree",
      type: "circle",
      minzoom: 15,
      filter: kind("tree"),
      paint: {
        "circle-radius": [
          "interpolate",
          ["linear"],
          ["zoom"],
          15,
          1.2,
          16,
          2.5,
          20,
          8,
        ],
        "circle-color": color("#96b58b", "#648265"),
        "circle-stroke-color": color("#73936e", "#3c5643"),
        "circle-stroke-width": [
          "interpolate",
          ["linear"],
          ["zoom"],
          15,
          0,
          17,
          0.8,
          20,
          1.5,
        ],
      },
    },
    {
      ...source,
      id: "tree-highlight",
      type: "circle",
      minzoom: 17,
      filter: kind("tree"),
      paint: {
        "circle-radius": ["interpolate", ["linear"], ["zoom"], 17, 1, 20, 4],
        "circle-color": color("#bad0aa", "#87a283"),
        "circle-translate": [-1, -1],
      },
    },
  );

  function line(
    id: string,
    filter: FilterSpecification,
    lineColor: string,
    lineWidth: ExpressionSpecification,
    dash?: number[],
  ): LineLayerSpecification {
    return {
      ...source,
      id,
      type: "line",
      filter,
      layout: { "line-cap": dash ? "butt" : "round", "line-join": "round" },
      paint: {
        "line-color": lineColor,
        "line-width": lineWidth,
        ...(dash && { "line-dasharray": dash }),
      },
    };
  }

  const roads = [
    ["minor", 4.5],
    ["street", 9],
    ["main", 15],
  ] as const;
  for (const [id, size] of roads) {
    layers.push(
      line(
        id + "-edge",
        kind(id),
        color("#cecec7", "#202429"),
        width(size + 2, size * 10),
      ),
    );
  }
  for (const [id, size] of roads) {
    layers.push(
      line(id, kind(id), color("#eeede9", "#4a5056"), width(size, size * 9)),
    );
  }

  const walk = kind("walk");
  const pathEdge = color("#ad8067", "#3c2e29");
  const pathFill = color("#f4dfc8", "#ba9278");
  const bridge = walkWith("bridge");
  const stairs = walkWith("stairs");
  const crossing = walkWith("crossing");
  layers.push(
    line("walk-edge", walk, pathEdge, width(4, 17)),
    line("walk", walk, pathFill, width(2.6, 13)),
    line(
      "walk-bridge-edge",
      bridge,
      color("#785744", "#2c2220"),
      width(5.5, 23),
    ),
    line("walk-bridge", bridge, color("#e1bc97", "#c9a284"), width(3.4, 15)),
    line(
      "walk-stairs",
      stairs,
      color("#9c6c55", "#664b3f"),
      width(2.4, 11),
      [0.2, 0.95],
    ),
    line(
      "walk-crossing-edge",
      crossing,
      color("#aaa49a", "#312e2a"),
      width(4.6, 19),
    ),
    line(
      "walk-crossing-paint",
      crossing,
      color("#fff8e9", "#ded2bd"),
      width(3.4, 15),
      [0.32, 0.5],
    ),
  );
  return layers;
}

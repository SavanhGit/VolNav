"use client";
import { useEffect, useRef, useState } from "react";
import type {
  Map as MapGL,
  StyleSpecification,
  GeoJSONSource,
  FilterSpecification,
  LayerSpecification,
} from "maplibre-gl";
import { FileSource, PMTiles } from "pmtiles";
import { LocateFixed, Minus, Plus, Layers, Compass } from "lucide-react";
import { all } from "../src/directory.mjs";
import { icons, type Place, type Walk } from "./places";
import { renderToStaticMarkup } from "react-dom/server";

const palette: Record<string, string> = {
  Academic: "#537493",
  Athletics: "#37816b",
  Dining: "#bf672e",
  Housing: "#866eaa",
  Libraries: "#b86235",
  Parking: "#5277a4",
  Campus: "#427875",
};
const featured = [
  "hodges",
  "student-union",
  "ayres-hall",
  "osm--21459078",
  "humanities",
  "haslam",
  "osm-1076102659",
  "strong",
  "osm-155024570",
  "zec",
  "osm-155024518",
  "art-and-architecture",
  "mossman",
  "osm-155024621",
  "haslam-music",
];
const centre: [number, number] = [-83.9292, 35.95445];
const empty = { type: "FeatureCollection" as const, features: [] };
const places = all as Place[];
const destinationData = {
  type: "FeatureCollection" as const,
  features: places
    .filter((b) => b.xy)
    .map((b) => {
      const priority = featured.indexOf(b.id);
      return {
        type: "Feature" as const,
        geometry: { type: "Point" as const, coordinates: b.xy! },
        properties: {
          id: b.id,
          label: b.name
            .replace(
              "Humanities and Social Sciences",
              "Humanities & Social Sciences",
            )
            .replace(
              "Thompson-Boling Arena at Food City Center",
              "Thompson-Boling Arena",
            ),
          category: b.category,
          rank: priority < 0 ? (b.id.startsWith("ut-") ? 50 : 30) : priority,
        },
      };
    }),
};

function style(dark: boolean): StyleSpecification {
  const color = (a: string, b: string) => (dark ? b : a);
  const layers: LayerSpecification[] = [
    {
      id: "paper",
      type: "background",
      paint: { "background-color": color("#f3f1eb", "#23292f") },
    },
  ];
  const base = { source: "campus", "source-layer": "campus" };
  function is(k: string): FilterSpecification {
    return ["==", "kind", k];
  }
  function fill(kind: string, c: string) {
    layers.push({
      ...base,
      id: kind,
      type: "fill",
      filter: is(kind),
      paint: { "fill-color": c },
    });
  }
  const width = (
    size: number,
  ): import("maplibre-gl").ExpressionSpecification => [
    "interpolate",
    ["exponential", 2],
    ["zoom"],
    12,
    size / 16,
    16,
    size,
    20,
    size * 16,
  ];
  function line(k: string, c: string, size: number, border = false) {
    layers.push({
      ...base,
      id: k + (border ? "-edge" : ""),
      type: "line",
      filter: is(k),
      layout: { "line-cap": "round", "line-join": "round" },
      paint: { "line-color": c, "line-width": width(size) },
    });
  }
  fill("campus", color("#e7efdb", "#27382f"));
  fill("parking", color("#e4e3df", "#394048"));
  fill("green", color("#c8e3c0", "#314c39"));
  fill("pitch", color("#acd6ae", "#365c44"));
  fill("water", color("#a6d6ec", "#203f58"));
  layers.push({
    ...base,
    id: "tree",
    type: "circle",
    filter: is("tree"),
    paint: {
      "circle-radius": width(3),
      "circle-color": color("#b2d5aa", "#41624c"),
    },
  });
  const roads = ["minor", "street", "main"],
    sizes = [4.5, 9, 15];
  roads.forEach((k, i) =>
    line(k, color("#d3d3cb", "#181c20"), sizes[i] + 2, true),
  );
  roads.forEach((k, i) => line(k, color("#fffefa", "#4b535b"), sizes[i]));
  line("walk", color("#d5d4c4", "#1f2a2b"), 3.8, true);
  line("walk", color("#fffdf5", "#607067"), 2.5);
  layers.push({
    ...base,
    id: "shadows",
    type: "fill",
    filter: is("building"),
    paint: {
      "fill-color": color("#bcb7ac", "#181c20"),
      "fill-translate": [1, 2],
    },
  });
  fill("building", color("#dad5cc", "#52585b"));
  layers.push(
    {
      ...base,
      id: "edge",
      type: "line",
      filter: is("building"),
      paint: { "line-color": color("#c0baaf", "#6d7274"), "line-width": 0.85 },
    },
    {
      ...base,
      id: "highlight",
      type: "fill",
      filter: ["==", "osm", 0],
      paint: { "fill-color": "#ff922c", "fill-outline-color": "#b1530c" },
    },
    {
      ...base,
      id: "streetNames",
      type: "symbol",
      filter: ["in", "kind", "street", "main", "minor"],
      layout: {
        "symbol-placement": "line",
        "text-field": ["get", "label"],
        "text-font": ["Arial"],
        "text-size": 12,
        "symbol-spacing": 340,
        "text-letter-spacing": 0.03,
      },
      paint: {
        "text-color": color("#73766f", "#ced4da"),
        "text-halo-color": color("#ffffff", "#363c43"),
        "text-halo-width": 1.6,
      },
    },
    {
      id: "route-border",
      source: "route",
      type: "line",
      layout: { "line-cap": "round", "line-join": "round" },
      paint: { "line-color": "#fff", "line-width": 10 },
    },
    {
      id: "route-line",
      source: "route",
      type: "line",
      layout: { "line-cap": "round", "line-join": "round" },
      paint: { "line-color": "#f57813", "line-width": 6 },
    },
    {
      id: "ends",
      type: "circle",
      source: "ends",
      paint: {
        "circle-color": "#fff",
        "circle-stroke-color": "#e16f0b",
        "circle-stroke-width": 4,
        "circle-radius": 5,
      },
    },
    {
      id: "selected",
      source: "selected",
      type: "circle",
      paint: {
        "circle-color": "#ff8200",
        "circle-stroke-color": "white",
        "circle-stroke-width": 3,
        "circle-radius": 18,
      },
    },
    {
      id: "labels",
      type: "symbol",
      source: "places",
      layout: {
        "icon-image": ["get", "category"],
        "icon-size": 0.88,
        "icon-padding": 8,
        "symbol-sort-key": ["get", "rank"],
        "text-anchor": "top",
        "text-offset": [0, 1.28],
        "text-field": ["get", "label"],
        "text-font": ["Arial Bold"],
        "text-size": [
          "interpolate",
          ["linear"],
          ["zoom"],
          13,
          11,
          16,
          13,
          18,
          15,
        ],
        "text-padding": 9,
        "text-max-width": 10,
        "text-line-height": 1.12,
      },
      paint: {
        "text-color": color("#31414b", "#f8fafc"),
        "text-halo-color": color("#fffefa", "#202931"),
        "text-halo-width": 2,
      },
    },
    {
      id: "position",
      type: "circle",
      source: "position",
      paint: {
        "circle-color": "#2678ec",
        "circle-radius": 8,
        "circle-stroke-color": "white",
        "circle-stroke-width": 3,
      },
    },
  );
  return {
    version: 8,
    sources: {
      campus: {
        type: "vector",
        tiles: ["volnav://tiles/{z}/{x}/{y}"],
        minzoom: 12,
        maxzoom: 16,
      },
      places: { type: "geojson", data: destinationData },
      selected: { type: "geojson", data: empty },
      ends: { type: "geojson", data: empty },
      route: { type: "geojson", data: empty },
      position: { type: "geojson", data: empty },
    },
    layers,
  };
}
async function loadIcon(category: string) {
  const Icon = icons[category];
  const glyph = renderToStaticMarkup(
    <Icon
      x="7"
      y="7"
      width="18"
      height="18"
      strokeWidth={2.25}
      color="white"
    />,
  );
  const svg =
    '<svg xmlns="http://www.w3.org/2000/svg" width="64" height="64" viewBox="0 0 32 32"><circle cx="16" cy="16" r="15" fill="' +
    palette[category] +
    '" stroke="white" stroke-width="2"/>' +
    glyph +
    "</svg>";
  const img = new Image(64, 64);
  img.src = "data:image/svg+xml;charset=utf-8," + encodeURIComponent(svg);
  await img.decode();
  return img;
}
type Props = {
  selected?: Place;
  category: string;
  walk?: Walk;
  dark: boolean;
  position?: [number, number];
  choose: (p?: Place) => void;
  locate: () => void;
  settings: () => void;
};
export default function CampusMap({
  selected,
  category,
  walk,
  dark,
  position,
  choose,
  locate,
  settings,
}: Props) {
  const container = useRef<HTMLDivElement>(null);
  const [map, setMap] = useState<MapGL>();
  const [error, setError] = useState(false);
  const select = useRef(choose);
  select.current = choose;
  const view = useRef<{ center: [number, number]; zoom: number } | null>(null);
  useEffect(() => {
    let instance: MapGL | undefined,
      disposed = false;
    async function mount() {
      const [gl, blob, images] = await Promise.all([
        import("maplibre-gl"),
        fetch("/campus.pmtiles").then((r) => {
          if (!r.ok) throw Error();
          return r.blob();
        }),
        Promise.all(Object.keys(palette).map(loadIcon)),
      ]);
      if (disposed || !container.current) return;
      const tiles = new PMTiles(
        new FileSource(new File([blob], "campus.pmtiles")),
      );
      gl.addProtocol("volnav", async ({ url }, controller) => {
        const [z, x, y] = url.split("/").slice(-3).map(Number);
        const tile = await tiles.getZxy(z, x, y, controller.signal);
        return { data: tile?.data ?? new ArrayBuffer(0) };
      });
      const m = (instance = new gl.Map({
        container: container.current,
        style: style(dark),
        ...(view.current ?? {
          center: centre,
          zoom: innerWidth < 600 ? 15.5 : 16,
        }),
        minZoom: 13,
        maxZoom: 19,
        maxBounds: [
          [-83.968, 35.931],
          [-83.91, 35.971],
        ],
        attributionControl: false,
        dragRotate: false,
        touchPitch: false,
      }));
      m.touchZoomRotate.disableRotation();
      m.on("styleimagemissing", ({ id }) => {
        const img = images[Object.keys(palette).indexOf(id)];
        if (img && !m.hasImage(id)) m.addImage(id, img, { pixelRatio: 2 });
      });
      m.once("idle", () => {
        if (!disposed) m.getContainer().dataset.ready = "true";
      });
      m.on("load", () => {
        if (!disposed) setMap(m);
      });
      m.on("click", (e) => {
        if (!m.getLayer("labels")) return;
        const f = m.queryRenderedFeatures(e.point, {
          layers: ["labels", "building", "highlight"],
        })[0];
        select.current(
          places.find(
            (b) =>
              f &&
              (b.id === f.properties.id ||
                (b.osm === f.properties.osm && b.osm != null)),
          ),
        );
      });
      m.on("mousemove", (e) => {
        if (!m.getLayer("labels")) return;
        m.getCanvas().style.cursor = m.queryRenderedFeatures(e.point, {
          layers: ["labels"],
        }).length
          ? "pointer"
          : "";
      });
      m.addControl(
        new gl.ScaleControl({ maxWidth: 84, unit: "imperial" }),
        "bottom-left",
      );
    }
    mount().catch(() => {
      if (!disposed) setError(true);
    });
    return () => {
      disposed = true;
      if (instance) {
        view.current = {
          center: instance.getCenter().toArray(),
          zoom: instance.getZoom(),
        };
        instance.remove();
      }
      setMap(undefined);
    };
  }, [dark]);
  useEffect(() => {
    if (!map || !map.getLayer("labels")) return;
    map.setFilter(
      "labels",
      category === "All" ? null : ["==", "category", category],
    );
    (map.getSource("selected") as GeoJSONSource).setData(
      selected?.xy && !walk
        ? { type: "Point", coordinates: selected.xy }
        : empty,
    );
    map.setFilter("highlight", ["==", "osm", selected?.osm ?? 0]);
    const route = map.getSource("route") as GeoJSONSource;
    const points = walk?.points;
    (map.getSource("ends") as GeoJSONSource).setData(
      points?.length
        ? {
            type: "MultiPoint",
            coordinates: [points[0], points[points.length - 1]],
          }
        : empty,
    );
    route.setData(
      points && points.length > 1
        ? { type: "LineString", coordinates: points }
        : empty,
    );
    const mobile = innerWidth < 700;
    const padding = mobile
      ? {
          top: 80,
          bottom: Math.min(380, innerHeight * 0.42 + 15),
          left: 25,
          right: 25,
        }
      : {
          left: Math.min(460, innerWidth * 0.54),
          right: 92,
          top: 100,
          bottom: 70,
        };
    map.getContainer().dataset.route = "pending";
    if (points?.length) {
      map.once("idle", () => {
        map.getContainer().dataset.route = "ready";
      });
      const x = points.map((p) => p[0]),
        y = points.map((p) => p[1]);
      map.fitBounds(
        [
          [Math.min(...x), Math.min(...y)],
          [Math.max(...x), Math.max(...y)],
        ],
        { padding, maxZoom: 17, duration: 520 },
      );
    } else if (selected?.xy)
      map.easeTo({
        center: selected.xy,
        zoom: 17.25,
        offset: mobile ? [0, -110] : [165, 0],
        duration: 480,
      });
  }, [selected, map, walk, category]);
  useEffect(() => {
    if (!map || !position) return;
    (map.getSource("position") as GeoJSONSource).setData({
      type: "Point",
      coordinates: position,
    });
    if (!selected) map.easeTo({ center: position, zoom: 17 });
  }, [map, position, selected]);
  return (
    <>
      <div className="canvas" ref={container} />
      {error && (
        <div className="issue">
          Map unavailable. You can still search the directory.
        </div>
      )}
      <div className={"tools " + (selected ? "move" : "")}>
        <button title="Map settings" onClick={settings}>
          <Layers />
        </button>
        <button
          title="Show entire campus"
          onClick={() => {
            select.current();
            map?.easeTo({
              center: [-83.933, 35.953],
              zoom: 14.6,
              bearing: 0,
              pitch: 0,
            });
          }}
        >
          <Compass />
        </button>
        <div>
          <button title="Zoom in" onClick={() => map?.zoomIn()}>
            <Plus />
          </button>
          <button title="Zoom out" onClick={() => map?.zoomOut()}>
            <Minus />
          </button>
        </div>
        <button title="My location" onClick={locate}>
          <LocateFixed />
        </button>
      </div>
    </>
  );
}

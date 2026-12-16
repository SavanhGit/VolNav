"use client";
import { useEffect, useRef, useState } from "react";
import { Marker } from "maplibre-gl";
import type {
  Map as MapGL,
  StyleSpecification,
  GeoJSONSource,
  FilterSpecification,
  LayerSpecification,
} from "maplibre-gl";
import { FileSource, PMTiles } from "pmtiles";
import { LocateFixed, Minus, Plus, Compass } from "lucide-react";
import { architecture, loadArchitecture } from "./architecture";
import { landscape } from "./landscape";
import campusPlaces from "../data/places.json";
import { all } from "../src/directory.mjs";
import { icons, palette, stairNote, type Place, type Walk } from "./places";
import { renderToStaticMarkup } from "react-dom/server";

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
const campusFootprintIds = [
  ...new Set(campusPlaces.flatMap(({ osm }) => (osm == null ? [] : [osm]))),
];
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
  layers.push(...landscape(dark));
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
      id: "buildings-3d",
      type: "fill-extrusion",
      filter: [
        "all",
        ["==", ["get", "kind"], "building"],
        ["in", ["get", "osm"], ["literal", campusFootprintIds]],
      ],
      paint: {
        "fill-extrusion-height": ["get", "height"],
        "fill-extrusion-color": color("#e5ded2", "#657076"),
        "fill-extrusion-opacity": 0.98,
        "fill-extrusion-opacity-transition": { duration: 0, delay: 0 },
        "fill-extrusion-vertical-gradient": true,
      },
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
    light: { anchor: "viewport", position: [1.35, 210, 40], intensity: 0.42 },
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
  panelKey: string;
  selected?: Place;
  entrance: string;
  chooseEntrance?: (label: string) => void;
  categories: string[];
  walk?: Walk;
  dark: boolean;
  position?: [number, number];
  choose: (p?: Place) => void;
  locate: () => void;
};
export default function CampusMap({
  panelKey,
  selected,
  entrance,
  chooseEntrance,
  categories,
  walk,
  dark,
  position,
  choose,
  locate,
}: Props) {
  const container = useRef<HTMLDivElement>(null);
  const doorMarkers = useRef<Marker[]>([]);
  const [map, setMap] = useState<MapGL>();
  const [threeD, setThreeD] = useState(true);
  const modelView = useRef<{ enabled: boolean; selected?: number }>({
    enabled: true,
  });
  modelView.current.enabled = threeD;
  modelView.current.selected = selected?.osm;
  const pitch = threeD ? (walk ? 22 : selected ? 33 : 47) : 0;
  const [error, setError] = useState(false);
  const select = useRef(choose);
  select.current = choose;
  const view = useRef<{ center: [number, number]; zoom: number } | null>(null);
  useEffect(() => {
    let instance: MapGL | undefined,
      disposed = false;
    const abort = new AbortController();
    async function mount() {
      const models = loadArchitecture(abort.signal).catch(() => undefined);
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
        pitch: modelView.current.enabled ? 47 : 0,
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
        if (disposed) return;
        setMap(m);
        const canvas = m.getContainer();
        canvas.dataset.models = "basic";
        void models.then((model) => {
          if (disposed || !model) return;
          try {
            m.addLayer(
              architecture(model, modelView.current, dark),
              "streetNames",
            );
          } catch {
            // A rejected shader must leave the regular footprint map usable.
            if (m.getLayer("architecture")) m.removeLayer("architecture");
            return;
          }
          m.setPaintProperty("buildings-3d", "fill-extrusion-opacity", 0);
          m.once("idle", () => {
            if (!disposed) canvas.dataset.models = "illustrated";
          });
        });
      });
      m.on("click", (e) => {
        if (!m.getLayer("labels")) return;
        const f = m.queryRenderedFeatures(e.point, {
          layers: ["labels", "building", "highlight", "buildings-3d"],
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
      abort.abort();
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
    if (!map || !selected?.entrances || !chooseEntrance) return;
    const doors = selected.entrances;
    const markers = doors.map((door) => {
      const button = document.createElement("button");
      button.className = "door-marker";
      button.textContent = door.label;
      button.title = [
        `Entrance ${door.label}`,
        door.side,
        stairNote(door).toLowerCase(),
      ]
        .filter(Boolean)
        .join(", ");
      button.setAttribute("aria-label", button.title);
      button.onclick = (event) => {
        event.stopPropagation();
        chooseEntrance(door.label);
      };
      // Separate controls for stacked doors without changing their coordinates.
      const stack = doors.filter(
        (other) => other.xy[0] === door.xy[0] && other.xy[1] === door.xy[1],
      );
      const offset = (stack.indexOf(door) - (stack.length - 1) / 2) * 43;
      return new Marker({ element: button, offset: [offset, 0] })
        .setLngLat(door.xy)
        .addTo(map);
    });
    doorMarkers.current = markers;
    const update = () => {
      for (const marker of markers)
        marker.getElement().hidden = map.getZoom() < 16;
    };
    update();
    map.on("zoom", update);
    return () => {
      map.off("zoom", update);
      for (const marker of markers) marker.remove();
      doorMarkers.current = [];
    };
  }, [map, selected, chooseEntrance]);
  useEffect(() => {
    for (const marker of doorMarkers.current) {
      const button = marker.getElement();
      button.setAttribute(
        "aria-pressed",
        String(entrance === button.textContent),
      );
    }
  }, [map, selected, entrance, chooseEntrance]);
  useEffect(() => {
    if (!map || !map.getLayer("labels")) return;
    const categoryFilter: FilterSpecification = [
      "in",
      ["get", "category"],
      ["literal", categories],
    ];
    map.setFilter(
      "labels",
      categories.length
        ? selected
          ? ["any", categoryFilter, ["==", ["get", "id"], selected.id]]
          : categoryFilter
        : null,
    );
    // A short code fits between the entrance controls on a selected building.
    map.setLayoutProperty(
      "labels",
      "text-field",
      selected?.entrances && selected.codes[0]
        ? [
            "case",
            ["==", ["get", "id"], selected.id],
            selected.codes[0],
            ["get", "label"],
          ]
        : ["get", "label"],
    );
    map.setLayoutProperty(
      "buildings-3d",
      "visibility",
      threeD ? "visible" : "none",
    );
    map.setPaintProperty("buildings-3d", "fill-extrusion-color", [
      "case",
      ["==", ["get", "osm"], selected?.osm ?? 0],
      "#ff922c",
      dark ? "#657076" : "#e5ded2",
    ]);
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
  }, [selected, map, walk, categories, threeD, dark]);
  useEffect(() => {
    if (!map) return;
    if (!selected?.xy) {
      if (map.getPitch() !== pitch) map.easeTo({ pitch, duration: 350 });
      return;
    }
    const canvas = map.getContainer();
    const sheet = canvas.parentElement?.querySelector<HTMLElement>(".sheet");
    if (!sheet) return;
    const points =
      walk?.points ??
      selected.bounds ??
      selected.entrances?.map((door) => door.xy);
    const center = selected.xy;
    const ready = () => {
      if (walk) canvas.dataset.route = "ready";
      else canvas.dataset.focused = selected.id;
    };
    const frame = (animate: boolean) => {
      const mobile = canvas.clientWidth < 700;
      const { width, height } = sheet.getBoundingClientRect();
      const visible = canvas.clientHeight - (mobile ? height : 0);
      // Keep the current viewpoint while the expanded sheet covers most of the map.
      if (visible < 155) return;
      const margin = walk ? 27 : selected.entrances ? 42 : 29;
      const padding = mobile
        ? {
            top: Math.min(112, visible * 0.53),
            bottom: height + margin,
            left: margin,
            right: margin,
          }
        : { left: width + 56, right: 90, top: 100, bottom: 65 };
      const duration =
        animate && !matchMedia("(prefers-reduced-motion: reduce)").matches
          ? 400
          : 0;
      if (points?.length) {
        const x = points.map((p) => p[0]),
          y = points.map((p) => p[1]);
        if (walk) canvas.dataset.route = "pending";
        map.off("idle", ready);
        map.once("idle", ready);
        map.fitBounds(
          [
            [Math.min(...x), Math.min(...y)],
            [Math.max(...x), Math.max(...y)],
          ],
          {
            padding,
            maxZoom: walk ? 17 : selected.entrances ? 17.55 : 17.85,
            pitch,
            duration,
            linear: true,
          },
        );
      } else {
        map.easeTo({
          center,
          zoom: 17.25,
          pitch,
          offset: [
            (padding.left - padding.right) / 2,
            (padding.top - padding.bottom) / 2,
          ],
          duration,
        });
      }
    };
    frame(true);
    // Coalesce snap animation frames and visual viewport changes into one refit.
    let timer: number | undefined;
    const size = () =>
      [
        canvas.clientWidth,
        canvas.clientHeight,
        sheet.offsetWidth,
        sheet.offsetHeight,
      ].join(",");
    let last = size();
    const observer = new ResizeObserver(() => {
      const current = size();
      if (last === current) return;
      last = current;
      if (walk) canvas.dataset.route = "pending";
      window.clearTimeout(timer);
      timer = window.setTimeout(() => frame(false), 60);
    });
    observer.observe(sheet);
    observer.observe(canvas);
    return () => {
      observer.disconnect();
      window.clearTimeout(timer);
      map.off("idle", ready);
      delete canvas.dataset.route;
      delete canvas.dataset.focused;
    };
  }, [map, selected, walk, panelKey, pitch]);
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
      <div
        className="canvas"
        data-view={threeD ? "3d" : "2d"}
        ref={container}
      />
      {error && (
        <div className="issue">
          Map unavailable. You can still search the directory.
        </div>
      )}
      <div className={"tools " + (selected ? "move" : "")}>
        <button
          className="dimension"
          title={threeD ? "Switch to 2D" : "Switch to 3D"}
          aria-label={threeD ? "Switch to 2D" : "Switch to 3D"}
          onClick={() => setThreeD(!threeD)}
        >
          {threeD ? "2D" : "3D"}
        </button>
        <button
          title="Show entire campus"
          onClick={() => {
            select.current();
            map?.easeTo({
              center: [-83.933, 35.953],
              zoom: 14.6,
              bearing: 0,
              pitch: threeD ? 47 : 0,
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

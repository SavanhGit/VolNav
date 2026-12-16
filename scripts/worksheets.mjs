// From the project root, after preparing the OSM inputs in DEVELOPMENT.md:
// node scripts/worksheets.mjs /tmp/raw.json /tmp/areas.json
import { readFileSync } from "node:fs";
import sharp from "sharp";

const read = (file) => JSON.parse(readFileSync(file, "utf8"));
const [coords, , ways] = read(process.argv[2]);
const relations = read(process.argv[3]).features;
const graph = read("public/paths.json");
const places = read("data/places.json");
const buildings = read("data/buildings.json");

// Hand-placed labels use SVG coordinates. The map is north up.
// Door offsets point into the building so the approaches remain visible.
const sheets = [
  {
    id: "haslam",
    code: "HBB",
    scale: 7.5,
    origin: [565, 650],
    doors: [
      ["A", -32, -57],
      ["B", 61, -27],
      ["C", 25, 56],
      ["D", -25, -58],
    ],
    labels: [
      [566, 580, "Haslam", 36],
      [566, 623, "Business", 36],
      [566, 666, "Building", 36],
      [566, 705, "HBB", 21, 0, "#855231"],
      [325, 249, "Stokely Management Center", 18, 20.5, "#53564e"],
      [156, 852, "Volunteer Boulevard", 19, 65, "#434943"],
    ],
  },
  {
    id: "humanities",
    code: "HSS",
    scale: 6.5,
    origin: [397, 685],
    doors: [
      ["A", 40, 40],
      ["B", -42, 37],
      ["C", -28, 24],
      ["D", -38, -40],
      ["E", 32, -27],
      ["F", 12, -54],
      ["G", 52, -2],
    ],
    labels: [
      [407, 668, "Humanities and", 32, 49],
      [376, 694, "Social Sciences", 32, 49],
      [347, 719, "HSS", 21, 49, "#855231"],
      [431, 385, "McClung", 18, 0, "#53564e"],
      [431, 408, "Tower", 18, 0, "#53564e"],
      [898, 336, "Volunteer Boulevard", 19, 50, "#434943"],
    ],
  },
];

const ink = "#18332e",
  orange = "#c84b09",
  teal = "#1a7771";
const highlight = "#f9dec0",
  outline = "#ae7750";
const roadWidths = {
  tertiary: 8.4,
  service: 3.6,
  residential: 6.6,
  unclassified: 6.6,
};

function draw({ id, code, scale, origin, doors, labels }) {
  const { osm, xy, entrances } = places.find((place) => place.id === id);
  const { name } = buildings.find((building) => building.id === id);
  const project = ([lon, lat]) => [
    +(origin[0] + (lon - xy[0]) * 90100 * scale).toFixed(1),
    +(origin[1] + (xy[1] - lat) * 111200 * scale).toFixed(1),
  ];
  const visible = (pts) =>
    pts.some(([x]) => x >= -40) &&
    pts.some(([x]) => x <= 1040) &&
    pts.some(([, y]) => y >= 112) &&
    pts.some(([, y]) => y <= 1142);
  let svg = `<svg width="1000" height="1370" xmlns="http://www.w3.org/2000/svg" font-family="DejaVu Sans">
    <defs><clipPath id="area"><rect y="152" width="1000" height="950"/></clipPath></defs>
    <rect width="100%" height="100%" fill="white"/>`;
  function text(
    x,
    y,
    str,
    size,
    angle = 0,
    fill = ink,
    anchor = "middle",
    weight = 700,
  ) {
    svg += `<text x="${x}" y="${y}" transform="rotate(${angle} ${x} ${y})" text-anchor="${anchor}" font-weight="${weight}" font-size="${size}" fill="${fill}">${str}</text>`;
  }
  function line(pts, stroke, width, fill = "none") {
    svg += `<path d="M${pts.join(" L")}" fill="${fill}" stroke="${stroke}" stroke-linejoin="round" stroke-linecap="round" stroke-width="${width}"/>`;
  }
  function dot(x, y, r, fill) {
    svg += `<circle cx="${x}" cy="${y}" r="${r}" fill="${fill}" stroke="white" stroke-width="3"/>`;
  }
  text(36, 48, "VOLNAV   /   UT KNOXVILLE", 21, 0, orange, "start");
  text(34, 114, name, name.length > 25 ? 36 : 43, 0, ink, "start");
  text(959, 105, "Entrance review", 26, 0, ink, "end", 500);
  svg +=
    '<g clip-path="url(#area)"><rect y="152" width="1000" height="950" fill="#eef1e6"/>';

  const roads = [];
  for (const [i, nodes, tags, complete] of ways) {
    if (!complete || (!tags.building && !roadWidths[tags.highway])) continue;
    const pts = nodes.map((n) => project(coords[n]));
    if (!visible(pts)) continue;
    if (tags.building && i !== osm && !(Number(tags.layer) < 0))
      line(pts, "#c4beb2", 2, "#dedbd2");
    if (roadWidths[tags.highway])
      roads.push([pts, roadWidths[tags.highway] * scale]);
  }
  const nodes = ways.find(([i]) => i === osm)?.[1];
  if (osm < 0) {
    const relation = relations.find((f) => -f.properties.osm_id === osm);
    for (const [outer] of relation.geometry.coordinates)
      line(outer.map(project), outline, 2, highlight);
  } else {
    line(
      nodes.map((n) => project(coords[n])),
      outline,
      2,
      highlight,
    );
  }
  for (const [pts, width] of roads) line(pts, "#d4d3ca", width);

  const edges = [];
  graph.forEach((node, i) => {
    for (const j of node[2]) {
      if (i > j && graph[j][2].includes(i)) continue;
      const edge = [project(node), project(graph[j])];
      if (visible(edge)) edges.push(edge);
    }
  });
  for (const edge of edges) line(edge, "white", 10);
  for (const edge of edges) line(edge, teal, 4);
  for (const label of labels) text(...label);
  if (entrances.length !== doors.length)
    throw Error("Check entrance labels for " + code);
  for (const [letter, dx, dy] of doors) {
    const door = entrances.find((e) => e.label === letter);
    if (!door) throw Error("Missing door " + code + " " + letter);
    const [x, y] = project(door.xy);
    line(
      [
        [x, y],
        [x + dx, y + dy],
      ],
      orange,
      4,
    );
    dot(x, y, 10, orange);
    dot(x + dx, y + dy, 23, orange);
    text(x + dx, y + dy + 8, letter, 23, 0, "white");
  }

  dot(63, 217, 42, "white");
  text(63, 210, "N", 18);
  line(
    [
      [63, 216],
      [51, 240],
      [63, 235],
      [75, 240],
      [63, 216],
    ],
    ink,
    1,
    ink,
  );
  const bar = 20 * scale;
  svg += `<rect x="23" y="1029" width="${bar + 40}" height="53" rx="12" fill="white"/>`;
  line(
    [
      [43, 1055],
      [43, 1063],
      [43 + bar, 1063],
      [43 + bar, 1055],
    ],
    ink,
    3,
  );
  text(43 + bar / 2, 1054, "20 m", 16);
  svg += "</g>";

  dot(48, 1146, 11, orange);
  text(72, 1154, "Reported entrance", 22, 0, ink, "start");
  line(
    [
      [472, 1146],
      [515, 1146],
    ],
    teal,
    5,
  );
  text(531, 1154, "Mapped walking path", 22, 0, ink, "start");
  text(
    36,
    1216,
    code === "HSS"
      ? "F is on the bridge. G is on the sidewalk directly below."
      : "Stairs descend to A. B faces Volunteer Boulevard.",
    24,
    0,
    ink,
    "start",
    500,
  );
  text(
    36,
    1255,
    code === "HSS"
      ? "Check each level, any steps and access hours on site."
      : "C faces Stokely. D faces the circular plaza.",
    24,
    0,
    ink,
    "start",
    500,
  );
  text(
    36,
    1326,
    "Map data © OpenStreetMap contributors  ·  ODbL 1.0  ·  openstreetmap.org/copyright",
    18,
    0,
    "#53615a",
    "start",
    500,
  );
  return sharp(Buffer.from(svg + "</svg>"), { density: 144 })
    .png({ palette: true, colours: 256 })
    .toFile(`docs/${code === "HSS" ? "hss" : id}-review.png`);
}
for (const sheet of sheets) await draw(sheet);

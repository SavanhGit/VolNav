import buildings from "../data/buildings.json" with { type: "json" };
import places from "../data/places.json" with { type: "json" };
import codes from "../data/codes.json" with { type: "json" };
const clean = (s) => s.toLowerCase().replace(/[^a-z0-9]/g, "");
const inventory =
  "https://www.arcgis.com/home/item.html?id=1f23b03944734e97a0e202a19d6382a3";
function category(kind) {
  if (["Residence Halls", "Apartment Building", "Greek Life"].includes(kind))
    return "Housing";
  if (
    [
      "Fine Arts",
      "Engineering",
      "Classroom",
      "Science",
      "Research Lab",
      "Academic and Administrative",
    ].includes(kind)
  )
    return "Academic";
  if (["Athletics", "Physical Education", "Recreation Center"].includes(kind))
    return "Athletics";
  return (
    { Dining: "Dining", Library: "Libraries", "Parking Garage": "Parking" }[
      kind
    ] ?? "Campus"
  );
}
const catalogue = new Map(
  places.map((p) => [
    p.id,
    { ...buildings.find((b) => b.id === p.id), ...p, codes: [] },
  ]),
);
for (const r of codes) {
  const b = catalogue.get(r.id) ?? {
    id: r.id,
    name: r.name,
    category: category(r.kind),
    rooms: {},
    entries: [],
    codes: [],
    aliases: [],
    source: inventory,
  };
  b.codes.push(r.code);
  b.aliases = [...new Set([...b.aliases, r.name, r.short].filter(Boolean))];
  if (r.address && !b.address) b.address = r.address;
  if (r.xy && !b.xy) b.xy = r.xy;
  catalogue.set(r.id, b);
}
export const all = [...catalogue.values()];
const index = all.map((b) => ({
  b,
  names: [
    ...new Set(
      [
        b.name,
        ...b.aliases,
        ...b.codes,
        ...(b.id.startsWith("ut-") || b.id.startsWith("osm-") ? [] : [b.id]),
      ]
        .map(clean)
        .filter(Boolean),
    ),
  ],
}));
export function search(query, category = "All") {
  const q = clean(query),
    hits = [];
  for (const { b, names } of index) {
    if (category !== "All" && category !== b.category) continue;
    let score = Infinity;
    for (const name of names) {
      if (q === name) score = 1;
      else if (name.startsWith(q)) score = Math.min(score, 2);
      else if (name.includes(q)) score = Math.min(score, 3);
    }
    const prefix = names
      .filter((n) => q.startsWith(n) && q.length > n.length)
      .sort((a, b) => b.length - a.length)[0];
    const suffix = prefix ? q.slice(prefix.length) : /^\d/.test(q) ? q : "";
    if (suffix)
      for (const room of Object.keys(b.rooms)) {
        if (clean(room).startsWith(suffix))
          hits.push({ b, room, score: clean(room) === suffix ? 0 : 2 });
      }
    if (score !== Infinity) hits.push({ b, score, room: "" });
  }
  const exact = hits.filter((h) => h.b.codes.some((code) => clean(code) === q));
  return (exact.length ? exact : hits).sort(
    (a, b) => a.score - b.score || a.b.name.localeCompare(b.b.name),
  );
}

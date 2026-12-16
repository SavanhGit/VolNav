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
  words: [
    ...new Set(
      [b.name, ...b.aliases]
        .join(" ")
        .toLowerCase()
        .match(/[a-z]+/g),
    ),
  ],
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
function includesCategory(filter, category) {
  return Array.isArray(filter)
    ? !filter.length || filter.includes(category)
    : filter === "All" || filter === category;
}
export function search(query, category = "All") {
  const q = clean(query),
    hits = [];
  for (const { b, names } of index) {
    if (!includesCategory(category, b.category)) continue;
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

function oneEditAway(a, b) {
  if (Math.abs(a.length - b.length) > 1) return false;
  let i = 0;
  while (i < a.length && a[i] === b[i]) i++;
  // After the first mismatch, the rest must agree exactly.
  if (a.length > b.length) return a.slice(i + 1) === b.slice(i);
  if (a.length < b.length) return a.slice(i) === b.slice(i + 1);
  if (i === a.length) return false;
  return (
    a.slice(i + 1) === b.slice(i + 1) ||
    (a[i] === b[i + 1] &&
      a[i + 1] === b[i] &&
      a.slice(i + 2) === b.slice(i + 2))
  );
}

export function suggest(query, category = "All") {
  const q = query.trim().toLowerCase();
  if (!/^[a-z]{5,}$/.test(q) || search(q, category).length) return [];
  return index
    .filter(
      ({ b, words }) =>
        includesCategory(category, b.category) &&
        words.some((word) => oneEditAway(q, word)),
    )
    .sort((a, b) => a.b.name.localeCompare(b.b.name))
    .slice(0, 3)
    .map(({ b }) => ({ b, room: "" }));
}

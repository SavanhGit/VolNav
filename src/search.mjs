import buildings from '../data/buildings.json' with { type: 'json' };

function normalize(text) {
  return text.toLowerCase().replace(/[\s-]+/g, '');
}

export function findClassroom(query) {
  const key = normalize(query);
  for (const building of buildings) {
    for (const label of [building.name, ...building.aliases]) {
      const prefix = normalize(label);
      if (!key.startsWith(prefix)) continue;
      const room = key.slice(prefix.length).toUpperCase();
      if (Object.hasOwn(building.rooms, room)) {
        return { building: building.name, room, url: building.rooms[room] };
      }
    }
  }
  return null;
}

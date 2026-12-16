"""Join contributor-traced entrances to explicit OSM pedestrian segments."""
import json
from pathlib import Path

from shapely.geometry import LineString


def connect_entrances(footprints, links, points, coords, adj, ok, add):
    reviews = json.loads(Path(__file__).with_name("entrances.json").read_text())
    by_building = {}
    # OSM IDs are positive. Keep the new vertices local to this graph build.
    next_id = -1

    def vertex(xy):
        nonlocal next_id
        node = next_id
        next_id -= 1
        coords[node] = xy
        return node

    def join(path):
        if "node" in path:
            node = path["node"]
            neighbor = path["neighbor"]
            if neighbor not in adj.get(node, ()) or node not in adj.get(neighbor, ()):
                raise ValueError(f"Recheck marked junction {node}–{neighbor}")
            return node

        a, b = path["edge"]
        fraction = path["fraction"]
        if not (0 < fraction < 1 and b in adj.get(a, ()) and a in adj.get(b, ())):
            raise ValueError(f"Recheck marked sidewalk segment {a}–{b}")
        node = vertex([round(x + fraction * (y - x), 9)
                       for x, y in zip(coords[a], coords[b])])
        adj[a].remove(b)
        adj[b].remove(a)
        for end in (a, b):
            adj[end].add(node)
            adj[node].add(end)
        return node

    for slug, review in reviews.items():
        shape, outline, _ = footprints[links[slug]]
        doors = by_building[slug] = {}
        # Allow for sub-millimetre rounding at the footprint boundary.
        interior = shape.buffer(-1e-9)
        for door in review["doors"]:
            if "wall" in door:
                # A traced doorway can lie between two existing outline nodes.
                a, b = door["wall"]
                fraction = door["fraction"]
                if not (0 < fraction < 1 and a in coords and b in coords):
                    raise ValueError(f"Recheck {slug} wall {a}–{b}")
                ends = [coords[a], coords[b]]
                if not outline:
                    # The GDAL multipolygon extract stores six decimal places
                    # and omits the underlying OSM way and vertex IDs.
                    ends = [[round(value, 6) for value in pt] for pt in ends]
                if not shape.boundary.covers(LineString(ends)):
                    raise ValueError(f"Wall no longer on {slug} boundary: {a}–{b}")
                n = vertex([round(x + fraction * (y - x), 9)
                            for x, y in zip(*ends)])
            else:
                n = door["osm"]
                tags = points.get(n, {})
                if (n not in outline or tags.get("entrance") not in ("main", "yes")
                        or not ok(tags) or n in adj or n in doors):
                    raise ValueError(f"Recheck entrance {n} for {slug}")
            doors[n] = {key: door[key] for key in ("label", "side", "stairs")}
            if "stairsOnArrival" in door:
                if not door["stairs"] or door["stairsOnArrival"] not in ("up", "down"):
                    raise ValueError(f"Recheck stair direction at {slug} {door['label']}")
                doors[n]["stairsOnArrival"] = door["stairsOnArrival"]
            for path in door["paths"]:
                nodes = [n, *(vertex(xy) for xy in path["via"]), join(path)]
                xy = [coords[node] for node in nodes]
                if LineString(xy).intersects(interior):
                    raise ValueError(f"Approach crosses {slug} at entrance {n}")
                for a, b in zip(nodes, nodes[1:]):
                    adj[a].add(b)
                    adj[b].add(a)
                add("walk", {"type": "LineString", "coordinates": xy}, label="")
    return by_building

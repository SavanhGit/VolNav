"""Build an illustrated campus from the same footprints used by search.

The local geometry is decorative. It never supplies doors, floors or route edges.
Coordinates are conformal meters east and north of the campus origin.
"""

from gzip import compress
from math import asinh, atan2, cos, degrees, dist, radians, tan
from pathlib import Path
from struct import pack

from shapely import constrained_delaunay_triangles, get_parts
from shapely.affinity import rotate, translate
from shapely.geometry import Point, Polygon, box
from shapely.geometry.polygon import orient
from shapely.ops import transform, unary_union

from heights import building_height

ORIGIN = (-83.935, 35.953)
RADIUS = 6371008.8 * cos(radians(ORIGIN[1]))
NORTH = asinh(tan(radians(ORIGIN[1])))
BRICK, STONE, GLASS = "c58061", "dec59f", "8fb5c1"
CAP, ROOF, SLATE = "fff2da", "dad4c7", "667987"
# Material codes shared with app/architecture.ts
PLAIN, WINDOWS, CURTAIN, CLOCK, SHADOW, FIELD = range(6)


def project(lon, lat):
    return (
        RADIUS * radians(lon - ORIGIN[0]),
        RADIUS * (asinh(tan(radians(lat))) - NORTH),
    )


def polygons(g):
    for p in get_parts(g):
        if p.geom_type == "Polygon" and p.area > 0.02:
            yield orient(p)


class Mesh:
    def __init__(self):
        self.vertices = {}
        self.triangles = []
        self.osm_ids = []
        self.shadows = []

    def face(self, xyz, color, material=PLAIN, uv=None, light=1):
        rgb = [min(255, round(c * light)) for c in bytes.fromhex(color)]
        indices = []
        for (x, y, z), (u, v) in zip(xyz, uv or [(0, 0)] * len(xyz), strict=True):
            # 16 bytes per vertex. Coordinates have 12.5 cm horizontal precision.
            value = pack(
                "<5h6B",
                round(x * 8),
                round(y * 8),
                round(z * 20),
                round(u * 100),
                round(v * 100),
                *rgb,
                material,
                self.index,
                0,
            )
            indices.append(self.vertices.setdefault(value, len(self.vertices)))
        self.triangles.extend(indices[:3])
        if len(indices) == 4:
            self.triangles.extend([indices[0], indices[2], indices[3]])

    def flat(self, g, z, color, material=PLAIN):
        for p in polygons(g):
            for triangle in constrained_delaunay_triangles(p).geoms:
                self.face(
                    [(x, y, z) for x, y in list(triangle.exterior.coords)[:3]],
                    color,
                    material,
                )

    def walls(self, g, base, top, color, material=PLAIN):
        for p in polygons(g):
            for ring in [p.exterior, *p.interiors]:
                for a, b in zip(ring.coords, list(ring.coords)[1:]):
                    span = dist(a, b)
                    if span < 0.08:
                        continue
                    dx, dy = (b[0] - a[0]) / span, (b[1] - a[1]) / span
                    light = 0.91 + 0.16 * (-0.78 * dy + 0.62 * dx)
                    bays = max(1, round(span / (2.4 if material == CURTAIN else 3.65)))
                    floors = max(1, round((top - base) / 3.2))
                    if material == CLOCK:
                        bays = floors = 1
                    style = material if span > 1.8 else PLAIN
                    self.face(
                        [(*a, base), (*b, base), (*b, top), (*a, top)],
                        color,
                        style,
                        [(0, 0), (bays, 0), (bays, floors), (0, floors)],
                        light,
                    )

    def block(self, g, base, top, color, roof=ROOF, material=WINDOWS, trim=True):
        if g.is_empty:
            return
        self.walls(g, base, top, color, material)
        self.flat(g, top, roof)
        if trim:
            # A narrow projecting cornice keeps the roof legible at campus scale.
            self.walls(g, top, top + 0.48, CAP)
            self.flat(
                g.difference(g.buffer(-0.85, join_style="mitre")), top + 0.48, CAP
            )

    def shadow(self, g, height):
        # Sweep the actual footprint toward the northeast, parallel to the lighting.
        dx, dy = height * 0.66, height * 0.43
        for p in polygons(g):
            swept = [p, translate(p, dx, dy)]
            for a, b in zip(p.exterior.coords, list(p.exterior.coords)[1:]):
                swept.append(
                    Polygon([a, b, (b[0] + dx, b[1] + dy), (a[0] + dx, a[1] + dy)])
                )
            self.shadows.append(unary_union(swept).difference(p).simplify(0.2))

    def save(self, path):
        # Header, signed OSM ids, interleaved vertex data and triangle indices.
        data = pack(
            "<4sIIIdd",
            b"VNA1",
            len(self.osm_ids),
            len(self.vertices),
            len(self.triangles),
            *ORIGIN,
        )
        data += pack(f"<{len(self.osm_ids)}q", *self.osm_ids)
        data += b"".join(self.vertices) + pack(
            f"<{len(self.triangles)}I", *self.triangles
        )
        Path(path).write_bytes(compress(data, compresslevel=9, mtime=0))
        print(
            "Campus models:",
            len(self.osm_ids),
            "buildings,",
            len(self.triangles) // 3,
            "triangles",
        )


def aligned(g, angle):
    """Local landmark rectangles oriented to the building, in meters."""
    origin = g.centroid.coords[0]

    def rect(x1, y1, x2, y2):
        return translate(rotate(box(x1, y1, x2, y2), angle, origin=(0, 0)), *origin)

    return rect


def ayres(m, g, h):
    def mid(p, q):
        return ((p[0] + q[0]) / 2, (p[1] + q[1]) / 2, h + 5.7)

    rect = aligned(g, 27)
    m.block(g, 0, h, "bc7656", SLATE)
    for wing in (rect(-35, -11, 35, 7), rect(-47, -13, -35, 18), rect(35, -13, 47, 18)):
        a, b, c, d = list(wing.exterior.coords)[:4]
        if dist(a, b) > dist(b, c):
            a, b, c, d = b, c, d, a
        u, v = mid(a, b), mid(c, d)
        m.face([(*a, h + 0.45), (*b, h + 0.45), u], BRICK)
        m.face([(*c, h + 0.45), (*d, h + 0.45), v], BRICK)
        m.face([(*b, h + 0.45), (*c, h + 0.45), v, u], "748390")
        m.face([(*d, h + 0.45), (*a, h + 0.45), u, v], "506777")
    tower = rect(-7, -9, 7, 5)
    m.block(tower, h, 27, "bc7656", CAP)
    m.block(rect(-7.5, -9.5, 7.5, 5.5), 27.5, 28.5, STONE, CAP, PLAIN, False)
    m.block(tower, 28.5, 38, "b8684e", SLATE, CLOCK)
    m.block(rect(-7.6, -9.6, 7.6, 5.6), 38.5, 39.5, STONE, CAP, PLAIN, False)
    for x in (-7, 5):
        for y in (-9, 3):
            m.block(rect(x, y, x + 2, y + 2), 39.5, 41, BRICK, CAP, PLAIN, False)
    m.shadow(tower, 39)


def neyland(m, g, h):
    # The interior ring of the stadium multipolygon is the field opening.
    rect = aligned(g, 37)
    opening = Polygon(max(g.interiors, key=lambda ring: Polygon(ring).area)).simplify(
        1.3
    )
    outer = Polygon(g.exterior)
    m.block(
        outer.difference(opening.buffer(45)).difference(rect(-96, -41, -81, 41)),
        0,
        h - 0.48,
        "b9846a",
        "c6c1b7",
    )
    for i in range(9):
        band = (
            opening.buffer((i + 1) * 5)
            .difference(opening.buffer(i * 5))
            .intersection(outer)
        )
        top = 3 + i * (h - 5) / 8
        m.walls(band, 0, top, "9c826e")
        m.flat(
            band, top, "f7eee1" if i in (3, 7) else ("dd8847" if i % 2 else "f4a456")
        )
    m.flat(opening, 0.12, "78aa69", FIELD)
    # Stylized checkerboard end zones, turf and yard stripes.
    for i in range(10):
        y = -51 + i * 9.14
        m.flat(rect(-24, y, 24, y + 9.14), 0.25, "528857" if i % 2 else "609861", FIELD)
        m.flat(rect(-24, y, 24, y + 0.48), 0.36, "fffaea", FIELD)
    for end in (-60.14, 40.4):
        for row in range(3):
            for col in range(16):
                x, y = -24 + 3 * col, end + row * 3
                m.flat(
                    rect(x, y, x + 3, y + 3),
                    0.35,
                    "ff841f" if (col + row) % 2 else "fff8e9",
                    FIELD,
                )
    m.block(rect(-96, -41, -81, 41), 0, h - 5, "b9846a", STONE)
    m.block(rect(-96, -41, -81, 41), h - 5, h, GLASS, SLATE, CURTAIN, False)


def model(m, osm, g, h, category):
    if osm == 155024517:
        ayres(m, g, h)
    elif osm == -21459078:
        neyland(m, g, h)
    elif osm == 155024530:  # Hodges' stepped terraces
        for i, inset in enumerate((0, 5, 10, 15, 20)):
            step = g.buffer(-inset, join_style="mitre").simplify(0.4)
            m.block(
                step,
                0 if i == 0 else h * (i + 1) / 6,
                h * (i + 2) / 6,
                "c88b67",
                "f2e2ca",
            )
    elif osm in (681635821, 155024528):
        rect = aligned(g, 25)
        m.block(g, 0, h * 0.68, GLASS, SLATE, CURTAIN)
        if osm == 681635821:
            wings = [
                rect(-65, -20, -14, 65),
                rect(12, -22, 50, 75),
                rect(-14, -17, 12, 41),
            ]
        else:
            wings = [rect(-33, -36, -9, 32), rect(4, -25, 34, 30), rect(-9, -27, 4, 28)]
        for j, wing in enumerate(wings):
            m.block(
                g.intersection(wing),
                h * 0.68,
                h * (1, 0.88, 1.05)[j],
                GLASS if j == 2 else BRICK,
                "91b1be" if j == 2 else ROOF,
                CURTAIN if j == 2 else WINDOWS,
            )
    else:
        wall = {"Parking": "c3b8a9", "Housing": "c08061", "Athletics": "c49278"}.get(
            category, ["c78567", "cc9276", "d4a489", "b87457"][osm % 4]
        )
        roof = ["dad5c8", "c8c8bf", "dedacc", "c5c8c7"][osm % 4]
        m.block(g, 0, h, wall, roof, WINDOWS if h > 4 else PLAIN)
    m.shadow(g, h)


def entrances(m, g, doors):
    # Illustrate only mapped doors. F and G share a wall at different levels.
    for door in doors:
        point = Point(project(*door["xy"]))
        ring = orient(g).exterior
        d = ring.project(point)
        a, b = ring.interpolate(d - 0.35), ring.interpolate(d + 0.35)
        angle = degrees(atan2(b.y - a.y, b.x - a.x))
        base = 3.4 if door["side"] == "Bridge level" else 0

        def local(left, front, right, back):
            panel = rotate(box(left, front, right, back), angle, origin=(0, 0))
            return translate(panel, point.x, point.y)

        m.block(
            local(-1.55, -0.36, 1.55, 0.25),
            base,
            base + 2.9,
            "416170",
            SLATE,
            PLAIN,
            False,
        )
        m.block(
            local(-2.3, -1.85, 2.3, 0.35),
            base + 2.9,
            base + 3.2,
            SLATE,
            CAP,
            PLAIN,
            False,
        )
        if door["stairs"]:
            # Alternating treads indicate stairs, never a surveyed step count.
            for j in range(5):
                offset = 0.4 + j * 0.56
                m.flat(
                    local(-1.8, -offset - 0.55, 1.8, -offset),
                    0.13,
                    "e5d1b8" if j % 2 else "997559",
                )


def build_models(footprints, places):
    mesh = Mesh()
    for p in places:
        osm = p.get("osm")
        if osm is None or osm in mesh.osm_ids:
            continue
        mesh.osm_ids.append(osm)
        mesh.index = len(mesh.osm_ids)
        shape, _, tags = footprints[osm]
        g = transform(project, shape).simplify(0.32)
        model(mesh, osm, g, building_height(tags), p["category"])
        if p.get("entrances"):
            entrances(mesh, transform(project, shape), p["entrances"])
    mesh.index = 0
    mesh.flat(unary_union(mesh.shadows), 0.02, "35493b", SHADOW)
    mesh.save("public/architecture.bin")

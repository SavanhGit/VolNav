# Working on VolNav

Use Node.js 22.12 or later and npm. The committed data supports a local build without map keys or a live database.

- `npm ci` installs the locked dependencies.
- `npm run dev` starts the Next.js development server.
- `npm test` exercises CLI lookup, search and routing. `npm run check` runs TypeScript.
- `npm run build` exports the site into `out/` and generates a versioned offline cache. Serve that directory at the domain root with HTTPS or localhost. `npm start` uses Python 3 for a local static server.
- `npx playwright install chromium` followed by `npm run e2e` tests the build at desktop and mobile viewport sizes. Set CHROMIUM_PATH for a system browser.
- `node src/cli.mjs HSS 103A` runs the original exact lookup.

## Cloudflare deployment

The `volnav` Worker builds the GitHub repository's `main` branch with
`npm run build` and deploys with `npx wrangler deploy`. Wrangler serves the
static export in `out/`, including the offline cache and campus map data.
To check the deployment package locally, use Node.js 22.19 or later,
build the site and run `npx wrangler deploy --dry-run`.

## Data sources and refresh

UT Classroom Search was reviewed on December 14, 2026. With Python 3, Beautiful Soup 4 and curl, run `python scripts/directory.py` to refresh. Inspect the diff and the script's review messages. Two combined rooms at Geier each have two searchable identifiers. ANR 219 has two listings and uses the first. The named Toyota Auditorium listing has no room number. The directory does not represent all campus spaces.

Geographic data © [OpenStreetMap contributors](https://www.openstreetmap.org/copyright), distributed under [ODbL 1.0](https://opendatacommons.org/licenses/odbl/1-0/). Derived geographic files include the map archive, illustrated geometry, walking graph and place records. The December 13, 2026 [Geofabrik Tennessee extract](https://download.geofabrik.de/north-america/us/tennessee.html) had MD5 `386460391095e9aacf3bab09387200e9`. Use the same extract for both processing steps. With osmium 4, Shapely 2.1 or newer with GEOS 3.10 or newer, and GDAL 3.10 with PMTiles support:

```sh
python scripts/extract.py tennessee.osm.pbf /tmp/raw.json
ogr2ogr -f GeoJSON /tmp/areas.json tennessee.osm.pbf multipolygons \
  -spat -83.969 35.93 -83.909 35.972 \
  -where "osm_id IS NOT NULL AND (natural='water' OR building IS NOT NULL OR leisure='stadium')" \
  -select "osm_id,name,natural,building,leisure" -lco COORDINATE_PRECISION=6
python scripts/map.py /tmp/raw.json /tmp/areas.json
```

Review the ID matches in the map generator on every update. The campus directory and the OSM building list overlap. Dabney and Buehler share a footprint. Only buildings with an entrance node on the pedestrian graph receive route previews. GPS starts use a nearby graph vertex within 35 meters. These are map-based estimates, pending field checks. No indoor, step-free or real-time closure guidance is provided.

The 3D layer uses only the distinct OSM IDs linked to campus directory records in `data/places.json`. Keep buildings with only a coordinate pin flat until their footprint is matched. Preserve negative IDs for OSM relations. The local tile archive supplies heights in meters from OSM height tags, then floor counts multiplied by 3.2 m, then typical values by building type in `scripts/heights.py`. These estimates are for orientation only.

Run the extractor again when upgrading from an older three-element raw file. The fourth element preserves height and level tags for OSM multipolygons. The 29 m height of Neyland Stadium and three levels of HSS depend on that index. The matching GDAL export supplies the polygons. Stair, bridge and crossing flags in the walking layer come from OSM tags and affect only rendering. A path without a stair symbol can still have steps.

### Illustrated campus

`scripts/map.py` builds `public/architecture.bin` alongside the tiles. `scripts/architecture.py` uses local meter coordinates, building outlines and estimated heights to generate an indexed triangle mesh. The five landmark treatments, windows, roof shapes, shadows and entrance details are illustrations. Recheck the alignment of the landmark geometry and the stadium inner ring when footprints change. The tessellator requires Shapely 2.1 or newer. Rebuild the model when changing `scripts/entrances.json`. Keep routing independent of the model.

The VNA1 file is gzip-compressed. Its 32-byte little-endian header contains the magic, three unsigned 32-bit counts (buildings, vertices and indices), then the origin longitude and latitude as doubles. A signed 64-bit ID per building precedes 16-byte vertices and unsigned 32-bit triangle indices. The renderer in `app/architecture.ts` draws the campus in one WebGL call. The basic extrusions remain available when the model cannot load. Flat mode leaves the walking symbols visible. Both the mesh and tile archive are in the offline cache.

### Entrances

The [Hodges worksheet](docs/hodges-entrances.png) provides the reference letters. A contributor traced six approaches in December 2026 and reported stairs only at B. The traces in `scripts/entrances.json` are approximate. Each path runs from a tagged OSM door or a marked fraction along a specific wall through optional longitude/latitude points to a junction or a fractional position along a specific sidewalk edge, measured from the first node. On refresh, recheck the door and sidewalk IDs, access, shape and stair information. The generator stops if an expected segment disappears, becomes one-way or an approach crosses the building interior.

The generator adds the approaches to the map and graph together. Reviewed door nodes carry entrance details in a fourth array slot. These nodes can start or end a route. The router excludes them from through traffic. The stairs flag describes the immediate approach only. Run the map build above and `npm test` after changing these traces.

The [original Haslam](docs/haslam-entrances.png) and [original HSS](docs/hss-entrances.png) worksheets predate the annotations. The corrected Haslam A is east of the original candidate. Its `stairsOnArrival` value reverses for departure. A null stairs flag means unknown. HSS F and G share a map coordinate but have separate nodes with different path connections. Never connect them based on proximity. GPS alone cannot determine the level.

To regenerate the [Haslam](docs/haslam-review.png) and [HSS](docs/hss-review.png) review maps from the current door and graph data, run `node scripts/worksheets.mjs /tmp/raw.json /tmp/areas.json` after generating the map. The script uses Sharp from the Next.js installation. Review the marked doors and street labels whenever the source geometry changes. An entrance in a review drawing does not enable routing.

Building codes and supplemental locations come from the [UTK Buildings layer](https://www.arcgis.com/home/item.html?id=1f23b03944734e97a0e202a19d6382a3) as of December 14, 2026. Run `python scripts/codes.py` and review the change to the code inventory. The import uses a field allowlist. Review the ID crosswalk in `scripts/matches.json` when a building is renamed. Do not collapse records by code alone. Two Student Union phases map to a shared classroom listing. Keep ambiguous Biosystems facilities separate until the classroom wing is confirmed.

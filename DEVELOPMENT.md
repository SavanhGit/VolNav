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

Geographic data © [OpenStreetMap contributors](https://www.openstreetmap.org/copyright), distributed under [ODbL 1.0](https://opendatacommons.org/licenses/odbl/1-0/). Derived geographic files include the map archive, walking graph and place records. The December 13, 2026 [Geofabrik Tennessee extract](https://download.geofabrik.de/north-america/us/tennessee.html) had MD5 `386460391095e9aacf3bab09387200e9`. Use the same extract for both processing steps. With osmium 4, Shapely 2 and GDAL 3.10 with PMTiles support:

```sh
python scripts/extract.py tennessee.osm.pbf /tmp/raw.json
ogr2ogr -f GeoJSON /tmp/areas.json tennessee.osm.pbf multipolygons \
  -spat -83.969 35.93 -83.909 35.972 \
  -where "osm_id IS NOT NULL AND (natural='water' OR building IS NOT NULL OR leisure='stadium')" \
  -select "osm_id,name,natural,building,leisure" -lco COORDINATE_PRECISION=6
python scripts/map.py /tmp/raw.json /tmp/areas.json
```

Review the ID matches in the map generator on every update. The campus directory and the OSM building list overlap. Dabney and Buehler share a footprint. Only buildings with an entrance node directly on the pedestrian graph receive route previews. GPS starts use a nearby graph vertex within 35 meters. These are map-based estimates, pending field checks. No indoor, step-free or real-time closure guidance is provided.

Building codes and supplemental locations come from the [UTK Buildings layer](https://www.arcgis.com/home/item.html?id=1f23b03944734e97a0e202a19d6382a3) as of December 14, 2026. Run `python scripts/codes.py` and review the change to the code inventory. The import uses a field allowlist. Review the ID crosswalk in `scripts/matches.json` when a building is renamed. Do not collapse records by code alone. Two Student Union phases map to a shared classroom listing. Keep ambiguous Biosystems facilities separate until the classroom wing is confirmed.

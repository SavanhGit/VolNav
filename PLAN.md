# VolNav development plan

VolNav is an independent, mobile-first map for the University of Tennessee, Knoxville. A student should be able to type `HSS 103A`, choose a destination and see a walk to the appropriate public entrance. No account or server-side location tracking is required.

## Design and behavior

Open directly on the full-screen map with floating search and a compact Saved button. Use warm gray footprints, soft green lawns and Tennessee orange (#FF8200) highlights. Support system, light and dark themes, keyboard controls and reduced motion. Use an expandable bottom sheet on mobile and a floating sidebar on larger screens. Preserve the command-line lookup and original 92 room links.

## Version 0.2 — Mobile search and walking pilot

Help a student find a class on their phone and see exactly where walking directions end. Ship the interface improvements independently while the pilot buildings are reviewed. Keep the static site on Cloudflare's free tier and calculate routes on the device.

The directory has 305 searchable destinations, 276 mapped locations, 300 distinct building codes and 356 room listings across 47 buildings. The walking pilot connects eight buildings in 56 origin and destination combinations.

### Pilot status

Contributor annotations support 14 entrances across Hodges, Haslam Business and Humanities and Social Sciences. Confirm exact door locations, approach levels, stairs, closures, hours and card access in person before treating any route as field-verified.

### Mobile map and search

- [x] Open in 3D with a one-tap 2D switch. Extrude only the 99 distinct footprints matched to UTK destinations. Keep other buildings flat and use estimated heights for visual orientation.
- [x] Illustrate the 99 matched footprints with contrasting roofs, directional shadows and window detail at closer zooms. Include custom geometry for Ayres Hall, Hodges Library, the Student Union, Haslam Business and Neyland Stadium.
- [x] Distinguish pedestrian paths from roads in both themes and both views. Show mapped stairs, bridges and crossings in the legend. Keep the route and entrance markers legible over the models.
- [x] Offer seven categories in the legend. Allow multiple selections, update search results and map labels together, and keep the starting point search independent.
- [x] Keep search and Saved visible. Let students drag the building and route cards between compact, half-height and expanded views. Provide buttons and keyboard controls for the same actions. Keep search results under the search bar and retain the desktop sidebar.
- [x] Measure the visible card height when framing the map. Keep both route endpoints visible in compact view. Test rotation and a simulated keyboard viewport change.
- [x] Show the building name, code, selected room, address, save action and walking availability together. Distinguish directory-only listings, mapped buildings and places with walking previews in results.
- [x] Preserve exact matches and the command-line lookup. When a name search returns no matches, suggest up to three buildings with a name or alias word one edit or adjacent letter swap away. Only suggest for alphabetic queries of at least five letters. Respect category filters and require students to choose a suggestion.
- [x] Test `hodgs` and `hasalm` suggestions, `HBB 102`, `AYR G003`, both `FSB` buildings, both `HSS 103` rooms and no invented match for `HSS 999`.

### Walking pilot

| Review order | Building | Room listings | First check |
| --- | --- | ---: | --- |
| 1 | Hodges Library (LIB) | 10 | Six approaches mapped from contributor annotations. Field-check the three doors and access hours. |
| 2 | Haslam Business Building (HBB) | 29 | Check the [four mapped doors](docs/haslam-review.png), especially the stairs down to A and the Volunteer Boulevard connection at B. |
| 3 | Humanities and Social Sciences (HSS) | 50 | Check the [seven mapped doors](docs/hss-review.png). F is on the bridge and G is on the sidewalk below it. |

- [x] Map the approaches annotated on the [Hodges worksheet](docs/hodges-entrances.png). A on the Melrose side has two approaches, B on the Volunteer Boulevard side has three and C on the west side has one. Only B has reported entrance stairs. Keep the warning visible on arrival and departure.
- [x] Record each reviewed entrance by stable building and entrance IDs, location, student-facing label, source, review date and access notes. Store the reviewed path geometry and its connection to the existing network. Resolve stable map IDs to graph indices when generating the data.
- [x] Check the Hodges approaches against the footprint and mapped crossings. Never connect a door to a nearby path based on distance alone. Keep the building searchable and pinned if the approach is unresolved. Treat worksheet annotations as evidence for review. Reserve field verification for an in-person check.
- [x] Show the chosen entrance and preview status alongside time and distance. Keep manual and optional GPS starts. Never suggest a route reaches a classroom or guarantees step-free access.
- [x] Default to the shortest walk. Allow a specific entrance at either end for the three annotated buildings. Keep the two HSS bridge levels separate.
- [x] Test all 56 ordered pairs of supported buildings. Check that each route ends at an approved point, disconnected paths stay unavailable and a denied GPS request leaves manual start usable.

### Release checks

- [x] Run `npm test`, `npm run check`, `npm run build` and `npm run e2e`. Verify phone and desktop layouts, dark mode, reduced motion, bookmarks, offline search and offline walking previews.
- [x] Benchmark the production export under mobile emulation. In a baseline 3D Chromium run before adding the illustrated models at 390 × 844, 4× CPU slowdown, 10 Mbps download and 70 ms latency, the map container mounted in 1.46 s and the map finished drawing in 3.32 s. Opening the directory took 97 ms, five typed lookups took 7–78 ms and a first walking preview took 296 ms. These timings describe a single emulated run.
- [x] Recheck the illustrated version under the same throttling settings. In one Chromium run the map container mounted in 1.51 s, the illustrated layer finished drawing at 4.28 s, and the first walking preview took 411 ms. Opening the directory took 68 ms and the five typed lookups took 8–36 ms. The model file adds 307 KiB. Check actual phone performance before treating these measurements as typical.
- [ ] Check the performance targets below on a physical phone, including keyboard opening and rotation. Update coverage counts and student-facing limitations before merging into `main`, which deploys automatically to Cloudflare Workers. See [development notes](DEVELOPMENT.md).

## Version 1.0

| Milestone | Work and exit criteria | Original estimate |
| --- | --- | --- |
| Campus data | Reconcile [UT Classroom Search](https://classrooms.utk.edu/), [the campus map](https://maps.utk.edu/), UT department pages and approved geographic sources. Track stable IDs, official names, former names, abbreviations, categories, addresses, coordinates, footprints, entrances, room links, source, date and reuse terms. Review every public listing or document exclusions. | 1–3 weeks |
| Foundation | Next.js App Router, TypeScript, Tailwind, Inter and Lucide. Keep search functional independently of map loading. Check mobile, keyboard and theme support. | 1–2 weeks |
| Interactive map | Generate local PMTiles from OpenStreetMap with attribution. MapLibre renders roads, walkways, buildings, landmarks and green space. Select from the map or ranked search, browse rooms, open official links, save and revisit places. | 2–3 weeks |
| Walking | Build a pedestrian graph, respect crossings, barriers, restrictions, stairs, bridges and closures. Run A* in a worker. Choose a manual start or opt in to GPS. Show route, distance, estimated time at 1.3 m/s, entrance and cancel action. Recalculate on start changes. | 2–4 weeks |
| Release checks | Cache application and campus data for offline use with a service worker and IndexedDB. Test, field-check routes and pilot privately before publishing. | 1–2 weeks |

Cover academic buildings, the agricultural campus, housing, dining, libraries, athletics, parking, recreation, student services, administration and public medical/research listings. Distinguish directory coverage, mapped buildings and verified routes. Retain searchable records without verified entrances. Never draw straight-line fallback directions. Standard routes may include stairs.

Rank exact rooms first, then building names and aliases, prefixes and spelling suggestions. Show choices for ambiguous searches such as HSS 103 or Haslam. Preserve letters and leading zeros. Store favorites and recents locally with deletion controls. Never store precise location history.

### Launch gates

- Check the source inventory against every listed destination. Field-check questionable paths and entrances, especially across the main and agricultural campuses.
- Confirm room links, unmatched queries, disambiguation, disconnected paths, denied GPS, saved places, offline reloads and accessible controls. Run the Node suite, type checks, production build and Playwright flows.
- Aim for a usable interface within 2 seconds on a representative mobile connection, search under 100 ms and routing under 500 ms. Measure on midrange hardware in Safari, Chrome and desktop browsers.
- Verify attribution, data licensing, privacy and dataset updates. Compare student task times with UT’s map in a private preview. Address reports before the Cloudflare production release.

## After launch

1. **Indoor pilot (1.1–1.5).** Ask [UT Facilities](https://facilities.utk.edu/meet-our-teams/planning-design/#Space-Management) for student-facing floor data and redistribution rights. Pilot [Hodges](https://lib.utk.edu/about/hodges-floor-plans) after permission. Join separately versioned SVG/GeoJSON floor maps by building ID and verified room. Offer floor selection, highlighted rooms, stairs, elevators and indoor directions. Never infer floor from room number. Prioritize Humanities, Haslam Business, Ayres, Strong, Zeanah, Dougherty, Mossman, Stokely Management and Alumni Memorial next.
2. **Step-free mode (1.5).** Verify entrances, curb cuts, ramps, elevators, slopes, closures and the entire path with mobility-aid users. Show incomplete coverage explicitly.
3. **Schedules (2.0).** Local manual entry, calendar import, confirmed screenshot recognition, weekly timetable, next-class directions and optional departure reminders.
4. **Later options.** Consider construction updates, campus buses, pins, shareable links, dining hours, parking availability, student corrections, installable and native apps, then additional campuses.

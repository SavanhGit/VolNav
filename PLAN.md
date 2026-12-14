# VolNav development plan

VolNav is an independent, mobile-first map for the University of Tennessee, Knoxville. A student should be able to type `HSS 103A`, choose a destination and see a walk to the appropriate public entrance. No account or server-side location tracking is required.

## Design and behavior

Open directly on the full-screen map with floating search and a compact Saved button. Use warm gray footprints, soft green lawns and Tennessee orange (#FF8200) highlights. Support system, light and dark themes, keyboard controls and reduced motion. Use an expandable bottom sheet on mobile and a floating sidebar on larger screens. Preserve the command-line lookup and original 92 room links.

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
- Verify attribution, data licensing, privacy and dataset updates. Compare student task times with UT’s map in a private preview. Address reports before an approved Vercel release.

## After launch

1. **Indoor pilot (1.1–1.5).** Ask [UT Facilities](https://facilities.utk.edu/meet-our-teams/planning-design/#Space-Management) for student-facing floor data and redistribution rights. Pilot [Hodges](https://lib.utk.edu/about/hodges-floor-plans) after permission. Join separately versioned SVG/GeoJSON floor maps by building ID and verified room. Offer floor selection, highlighted rooms, stairs, elevators and indoor directions. Never infer floor from room number. Prioritize Humanities, Haslam Business, Ayres, Strong, Zeanah, Dougherty, Mossman, Stokely Management and Alumni Memorial next.
2. **Step-free mode (1.5).** Verify entrances, curb cuts, ramps, elevators, slopes, closures and the entire path with mobility-aid users. Show incomplete coverage explicitly.
3. **Schedules (2.0).** Local manual entry, calendar import, confirmed screenshot recognition, weekly timetable, next-class directions and optional departure reminders.
4. **Later options.** Consider construction updates, campus buses, pins, shareable links, dining hours, parking availability, student corrections, installable and native apps, then additional campuses.

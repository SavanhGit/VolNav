# VolNav

An independent classroom finder for the University of Tennessee, Knoxville.
The first version looks up a building and room number and returns the official
UT classroom link. The interactive campus map is planned.

## Try it

Use Node.js 22.12 or later. No packages or API keys are needed.

```sh
node src/cli.mjs HSS 103A
node src/cli.mjs Ayres G003
node src/cli.mjs Haslam 102
node --test
```

Lookups work offline. Opening the linked UT pages requires a connection.

## Directory coverage

The starter data comes from [UT Classroom Search](https://classrooms.utk.edu/).

| Building | Listed rooms |
| --- | ---: |
| [Humanities and Social Sciences](https://classrooms.utk.edu/humanities/) | 50 |
| [Haslam Business Building](https://classrooms.utk.edu/haslam/) | 29 |
| [Ayres Hall](https://classrooms.utk.edu/ayres-hall/) | 13 |

To add a building, follow the structure in [data/buildings.json](data/buildings.json).
Use a stable ID, a full name, search aliases, the UT directory source and a
mapping from room labels to individual UT pages. Keep room labels as strings
to preserve leading zeros and suffixes. Run the tests after editing.

## Map roadmap

1. Add verified building coordinates and connect search results to a mobile map.
2. Pilot a floor selector using [Hodges Library](https://lib.utk.edu/about/hodges-floor-plans)
   once reuse rights are confirmed.
3. Ask [UT Space and Asset Data Management](https://facilities.utk.edu/meet-our-teams/planning-design/#Space-Management)
   about approved maps for additional buildings.

Keep floor geometry separate from the directory and join it by building ID
and verified room label. Room numbers alone do not establish floor or entrance.

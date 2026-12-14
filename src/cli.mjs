import { findClassroom } from "./search.mjs";

import { search } from "./directory.mjs";

const query = process.argv.slice(2).join(" ");
const result = findClassroom(query);
const matches = query
  ? search(query).filter(({ b }) =>
      b.codes.some((code) => code.toLowerCase() === query.toLowerCase()),
    )
  : [];
if (result) {
  console.log(result.building, result.room);
  console.log(result.url);
} else if (matches.length) {
  for (const { b } of matches)
    console.log([b.name, b.address].filter(Boolean).join(" · "));
} else {
  console.error(
    query
      ? "No match in the classroom directory."
      : "Usage: node src/cli.mjs HSS 103A",
  );
  process.exitCode = 1;
}

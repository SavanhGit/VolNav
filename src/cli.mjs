import { findClassroom } from './search.mjs';

const query = process.argv.slice(2).join(' ');
const result = findClassroom(query);
if (result) {
  console.log(result.building, result.room);
  console.log(result.url);
} else {
  console.error(query ? 'No match in the starter directory.' : 'Usage: node src/cli.mjs HSS 103A');
  process.exitCode = 1;
}

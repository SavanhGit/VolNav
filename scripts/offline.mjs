import { createHash } from "node:crypto";
import { readdirSync, readFileSync, writeFileSync } from "node:fs";
const assets = [
  "/",
  "/icon.svg",
  "/paths.json",
  "/campus.pmtiles",
  "/architecture.bin",
  ...readdirSync("out/_next/static", { recursive: true })
    .filter((p) => /\.(js|css|woff2|webmanifest)$/.test(p))
    .map((p) => "/_next/static/" + p.replaceAll("\\", "/")),
];
const hash = createHash("sha256");
for (const url of assets)
  hash.update(readFileSync("out" + (url === "/" ? "/index.html" : url)));
const template = readFileSync("scripts/worker.js", "utf8");
writeFileSync(
  "out/sw.js",
  'const nameOfCache = "volnav-' +
    hash.digest("hex").slice(0, 15) +
    '";const files=' +
    JSON.stringify(assets) +
    ";\n" +
    template,
);

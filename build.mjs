import { execFileSync } from "node:child_process";
import { createHash } from "node:crypto";
import { cp, mkdir, readFile, rm, writeFile } from "node:fs/promises";
import { build } from "esbuild";

const out = "dist";
const staticFiles = ["styles.css", "favicon.svg"];

await rm(out, { recursive: true, force: true });
await mkdir(out, { recursive: true });

// elm.js is loaded as a classic script before app.js; app.js relies on the
// global `Elm` it defines, so the two cannot be bundled together.
execFileSync("elm", ["make", "src/Main.elm", "--optimize", "--output", `${out}/elm.js`], {
  stdio: "inherit",
});

await build({
  entryPoints: ["src/app.js"],
  bundle: true,
  minify: true,
  format: "iife",
  target: ["es2020"],
  outfile: `${out}/app.js`,
  logLevel: "info",
});

await Promise.all(staticFiles.map((f) => cp(`public/${f}`, `${out}/${f}`)));

// Pages caches static assets longer than the HTML that selects them.
let html = await readFile("public/index.html", "utf8");
for (const file of ["elm.js", "app.js", "styles.css"]) {
  const contents = await readFile(`${out}/${file}`);
  const version = createHash("sha256").update(contents).digest("hex").slice(0, 12);
  html = html.replace(`/${file}"`, `/${file}?v=${version}"`);
}
await writeFile(`${out}/index.html`, html);

// The example catalog is the Function's default and, served statically, the
// client's fallback when /api/me is unreachable.
await cp("functions/catalog.json", `${out}/catalog.json`);

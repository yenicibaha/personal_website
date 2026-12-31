// Turns rendered PNG pictures into the films the site plays: node scenes/pack.mjs <folder with the renders>
// Expects aw, at (street, wide and tall), tw, tt (tower) with even.json and spots.json, and asw, ast, tsw, tst with the stills.
import sharp from "sharp"; import fs from "node:fs"; import path from "node:path";
const D = process.argv[2], OUT = "public/film", cuts = {};
const png = (dir) => fs.readdirSync(path.join(D, dir)).filter((f) => f.endsWith(".png")).map((f) => [parseFloat(f), path.join(D, dir, f)]).sort((a, b) => a[0] - b[0]);
const jobs = [];
for (const [key, dir, stills, id, first] of [["streetWide", "aw", "asw", "street-wide", -1], ["streetTall", "at", "ast", "street-tall", -1], ["towerWide", "tw", "tsw", "tower-wide", 0], ["towerTall", "tt", "tst", "tower-tall", 0]]) {
  const at = JSON.parse(fs.readFileSync(path.join(D, dir, "us.json"))), spots = JSON.parse(fs.readFileSync(path.join(D, dir, "spots.json")));
  const have = png(dir), sharpOnes = png(stills), to = `${OUT}/${id}`; fs.mkdirSync(to, { recursive: true });
  const pick = (list, u) => { const best = list.reduce((a, b) => (Math.abs(b[0] - u) < Math.abs(a[0] - u) ? b : a)); if (Math.abs(best[0] - u) > 0.002 && !process.env.DRAFT) throw new Error(`${dir}: no picture for ${u}`); return best[1]; };
  at.forEach((u, i) => jobs.push(() => sharp(pick(have.length ? have : sharpOnes, u)).resize(process.env.DRAFT ? 800 : null).webp({ quality: 66, effort: 5 }).toFile(`${to}/${String(i).padStart(3, "0")}.webp`)));
  for (let u = first; u <= at.at(-1); u++) jobs.push(() => sharp(pick(sharpOnes, u)).webp({ quality: 82, effort: 5 }).toFile(`${to}/s${u - first}.webp`));
  const { width, height } = await sharp(sharpOnes[0][1]).metadata();
  cuts[key] = { dir: `/film/${id}`, at, spots, size: [width, height] };
}
await Promise.all(Array.from({ length: 5 }, async () => { while (jobs.length) await jobs.shift()(); }));
fs.writeFileSync("src/data/films.json", JSON.stringify(cuts));

/**
 * Copies the sharp pictures and the facts about each item from the iPhone app
 * (ios/, only on this Mac) to the website, in two web sizes. macOS only (sips).
 * Run after changing pictures or extras in the app:  npm run pictures
 */
import { execFileSync } from "node:child_process";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import sharp from "sharp";

const FROM = "ios/Someday/Resources";
const TO = "public/images/sharp";
fs.mkdirSync(TO, { recursive: true });
const tmp = fs.mkdtempSync(path.join(os.tmpdir(), "pictures-"));

const ids: number[] = [];
for (const file of fs.readdirSync(`${FROM}/Pictures`)) {
  const id = Number(file.match(/^p(\d+)\.heic$/)?.[1]);
  if (!id) continue;
  ids.push(id);
  const source = `${FROM}/Pictures/${file}`;
  const large = `${TO}/${id}.webp`;
  const small = `${TO}/${id}-s.webp`;
  if (fs.existsSync(small) && fs.statSync(small).mtimeMs > fs.statSync(source).mtimeMs) continue;
  const png = path.join(tmp, `${id}.png`);
  execFileSync("sips", ["-s", "format", "png", source, "--out", png], { stdio: "ignore" });
  await sharp(png).resize({ width: 900, withoutEnlargement: true }).webp({ quality: 74 }).toFile(large);
  await sharp(png).resize({ width: 420, withoutEnlargement: true }).webp({ quality: 72 }).toFile(small);
  fs.rmSync(png);
}
fs.rmSync(tmp, { recursive: true });

const known = new Set(ids);
const extras = JSON.parse(fs.readFileSync(`${FROM}/extras.json`, "utf8")) as Record<string, Record<string, unknown>>;
for (const id of ids) (extras[id] ??= {}).sharp = true;
for (const [id, e] of Object.entries(extras)) {
  if (!known.has(Number(id))) { delete e.credit; delete e.standIn; }
  delete e.trim;
}
fs.writeFileSync("app/data/extras.json", JSON.stringify(extras));
fs.copyFileSync(`${FROM}/groups.json`, "app/data/groups.json");
console.log(`${ids.length} pictures`);

/*
  What Blender drew, as the app serves it:
    node scripts/pet-care/to-webp.mjs <folder of pngs> public/pet-care 320
    node scripts/pet-care/to-webp.mjs <folder of pngs> public/postcards 960
  The last number is how wide each is to be.
*/
import { mkdir, readdir, stat } from "node:fs/promises";
import path from "node:path";
import sharp from "sharp";

const [from, to, width] = process.argv.slice(2);
await mkdir(to, { recursive: true });
let all = 0;
for (const file of (await readdir(from)).filter(name => name.endsWith(".png")).sort()) {
  const out = path.join(to, file.replace(/\.png$/, ".webp"));
  await sharp(path.join(from, file)).resize({ width: Number(width), withoutEnlargement: true }).webp({ quality: 80, alphaQuality: 88, effort: 6, smartSubsample: true }).toFile(out);
  all += (await stat(out)).size;
}
console.log(`${to}: ${Math.round(all / 1024)} KB`);

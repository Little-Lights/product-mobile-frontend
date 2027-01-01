// Regenerate the checked-in artwork with npm run optimize:art. The source PNGs
// stay in assets/images. Only static references to assets/optimized are built.
const fs = require('node:fs');
const path = require('node:path');
const sharp = require(require.resolve('sharp', {
  paths: process.env.PATH.split(path.delimiter).map(bin => path.dirname(bin)),
}));

const root = path.resolve(__dirname, '..');
const src = path.join(root, 'src');
const artwork = new Set();
for (const file of fs.readdirSync(src, { recursive: true })) {
  if (!/\.tsx?$/.test(file)) continue;
  const code = fs.readFileSync(path.join(src, file), 'utf8');
  for (const [, name] of code.matchAll(/assets\/optimized\/([\w/-]+)\.webp/g)) {
    artwork.add(name);
  }
}

async function encode(name) {
  const input = path.join(root, 'assets', 'images', name + '.png');
  const output = path.join(root, 'assets', 'optimized', name + '.webp');
  const original = sharp(input);
  const tile = /^games\/(item-|garden-leaf-back$)/.test(name);
  if (tile) original.resize(512, 512, { fit: 'inside', withoutEnlargement: true });

  // Check the alpha channel against the resized original, including soft edges.
  const { data, info: raw } = await original.ensureAlpha().raw().toBuffer({ resolveWithObject: true });
  const result = await sharp(data, { raw }).webp({ quality: 90, alphaQuality: 100 }).toBuffer();
  const decoded = await sharp(result).ensureAlpha().raw().toBuffer({ resolveWithObject: true });
  if (raw.width !== decoded.info.width || raw.height !== decoded.info.height || raw.channels !== 4) {
    throw new Error('Unexpected dimensions or channels for ' + name);
  }
  for (let i = 3; i < data.length; i += 4) {
    if (data[i] !== decoded.data[i]) throw new Error('Transparency changed for ' + name);
  }
  const before = fs.statSync(input).size;
  if (result.length >= before) throw new Error('Keep the smaller PNG for ' + name);
  fs.mkdirSync(path.dirname(output), { recursive: true });
  fs.writeFileSync(output, result);
  return [before, result.length];
}

async function main() {
  if (!artwork.size) throw new Error('No artwork references found');
  let original = 0;
  let optimized = 0;
  for (const name of artwork) {
    const [before, after] = await encode(name);
    original += before;
    optimized += after;
  }
  console.log(`${artwork.size} images, ${original} bytes to ${optimized} bytes`);
}

main().catch(error => {
  console.error(error);
  process.exitCode = 1;
});

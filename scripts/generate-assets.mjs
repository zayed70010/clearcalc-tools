import sharp from 'sharp';
import { writeFile } from 'node:fs/promises';
import { fileURLToPath } from 'node:url';

const path = (relative) => fileURLToPath(new URL(relative, import.meta.url));
const source = path('../public/logo-source.svg');
const social = path('../public/og-image.svg');

await Promise.all([
  sharp(source).resize(32, 32).png().toFile(path('../public/favicon-32.png')),
  sharp(source).resize(180, 180).png().toFile(path('../public/apple-touch-icon.png')),
  sharp(source).resize(192, 192).png().toFile(path('../public/icon-192.png')),
  sharp(source).resize(512, 512).png().toFile(path('../public/icon-512.png')),
  sharp(social).png().toFile(path('../public/og-image.png'))
]);

// Keep the conventional /favicon.ico URL valid alongside the existing PNG/SVG.
// Modern ICO containers may hold lossless PNG images at multiple resolutions.
const icoSizes = [16, 32, 64, 128];
const icoPngs = await Promise.all(icoSizes.map(size => sharp(source).resize(size,size).png().toBuffer()));
const icoHeader = Buffer.alloc(6 + 16 * icoSizes.length);
icoHeader.writeUInt16LE(1, 2);
icoHeader.writeUInt16LE(icoSizes.length, 4);
let offset = icoHeader.length;
for (let i=0; i<icoSizes.length; i++) {
  const entry = 6 + 16*i;
  icoHeader.writeUInt8(icoSizes[i], entry);
  icoHeader.writeUInt8(icoSizes[i], entry+1);
  icoHeader.writeUInt16LE(1, entry+4);
  icoHeader.writeUInt16LE(32, entry+6);
  icoHeader.writeUInt32LE(icoPngs[i].length, entry+8);
  icoHeader.writeUInt32LE(offset, entry+12);
  offset += icoPngs[i].length;
}
await writeFile(path('../public/favicon.ico'), Buffer.concat([icoHeader, ...icoPngs]));

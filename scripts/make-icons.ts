/**
 * Writes the favicon, app icons and PWA icons from the brand mark in src/lib/brand.ts.
 * The outputs are committed, so nothing is generated at request time.
 *
 *   npm run icons
 */
import { mkdir, writeFile } from "node:fs/promises";
import { join } from "node:path";
import sharp from "sharp";
import { BRAND, MARK_PATH, MARK_VIEWBOX } from "../src/lib/brand";

const root = join(__dirname, "..");

/**
 * An icon as SVG: the white mark centred on a green tile.
 * `radius` is the corner radius as a share of the size (0 = full bleed square),
 * `scale` is the mark's height as a share of the size.
 */
function iconSvg(size: number, { radius, scale }: { radius: number; scale: number }) {
  const h = size * scale;
  const w = (h * MARK_VIEWBOX.width) / MARK_VIEWBOX.height;
  const k = h / MARK_VIEWBOX.height;
  // The leaves make the mark top-right heavy; nudge it left a touch so it reads as centred.
  const x = (size - w) / 2 - size * 0.01;
  const y = (size - h) / 2;
  return `<svg xmlns="http://www.w3.org/2000/svg" width="${size}" height="${size}" viewBox="0 0 ${size} ${size}">
<rect width="${size}" height="${size}" rx="${size * radius}" fill="${BRAND.leaf600}"/>
<path transform="translate(${x.toFixed(2)} ${y.toFixed(2)}) scale(${k.toFixed(5)})" fill="#fff" d="${MARK_PATH}"/>
</svg>`;
}

const png = (svg: string, size: number) =>
  sharp(Buffer.from(svg), { density: 72 * Math.max(1, 512 / size) })
    .resize(size, size)
    .png({ compressionLevel: 9 })
    .toBuffer();

/** Packs PNGs into a .ico (PNG-compressed entries, supported by every current browser). */
function ico(images: { size: number; data: Buffer }[]) {
  const header = Buffer.alloc(6);
  header.writeUInt16LE(0, 0);
  header.writeUInt16LE(1, 2);
  header.writeUInt16LE(images.length, 4);
  const dir = Buffer.alloc(16 * images.length);
  let offset = 6 + dir.length;
  images.forEach(({ size, data }, i) => {
    const o = i * 16;
    dir.writeUInt8(size >= 256 ? 0 : size, o);
    dir.writeUInt8(size >= 256 ? 0 : size, o + 1);
    dir.writeUInt8(0, o + 2);
    dir.writeUInt8(0, o + 3);
    dir.writeUInt16LE(1, o + 4);
    dir.writeUInt16LE(32, o + 6);
    dir.writeUInt32LE(data.length, o + 8);
    dir.writeUInt32LE(offset, o + 12);
    offset += data.length;
  });
  return Buffer.concat([header, dir, ...images.map((i) => i.data)]);
}

async function main() {
  const rounded = { radius: 0.22, scale: 0.68 };
  // Small sizes get a bigger mark so the leaves survive at 16px.
  const tiny = { radius: 0.2, scale: 0.8 };
  // Full-bleed squares: iOS and Android apply their own mask. Maskable keeps the mark in the 80% safe zone.
  const bleed = { radius: 0, scale: 0.62 };
  const maskable = { radius: 0, scale: 0.5 };

  await mkdir(join(root, "public/icons"), { recursive: true });

  const outputs: [string, Buffer | string][] = [
    ["src/app/icon.svg", iconSvg(64, tiny)],
    [
      "src/app/favicon.ico",
      ico(await Promise.all([16, 32, 48].map(async (size) => ({ size, data: await png(iconSvg(size, tiny), size) })))),
    ],
    ["src/app/apple-icon.png", await png(iconSvg(180, bleed), 180)],
    ["public/icons/icon-192.png", await png(iconSvg(192, rounded), 192)],
    ["public/icons/icon-512.png", await png(iconSvg(512, rounded), 512)],
    ["public/icons/icon-maskable-512.png", await png(iconSvg(512, maskable), 512)],
  ];
  for (const [file, data] of outputs) {
    await writeFile(join(root, file), data);
    console.log("wrote", file);
  }
}

main().catch((e) => {
  console.error(e);
  process.exit(1);
});

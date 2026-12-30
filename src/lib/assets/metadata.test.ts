import { readdirSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
import { expect, test } from 'vitest';

/** Everything a visitor can download: phone photos carry where they were taken. */
const ROOTS = ['static', 'src/lib/assets'];
/** How JPEG, WebP and PNG files, and XMP in any of them, mark embedded metadata. */
const MARKERS = ['Exif\0\0', 'EXIF', 'eXIf', 'http://ns.adobe.com/xap/'];

const images = ROOTS.flatMap((root) =>
  readdirSync(root, { recursive: true, encoding: 'utf8' })
    .filter((file) => /\.(jpe?g|webp|png|avif|heic)$/i.test(file))
    .map((file) => join(root, file))
);

test.each(images)('%s carries no camera or location metadata', (file) => {
  const bytes = readFileSync(file);
  expect(MARKERS.filter((marker) => bytes.includes(marker, 0, 'latin1'))).toEqual([]);
});

// Share images (1200x630 PNG) for blog posts, drawn at build time from the title: Manrope on the
// site's dark background, with the logo and a signal-yellow mark. Manrope has no Korean or
// Japanese letters, so those posts share the English image (blog.js decides).

import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import satori from 'satori';
import { Resvg } from '@resvg/resvg-js';

const file = (path) => readFileSync(resolve(import.meta.dirname, path));
let fonts;
let logo;

const el = (type, style, children) => ({ type, props: { style, children } });

/** @returns {Promise<Buffer>} PNG */
export async function card(title, kicker) {
  // One family per character set, listed in fontFamily, so letters missing from Latin come from the others.
  fonts ??= ['latin', 'latin-ext', 'cyrillic'].flatMap((set) =>
    [500, 800].map((weight) => ({ name: `Manrope ${set}`, weight, style: 'normal', data: file(`node_modules/@fontsource/manrope/files/manrope-${set}-${weight}-normal.woff`) })),
  );
  logo ??= `data:image/svg+xml;base64,${file('public/brand/tripframe-horizontal-reversed.svg').toString('base64')}`;
  const size = title.length < 40 ? 76 : title.length < 70 ? 62 : 52;
  const svg = await satori(
    el('div', { width: 1200, height: 630, boxSizing: 'border-box', display: 'flex', flexDirection: 'column', justifyContent: 'space-between', padding: 80, backgroundColor: '#17191e', color: '#f6f4ee', fontFamily: '"Manrope latin", "Manrope latin-ext", "Manrope cyrillic"' }, [
      { type: 'img', props: { src: logo, width: 194, height: 44 } },
      el('div', { fontSize: size, fontWeight: 800, lineHeight: 1.08, letterSpacing: -1.5, maxWidth: 1000 }, title),
      el('div', { display: 'flex', alignItems: 'center', fontSize: 28, fontWeight: 500, color: '#a9abb2' }, [
        el('div', { width: 56, height: 8, borderRadius: 4, backgroundColor: '#ffc21a', marginRight: 20 }),
        el('div', {}, kicker),
      ]),
    ]),
    { width: 1200, height: 630, fonts },
  );
  return new Resvg(svg, { fitTo: { mode: 'width', value: 1200 } }).render().asPng();
}

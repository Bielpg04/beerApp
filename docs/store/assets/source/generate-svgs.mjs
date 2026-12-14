// Generates the BeerApp icon SVGs (taproom palette). Usage: node gen.mjs <outdir>
import { mkdirSync, writeFileSync } from 'node:fs';

const out = process.argv[2];
mkdirSync(out, { recursive: true });

const c = {
  amber100: '#FDEBC0',
  amber400: '#F2B42C',
  amber500: '#E09A12',
  amber600: '#B87A0A',
  stout900: '#1A1410',
  stout700: '#30261E',
  foam50: '#FFFDF8',
  foam200: '#EAE2D4',
};

// Pint glass + foam, drawn on a 1024 canvas, visually centred on (512, 512).
const GLASS = 'M296 352 L728 352 L680 828 Q677 860 645 860 L379 860 Q347 860 344 828 Z';
const FOAM_CIRCLES = [
  [338, 318, 78],
  [462, 270, 96],
  [596, 290, 88],
  [700, 334, 62],
];
const FOAM_BAND = 'M304 330 L720 330 L720 382 Q512 424 304 382 Z';

function glyph({ beer, highlight, foam, foamShade, bubbles, mono }) {
  const foamShapes = [
    `<path d="${FOAM_BAND}" fill="${foam}"/>`,
    ...FOAM_CIRCLES.map(([x, y, r]) => `<circle cx="${x}" cy="${y}" r="${r}" fill="${foam}"/>`),
  ].join('');
  if (mono) {
    return `<path d="${GLASS}" fill="${beer}"/>${foamShapes}`;
  }
  return [
    `<path d="${GLASS}" fill="${beer}"/>`,
    // left-side light streak
    `<path d="M352 420 L392 420 L376 800 L362 800 Z" fill="${highlight}" opacity="0.55"/>`,
    // bubbles
    `<circle cx="560" cy="560" r="14" fill="${bubbles}" opacity="0.8"/>`,
    `<circle cx="604" cy="660" r="10" fill="${bubbles}" opacity="0.7"/>`,
    `<circle cx="540" cy="740" r="8" fill="${bubbles}" opacity="0.6"/>`,
    `<circle cx="632" cy="500" r="9" fill="${bubbles}" opacity="0.7"/>`,
    foamShapes,
    // soft shade under the foam
    `<path d="M304 382 Q512 424 720 382 L718 398 Q512 440 306 398 Z" fill="${foamShade}"/>`,
  ].join('');
}

const color = {
  beer: c.amber500,
  highlight: c.amber400,
  foam: c.foam50,
  foamShade: c.foam200,
  bubbles: c.amber100,
};

const svg = (w, h, body, bg) =>
  `<svg xmlns="http://www.w3.org/2000/svg" width="${w}" height="${h}" viewBox="0 0 ${w} ${h}">` +
  (bg ? `<rect width="${w}" height="${h}" fill="${bg}"/>` : '') +
  body +
  `</svg>`;

const scaled = (s, body, cx = 512, cy = 512) =>
  `<g transform="translate(${cx} ${cy}) scale(${s}) translate(-512 -512)">${body}</g>`;

const files = {
  // App Store / Play / Expo default icon: full-bleed, no transparency.
  'icon.svg': svg(1024, 1024, scaled(0.92, glyph(color)), c.stout900),
  // Android adaptive: content inside the 66% safe zone.
  'android-icon-foreground.svg': svg(1024, 1024, scaled(0.6, glyph(color))),
  'android-icon-background.svg': svg(1024, 1024, '', c.stout900),
  'android-icon-monochrome.svg': svg(
    1024,
    1024,
    scaled(0.6, glyph({ beer: '#FFFFFF', foam: '#FFFFFF', mono: true })),
  ),
  // Splash: glyph on transparent, shown on a stout background.
  'splash-icon.svg': svg(1024, 1024, scaled(1, glyph(color))),
  'favicon.svg': svg(1024, 1024, scaled(0.95, glyph(color)), c.stout900),
  // iOS Icon Composer layer: glyph only, cropped to its bounds (points on a 1024 canvas).
  'glass.svg': `<svg xmlns="http://www.w3.org/2000/svg" width="520" height="696" viewBox="242 170 520 696">${glyph(color)}</svg>`,
};

// Google Play feature graphic 1024x500, drawn at the top of a square canvas
// (Quick Look renders square thumbnails; crop to 1024x500 afterwards).
const taglines = {
  ca: 'Les teves cerveses i amics',
  es: 'Tus cervezas y amigos',
  en: 'Your beers and friends',
};
for (const [lang, tagline] of Object.entries(taglines)) {
  files[`feature-graphic-${lang}.svg`] = svg(
    1024,
    1024,
    [
      `<rect y="262" width="1024" height="500" fill="${c.stout900}"/>`,
      `<g transform="translate(0 262)">`,
      `<circle cx="250" cy="250" r="190" fill="${c.stout700}"/>`,
      scaled(0.42, glyph(color), 250, 262),
      `<text x="480" y="236" font-family="Helvetica Neue, Helvetica, Arial, sans-serif" font-size="96" font-weight="700" fill="${c.foam50}">BeerApp</text>`,
      `<text x="484" y="300" font-family="Helvetica Neue, Helvetica, Arial, sans-serif" font-size="36" fill="${c.amber400}">${tagline}</text>`,
      `</g>`,
    ].join(''),
  );
}

for (const [name, body] of Object.entries(files)) writeFileSync(`${out}/${name}`, body + '\n');
console.log(Object.keys(files).join('\n'));

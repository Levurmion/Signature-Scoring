import { mkdir, writeFile } from 'node:fs/promises';
import path from 'node:path';

import { Resvg } from '@resvg/resvg-js';

type Point = { readonly x: number; readonly y: number };

type Glyph = 'Hump' | 'DoubleHump' | 'Ascender' | 'Descender' | 'Eye' | 'Spike';

type Style = {
  readonly slant: number;
  readonly xHeight: number;
  readonly letterWidth: number;
  readonly jitter: number;
  readonly rotation: number;
  readonly strokeWidth: number;
  readonly ink: string;
  readonly paper: string;
};

const SIZE = 500;
const MARGIN = 40;
const COUNT = 20;
const OUT_DIR = path.resolve(import.meta.dirname, '..', 'images');

const GLYPHS: readonly [Glyph, ...Glyph[]] = [
  'Hump',
  'DoubleHump',
  'Ascender',
  'Descender',
  'Eye',
  'Spike',
];
const INKS = ['#111111', '#1a1f4d', '#0b2a6b', '#22223b', '#2b1d0e'] as const;
const PAPERS = ['#ffffff', '#fbfaf6', '#f7f5ee', '#fdfdfb'] as const;

const mix = (h: number, v: number): number => {
  const a = Math.imul(h ^ (v + 0x9e3779b9), 0x85ebca6b);
  const b = Math.imul(a ^ (a >>> 13), 0xc2b2ae35);
  return (b ^ (b >>> 16)) >>> 0;
};

const rand = (...keys: readonly number[]): number =>
  keys.reduce((h, k) => mix(h, k), 0x2545f491) / 0x1_0000_0000;

const between = (lo: number, hi: number, ...keys: readonly number[]): number =>
  lo + (hi - lo) * rand(...keys);

const pick = <A>(items: readonly [A, ...A[]], ...keys: readonly number[]): A =>
  items[Math.floor(rand(...keys) * items.length)] ?? items[0];

const makeStyle = (sig: number): Style => ({
  slant: between(-0.1, 0.55, sig, 1),
  xHeight: between(14, 26, sig, 2),
  letterWidth: between(10, 20, sig, 3),
  jitter: between(0.05, 0.3, sig, 4),
  rotation: between(-12, 8, sig, 5),
  strokeWidth: between(1.8, 4.2, sig, 6),
  ink: pick(INKS, sig, 7),
  paper: pick(PAPERS, sig, 8),
});

const GLYPH_SHAPES: Readonly<Record<Glyph, readonly Point[]>> = {
  Hump: [
    { x: 0.2, y: -1 },
    { x: 0.55, y: -0.9 },
    { x: 1, y: 0 },
  ],
  DoubleHump: [
    { x: 0.15, y: -1 },
    { x: 0.45, y: -0.2 },
    { x: 0.7, y: -1 },
    { x: 1.2, y: 0 },
  ],
  Ascender: [
    { x: 0.6, y: -2.6 },
    { x: 0.15, y: -2.2 },
    { x: 0.45, y: 0 },
    { x: 1, y: -0.3 },
  ],
  Descender: [
    { x: 0.5, y: -0.8 },
    { x: 0.55, y: 1.4 },
    { x: 0.1, y: 1.1 },
    { x: 1, y: -0.4 },
  ],
  Eye: [
    { x: 0.7, y: -0.8 },
    { x: 0.25, y: -0.55 },
    { x: 1, y: 0 },
  ],
  Spike: [
    { x: 0.45, y: -1.5 },
    { x: 0.6, y: 0 },
  ],
};

const glyphPoints = (glyph: Glyph, x: number, w: number, h: number): readonly Point[] =>
  GLYPH_SHAPES[glyph].map((p) => ({ x: x + p.x * w, y: p.y * h }));

const capitalPoints = (sig: number, word: number, x: number, h: number): readonly Point[] => {
  const height = h * between(2.6, 3.8, sig, word, 10);
  const width = h * between(1.2, 2.2, sig, word, 11);
  return [
    { x: x + 0.1 * width, y: -0.3 * h },
    { x: x + 0.4 * width, y: -height },
    { x: x + 0.2 * width, y: -0.4 * height },
    { x: x + 0.8 * width, y: -0.85 * height },
    { x: x + width, y: -0.3 * h },
  ];
};

const wordPoints = (sig: number, word: number, start: number, style: Style): readonly Point[] => {
  const letterCount = Math.floor(between(3, 9, sig, word, 20));
  const capital = capitalPoints(sig, word, start, style.xHeight);
  const capitalEnd = capital.at(-1)?.x ?? start;

  const letters = Array.from({ length: letterCount }, (_, i) => ({
    glyph: pick(GLYPHS, sig, word, i, 21),
    width: style.letterWidth * between(0.7, 1.4, sig, word, i, 22),
  })).reduce<{ readonly x: number; readonly points: readonly Point[] }>(
    (acc, letter) => ({
      x: acc.x + letter.width,
      points: [...acc.points, ...glyphPoints(letter.glyph, acc.x, letter.width, style.xHeight)],
    }),
    { x: capitalEnd, points: [] },
  ).points;

  const lead: Point = { x: start - style.letterWidth * 0.5, y: style.xHeight * 0.2 };
  const raw = [lead, ...capital, ...letters];

  return raw.map((p, i) => ({
    x: p.x + style.letterWidth * style.jitter * between(-1, 1, sig, word, i, 30),
    y: p.y + style.xHeight * style.jitter * between(-1, 1, sig, word, i, 31),
  }));
};

const flourishPoints = (sig: number, from: number, to: number, h: number): readonly Point[] => {
  const depth = h * between(0.8, 2, sig, 40);
  return [
    { x: from + (to - from) * 0.05, y: depth },
    { x: from + (to - from) * 0.5, y: depth * between(1, 1.6, sig, 41) },
    { x: to, y: depth * between(0.2, 0.9, sig, 42) },
    { x: to + h * between(0.5, 2, sig, 43), y: -h * between(0, 1.2, sig, 44) },
  ];
};

const toSvgPath = (points: readonly Point[]): string => {
  const [first] = points;
  const segments = points.slice(0, -1).map((p1, i) => {
    const p0 = points[i - 1] ?? p1;
    const p2 = points[i + 1] ?? p1;
    const p3 = points[i + 2] ?? p2;
    const c1 = { x: p1.x + (p2.x - p0.x) / 6, y: p1.y + (p2.y - p0.y) / 6 };
    const c2 = { x: p2.x - (p3.x - p1.x) / 6, y: p2.y - (p3.y - p1.y) / 6 };
    return `C ${c1.x.toFixed(2)} ${c1.y.toFixed(2)} ${c2.x.toFixed(2)} ${c2.y.toFixed(2)} ${p2.x.toFixed(2)} ${p2.y.toFixed(2)}`;
  });
  return first ? `M ${first.x.toFixed(2)} ${first.y.toFixed(2)} ${segments.join(' ')}` : '';
};

const strokesFor = (sig: number, style: Style): readonly (readonly Point[])[] => {
  const wordCount = Math.floor(between(1, 3.99, sig, 50));
  const words = Array.from({ length: wordCount }).reduce<{
    readonly x: number;
    readonly strokes: readonly (readonly Point[])[];
  }>(
    (acc, _, w) => {
      const stroke = wordPoints(sig, w, acc.x, style);
      const end = Math.max(...stroke.map((p) => p.x));
      return {
        x: end + style.letterWidth * between(1, 2.5, sig, w, 51),
        strokes: [...acc.strokes, stroke],
      };
    },
    { x: 0, strokes: [] },
  ).strokes;

  const allX = words.flat().map((p) => p.x);
  const hasFlourish = rand(sig, 52) < 0.7;
  const flourish = hasFlourish
    ? [flourishPoints(sig, Math.min(...allX), Math.max(...allX), style.xHeight)]
    : [];
  return [...words, ...flourish];
};

const slanted =
  (style: Style) =>
  (p: Point): Point => ({ x: p.x - p.y * style.slant, y: p.y });

const rotated =
  (deg: number) =>
  (p: Point): Point => {
    const r = (deg * Math.PI) / 180;
    return { x: p.x * Math.cos(r) - p.y * Math.sin(r), y: p.x * Math.sin(r) + p.y * Math.cos(r) };
  };

const fitToCanvas = (
  strokes: readonly (readonly Point[])[],
): { readonly strokes: readonly (readonly Point[])[]; readonly scale: number } => {
  const all = strokes.flat();
  const xs = all.map((p) => p.x);
  const ys = all.map((p) => p.y);
  const [minX, maxX, minY, maxY] = [
    Math.min(...xs),
    Math.max(...xs),
    Math.min(...ys),
    Math.max(...ys),
  ];
  const usable = SIZE - 2 * MARGIN;
  const scale = Math.min(usable / (maxX - minX), usable / (maxY - minY));
  const offsetX = (SIZE - (maxX - minX) * scale) / 2;
  const offsetY = (SIZE - (maxY - minY) * scale) / 2;
  return {
    scale,
    strokes: strokes.map((s) =>
      s.map((p) => ({ x: (p.x - minX) * scale + offsetX, y: (p.y - minY) * scale + offsetY })),
    ),
  };
};

const signatureSvg = (sig: number): string => {
  const style = makeStyle(sig);
  const transformed = strokesFor(sig, style).map((s) =>
    s.map(slanted(style)).map(rotated(style.rotation)),
  );
  const { strokes, scale } = fitToCanvas(transformed);
  const width = Math.min(style.strokeWidth * Math.sqrt(scale / 4), 7).toFixed(2);
  const paths = strokes
    .map(
      (s) =>
        `<path d="${toSvgPath(s)}" fill="none" stroke="${style.ink}" stroke-width="${width}" stroke-linecap="round" stroke-linejoin="round" />`,
    )
    .join('\n  ');
  return `<svg xmlns="http://www.w3.org/2000/svg" width="${SIZE}" height="${SIZE}" viewBox="0 0 ${SIZE} ${SIZE}">
  <rect width="${SIZE}" height="${SIZE}" fill="${style.paper}" />
  ${paths}
</svg>`;
};

const renderPng = (svg: string): Buffer =>
  new Resvg(svg, { fitTo: { mode: 'width', value: SIZE } }).render().asPng();

await mkdir(OUT_DIR, { recursive: true });
await Promise.all(
  Array.from({ length: COUNT }, (_, i) => i + 1).map((n) =>
    writeFile(
      path.join(OUT_DIR, `signature-${String(n).padStart(2, '0')}.png`),
      renderPng(signatureSvg(n)),
    ),
  ),
);
console.log(`Wrote ${COUNT} signatures to ${OUT_DIR}`);

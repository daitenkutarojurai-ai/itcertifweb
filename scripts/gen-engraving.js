#!/usr/bin/env node
/**
 * scripts/gen-engraving.js — writes src/assets/engraving.svg, the fine line rosette behind the
 * dark page heads. It is the pattern printed on certificates (guilloche): one waved ring, turned
 * many times by a fraction of its period. Run it only to change the drawing.
 */
const fs = require('fs');
const path = require('path');

// [radius, height of the wave, waves per turn, number of turned copies, opacity]
const RINGS = [
  [470, 28, 36, 9, 0.55], [392, 46, 18, 14, 0.6], [286, 54, 12, 16, 0.7], [176, 46, 8, 16, 0.8], [86, 34, 6, 12, 0.9],
];
const ring = (R, a, n) => {
  const steps = n * 10, pt = (i) => {
    const t = (i / steps) * 2 * Math.PI, r = R + a * Math.sin(n * t);
    return [r * Math.cos(t), r * Math.sin(t)];
  };
  // Quadratic curves through the midpoints: smooth with few points.
  const mid = (i) => { const [a1, b1] = pt(i), [a2, b2] = pt(i + 1); return [(a1 + a2) / 2, (b1 + b2) / 2]; };
  const f = (p) => p.map((v) => Math.round(v * 10) / 10).join(' ');
  let d = `M${f(mid(0))}`;
  for (let i = 1; i <= steps; i++) d += `Q${f(pt(i))} ${f(mid(i))}`;
  return `${d}Z`;
};
const defs = RINGS.map(([R, a, n], i) => `<path id="r${i}" d="${ring(R, a, n)}"/>`).join('');
const uses = RINGS.map(([, , n, k, o], i) => `<g opacity="${o}">${Array.from({ length: k }, (_, j) => `<use href="#r${i}"${j ? ` transform="rotate(${((360 / n) * j / k).toFixed(3)})"` : ''}/>`).join('')}</g>`).join('');
const svg = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="-505 -505 1010 1010" fill="none" stroke="#7CC7DE" stroke-width=".7"><defs>${defs}</defs>${uses}</svg>\n`;
const out = path.resolve(__dirname, '../src/assets/engraving.svg');
fs.writeFileSync(out, svg);
console.log(`gen-engraving: ${svg.length} bytes`);

// Vẽ hình top-down SVG cho cube 2×2 (Ortega OLL, Ortega PBL, CLL)
import { Cube, LL_COLORS } from './sim.js';
import { invertAlg } from './notation.js';

const diagramCache = new Map();

export function diagram2x2(alg, { mode = 'cll', size = 100 } = {}) {
  const key = `${mode}|${size}|${alg}`;
  if (diagramCache.has(key)) return diagramCache.get(key);

  const st = new Cube(2).apply(invertAlg(alg || ''));
  const parts = [
    '<rect x="16" y="16" width="88" height="88" rx="6" fill="#101318"/>'
  ];

  for (const s of st.stickers) {
    if (s.pos[1] !== 1) continue;
    const col = (s.pos[0] + 1) / 2; // 0 hoặc 1
    const row = (s.pos[2] + 1) / 2; // 0 hoặc 1
    const nk = s.normal.join(',');

    let color;
    if (mode === 'ortega-oll') {
      color = s.face === 'U' ? LL_COLORS.U : '#475569';
    } else {
      color = LL_COLORS[s.face] || '#64748b';
    }

    if (nk === '0,1,0') {
      parts.push(
        `<rect x="${20 + col * 41}" y="${20 + row * 41}" width="39" height="39" rx="4" fill="${color}"/>`
      );
    } else if (nk === '0,0,1') {
      parts.push(
        `<rect x="${20 + col * 41}" y="106" width="39" height="9" rx="2.5" fill="${color}" stroke="#101318" stroke-width="1"/>`
      );
    } else if (nk === '0,0,-1') {
      parts.push(
        `<rect x="${20 + col * 41}" y="5" width="39" height="9" rx="2.5" fill="${color}" stroke="#101318" stroke-width="1"/>`
      );
    } else if (nk === '-1,0,0') {
      parts.push(
        `<rect x="5" y="${20 + row * 41}" width="9" height="39" rx="2.5" fill="${color}" stroke="#101318" stroke-width="1"/>`
      );
    } else if (nk === '1,0,0') {
      parts.push(
        `<rect x="106" y="${20 + row * 41}" width="9" height="39" rx="2.5" fill="${color}" stroke="#101318" stroke-width="1"/>`
      );
    }
  }

  const svg = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 120 120" width="${size}" height="${size}">${parts.join('')}</svg>`;
  diagramCache.set(key, svg);
  return svg;
}

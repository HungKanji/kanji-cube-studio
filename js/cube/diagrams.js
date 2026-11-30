// Vẽ hình top-down LL (PLL, OLL, COLL) kèm AUF tối ưu
import { Cube, LL_COLORS } from './sim.js';
import { invertAlg } from './notation.js';

const U_SLOTS = [
  { pos: [-2, 2, -2], isCorner: true },
  { pos: [0, 2, -2], isCorner: false },
  { pos: [2, 2, -2], isCorner: true },
  { pos: [-2, 2, 0], isCorner: false },
  { pos: [2, 2, 0], isCorner: false },
  { pos: [-2, 2, 2], isCorner: true },
  { pos: [0, 2, 2], isCorner: false },
  { pos: [2, 2, 2], isCorner: true }
];

const FACE_NORMALS = {
  U: [0, 1, 0],
  D: [0, -1, 0],
  F: [0, 0, 1],
  B: [0, 0, -1],
  R: [1, 0, 0],
  L: [-1, 0, 0]
};

const AUF_LIST = ['', 'U', 'U2', "U'"];
const analysisCache = new Map();

function posEq(a, b) {
  return a[0] === b[0] && a[1] === b[1] && a[2] === b[2];
}

function computeDisplacements(cube) {
  const centers = cube.getCenterFaces();
  const faceToNormal = {};
  for (const nk of Object.keys(centers)) {
    faceToNormal[centers[nk]] = nk.split(',').map(Number);
  }

  let corners = 0;
  let edges = 0;
  const moves = [];

  for (const slot of U_SLOTS) {
    const home = [0, 0, 0];
    for (const s of cube.stickers) {
      if (posEq(s.pos, slot.pos)) {
        const n = faceToNormal[s.face] || FACE_NORMALS[s.face];
        if (n) {
          home[0] += n[0] * 2;
          home[1] += n[1] * 2;
          home[2] += n[2] * 2;
        }
      }
    }
    if (!posEq(home, slot.pos)) {
      if (slot.isCorner) corners++;
      else edges++;
      moves.push({
        from: [slot.pos[0] / 2, slot.pos[2] / 2],
        to: [home[0] / 2, home[2] / 2]
      });
    }
  }
  return { corners, edges, total: corners + edges, moves };
}

function isScoreBetter(a, b) {
  if (a[0] !== b[0]) return a[0] < b[0];
  if (a[1] !== b[1]) return a[1] < b[1];
  return a[2] < b[2];
}

export function analyzeLL(alg, type = 'pll') {
  const cacheKey = `${type}|${alg}`;
  if (analysisCache.has(cacheKey)) return analysisCache.get(cacheKey);

  const solved = new Cube(3);
  if (type === 'oll') {
    const st = solved.apply(invertAlg(alg));
    const res = {
      alg,
      displayAlg: alg,
      state: st,
      preAuf: '',
      postAuf: '',
      displacedCorners: 0,
      displacedEdges: 0,
      moves: []
    };
    analysisCache.set(cacheKey, res);
    return res;
  }

  let bestScore = null;
  let bestK = 0;
  let bestM = 0;
  let bestState = null;
  let bestDisp = null;

  for (let k = 0; k < AUF_LIST.length; k++) {
    for (let m = 0; m < AUF_LIST.length; m++) {
      const pre = AUF_LIST[k];
      const post = AUF_LIST[m];
      const parts = [];
      if (pre) parts.push(pre);
      parts.push(alg);
      if (post) parts.push(post);
      const full = parts.join(' ');
      const st = solved.apply(invertAlg(full));
      const disp = computeDisplacements(st);
      const score = [disp.total, Math.max(disp.corners, disp.edges), (k ? 1 : 0) + (m ? 1 : 0)];
      if (!bestScore || isScoreBetter(score, bestScore)) {
        bestScore = score;
        bestK = k;
        bestM = m;
        bestState = st;
        bestDisp = disp;
      }
    }
  }

  const preAuf = AUF_LIST[bestK];
  const postAuf = AUF_LIST[bestM];
  const dp = [];
  if (preAuf) dp.push(`(${preAuf})`);
  dp.push(alg);
  if (postAuf) dp.push(`(${postAuf})`);

  const res = {
    alg,
    displayAlg: dp.join(' '),
    state: bestState,
    preAuf,
    postAuf,
    displacedCorners: bestDisp.corners,
    displacedEdges: bestDisp.edges,
    moves: bestDisp.moves
  };
  analysisCache.set(cacheKey, res);
  return res;
}

function buildArrowsSVG(moves) {
  const used = new Array(moves.length).fill(false);
  const segs = [];
  const key = (xz) => `${xz[0]},${xz[1]}`;

  for (let i = 0; i < moves.length; i++) {
    if (used[i]) continue;
    const m = moves[i];
    let rev = -1;
    for (let j = i + 1; j < moves.length; j++) {
      if (!used[j] && key(moves[j].from) === key(m.to) && key(moves[j].to) === key(m.from)) {
        rev = j;
        break;
      }
    }
    used[i] = true;
    if (rev !== -1) {
      used[rev] = true;
      segs.push({ from: m.from, to: m.to, bi: true });
    } else {
      segs.push({ from: m.from, to: m.to, bi: false });
    }
  }

  const center = (xz) => ({ x: 30 + (xz[0] + 1) * 30, y: 30 + (xz[1] + 1) * 30 });
  const head = (tx, ty, ux, uy, len, hw) => {
    const bx = tx - ux * len;
    const by = ty - uy * len;
    const px = -uy * hw;
    const py = ux * hw;
    return `${tx.toFixed(1)},${ty.toFixed(1)} ${(bx + px).toFixed(1)},${(by + py).toFixed(1)} ${(bx - px).toFixed(1)},${(by - py).toFixed(1)}`;
  };

  const wParts = [];
  const bParts = [];
  const trim = 7.5;
  const hLen = 7.8;
  const hW = 4.2;

  for (const s of segs) {
    const a = center(s.from);
    const b = center(s.to);
    const dx = b.x - a.x;
    const dy = b.y - a.y;
    const d = Math.hypot(dx, dy);
    if (d < 1) continue;
    const ux = dx / d;
    const uy = dy / d;

    const stX = a.x + ux * trim;
    const stY = a.y + uy * trim;
    const enX = b.x - ux * trim;
    const enY = b.y - uy * trim;
    const lX1 = s.bi ? stX + ux * hLen * 0.6 : stX;
    const lY1 = s.bi ? stY + uy * hLen * 0.6 : stY;
    const lX2 = enX - ux * hLen * 0.6;
    const lY2 = enY - uy * hLen * 0.6;

    wParts.push(`<line x1="${lX1.toFixed(1)}" y1="${lY1.toFixed(1)}" x2="${lX2.toFixed(1)}" y2="${lY2.toFixed(1)}" stroke="#fff" stroke-width="4.6" stroke-linecap="round"/>`);
    bParts.push(`<line x1="${lX1.toFixed(1)}" y1="${lY1.toFixed(1)}" x2="${lX2.toFixed(1)}" y2="${lY2.toFixed(1)}" stroke="#111" stroke-width="2.4" stroke-linecap="round"/>`);

    const pEnd = head(enX, enY, ux, uy, hLen, hW);
    wParts.push(`<polygon points="${pEnd}" fill="#fff" stroke="#fff" stroke-width="2" stroke-linejoin="round"/>`);
    bParts.push(`<polygon points="${pEnd}" fill="#111"/>`);

    if (s.bi) {
      const pStart = head(stX, stY, -ux, -uy, hLen, hW);
      wParts.push(`<polygon points="${pStart}" fill="#fff" stroke="#fff" stroke-width="2" stroke-linejoin="round"/>`);
      bParts.push(`<polygon points="${pStart}" fill="#111"/>`);
    }
  }
  return `<g>${wParts.join('')}</g><g>${bParts.join('')}</g>`;
}

export function llDiagram(alg, { type = 'pll', size = 110 } = {}) {
  const info = analyzeLL(alg, type);
  const st = info.state;
  const rects = ['<rect x="14" y="14" width="92" height="92" rx="4" fill="#101318"/>'];

  for (const s of st.stickers) {
    if (s.pos[1] !== 2) continue;
    const col = s.pos[0] / 2 + 1;
    const row = s.pos[2] / 2 + 1;
    const nk = s.normal.join(',');

    let color;
    if (type === 'oll') {
      color = s.face === 'U' ? LL_COLORS.U : '#475569';
    } else {
      color = LL_COLORS[s.face] || '#64748b';
    }

    if (nk === '0,1,0') {
      rects.push(`<rect x="${16 + col * 30}" y="${16 + row * 30}" width="28" height="28" rx="2.5" fill="${color}"/>`);
    } else if (nk === '0,0,1') {
      rects.push(`<rect x="${16 + col * 30}" y="107" width="28" height="8" rx="2" fill="${color}" stroke="#101318" stroke-width="1"/>`);
    } else if (nk === '0,0,-1') {
      rects.push(`<rect x="${16 + col * 30}" y="5" width="28" height="8" rx="2" fill="${color}" stroke="#101318" stroke-width="1"/>`);
    } else if (nk === '-1,0,0') {
      rects.push(`<rect x="5" y="${16 + row * 30}" width="8" height="28" rx="2" fill="${color}" stroke="#101318" stroke-width="1"/>`);
    } else if (nk === '1,0,0') {
      rects.push(`<rect x="107" y="${16 + row * 30}" width="8" height="28" rx="2" fill="${color}" stroke="#101318" stroke-width="1"/>`);
    }
  }

  const arrows = type === 'oll' ? '' : buildArrowsSVG(info.moves);
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 120 120" width="${size}" height="${size}">${rects.join('')}${arrows}</svg>`;
}

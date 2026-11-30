// Trình dựng lưới phẳng SVG 2D (36 tam giác) cho Pyraminx
import {
  Pyraminx,
  PYRA_FACES,
  PYRA_COLORS,
  CANONICAL_SLOTS
} from './pyraminx.js';

const SQRT3 = Math.sqrt(3);

function lerp2(v0, v1, v2, bary) {
  const [a, b, c] = bary;
  return [
    (a * v0[0] + b * v1[0] + c * v2[0]) / 3,
    (a * v0[1] + b * v1[1] + c * v2[1]) / 3
  ];
}

function insetTriangle(pts, factor = 0.89) {
  const cx = (pts[0][0] + pts[1][0] + pts[2][0]) / 3;
  const cy = (pts[0][1] + pts[1][1] + pts[2][1]) / 3;
  return pts.map(([x, y]) => [
    cx + (x - cx) * factor,
    cy + (y - cy) * factor
  ]);
}

function ptsAttr(pts) {
  return pts.map(([x, y]) => `${x.toFixed(2)},${y.toFixed(2)}`).join(' ');
}

function buildFace2DVertices() {
  const S = 120;
  const H = (S * SQRT3) / 2;
  const G = 9;
  const cx = 160;
  const topY = 26;

  const dxL = (-G * SQRT3) / 2;
  const dyL = -G * 0.5;
  const dxR = (G * SQRT3) / 2;
  const dyR = -G * 0.5;

  // Thứ tự 3 đỉnh khớp 1-1 với PYRA_FACE_DEFS trong pyraminx.js
  return {
    F: [
      [cx, topY],
      [cx - S / 2, topY + H],
      [cx + S / 2, topY + H]
    ],
    L: [
      [cx + dxL, topY + dyL],
      [cx - S + dxL, topY + dyL],
      [cx - S / 2 + dxL, topY + H + dyL]
    ],
    R: [
      [cx + dxR, topY + dyR],
      [cx + S / 2 + dxR, topY + H + dyR],
      [cx + S + dxR, topY + dyR]
    ],
    D: [
      [cx - S / 2, topY + H + G],
      [cx + S / 2, topY + H + G],
      [cx, topY + 2 * H + G]
    ]
  };
}

const FACE_2D_VERTS = buildFace2DVertices();

const FACE_LABELS_2D = {
  F: { x: 160, y: 98 },
  L: { x: 87, y: 55 },
  R: { x: 233, y: 55 },
  D: { x: 160, y: 175 }
};

export function renderPyraminxNet(pyraOrAlg, opts = {}) {
  const pyra = pyraOrAlg instanceof Pyraminx
    ? pyraOrAlg
    : new Pyraminx().apply(pyraOrAlg || '');

  const colors = opts.colors || PYRA_COLORS;
  const maxWidth = opts.maxWidth || 380;
  const showFaceLabels = opts.showFaceLabels !== false;
  const showVertexLabels = opts.showVertexLabels !== false;

  const elems = [];

  for (const face of PYRA_FACES) {
    const [v0, v1, v2] = FACE_2D_VERTS[face];
    // Khung nền tối cho mỗi mặt tam giác
    elems.push(
      `<polygon points="${ptsAttr([v0, v1, v2])}" fill="#0d1117" stroke="#0d1117" stroke-width="5" stroke-linejoin="round"/>`
    );

    const fIdx = PYRA_FACES.indexOf(face);
    const base = fIdx * 9;
    for (let i = 0; i < 9; i++) {
      const slot = CANONICAL_SLOTS[base + i];
      const sticker = pyra.bySlot[slot.slot];
      const triPts = insetTriangle(
        slot.baryVerts.map((b) => lerp2(v0, v1, v2, b)),
        0.88
      );
      const fill = colors[sticker.color] || '#777';
      elems.push(
        `<polygon points="${ptsAttr(triPts)}" fill="${fill}" stroke="#0b0f17" stroke-width="0.9" stroke-linejoin="round" data-slot="${slot.slot}" data-face="${face}" data-kind="${slot.kind}"/>`
      );
    }
  }

  if (showFaceLabels) {
    for (const face of PYRA_FACES) {
      const p = FACE_LABELS_2D[face];
      elems.push(
        `<text x="${p.x}" y="${p.y}" text-anchor="middle" dominant-baseline="central" font-size="11" font-weight="800" fill="rgba(0,0,0,0.52)" pointer-events="none" style="font-family:var(--mono,monospace);">${face}</text>`
      );
    }
  }

  if (showVertexLabels) {
    const hints = [
      { text: 'U', x: 160, y: 12 },
      { text: 'L', x: 76, y: 146 },
      { text: 'R', x: 244, y: 146 },
      { text: 'B', x: 160, y: 254 }
    ];
    for (const h of hints) {
      elems.push(
        `<text x="${h.x}" y="${h.y}" text-anchor="middle" dominant-baseline="central" font-size="11" font-weight="700" fill="var(--muted,#8b949e)" pointer-events="none" style="font-family:var(--mono,monospace);">${h.text}</text>`
      );
    }
  }

  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 320 266" style="width:100%;max-width:${maxWidth}px;height:auto;display:block;margin:0 auto;">${elems.join('')}</svg>`;
}

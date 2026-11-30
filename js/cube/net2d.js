import { Cube, WCA_COLORS } from './sim.js';
import { store } from '../core/store.js';

export function renderNet2D(algOrCube, size = 3, eventIsNxN = true) {
  if (!eventIsNxN || size < 2 || size > 7) {
    return `<div class="muted" style="text-align:center;padding:16px;font-size:0.84rem;">Không có hình net cho event này</div>`;
  }

  const scheme = store.get().cubeScheme || WCA_COLORS;
  const cube = algOrCube instanceof Cube ? algOrCube : new Cube(size).apply(algOrCube || '');
  const N = cube.size;

  const cell = N <= 3 ? 16 : N === 4 ? 13 : N === 5 ? 11 : 9;
  const gap = 1.5;
  const faceGap = 5;
  const faceSize = N * cell + (N - 1) * gap;

  const positions = {
    U: [1, 0],
    L: [0, 1],
    F: [1, 1],
    R: [2, 1],
    B: [3, 1],
    D: [1, 2]
  };

  const totalW = 4 * faceSize + 3 * faceGap + 8;
  const totalH = 3 * faceSize + 2 * faceGap + 8;
  const rects = [];

  for (const face of Object.keys(positions)) {
    const [fx, fy] = positions[face];
    const ox = 4 + fx * (faceSize + faceGap);
    const oy = 4 + fy * (faceSize + faceGap);
    const grid = cube.faceGrid(face);

    rects.push(`<rect x="${ox - 1.5}" y="${oy - 1.5}" width="${faceSize + 3}" height="${faceSize + 3}" rx="3" fill="#0d1117"/>`);
    for (let r = 0; r < N; r++) {
      for (let c = 0; c < N; c++) {
        const fChar = grid[r][c];
        const color = scheme[fChar] || '#666';
        const x = ox + c * (cell + gap);
        const y = oy + r * (cell + gap);
        rects.push(`<rect x="${x.toFixed(1)}" y="${y.toFixed(1)}" width="${cell}" height="${cell}" rx="1.8" fill="${color}"/>`);
      }
    }
  }

  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${totalW} ${totalH}" style="width:100%;max-width:280px;height:auto;display:block;margin:0 auto;">${rects.join('')}</svg>`;
}

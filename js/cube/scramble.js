import { initKociemba, isSolverReady, randomStateScramble333 } from '../solver/kociemba.js';

function randItem(arr) {
  return arr[Math.floor(Math.random() * arr.length)];
}

function randMoveSeq(faces, axisOf, length, mods = ['', "'", '2']) {
  const out = [];
  let prevFace = null;
  let prevAxis = null;
  let prev2Face = null;
  let prev2Axis = null;

  for (let i = 0; i < length; i++) {
    let f;
    let guard = 0;
    do {
      f = randItem(faces);
      guard++;
      const ax = axisOf[f];
      const sameFace = f === prevFace;
      const aba = ax === prevAxis && ax === prev2Axis && f === prev2Face;
      if (!sameFace && !aba) break;
    } while (guard < 50);

    out.push(f + randItem(mods));
    prev2Face = prevFace;
    prev2Axis = prevAxis;
    prevFace = f;
    prevAxis = axisOf[f];
  }
  return out.join(' ');
}

const AXIS_333 = { U: 'y', D: 'y', R: 'x', L: 'x', F: 'z', B: 'z' };

function scramble222() {
  return randMoveSeq(['U', 'R', 'F'], AXIS_333, 11);
}

function scrambleNxN(N, len) {
  const faces = ['U', 'D', 'R', 'L', 'F', 'B'];
  const wide2 = ['Uw', 'Rw', 'Fw'];
  const wide3 = ['3Uw', '3Rw', '3Fw'];
  let pool = [...faces];
  if (N >= 4) pool = pool.concat(wide2);
  if (N >= 6) pool = pool.concat(wide3);

  const axisOf = {};
  for (const p of pool) {
    const base = p.replace(/^3/, '').replace(/w$/, '');
    axisOf[p] = AXIS_333[base];
  }
  // Tránh hai move liên tiếp cùng trục & cùng lớp (và tránh A B A cùng trục)
  return randMoveSeq(pool, axisOf, len);
}

function scramblePyram() {
  const body = randMoveSeq(['U', 'L', 'R', 'B'], { U: 'U', L: 'L', R: 'R', B: 'B' }, 11, ['', "'"]);
  const tips = ['u', 'l', 'r', 'b'].filter(() => Math.random() < 0.65).map((t) => t + (Math.random() < 0.5 ? '' : "'"));
  return tips.length ? `${body} ${tips.join(' ')}` : body;
}

function scrambleSkewb() {
  return randMoveSeq(['R', 'L', 'U', 'B'], { R: 'R', L: 'L', U: 'U', B: 'B' }, 11, ['', "'"]);
}

function scrambleMinx() {
  const lines = [];
  for (let l = 0; l < 7; l++) {
    const seq = [];
    for (let i = 0; i < 10; i++) {
      const m = i % 2 === 0 ? 'R' : 'D';
      seq.push(m + (Math.random() < 0.5 ? '++' : '--'));
    }
    seq.push(Math.random() < 0.5 ? 'U' : "U'");
    lines.push(seq.join(' '));
  }
  return lines.join('\n');
}

function scrambleClock() {
  const pins1 = ['UR', 'DR', 'DL', 'UL', 'U', 'R', 'D', 'L', 'ALL'];
  const pins2 = ['U', 'R', 'D', 'L', 'ALL'];
  const fmt = (p) => {
    const v = Math.floor(Math.random() * 12) - 5; // -5..6
    return p + Math.abs(v) + (v >= 0 ? '+' : '-');
  };
  const part1 = pins1.map(fmt).join(' ');
  const part2 = pins2.map(fmt).join(' ');
  return `${part1} y2 ${part2}`;
}

// Square-1: theo dõi hình dạng 2 lớp theo đơn vị 30° (12 đơn vị/lớp; cạnh=1, góc=2)
function canCut(layer) {
  let sum = 0;
  for (const p of layer) {
    sum += p;
    if (sum === 6) return true;
    if (sum > 6) return false;
  }
  return false;
}

function rotateLayer(layer, steps) {
  // steps tính bằng số đơn vị 30°, tìm điểm cắt theo tổng cung
  let s = ((steps % 12) + 12) % 12;
  if (s === 0) return layer.slice();
  // Chuyển sang mảng góc từng mảnh để tìm các góc quay hợp lệ
  return layer; // helper dùng danh sách góc hợp lệ bên dưới
}

function validRotations(layer) {
  // Trả về các giá trị xoay trong [-5..6] giữ ranh giới cắt hợp lệ tại vị trí 0 và 6
  const boundaries = new Set();
  let acc = 0;
  for (const p of layer) {
    boundaries.add(acc);
    acc += p;
  }
  const valid = [];
  for (let d = -5; d <= 6; d++) {
    const posA = ((0 - d) % 12 + 12) % 12;
    const posB = ((6 - d) % 12 + 12) % 12;
    if (boundaries.has(posA) && boundaries.has(posB)) {
      valid.push(d);
    }
  }
  return valid;
}

function splitAndSwapSq1(top, bot, dt, db) {
  // Xây dựng mảng 12 ô với ID mảnh để cắt và hoán đổi nửa bên phải
  const expand = (layer, d) => {
    const out = [];
    const shift = ((d % 12) + 12) % 12;
    let pos = shift;
    layer.forEach((len, idx) => {
      for (let k = 0; k < len; k++) {
        out[(pos + k) % 12] = `${idx}_${len}`;
      }
      pos = (pos + len) % 12;
    });
    return out;
  };
  const compress = (slots) => {
    const lengths = [];
    let i = 0;
    while (i < 12) {
      const id = slots[i];
      let len = 1;
      while (i + len < 12 && slots[i + len] === id) len++;
      lengths.push(len);
      i += len;
    }
    return lengths;
  };

  const tSlots = expand(top, dt);
  const bSlots = expand(bot, db);
  // Hoán đổi nửa 6..11 giữa top và bottom
  const nextT = tSlots.slice(0, 6).concat(bSlots.slice(6, 12));
  const nextB = bSlots.slice(0, 6).concat(tSlots.slice(6, 12));
  return [compress(nextT), compress(nextB)];
}

function scrambleSq1() {
  let top = [2, 1, 2, 1, 2, 1, 2, 1];
  let bot = [1, 2, 1, 2, 1, 2, 1, 2];
  const moves = [];
  for (let i = 0; i < 12; i++) {
    const vt = validRotations(top);
    const vb = validRotations(bot);
    let dt = randItem(vt);
    let db = randItem(vb);
    if (dt === 0 && db === 0) {
      const nonZeroT = vt.filter((x) => x !== 0);
      if (nonZeroT.length) dt = randItem(nonZeroT);
    }
    moves.push(`(${dt},${db})`);
    [top, bot] = splitAndSwapSq1(top, bot, dt, db);
  }
  return moves.join(' / ') + (Math.random() < 0.5 ? ' /' : '');
}

export function randomMoveScramble333() {
  return randMoveSeq(['U', 'D', 'R', 'L', 'F', 'B'], AXIS_333, 25);
}

export async function getScramble(eventId, mbfCount = 3) {
  if (eventId === '333' || eventId === '333oh' || eventId === '333bf' || eventId === '333fm') {
    if (!isSolverReady()) {
      initKociemba().catch(() => {});
      return randomMoveScramble333();
    }
    try {
      return await randomStateScramble333();
    } catch {
      return randomMoveScramble333();
    }
  }
  if (eventId === '222') return scramble222();
  if (eventId === '444' || eventId === '444bf') return scrambleNxN(4, 40);
  if (eventId === '555' || eventId === '555bf') return scrambleNxN(5, 60);
  if (eventId === '666') return scrambleNxN(6, 80);
  if (eventId === '777') return scrambleNxN(7, 100);
  if (eventId === 'pyram') return scramblePyram();
  if (eventId === 'skewb') return scrambleSkewb();
  if (eventId === 'minx') return scrambleMinx();
  if (eventId === 'clock') return scrambleClock();
  if (eventId === 'sq1') return scrambleSq1();
  if (eventId === '333mbf') {
    const lines = [];
    for (let i = 1; i <= mbfCount; i++) {
      lines.push(`${i}) ${await getScramble('333')}`);
    }
    return lines.join('\n');
  }
  return randomMoveScramble333();
}

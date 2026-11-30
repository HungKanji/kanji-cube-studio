import { tokenizeAlg } from './sim.js';

export { tokenizeAlg };

const TOKEN_RE = /^(\d*)([URFDLBMESxyzurfdlb])(w?)(2'|2|')?$/;

export function invertAlg(alg) {
  const tokens = tokenizeAlg(alg);
  const out = [];
  for (let i = tokens.length - 1; i >= 0; i--) {
    const m = TOKEN_RE.exec(tokens[i]);
    if (!m) throw new Error(`Ký hiệu move không hợp lệ: ${tokens[i]}`);
    const head = m[1] + m[2] + m[3];
    const mod = m[4] || '';
    if (mod === '2' || mod === "2'") out.push(head + '2');
    else if (mod === "'") out.push(head);
    else out.push(head + "'");
  }
  return out.join(' ');
}

function parseHeadAndTurns(token) {
  const m = TOKEN_RE.exec(token);
  if (!m) return null;
  const head = m[1] + m[2] + m[3];
  const mod = m[4] || '';
  const turns = mod === "'" ? 3 : (mod === '2' || mod === "2'") ? 2 : 1;
  return { head, turns };
}

function formatHeadTurns(head, turns) {
  const t = ((turns % 4) + 4) % 4;
  if (t === 0) return null;
  if (t === 1) return head;
  if (t === 2) return head + '2';
  return head + "'";
}

export function simplifyAlg(alg) {
  const tokens = tokenizeAlg(alg);
  const stack = [];
  for (const tok of tokens) {
    const p = parseHeadAndTurns(tok);
    if (!p) {
      stack.push({ raw: tok });
      continue;
    }
    if (stack.length && stack[stack.length - 1].head === p.head) {
      const prev = stack.pop();
      const combined = (prev.turns + p.turns) % 4;
      if (combined !== 0) stack.push({ head: p.head, turns: combined });
    } else {
      stack.push(p);
    }
  }
  return stack
    .map((x) => (x.raw ? x.raw : formatHeadTurns(x.head, x.turns)))
    .filter(Boolean)
    .join(' ');
}

export function countSTM(alg) {
  return tokenizeAlg(alg).filter((t) => !/^[xyz](2'|2|')?$/.test(t)).length;
}

export function countETM(alg) {
  return tokenizeAlg(alg).length;
}

export function countHTM(alg) {
  let c = 0;
  for (const t of tokenizeAlg(alg)) {
    if (/^[xyz](2'|2|')?$/.test(t)) continue;
    if (/^[MES](2'|2|')?$/.test(t)) c += 2;
    else c += 1;
  }
  return c;
}

const MIRROR_MAP = {
  R: 'L', L: 'R', r: 'l', l: 'r',
  U: 'U', D: 'D', F: 'F', B: 'B',
  u: 'u', d: 'd', f: 'f', b: 'b',
  M: 'M', E: 'E', S: 'S',
  x: 'x', y: 'y', z: 'z'
};

export function mirrorAlg(alg) {
  const tokens = tokenizeAlg(alg);
  const out = [];
  for (const tok of tokens) {
    const m = TOKEN_RE.exec(tok);
    if (!m) { out.push(tok); continue; }
    const base = MIRROR_MAP[m[2]] || m[2];
    const mod = m[4] || '';
    let nextMod = mod;
    // Mirror qua mặt phẳng M: đổi chiều tất cả trừ M và x (vì M/x nằm trên trục X)
    if (m[2] !== 'M' && m[2] !== 'x') {
      if (mod === '') nextMod = "'";
      else if (mod === "'") nextMod = '';
    }
    out.push(m[1] + base + m[3] + nextMod);
  }
  return out.join(' ');
}

// Xoay tên các move trong công thức theo phép xoay y (90°, 180°, 270°)
const Y_MAP = {
  F: 'R', R: 'B', B: 'L', L: 'F',
  f: 'r', r: 'b', b: 'l', l: 'f',
  U: 'U', D: 'D', u: 'u', d: 'd',
  y: 'y', E: 'E'
};

export function rotateAlgY(alg, times = 1) {
  const k = ((times % 4) + 4) % 4;
  if (k === 0) return tokenizeAlg(alg).join(' ');
  const tokens = tokenizeAlg(alg);
  return tokens.map((tok) => {
    let cur = tok;
    for (let i = 0; i < k; i++) {
      const m = TOKEN_RE.exec(cur);
      if (!m) break;
      const base = m[2];
      const mod = m[4] || '';
      if (Y_MAP[base]) {
        cur = m[1] + Y_MAP[base] + m[3] + mod;
      } else if (base === 'M') {
        // y sau M = S (theo chiều F/B) -> đơn giản hơn: M -> S', S -> M, ...
        cur = 'S' + (mod === "'" ? '' : mod === '2' || mod === "2'" ? '2' : "'");
      } else if (base === 'S') {
        cur = 'M' + mod;
      } else if (base === 'x') {
        cur = 'z' + mod;
      } else if (base === 'z') {
        cur = 'x' + (mod === "'" ? '' : mod === '2' || mod === "2'" ? '2' : "'");
      }
    }
    return cur;
  }).join(' ');
}

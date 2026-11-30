// Giao diện bất đồng bộ cho Cross Lab Worker (Optimal Cross, C1, X-Cross, XX-Cross & Ergonomic)
import { WCA_COLORS, tokenizeAlg } from '../cube/sim.js';
import { store } from '../core/store.js';

export const CROSS_COLORS = [
  { id: 'U', label: 'Trắng', fullLabel: 'Trắng (U)', defaultHex: WCA_COLORS.U, defaultRot: 'z2' },
  { id: 'D', label: 'Vàng', fullLabel: 'Vàng (D)', defaultHex: WCA_COLORS.D, defaultRot: '' },
  { id: 'F', label: 'Xanh lá', fullLabel: 'Xanh lá (F)', defaultHex: WCA_COLORS.F, defaultRot: "x'" },
  { id: 'B', label: 'Xanh dương', fullLabel: 'Xanh dương (B)', defaultHex: WCA_COLORS.B, defaultRot: 'x' },
  { id: 'R', label: 'Đỏ', fullLabel: 'Đỏ (R)', defaultHex: WCA_COLORS.R, defaultRot: 'z' },
  { id: 'L', label: 'Cam', fullLabel: 'Cam (L)', defaultHex: WCA_COLORS.L, defaultRot: "z'" }
];

export const CROSS_MODES = [
  { id: 'cross', label: 'Cross', desc: 'Cross đáy tối ưu (≤ 8 bước)' },
  { id: 'c1', label: 'Cross + 1 F2L', desc: 'Cross tối ưu kèm 1 cặp F2L tra bảng' },
  { id: 'xcross', label: 'X-Cross', desc: 'Cross + 1 slot F2L tối ưu (IDA*)' },
  { id: 'xxcross', label: 'XX-Cross', desc: 'Cross + 2 slot F2L (giới hạn 8 giây)' }
];

export const SCORING_MODES = [
  { id: 'stm', label: 'Ngắn nhất', desc: 'Ưu tiên ít bước STM nhất' },
  { id: 'ergonomic', label: 'Dễ xoay', desc: 'Ưu tiên thuận tay R/U/L, ít B/D và ít đổi nhóm tay' }
];

export function getCrossColorMeta(colorId) {
  const scheme = store?.get?.()?.cubeScheme || WCA_COLORS;
  const base = CROSS_COLORS.find((c) => c.id === colorId) || CROSS_COLORS[0];
  return {
    ...base,
    hex: scheme[base.id] || base.defaultHex
  };
}

const ERG_BASE_COST = {
  R: 1.0, U: 1.0,
  L: 1.15,
  F: 1.5,
  D: 1.7,
  B: 2.3,
  M: 1.4, E: 1.8, S: 2.0
};
const ERG_GROUP = { R: 0, U: 0, L: 0, F: 1, B: 1, D: 1 };

export function scoreErgonomic(algOrTokens) {
  const tokens = Array.isArray(algOrTokens) ? algOrTokens : tokenizeAlg(algOrTokens);
  let total = 0;
  let prevGroup = -1;
  let stm = 0;

  for (const tok of tokens) {
    if (!tok) continue;
    const m = /^(\d*)([URFDLBMESxyzurfdlb])(w?)(2'|2|')?$/.exec(tok);
    if (!m) continue;
    const rawLetter = m[2];
    const upper = rawLetter.toUpperCase();
    if (upper === 'X' || upper === 'Y' || upper === 'Z') continue;
    stm++;

    const isWide = m[3] === 'w' || rawLetter !== upper;
    const mod = m[4] || '';
    let cost = ERG_BASE_COST[upper] ?? 1.6;
    if (isWide) cost += 0.15;
    if (mod === '2' || mod === "2'") cost += 0.25;

    const grp = ERG_GROUP[upper];
    if (grp !== undefined) {
      if (prevGroup !== -1 && grp !== prevGroup) cost += 0.4;
      prevGroup = grp;
    } else {
      prevGroup = -1;
    }
    total += cost;
  }

  return { score: Math.round(total * 100) / 100, stm };
}

export class CrossLabClient {
  constructor() {
    this.worker = null;
    this.readyPromise = null;
    this.seq = 0;
    this.pending = new Map();
    this.disposed = false;
  }

  _ensureWorker() {
    if (this.disposed) this.disposed = false;
    if (this.worker && this.readyPromise) return { w: this.worker, ready: this.readyPromise };
    const w = new Worker(new URL('./crosslab-worker.js', import.meta.url), { type: 'module' });
    let resolveReady;
    let rejectReady;
    const readyPromise = new Promise((resolve, reject) => {
      resolveReady = resolve;
      rejectReady = reject;
    });

    w.onmessage = (e) => {
      const data = e.data || {};
      if (data.type === 'ready') {
        resolveReady(true);
        return;
      }
      const { id, ok, result, error } = data;
      const job = this.pending.get(id);
      if (!job) return;
      this.pending.delete(id);
      if (ok) job.resolve(result);
      else job.reject(new Error(error || 'Lỗi xử lý Cross Lab Worker'));
    };
    w.onerror = (err) => {
      const msg = err?.message || 'Cross Lab Worker gặp sự cố';
      rejectReady(new Error(msg));
      for (const [, job] of this.pending) {
        job.reject(new Error(msg));
      }
      this.pending.clear();
      if (this.worker === w) {
        w.terminate();
        this.worker = null;
        this.readyPromise = null;
      }
    };
    this.worker = w;
    this.readyPromise = readyPromise;
    return { w, ready: readyPromise };
  }

  _abortPending(reason = 'Đã huỷ tác vụ cũ') {
    for (const [, job] of this.pending) {
      const err = new Error(reason);
      err.aborted = true;
      job.reject(err);
    }
    this.pending.clear();
    if (this.worker) {
      this.worker.terminate();
      this.worker = null;
      this.readyPromise = null;
    }
  }

  async _call(type, payload = {}, cancelPrevious = false) {
    if (cancelPrevious && this.pending.size > 0) {
      this._abortPending('Tác vụ bị thay thế bởi yêu cầu mới');
    }
    const { w, ready } = this._ensureWorker();
    await ready;
    if (this.worker !== w) {
      const err = new Error('Tác vụ đã bị huỷ');
      err.aborted = true;
      throw err;
    }
    const id = ++this.seq;
    return new Promise((resolve, reject) => {
      this.pending.set(id, { resolve, reject });
      w.postMessage({ id, type, ...payload });
    });
  }

  init() {
    return this._call('init');
  }

  solve(input, opts = {}) {
    const payload = typeof input === 'string'
      ? { scramble: input, ...opts }
      : { ...(input || {}), ...opts };
    return this._call('solve', payload, Boolean(opts.cancelPrevious));
  }

  compareDirections(input, opts = {}) {
    const payload = typeof input === 'string'
      ? { scramble: input, ...opts }
      : { ...(input || {}), ...opts };
    return this._call('compare', payload, Boolean(opts.cancelPrevious));
  }

  dispose() {
    this.disposed = true;
    this._abortPending('Cross Lab đã đóng');
  }
}

let defaultClient = null;

function getDefaultClient() {
  if (!defaultClient) defaultClient = new CrossLabClient();
  return defaultClient;
}

export function initCrossLab() {
  return getDefaultClient().init();
}

export function solveCrossLab(input, opts = {}) {
  return getDefaultClient().solve(input, opts);
}

export function compareCrossDirections(input, opts = {}) {
  return getDefaultClient().compareDirections(input, opts);
}

export function disposeCrossLabWorker() {
  if (defaultClient) {
    defaultClient.dispose();
    defaultClient = null;
  }
}

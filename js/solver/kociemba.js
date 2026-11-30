// Promise wrapper cho kociemba-worker.js
import { bus } from '../core/bus.js';

let worker = null;
let ready = false;
let initPromise = null;
let seq = 0;
const pending = new Map();

function getWorker() {
  if (worker) return worker;
  worker = new Worker(new URL('./kociemba-worker.js', import.meta.url));
  worker.onmessage = (e) => {
    const { id, ok, result, error } = e.data || {};
    const job = pending.get(id);
    if (!job) return;
    pending.delete(id);
    if (ok) job.resolve(result);
    else job.reject(new Error(error || 'Lỗi solver Kociemba'));
  };
  worker.onerror = (err) => {
    console.error('[KociembaWorker]', err);
    for (const [, job] of pending) job.reject(new Error('Worker Kociemba gặp sự cố'));
    pending.clear();
  };
  return worker;
}

function callWorker(type, payload = {}) {
  const w = getWorker();
  const id = ++seq;
  return new Promise((resolve, reject) => {
    pending.set(id, { resolve, reject });
    w.postMessage({ id, type, ...payload });
  });
}

export function isSolverReady() {
  return ready;
}

export function initKociemba() {
  if (ready) return Promise.resolve(true);
  if (initPromise) return initPromise;
  bus.emit('solver:status', { ready: false, message: 'Đang khởi tạo solver Kociemba…' });
  initPromise = callWorker('init').then(() => {
    ready = true;
    bus.emit('solver:status', { ready: true, message: 'Solver sẵn sàng' });
    return true;
  });
  return initPromise;
}

export async function solveKociemba(facelets) {
  await initKociemba();
  return callWorker('solve', { facelets });
}

export async function randomStateScramble333() {
  await initKociemba();
  return callWorker('scramble');
}

export function cubejsFaceletsFromAlg(alg) {
  return callWorker('facelets', { alg });
}

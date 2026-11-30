// Web Worker chạy cubejs (Kociemba 2-phase solver + random-state scramble)
importScripts('../../vendor/cubejs/cube.js', '../../vendor/cubejs/solve.js');

let initialized = false;

function ensureInit() {
  if (initialized) return;
  self.Cube.initSolver();
  initialized = true;
}

self.onmessage = function (e) {
  const { id, type, facelets, alg } = e.data || {};
  try {
    if (type === 'facelets') {
      const cube = new self.Cube();
      cube.move(alg);
      self.postMessage({ id, ok: true, result: cube.asString() });
      return;
    }
    ensureInit();
    if (type === 'init') {
      self.postMessage({ id, ok: true });
    } else if (type === 'scramble') {
      const scram = self.Cube.scramble();
      self.postMessage({ id, ok: true, result: scram });
    } else if (type === 'solve') {
      const cube = self.Cube.fromString(facelets);
      const sol = cube.solve();
      self.postMessage({ id, ok: true, result: sol });
    } else {
      self.postMessage({ id, ok: false, error: 'Unknown worker command: ' + type });
    }
  } catch (err) {
    self.postMessage({ id, ok: false, error: err && err.message ? err.message : String(err) });
  }
};

// Trình hiển thị Rubik 3D bằng Three.js + OrbitControls + Animation + Mask + Kéo chuột trên mặt
import * as THREE from 'three';
import { OrbitControls } from '../../vendor/OrbitControls.js';
import { Cube, WCA_COLORS, parseMove, tokenizeAlg } from './sim.js';
import { store } from '../core/store.js';

export const MASK_PRESETS = [
  { id: 'full', name: 'Full 6 Màu WCA' },
  { id: 'cross', name: 'Chỉ hiện Cross (D)' },
  { id: 'xcross', name: 'X-Cross (Cross + FR)' },
  { id: 'f2l', name: 'Toàn bộ F2L' },
  { id: 'oll', name: 'OLL Focus' },
  { id: 'pll', name: 'PLL Focus' },
  { id: 'roux-fb', name: 'Roux First Block' },
  { id: 'roux-sb', name: 'Roux FB + SB' },
  { id: 'cmll', name: 'Roux CMLL' },
  { id: 'centers', name: 'Chỉ tâm' }
];

const NORMAL_VEC = {
  '0,1,0': new THREE.Vector3(0, 1, 0),
  '0,-1,0': new THREE.Vector3(0, -1, 0),
  '0,0,1': new THREE.Vector3(0, 0, 1),
  '0,0,-1': new THREE.Vector3(0, 0, -1),
  '1,0,0': new THREE.Vector3(1, 0, 0),
  '-1,0,0': new THREE.Vector3(-1, 0, 0)
};

function stickerVisibleForMask(pieceFaces, stickerFace, mask) {
  if (!mask || mask === 'full' || mask === 'pll') return true;
  const set = new Set(pieceFaces);
  const isCenter = pieceFaces.length === 1;
  if (mask === 'centers') return isCenter;
  if (mask === 'oll') {
    if (set.has('U')) return stickerFace === 'U';
    return true;
  }
  if (mask === 'cross') {
    if (isCenter) return true;
    return set.has('D') && pieceFaces.length === 2;
  }
  if (mask === 'xcross') {
    if (isCenter) return true;
    if (set.has('D') && pieceFaces.length === 2) return true;
    if (set.has('F') && set.has('R') && (pieceFaces.length === 2 || set.has('D'))) return true;
    return false;
  }
  if (mask === 'f2l') {
    if (isCenter) return true;
    return !set.has('U');
  }
  if (mask === 'roux-fb') {
    if (isCenter && (set.has('L') || set.has('D') || set.has('F') || set.has('B'))) return true;
    if (set.has('L') && !set.has('U')) return true;
    return false;
  }
  if (mask === 'roux-sb') {
    if (isCenter && !set.has('U')) return true;
    if ((set.has('L') || set.has('R')) && !set.has('U')) return true;
    return false;
  }
  if (mask === 'cmll') {
    if (isCenter && !set.has('U')) return true;
    if ((set.has('L') || set.has('R')) && !set.has('U')) return true;
    if (set.has('U') && pieceFaces.length === 3) return true;
    return false;
  }
  return true;
}

function buildPieceFacesMap(sim) {
  const byPos = new Map();
  for (const s of sim.stickers) {
    const k = s.pos.join(',');
    if (!byPos.has(k)) byPos.set(k, []);
    byPos.get(k).push(s.face);
  }
  return byPos;
}

export class CubeView {
  constructor(container, opts = {}) {
    this.container = container;
    this.size = opts.size || 3;
    this.scheme = opts.scheme || store.get().cubeScheme || WCA_COLORS;
    this.interactive = opts.interactive !== false;
    this.mask = opts.mask || 'full';
    this.onMovePlayed = opts.onMovePlayed || null;
    this.sim = opts.sim ? opts.sim.clone() : new Cube(this.size);

    this.queue = [];
    this.animating = null;
    this.disposed = false;
    this.stickers3D = [];

    this._initScene();
    this._rebuildMeshes();
    this._bindEvents();
    this._animate();
  }

  _initScene() {
    const w = Math.max(160, this.container.clientWidth || 340);
    const h = Math.max(160, this.container.clientHeight || 340);

    this.scene = new THREE.Scene();
    this.camera = new THREE.PerspectiveCamera(40, w / h, 0.1, 100);
    const dist = 2.6 * this.size + 1.4;
    this.defaultCamPos = new THREE.Vector3(dist * 0.72, dist * 0.62, dist * 0.85);
    this.camera.position.copy(this.defaultCamPos);

    this.renderer = new THREE.WebGLRenderer({ antialias: true, alpha: true });
    this.renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
    this.renderer.setSize(w, h);
    this.container.appendChild(this.renderer.domElement);

    this.controls = new OrbitControls(this.camera, this.renderer.domElement);
    this.controls.enableDamping = true;
    this.controls.dampingFactor = 0.09;
    this.controls.enablePan = false;
    this.controls.minDistance = this.size * 1.4;
    this.controls.maxDistance = this.size * 4.5;

    const amb = new THREE.AmbientLight(0xffffff, 0.85);
    const dir1 = new THREE.DirectionalLight(0xffffff, 0.75);
    dir1.position.set(6, 10, 8);
    const dir2 = new THREE.DirectionalLight(0xaad8ff, 0.3);
    dir2.position.set(-6, -4, -6);
    this.scene.add(amb, dir1, dir2);

    this.rootGroup = new THREE.Group();
    this.pivotGroup = new THREE.Group();
    this.scene.add(this.rootGroup);
    this.rootGroup.add(this.pivotGroup);

    this._bodyGeo = new THREE.BoxGeometry(0.94, 0.94, 0.94);
    this._bodyMat = new THREE.MeshStandardMaterial({ color: 0x11151d, roughness: 0.45, metalness: 0.1 });
    this._stickerGeo = new THREE.PlaneGeometry(0.81, 0.81);
  }

  _clearMeshes() {
    while (this.rootGroup.children.length > 0) {
      const ch = this.rootGroup.children[0];
      if (ch !== this.pivotGroup) {
        ch.traverse((o) => {
          if (o.isMesh && o.userData.ownMat) o.material.dispose();
        });
      }
      this.rootGroup.remove(ch);
    }
    this.pivotGroup.clear();
    this.rootGroup.add(this.pivotGroup);
    this.stickers3D = [];
    this.cubies = [];
  }

  _rebuildMeshes() {
    this._clearMeshes();
    const N = this.size;
    const step = 1.0;
    const pieceMap = buildPieceFacesMap(this.sim);
    const stickerMap = new Map();
    for (const s of this.sim.stickers) {
      stickerMap.set(`${s.pos.join(',')}|${s.normal.join(',')}`, s);
    }

    const coords = [];
    for (let i = 0; i < N; i++) coords.push(-(N - 1) + 2 * i);

    for (const x of coords) {
      for (const y of coords) {
        for (const z of coords) {
          const isOuter = Math.abs(x) === N - 1 || Math.abs(y) === N - 1 || Math.abs(z) === N - 1;
          if (!isOuter) continue;

          const cubie = new THREE.Group();
          cubie.position.set(x * 0.5 * step, y * 0.5 * step, z * 0.5 * step);
          cubie.userData.simPos = [x, y, z];

          const body = new THREE.Mesh(this._bodyGeo, this._bodyMat);
          cubie.add(body);

          const pFaces = pieceMap.get(`${x},${y},${z}`) || [];

          for (const nk of Object.keys(NORMAL_VEC)) {
            const s = stickerMap.get(`${x},${y},${z}|${nk}`);
            if (!s) continue;
            const visible = this.size === 3 ? stickerVisibleForMask(pFaces, s.face, this.mask) : true;
            const hex = visible ? (this.scheme[s.face] || '#888888') : '#333333';
            const mat = new THREE.MeshStandardMaterial({
              color: new THREE.Color(hex),
              roughness: 0.25,
              metalness: 0.05
            });
            const sm = new THREE.Mesh(this._stickerGeo, mat);
            const n = NORMAL_VEC[nk];
            sm.position.copy(n).multiplyScalar(0.476);
            sm.quaternion.setFromUnitVectors(new THREE.Vector3(0, 0, 1), n);
            sm.userData.ownMat = true;
            sm.userData.cubie = cubie;
            sm.userData.normal = s.normal.slice();
            cubie.add(sm);
            this.stickers3D.push(sm);
          }

          this.rootGroup.add(cubie);
          this.cubies.push(cubie);
        }
      }
    }
  }

  setSize(N) {
    this.size = N;
    this.queue = [];
    this.animating = null;
    this.sim = new Cube(N);
    const dist = 2.6 * N + 1.4;
    this.defaultCamPos.set(dist * 0.72, dist * 0.62, dist * 0.85);
    this.camera.position.copy(this.defaultCamPos);
    this.controls.minDistance = N * 1.4;
    this.controls.maxDistance = N * 4.5;
    this._rebuildMeshes();
  }

  setScheme(scheme) {
    this.scheme = scheme;
    this._rebuildMeshes();
  }

  setMask(mask) {
    this.mask = mask;
    this._rebuildMeshes();
  }

  setState(sim) {
    this.queue = [];
    this.animating = null;
    this.size = sim.size;
    this.sim = sim.clone();
    this._rebuildMeshes();
  }

  reset() {
    this.setState(new Cube(this.size));
  }

  resetCamera() {
    this.camera.position.copy(this.defaultCamPos);
    this.controls.target.set(0, 0, 0);
    this.controls.update();
  }

  queueMoves(alg, { speed = 1, instant = false } = {}) {
    const tokens = tokenizeAlg(alg);
    if (!tokens.length) return Promise.resolve();
    if (instant) {
      this.sim = this.sim.apply(alg);
      this._rebuildMeshes();
      return Promise.resolve();
    }
    return new Promise((resolve) => {
      tokens.forEach((tok, idx) => {
        this.queue.push({
          token: tok,
          speed,
          onDone: idx === tokens.length - 1 ? resolve : null
        });
      });
    });
  }

  _startNextAnimation() {
    if (this.animating || !this.queue.length) return;
    const item = this.queue.shift();
    let parsed;
    try {
      parsed = parseMove(item.token, this.size);
    } catch {
      if (item.onDone) item.onDone();
      return;
    }

    // Góc quay thực tế trong Three.js: +90 quanh X gửi (0,1,0)->(0,0,1) khớp với sim.js!
    const qTurns = parsed.turns === 3 ? -1 : parsed.turns;
    const targetAngle = qTurns * (Math.PI / 2);
    const axisVec = parsed.axis === 'x'
      ? new THREE.Vector3(1, 0, 0)
      : parsed.axis === 'y'
        ? new THREE.Vector3(0, 1, 0)
        : new THREE.Vector3(0, 0, 1);

    const affected = [];
    for (const c of this.cubies) {
      if (parsed.filter(c.userData.simPos)) {
        affected.push(c);
        this.pivotGroup.attach(c);
      }
    }
    this.pivotGroup.rotation.set(0, 0, 0);

    const baseDuration = parsed.turns === 2 ? 230 : 165;
    this.animating = {
      item,
      affected,
      axisVec,
      targetAngle,
      startTime: performance.now(),
      duration: Math.max(45, baseDuration / (item.speed || 1))
    };
  }

  _finishAnimation() {
    const a = this.animating;
    if (!a) return;
    this.pivotGroup.setRotationFromAxisAngle(a.axisVec, a.targetAngle);
    this.pivotGroup.updateMatrixWorld(true);
    for (const c of a.affected) {
      this.rootGroup.attach(c);
    }
    this.pivotGroup.rotation.set(0, 0, 0);
    this.sim.applyMoveInPlace(a.item.token);
    this._rebuildMeshes();
    const cb = a.item.onDone;
    this.animating = null;
    if (this.onMovePlayed) this.onMovePlayed(a.item.token);
    if (cb) cb();
  }

  _bindEvents() {
    this._onResize = () => this.resize();
    window.addEventListener('resize', this._onResize);

    if (!this.interactive) return;

    this._onKeyDown = (e) => {
      const tag = (document.activeElement?.tagName || '').toUpperCase();
      if (tag === 'INPUT' || tag === 'TEXTAREA' || tag === 'SELECT') return;
      if (e.metaKey || e.ctrlKey || e.altKey) return;

      const k = e.key;
      if (k === 'h' || k === 'H') {
        this.container.classList.toggle('full-3d');
        this.resize();
        return;
      }
      const keyMap = { u: 'U', d: 'D', r: 'R', l: 'L', f: 'F', b: 'B', x: 'x', y: 'y', z: 'z' };
      const low = k.toLowerCase();
      if (keyMap[low]) {
        const mv = keyMap[low] + (e.shiftKey ? "'" : '');
        this.queueMoves(mv, { speed: 1.8 });
      }
    };
    window.addEventListener('keydown', this._onKeyDown);

    // Kéo chuột trên mặt cube (3x3)
    const raycaster = new THREE.Raycaster();
    const ndc = new THREE.Vector2();
    let dragInfo = null;

    const toNdc = (ev) => {
      const rect = this.renderer.domElement.getBoundingClientRect();
      ndc.x = ((ev.clientX - rect.left) / rect.width) * 2 - 1;
      ndc.y = -((ev.clientY - rect.top) / rect.height) * 2 + 1;
    };

    this._onPointerDown = (ev) => {
      if (this.size !== 3 || ev.button !== 0 || this.animating) return;
      toNdc(ev);
      raycaster.setFromCamera(ndc, this.camera);
      const hits = raycaster.intersectObjects(this.stickers3D, false);
      if (hits.length) {
        const hit = hits[0];
        this.controls.enabled = false;
        dragInfo = {
          startX: ev.clientX,
          startY: ev.clientY,
          simPos: hit.object.userData.cubie.userData.simPos.slice(),
          normal: hit.object.userData.normal.slice()
        };
      }
    };

    this._onPointerMove = (ev) => {
      if (!dragInfo) return;
      const dx = ev.clientX - dragInfo.startX;
      const dy = ev.clientY - dragInfo.startY;
      if (Math.hypot(dx, dy) < 16) return;

      const move = this._resolveFaceDragMove(dragInfo.simPos, dragInfo.normal, dx, dy);
      dragInfo = null;
      this.controls.enabled = true;
      if (move) this.queueMoves(move, { speed: 1.8 });
    };

    this._onPointerUp = () => {
      dragInfo = null;
      this.controls.enabled = true;
    };

    const dom = this.renderer.domElement;
    dom.addEventListener('pointerdown', this._onPointerDown);
    window.addEventListener('pointermove', this._onPointerMove);
    window.addEventListener('pointerup', this._onPointerUp);
  }

  _resolveFaceDragMove(simPos, normal, dx, dy) {
    // Chiếu các trục tangent của mặt lên màn hình để chọn hướng kéo chuẩn nhất
    const nVec = new THREE.Vector3(normal[0], normal[1], normal[2]);
    const candidates = [
      new THREE.Vector3(1, 0, 0), new THREE.Vector3(-1, 0, 0),
      new THREE.Vector3(0, 1, 0), new THREE.Vector3(0, -1, 0),
      new THREE.Vector3(0, 0, 1), new THREE.Vector3(0, 0, -1)
    ].filter((v) => Math.abs(v.dot(nVec)) < 0.1);

    const originScreen = new THREE.Vector3(0, 0, 0).project(this.camera);
    let bestDir = null;
    let bestDot = -Infinity;
    const dragVec = new THREE.Vector2(dx, -dy).normalize();

    for (const c of candidates) {
      const p = c.clone().project(this.camera);
      const scr = new THREE.Vector2(p.x - originScreen.x, p.y - originScreen.y).normalize();
      const d = scr.dot(dragVec);
      if (d > bestDot) {
        bestDot = d;
        bestDir = c;
      }
    }
    if (!bestDir) return null;

    // Trục quay = nVec x bestDir
    const rotAxis = new THREE.Vector3().crossVectors(nVec, bestDir);
    const ax = Math.abs(rotAxis.x) > 0.5 ? 'x' : Math.abs(rotAxis.y) > 0.5 ? 'y' : 'z';
    const sign = rotAxis[ax] > 0 ? 1 : -1;
    const coord = ax === 'x' ? simPos[0] : ax === 'y' ? simPos[1] : simPos[2];

    if (ax === 'x') {
      if (coord === 2) return sign < 0 ? 'R' : "R'";
      if (coord === -2) return sign > 0 ? 'L' : "L'";
      return sign > 0 ? 'M' : "M'";
    }
    if (ax === 'y') {
      if (coord === 2) return sign < 0 ? 'U' : "U'";
      if (coord === -2) return sign > 0 ? 'D' : "D'";
      return sign > 0 ? 'E' : "E'";
    }
    if (coord === 2) return sign < 0 ? 'F' : "F'";
    if (coord === -2) return sign > 0 ? 'B' : "B'";
    return sign < 0 ? 'S' : "S'";
  }

  resize() {
    if (this.disposed) return;
    const w = Math.max(160, this.container.clientWidth || 340);
    const h = Math.max(160, this.container.clientHeight || 340);
    this.camera.aspect = w / h;
    this.camera.updateProjectionMatrix();
    this.renderer.setSize(w, h);
  }

  _animate() {
    if (this.disposed) return;
    this._raf = requestAnimationFrame(() => this._animate());

    if (!this.animating && this.queue.length) {
      this._startNextAnimation();
    }
    if (this.animating) {
      const elapsed = performance.now() - this.animating.startTime;
      const t = Math.min(1, elapsed / this.animating.duration);
      const ease = t < 0.5 ? 2 * t * t : 1 - Math.pow(-2 * t + 2, 2) / 2;
      this.pivotGroup.setRotationFromAxisAngle(this.animating.axisVec, this.animating.targetAngle * ease);
      if (t >= 1) this._finishAnimation();
    }

    this.controls.update();
    this.renderer.render(this.scene, this.camera);
  }

  dispose() {
    this.disposed = true;
    cancelAnimationFrame(this._raf);
    window.removeEventListener('resize', this._onResize);
    if (this._onKeyDown) window.removeEventListener('keydown', this._onKeyDown);
    if (this._onPointerMove) window.removeEventListener('pointermove', this._onPointerMove);
    if (this._onPointerUp) window.removeEventListener('pointerup', this._onPointerUp);
    this._clearMeshes();
    this._bodyGeo.dispose();
    this._bodyMat.dispose();
    this._stickerGeo.dispose();
    this.controls.dispose();
    this.renderer.dispose();
    this.renderer.forceContextLoss?.();
    this.renderer.domElement.remove();
  }
}

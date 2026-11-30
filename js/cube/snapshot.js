// Một offscreen WebGLRenderer dùng chung để chụp ảnh thumbnail 3D (F2L, v.v.)
import * as THREE from 'three';
import { Cube, WCA_COLORS } from './sim.js';
import { store } from '../core/store.js';

const cache = new Map();
let renderer = null;
let scene = null;
let camera = null;
let bodyGeo = null;
let bodyMat = null;
let stickerGeo = null;

function ensureRenderer() {
  if (renderer) return;
  renderer = new THREE.WebGLRenderer({ antialias: true, alpha: true, preserveDrawingBuffer: true });
  renderer.setSize(160, 160);
  scene = new THREE.Scene();
  camera = new THREE.PerspectiveCamera(36, 1, 0.1, 50);
  camera.position.set(4.1, 3.7, 4.4);
  camera.lookAt(0, 0, 0);
  scene.add(new THREE.AmbientLight(0xffffff, 0.9));
  const dir = new THREE.DirectionalLight(0xffffff, 0.7);
  dir.position.set(5, 8, 6);
  scene.add(dir);
  bodyGeo = new THREE.BoxGeometry(0.94, 0.94, 0.94);
  bodyMat = new THREE.MeshStandardMaterial({ color: 0x11151d, roughness: 0.4 });
  stickerGeo = new THREE.PlaneGeometry(0.81, 0.81);
}

const NORMAL_VEC = {
  '0,1,0': new THREE.Vector3(0, 1, 0),
  '0,-1,0': new THREE.Vector3(0, -1, 0),
  '0,0,1': new THREE.Vector3(0, 0, 1),
  '0,0,-1': new THREE.Vector3(0, 0, -1),
  '1,0,0': new THREE.Vector3(1, 0, 0),
  '-1,0,0': new THREE.Vector3(-1, 0, 0)
};

export function renderCubeSnapshot(algOrCube, { mask = 'full' } = {}) {
  const cube = algOrCube instanceof Cube ? algOrCube : new Cube(3).apply(algOrCube || '');
  const scheme = store.get().cubeScheme || WCA_COLORS;
  const key = `${cube.toFacelets()}|${mask}|${JSON.stringify(scheme)}`;
  if (cache.has(key)) return cache.get(key);

  ensureRenderer();
  const group = new THREE.Group();
  const pieceFaces = new Map();
  for (const s of cube.stickers) {
    const k = s.pos.join(',');
    if (!pieceFaces.has(k)) pieceFaces.set(k, []);
    pieceFaces.get(k).push(s.face);
  }
  const stMap = new Map();
  for (const s of cube.stickers) stMap.set(`${s.pos.join(',')}|${s.normal.join(',')}`, s);

  const ownMats = [];
  for (const x of [-2, 0, 2]) {
    for (const y of [-2, 0, 2]) {
      for (const z of [-2, 0, 2]) {
        if (x === 0 && y === 0 && z === 0) continue;
        const cubie = new THREE.Group();
        cubie.position.set(x * 0.5, y * 0.5, z * 0.5);
        cubie.add(new THREE.Mesh(bodyGeo, bodyMat));
        const pf = pieceFaces.get(`${x},${y},${z}`) || [];
        const pSet = new Set(pf);

        for (const nk of Object.keys(NORMAL_VEC)) {
          const s = stMap.get(`${x},${y},${z}|${nk}`);
          if (!s) continue;
          let visible = true;
          if (mask === 'f2l') {
            visible = pf.length === 1 || !pSet.has('U');
          }
          const hex = visible ? (scheme[s.face] || '#888') : '#333333';
          const mat = new THREE.MeshStandardMaterial({ color: new THREE.Color(hex), roughness: 0.25 });
          ownMats.push(mat);
          const sm = new THREE.Mesh(stickerGeo, mat);
          const nv = NORMAL_VEC[nk];
          sm.position.copy(nv).multiplyScalar(0.476);
          sm.quaternion.setFromUnitVectors(new THREE.Vector3(0, 0, 1), nv);
          cubie.add(sm);
        }
        group.add(cubie);
      }
    }
  }

  scene.add(group);
  renderer.render(scene, camera);
  const dataUrl = renderer.domElement.toDataURL('image/png');
  scene.remove(group);
  for (const m of ownMats) m.dispose();

  cache.set(key, dataUrl);
  return dataUrl;
}

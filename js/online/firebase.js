import { getFirebaseConfig, hasFirebaseConfig } from './firebase-config.js';
import { escapeHtml } from '../core/utils.js';

const FB_VER = '10.12.2';
const CDN_BASE = `https://www.gstatic.com/firebasejs/${FB_VER}`;

let cachedKey = null;
let cachedPromise = null;

export function resetFirebaseCache() {
  cachedKey = null;
  cachedPromise = null;
}

/**
 * Khởi tạo Firebase v10.12.2 modular SDK động CHỈ KHI hasFirebaseConfig() === true.
 * Không bao giờ tải CDN hoặc ném lỗi khi chưa cấu hình.
 */
export async function ensureFirebase() {
  if (!hasFirebaseConfig()) {
    return { configured: false, app: null, auth: null, db: null, fns: null, error: null };
  }
  const cfg = getFirebaseConfig();
  const cfgKey = JSON.stringify(cfg);

  if (cachedPromise && cachedKey === cfgKey) {
    return cachedPromise;
  }

  cachedKey = cfgKey;
  cachedPromise = (async () => {
    try {
      const [appMod, authMod, fsMod] = await Promise.all([
        import(`${CDN_BASE}/firebase-app.js`),
        import(`${CDN_BASE}/firebase-auth.js`),
        import(`${CDN_BASE}/firebase-firestore.js`)
      ]);

      const existing = appMod.getApps().find((a) => a.name === 'kanjicube') || appMod.getApps()[0];
      const app = existing || appMod.initializeApp(cfg, 'kanjicube');
      const auth = authMod.getAuth(app);
      const db = fsMod.getFirestore(app);

      return {
        configured: true,
        error: null,
        app,
        auth,
        db,
        fns: {
          // Auth
          onAuthStateChanged: authMod.onAuthStateChanged,
          signInWithEmailAndPassword: authMod.signInWithEmailAndPassword,
          createUserWithEmailAndPassword: authMod.createUserWithEmailAndPassword,
          signInWithPopup: authMod.signInWithPopup,
          GoogleAuthProvider: authMod.GoogleAuthProvider,
          sendPasswordResetEmail: authMod.sendPasswordResetEmail,
          updateProfile: authMod.updateProfile,
          signOut: authMod.signOut,
          // Firestore
          doc: fsMod.doc,
          collection: fsMod.collection,
          getDoc: fsMod.getDoc,
          getDocs: fsMod.getDocs,
          setDoc: fsMod.setDoc,
          addDoc: fsMod.addDoc,
          updateDoc: fsMod.updateDoc,
          deleteDoc: fsMod.deleteDoc,
          query: fsMod.query,
          where: fsMod.where,
          orderBy: fsMod.orderBy,
          limit: fsMod.limit,
          startAfter: fsMod.startAfter,
          onSnapshot: fsMod.onSnapshot,
          runTransaction: fsMod.runTransaction,
          writeBatch: fsMod.writeBatch,
          serverTimestamp: fsMod.serverTimestamp,
          arrayUnion: fsMod.arrayUnion,
          arrayRemove: fsMod.arrayRemove,
          increment: fsMod.increment
        }
      };
    } catch (err) {
      console.warn('[Firebase] Không thể khởi tạo SDK:', err);
      return {
        configured: true,
        error: err?.message || 'Lỗi kết nối Firebase SDK',
        app: null,
        auth: null,
        db: null,
        fns: null
      };
    }
  })();

  return cachedPromise;
}

export function getFirebaseErrorBannerHtml(
  title = 'Chưa kết nối Firebase Cloud',
  errorMsg = ''
) {
  const errBox = errorMsg
    ? `<div class="badge badge-fail" style="margin-bottom:10px;">Chi tiết: ${escapeHtml(errorMsg)}</div>`
    : '';
  return `
    <div class="card" style="border-color: rgba(240, 180, 41, 0.45);">
      <div class="card-title-row">
        <h3>🔥 ${escapeHtml(title)}</h3>
        <span class="badge badge-warn">Chế độ Offline</span>
      </div>
      ${errBox}
      <p class="muted" style="margin-top:0;">
        Tính năng Đấu Online, Kết bạn, Chat realtime, Xếp hạng toàn cầu và Đồng bộ Cloud cần có cấu hình Firebase của riêng bạn (miễn phí trên Firebase Spark Plan).
      </p>
      <ol style="padding-left:18px; margin:10px 0 14px; font-size:0.9rem; line-height:1.6;">
        <li>Tạo project tại <strong>console.firebase.google.com</strong>, bật <strong>Authentication</strong> (Email/Mật khẩu + Google) và <strong>Cloud Firestore</strong>.</li>
        <li>Dán nội dung file <code>firestore.rules</code> vào mục <em>Firestore Rules</em> và thêm <code>localhost</code> vào <em>Authorized domains</em>.</li>
        <li>Copy object <code>firebaseConfig</code> (JSON) và dán vào mục <strong>Cấu hình Firebase</strong> trong <a href="#/settings">Cài đặt</a>.</li>
        <li>Xem hướng dẫn chi tiết từng bước trong file <code>SETUP_FIREBASE.md</code>.</li>
      </ol>
      <div style="display:flex; gap:8px; flex-wrap:wrap;">
        <a class="btn btn-primary" href="#/settings">⚙ Mở Cài đặt dán Config</a>
        <a class="btn" href="#/bot">🤖 Đấu với Bot AI 3D (Offline)</a>
        <a class="btn" href="#/timer">⏱ Quay lại Timer</a>
      </div>
    </div>
  `;
}

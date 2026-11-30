import { ensureFirebase, getFirebaseErrorBannerHtml } from './firebase.js';
import { startPresence, stopPresence } from './presence.js';
import { store } from '../core/store.js';
import { bus } from '../core/bus.js';
import { showModal, toast } from '../core/ui.js';
import { escapeHtml } from '../core/utils.js';

let currentUser = null;
let authUnsub = null;
let authInitPromise = null;
const subscribers = new Set();

export function sanitizeDisplayName(name, fallback = 'CuberVN') {
  let clean = String(name || '').trim().replace(/\s+/g, ' ');
  if (clean.length < 2) clean = fallback;
  if (clean.length > 12) clean = clean.slice(0, 12).trim();
  if (clean.length < 2) clean = 'Cuber';
  return clean;
}

export function getAuthErrorMessage(err) {
  const code = err?.code || '';
  switch (code) {
    case 'auth/invalid-email':
      return 'Email không hợp lệ.';
    case 'auth/user-disabled':
      return 'Tài khoản này đã bị vô hiệu hoá.';
    case 'auth/user-not-found':
    case 'auth/wrong-password':
    case 'auth/invalid-credential':
      return 'Email hoặc mật khẩu không đúng.';
    case 'auth/email-already-in-use':
      return 'Email này đã được đăng ký trước đó.';
    case 'auth/weak-password':
      return 'Mật khẩu quá yếu (cần ít nhất 6 ký tự).';
    case 'auth/popup-closed-by-user':
      return 'Bạn đã đóng cửa sổ đăng nhập Google.';
    case 'auth/unauthorized-domain':
      return 'Tên miền hiện tại chưa được thêm vào Authorized domains trong Firebase Auth.';
    case 'auth/too-many-requests':
      return 'Thao tác quá nhanh. Vui lòng thử lại sau ít phút.';
    default:
      return err?.message || 'Lỗi xác thực Firebase.';
  }
}

export function getCurrentUser() {
  return currentUser;
}

export function subscribeAuth(fn) {
  subscribers.add(fn);
  try {
    fn(currentUser);
  } catch (e) {
    console.error('[Auth] subscriber error:', e);
  }
  return () => subscribers.delete(fn);
}

function notifyAuth(user) {
  currentUser = user || null;
  for (const fn of [...subscribers]) {
    try {
      fn(currentUser);
    } catch (e) {
      console.error('[Auth] subscriber error:', e);
    }
  }
  bus.emit('auth:changed', currentUser);
}

export async function ensureUserDoc(user, customName = '') {
  if (!user) return null;
  const fb = await ensureFirebase();
  if (!fb.configured || !fb.db || !fb.fns) return null;

  const { doc, getDoc, setDoc, serverTimestamp } = fb.fns;
  const ref = doc(fb.db, 'users', user.uid);
  const snap = await getDoc(ref);

  if (snap.exists()) {
    return { uid: user.uid, ...snap.data() };
  }

  const st = store.get();
  const localProf = st.profile || {};
  const localGam = st.gamify || {};
  const displayName = sanitizeDisplayName(
    customName || user.displayName || localProf.name || (user.email ? user.email.split('@')[0] : 'Cuber')
  );

  const payload = {
    uid: user.uid,
    displayName,
    displayNameLower: displayName.toLowerCase(),
    avatar: localProf.avatar || user.photoURL || '',
    cover: localProf.coverUrl || '',
    bio: localProf.motto || localProf.bio || 'Nhẫn nại từng bước xoay — Vững vàng như kiếm gỗ',
    method: localProf.method || 'CFOP',
    sub: localProf.sub || 'Sub-20',
    mainCube: localProf.mainCube || '3x3 Speedcube',
    favEvent: localProf.favEvent || '333',
    handedness: localProf.handedness || 'Phải',
    country: 'VN',
    elo: Number.isFinite(localGam.elo) ? localGam.elo : 1000,
    swordPoints: Number.isFinite(localGam.swordPoints) ? localGam.swordPoints : 0,
    xp: Number.isFinite(localGam.xp) ? localGam.xp : 0,
    level: Number.isFinite(localGam.level) ? localGam.level : 1,
    trust: Number.isFinite(localGam.trust) ? localGam.trust : 100,
    wins: 0,
    losses: 0,
    streak: 0,
    bestStreak: 0,
    bests: {},
    leaderboardOptIn: true,
    lastSeen: serverTimestamp(),
    createdAt: serverTimestamp()
  };

  await setDoc(ref, payload);
  return payload;
}

export async function initAuthListener() {
  if (authInitPromise) return authInitPromise;
  authInitPromise = (async () => {
    const fb = await ensureFirebase();
    if (!fb.configured || !fb.auth || !fb.fns) {
      notifyAuth(null);
      return null;
    }
    if (authUnsub) authUnsub();
    return new Promise((resolve) => {
      let resolved = false;
      authUnsub = fb.fns.onAuthStateChanged(fb.auth, async (user) => {
        if (user) {
          try {
            await ensureUserDoc(user);
          } catch (e) {
            console.warn('[Auth] ensureUserDoc warning:', e);
          }
          startPresence(user.uid);
        } else {
          stopPresence();
        }
        notifyAuth(user);
        if (!resolved) {
          resolved = true;
          resolve(user);
        }
      });
    });
  })();
  return authInitPromise;
}

export function resetAuthState() {
  if (authUnsub) {
    authUnsub();
    authUnsub = null;
  }
  authInitPromise = null;
  stopPresence();
  notifyAuth(null);
}

export async function signUpWithEmail({ email, password, displayName }) {
  const name = String(displayName || '').trim();
  if (name.length < 2 || name.length > 12) {
    throw new Error('Tên hiển thị phải từ 2 đến 12 ký tự.');
  }
  const fb = await ensureFirebase();
  if (!fb.configured || !fb.auth || !fb.fns) {
    throw new Error('Firebase chưa được cấu hình.');
  }
  const cred = await fb.fns.createUserWithEmailAndPassword(fb.auth, email.trim(), password);
  await fb.fns.updateProfile(cred.user, { displayName: name });
  await ensureUserDoc(cred.user, name);
  store.update({ profile: { name } });
  startPresence(cred.user.uid);
  notifyAuth(cred.user);
  return cred.user;
}

export async function signInWithEmail(email, password) {
  const fb = await ensureFirebase();
  if (!fb.configured || !fb.auth || !fb.fns) {
    throw new Error('Firebase chưa được cấu hình.');
  }
  const cred = await fb.fns.signInWithEmailAndPassword(fb.auth, email.trim(), password);
  await ensureUserDoc(cred.user);
  startPresence(cred.user.uid);
  notifyAuth(cred.user);
  return cred.user;
}

export async function signInWithGoogle() {
  const fb = await ensureFirebase();
  if (!fb.configured || !fb.auth || !fb.fns) {
    throw new Error('Firebase chưa được cấu hình.');
  }
  const provider = new fb.fns.GoogleAuthProvider();
  const cred = await fb.fns.signInWithPopup(fb.auth, provider);
  await ensureUserDoc(cred.user);
  startPresence(cred.user.uid);
  notifyAuth(cred.user);
  return cred.user;
}

export async function resetPassword(email) {
  const fb = await ensureFirebase();
  if (!fb.configured || !fb.auth || !fb.fns) {
    throw new Error('Firebase chưa được cấu hình.');
  }
  await fb.fns.sendPasswordResetEmail(fb.auth, email.trim());
}

export async function signOutUser() {
  const fb = await ensureFirebase();
  if (!fb.configured || !fb.auth || !fb.fns) return;
  stopPresence();
  await fb.fns.signOut(fb.auth);
  notifyAuth(null);
}

export async function openAuthModal(initialTab = 'login') {
  const fb = await ensureFirebase();
  if (!fb.configured || !fb.auth) {
    return showModal({
      title: 'Đăng nhập tài khoản Cloud',
      body: getFirebaseErrorBannerHtml('Chưa cấu hình Firebase', fb.error || ''),
      size: 'md'
    });
  }

  let tab = initialTab;
  const wrap = document.createElement('div');
  const modal = showModal({
    title: 'Tài khoản KanjiCube Online',
    body: wrap,
    size: 'sm'
  });

  function render() {
    wrap.innerHTML = `
      <div class="tabs-bar" style="margin-bottom:12px;">
        <button type="button" class="tab-chip ${tab === 'login' ? 'active' : ''}" data-tab="login">Đăng nhập</button>
        <button type="button" class="tab-chip ${tab === 'signup' ? 'active' : ''}" data-tab="signup">Đăng ký</button>
        <button type="button" class="tab-chip ${tab === 'reset' ? 'active' : ''}" data-tab="reset">Quên mật khẩu</button>
      </div>
      <div id="authErr" class="badge badge-fail hidden" style="width:100%; justify-content:flex-start; margin-bottom:10px; white-space:normal;"></div>
      <form id="authForm" style="display:flex; flex-direction:column; gap:10px;">
        ${tab === 'signup' ? `
          <div>
            <label class="muted" style="font-size:0.8rem;">Tên hiển thị (2–12 ký tự)</label>
            <input class="input" id="authName" type="text" minlength="2" maxlength="12" placeholder="VD: HungKanji" required>
          </div>
        ` : ''}
        <div>
          <label class="muted" style="font-size:0.8rem;">Email</label>
          <input class="input" id="authEmail" type="email" placeholder="name@example.com" required>
        </div>
        ${tab !== 'reset' ? `
          <div>
            <label class="muted" style="font-size:0.8rem;">Mật khẩu</label>
            <input class="input" id="authPass" type="password" minlength="6" placeholder="Ít nhất 6 ký tự" required>
          </div>
        ` : ''}
        <button class="btn btn-primary" type="submit" id="authSubmitBtn">
          ${tab === 'login' ? 'Đăng nhập' : tab === 'signup' ? 'Tạo tài khoản' : 'Gửi email đặt lại mật khẩu'}
        </button>
      </form>
      ${tab !== 'reset' ? `
        <div style="display:flex; align-items:center; gap:8px; margin:12px 0;">
          <hr style="flex:1; border:none; border-top:1px solid var(--border);">
          <span class="muted" style="font-size:0.76rem;">hoặc</span>
          <hr style="flex:1; border:none; border-top:1px solid var(--border);">
        </div>
        <button type="button" class="btn" id="authGoogleBtn" style="width:100%;">
          🌐 Tiếp tục với Google
        </button>
      ` : ''}
    `;

    wrap.querySelectorAll('[data-tab]').forEach((btn) => {
      btn.addEventListener('click', () => {
        tab = btn.dataset.tab;
        render();
      });
    });

    const errBox = wrap.querySelector('#authErr');
    const showErr = (msg) => {
      errBox.textContent = msg;
      errBox.classList.remove('hidden');
    };

    const form = wrap.querySelector('#authForm');
    form.addEventListener('submit', async (e) => {
      e.preventDefault();
      errBox.classList.add('hidden');
      const submitBtn = wrap.querySelector('#authSubmitBtn');
      submitBtn.disabled = true;
      const email = wrap.querySelector('#authEmail').value;
      const password = wrap.querySelector('#authPass')?.value || '';
      const displayName = wrap.querySelector('#authName')?.value || '';
      try {
        if (tab === 'login') {
          await signInWithEmail(email, password);
          toast('Đăng nhập thành công!', 'success');
          modal.close();
        } else if (tab === 'signup') {
          await signUpWithEmail({ email, password, displayName });
          toast('Tạo tài khoản thành công!', 'success');
          modal.close();
        } else {
          await resetPassword(email);
          toast('Đã gửi email đặt lại mật khẩu. Hãy kiểm tra hộp thư!', 'success', 4500);
          tab = 'login';
          render();
        }
      } catch (err) {
        showErr(getAuthErrorMessage(err));
      } finally {
        submitBtn.disabled = false;
      }
    });

    const gBtn = wrap.querySelector('#authGoogleBtn');
    if (gBtn) {
      gBtn.addEventListener('click', async () => {
        errBox.classList.add('hidden');
        gBtn.disabled = true;
        try {
          await signInWithGoogle();
          toast('Đăng nhập Google thành công!', 'success');
          modal.close();
        } catch (err) {
          showErr(getAuthErrorMessage(err));
        } finally {
          gBtn.disabled = false;
        }
      });
    }
  }

  render();
  return modal;
}

// Khởi động listener nhẹ khi load app (chỉ chạy thật nếu đã có Firebase Config)
initAuthListener().catch(() => {});

import { ensureFirebase } from './firebase.js';
import { getCurrentUser } from './auth.js';
import { store } from '../core/store.js';
import { uid } from '../core/utils.js';

const LOCAL_REVIEWS_KEY = 'kanjiCube.localReviews.v1';

function loadLocalReviews() {
  try {
    return JSON.parse(localStorage.getItem(LOCAL_REVIEWS_KEY) || '[]');
  } catch {
    return [];
  }
}

function saveLocalReviews(list) {
  try {
    localStorage.setItem(LOCAL_REVIEWS_KEY, JSON.stringify(list.slice(0, 50)));
  } catch {
    // Bỏ qua nếu đầy localStorage
  }
}

export async function fetchReviews() {
  const fb = await ensureFirebase();
  if (!fb.configured || !fb.db || !fb.fns) {
    return { configured: false, items: loadLocalReviews() };
  }
  const { collection, query, orderBy, limit, getDocs } = fb.fns;
  const q = query(collection(fb.db, 'reviews'), orderBy('createdAt', 'desc'), limit(50));
  const snap = await getDocs(q);
  const items = [];
  snap.forEach((d) => items.push({ id: d.id, ...d.data() }));
  return { configured: true, items };
}

export async function submitReview({ rating, comment, category = 'Chung' }) {
  const stars = Math.max(1, Math.min(5, Math.round(Number(rating) || 5)));
  const cleanComment = String(comment || '').trim().slice(0, 500);
  if (!cleanComment) throw new Error('Vui lòng nhập nội dung góp ý.');

  const fb = await ensureFirebase();
  const user = getCurrentUser();

  if (fb.configured && fb.db && fb.fns && user) {
    const st = store.get();
    const { collection, addDoc, serverTimestamp } = fb.fns;
    await addDoc(collection(fb.db, 'reviews'), {
      uid: user.uid,
      displayName: user.displayName || st.profile?.name || 'Cuber',
      avatar: st.profile?.avatar || user.photoURL || '',
      rating: stars,
      category,
      comment: cleanComment,
      createdAt: serverTimestamp()
    });
    return { mode: 'cloud' };
  }

  // Fallback lưu local preview khi offline hoặc chưa đăng nhập
  const st = store.get();
  const localItem = {
    id: uid('rev'),
    uid: 'local',
    displayName: st.profile?.name || 'HùngKanji',
    avatar: st.profile?.avatar || '',
    rating: stars,
    category,
    comment: cleanComment,
    createdAt: Date.now(),
    isLocal: true
  };
  const list = [localItem, ...loadLocalReviews()];
  saveLocalReviews(list);
  return { mode: 'local', item: localItem };
}

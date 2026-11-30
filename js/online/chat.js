import { ensureFirebase } from './firebase.js';
import { getCurrentUser } from './auth.js';

export function getChatId(uidA, uidB) {
  return [uidA, uidB].sort().join('_');
}

export async function ensureChatDoc(uidA, uidB) {
  const fb = await ensureFirebase();
  if (!fb.configured || !fb.db || !fb.fns) throw new Error('Firebase chưa được cấu hình.');
  const id = getChatId(uidA, uidB);
  const { doc, getDoc, setDoc, serverTimestamp } = fb.fns;
  const ref = doc(fb.db, 'chats', id);
  const snap = await getDoc(ref);
  if (!snap.exists()) {
    await setDoc(ref, {
      members: [uidA, uidB].sort(),
      updatedAt: serverTimestamp(),
      lastMessage: ''
    });
  }
  return id;
}

export async function subscribeDirectChat(friendUid, onMessages) {
  const me = getCurrentUser();
  if (!me || !friendUid) {
    onMessages([]);
    return () => {};
  }
  const fb = await ensureFirebase();
  if (!fb.configured || !fb.db || !fb.fns) {
    onMessages([]);
    return () => {};
  }

  const chatId = await ensureChatDoc(me.uid, friendUid);
  const { collection, query, orderBy, limit, onSnapshot } = fb.fns;
  const q = query(
    collection(fb.db, 'chats', chatId, 'messages'),
    orderBy('createdAt', 'asc'),
    limit(100)
  );

  return onSnapshot(q, (snap) => {
    const msgs = snap.docs.map((d) => ({ id: d.id, ...d.data() }));
    onMessages(msgs);
  });
}

export async function sendDirectMessage(friendUid, text) {
  const me = getCurrentUser();
  if (!me) throw new Error('Vui lòng đăng nhập để nhắn tin.');
  const clean = String(text || '').trim().slice(0, 500);
  if (!clean) return;

  const fb = await ensureFirebase();
  if (!fb.configured || !fb.db || !fb.fns) throw new Error('Firebase chưa được cấu hình.');

  const chatId = await ensureChatDoc(me.uid, friendUid);
  const { collection, addDoc, doc, updateDoc, serverTimestamp } = fb.fns;

  await addDoc(collection(fb.db, 'chats', chatId, 'messages'), {
    senderUid: me.uid,
    senderName: me.displayName || 'Cuber',
    text: clean,
    createdAt: serverTimestamp()
  });

  await updateDoc(doc(fb.db, 'chats', chatId), {
    lastMessage: clean,
    updatedAt: serverTimestamp()
  }).catch(() => {});
}

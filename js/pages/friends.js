import { ensureFirebase, getFirebaseErrorBannerHtml } from '../online/firebase.js';
import { getCurrentUser, subscribeAuth, openAuthModal } from '../online/auth.js';
import {
  searchUsersByName,
  sendFriendRequest,
  respondFriendRequest,
  removeFriendRelation,
  subscribeFriendsAndRequests,
  subscribeIncomingInvites,
  dismissInvite
} from '../online/friends.js';
import { subscribeDirectChat, sendDirectMessage } from '../online/chat.js';
import { joinRoom } from '../online/rooms.js';
import { isOnline, formatLastSeen, toMillis } from '../online/presence.js';
import { navigate } from '../core/router.js';
import { confirmDialog, toast } from '../core/ui.js';
import { escapeHtml } from '../core/utils.js';

let authUnsub = null;
let friendsUnsub = null;
let invitesUnsub = null;
let chatUnsub = null;

function stopRealtimeSubs() {
  if (friendsUnsub) { friendsUnsub(); friendsUnsub = null; }
  if (invitesUnsub) { invitesUnsub(); invitesUnsub = null; }
  if (chatUnsub) { chatUnsub(); chatUnsub = null; }
}

export default {
  async mount(el) {
    let state = {
      friends: [],
      incoming: [],
      outgoing: [],
      invites: [],
      searchResults: [],
      selectedFriend: null,
      messages: []
    };

    async function openChatWith(friend) {
      state.selectedFriend = friend;
      if (chatUnsub) {
        chatUnsub();
        chatUnsub = null;
      }
      renderMain();
      if (!friend) return;
      chatUnsub = await subscribeDirectChat(friend.uid, (msgs) => {
        state.messages = msgs;
        renderChatBox();
      });
    }

    function renderChatBox() {
      const box = el.querySelector('#directChatPanel');
      if (!box) return;
      const f = state.selectedFriend;
      if (!f) {
        box.innerHTML = `
          <div class="card-title-row"><h3>💬 Nhắn tin 1-1</h3></div>
          <p class="muted">Chọn một người bạn ở danh sách bên trái để bắt đầu trò chuyện realtime.</p>
        `;
        return;
      }
      const online = isOnline(f.lastSeen);
      box.innerHTML = `
        <div class="card-title-row">
          <div style="display:flex; align-items:center; gap:8px;">
            <span style="width:10px;height:10px;border-radius:50%;background:${online ? 'var(--green)' : 'var(--muted)'};display:inline-block;"></span>
            <h3 style="margin:0;">${escapeHtml(f.displayName)}</h3>
            <span class="muted" style="font-size:0.8rem;">ELO ${f.elo ?? 1000}</span>
          </div>
          <a class="btn btn-sm" href="#/profile/${encodeURIComponent(f.uid)}">Xem hồ sơ</a>
        </div>
        <div id="chatMsgList" style="height:280px; overflow-y:auto; display:flex; flex-direction:column; gap:8px; padding:10px; border-radius:10px; border:1px solid var(--border); background:rgba(0,0,0,0.25); margin-bottom:10px;">
          ${state.messages.length === 0 ? `<p class="muted" style="margin:auto;">Chưa có tin nhắn nào. Gửi lời chào nhé!</p>` : state.messages.map((m) => {
            const me = getCurrentUser();
            const isMine = me && m.senderUid === me.uid;
            const ms = toMillis(m.createdAt);
            const tStr = ms ? new Date(ms).toLocaleTimeString('vi-VN', { hour: '2-digit', minute: '2-digit' }) : '';
            return `
              <div style="align-self:${isMine ? 'flex-end' : 'flex-start'}; max-width:78%; padding:8px 11px; border-radius:11px; background:${isMine ? 'color-mix(in srgb, var(--accent) 22%, #0d1624)' : 'var(--surface-2)'}; border:1px solid var(--border);">
                <div style="font-size:0.88rem; word-break:break-word;">${escapeHtml(m.text)}</div>
                <div class="muted" style="font-size:0.7rem; text-align:right; margin-top:2px;">${tStr}</div>
              </div>
            `;
          }).join('')}
        </div>
        <form id="chatSendForm" style="display:flex; gap:8px;">
          <input class="input" id="chatInput" maxlength="500" placeholder="Nhập tin nhắn..." autocomplete="off">
          <button type="submit" class="btn btn-primary">Gửi</button>
        </form>
      `;

      const listEl = box.querySelector('#chatMsgList');
      if (listEl) listEl.scrollTop = listEl.scrollHeight;

      box.querySelector('#chatSendForm')?.addEventListener('submit', async (ev) => {
        ev.preventDefault();
        const inp = box.querySelector('#chatInput');
        const txt = inp.value.trim();
        if (!txt) return;
        inp.value = '';
        try {
          await sendDirectMessage(f.uid, txt);
        } catch (err) {
          toast(err.message || 'Gửi tin nhắn thất bại', 'error');
        }
      });
    }

    function renderMain() {
      const me = getCurrentUser();
      if (!me) return;

      el.innerHTML = `
        ${state.invites.length ? `
          <div class="card" style="border-color:var(--accent);">
            <div class="card-title-row">
              <h3>📩 Lời mời vào phòng đấu</h3>
              <span class="badge badge-accent">${state.invites.length}</span>
            </div>
            <div style="display:flex; flex-direction:column; gap:8px;">
              ${state.invites.map((inv) => `
                <div style="display:flex; justify-content:space-between; align-items:center; gap:10px; flex-wrap:wrap; padding:8px 10px; border-radius:10px; border:1px solid var(--border); background:rgba(0,0,0,0.2);">
                  <div>
                    <strong>${escapeHtml(inv.fromName)}</strong> mời bạn vào phòng <span class="mono badge">${escapeHtml(inv.roomCode || '')}</span> (${escapeHtml(inv.event || '333')})
                  </div>
                  <div style="display:flex; gap:6px;">
                    <button type="button" class="btn btn-primary btn-sm" data-accept-inv="${escapeHtml(inv.id)}" data-room="${escapeHtml(inv.roomId)}">Vào phòng</button>
                    <button type="button" class="btn btn-sm" data-dismiss-inv="${escapeHtml(inv.id)}">Bỏ qua</button>
                  </div>
                </div>
              `).join('')}
            </div>
          </div>
        ` : ''}

        <div class="grid-2">
          <div style="display:flex; flex-direction:column; gap:14px;">
            <div class="card" style="margin-bottom:0;">
              <div class="card-title-row">
                <h3>🔍 Tìm kiếm Cuber</h3>
              </div>
              <form id="friendSearchForm" style="display:flex; gap:8px;">
                <input class="input" id="friendSearchInput" placeholder="Nhập tên hiển thị (VD: HungKanji)..." autocomplete="off">
                <button type="submit" class="btn btn-primary">Tìm</button>
              </form>
              <div id="friendSearchResults" style="margin-top:10px; display:flex; flex-direction:column; gap:6px;">
                ${state.searchResults.map((u) => `
                  <div style="display:flex; justify-content:space-between; align-items:center; gap:8px; padding:8px 10px; border-radius:9px; border:1px solid var(--border); background:rgba(0,0,0,0.2);">
                    <div>
                      <a href="#/profile/${encodeURIComponent(u.uid)}"><strong>${escapeHtml(u.displayName)}</strong></a>
                      <span class="muted" style="font-size:0.8rem; margin-left:6px;">ELO ${u.elo ?? 1000}</span>
                    </div>
                    <button type="button" class="btn btn-sm btn-primary" data-add-uid="${escapeHtml(u.uid)}">+ Kết bạn</button>
                  </div>
                `).join('')}
              </div>
            </div>

            ${state.incoming.length ? `
              <div class="card" style="margin-bottom:0;">
                <div class="card-title-row">
                  <h3>🤝 Lời mời kết bạn</h3>
                  <span class="badge badge-warn">${state.incoming.length}</span>
                </div>
                <div style="display:flex; flex-direction:column; gap:8px;">
                  ${state.incoming.map((req) => `
                    <div style="display:flex; justify-content:space-between; align-items:center; gap:8px; padding:8px 10px; border-radius:9px; border:1px solid var(--border); background:rgba(0,0,0,0.2);">
                      <strong>${escapeHtml(req.fromName || 'Cuber')}</strong>
                      <div style="display:flex; gap:6px;">
                        <button type="button" class="btn btn-sm btn-primary" data-req-accept="${escapeHtml(req.id)}">Chấp nhận</button>
                        <button type="button" class="btn btn-sm btn-danger" data-req-decline="${escapeHtml(req.id)}">Từ chối</button>
                      </div>
                    </div>
                  `).join('')}
                </div>
              </div>
            ` : ''}

            <div class="card" style="margin-bottom:0;">
              <div class="card-title-row">
                <h3>👥 Danh sách bạn bè (${state.friends.length})</h3>
              </div>
              ${state.friends.length === 0 ? `<p class="muted">Bạn chưa có bạn bè nào. Hãy tìm tên ở trên để gửi lời mời!</p>` : `
                <div style="display:flex; flex-direction:column; gap:8px;">
                  ${state.friends.map((f) => {
                    const online = isOnline(f.lastSeen);
                    const active = state.selectedFriend?.uid === f.uid;
                    return `
                      <div style="display:flex; justify-content:space-between; align-items:center; gap:8px; padding:9px 11px; border-radius:10px; border:1px solid ${active ? 'var(--accent)' : 'var(--border)'}; background:rgba(0,0,0,0.22);">
                        <div style="display:flex; align-items:center; gap:9px; min-width:0;">
                          <span title="${online ? 'Đang online' : escapeHtml(formatLastSeen(f.lastSeen))}" style="width:10px;height:10px;border-radius:50%;background:${online ? 'var(--green)' : '#64748b'};flex-shrink:0;"></span>
                          <div style="min-width:0;">
                            <div style="font-weight:700; white-space:nowrap; overflow:hidden; text-overflow:ellipsis;">
                              <a href="#/profile/${encodeURIComponent(f.uid)}">${escapeHtml(f.displayName)}</a>
                            </div>
                            <div class="muted" style="font-size:0.76rem;">ELO ${f.elo ?? 1000} • ${online ? 'Đang online' : escapeHtml(formatLastSeen(f.lastSeen))}</div>
                          </div>
                        </div>
                        <div style="display:flex; gap:6px;">
                          <button type="button" class="btn btn-sm btn-primary" data-chat-uid="${escapeHtml(f.uid)}">💬 Chat</button>
                          <button type="button" class="btn btn-sm btn-danger" data-unfriend="${escapeHtml(f.reqId)}" data-fname="${escapeHtml(f.displayName)}">Xoá</button>
                        </div>
                      </div>
                    `;
                  }).join('')}
                </div>
              `}
            </div>
          </div>

          <div class="card" id="directChatPanel" style="margin-bottom:0;"></div>
        </div>
      `;

      renderChatBox();

      el.querySelector('#friendSearchForm')?.addEventListener('submit', async (ev) => {
        ev.preventDefault();
        const q = el.querySelector('#friendSearchInput').value.trim();
        if (!q) return;
        try {
          state.searchResults = await searchUsersByName(q);
          if (state.searchResults.length === 0) toast('Không tìm thấy người chơi phù hợp.', 'info');
          renderMain();
        } catch (err) {
          toast(err.message || 'Lỗi tìm kiếm', 'error');
        }
      });

      el.querySelectorAll('[data-add-uid]').forEach((btn) => {
        btn.addEventListener('click', async () => {
          const target = state.searchResults.find((u) => u.uid === btn.dataset.addUid);
          if (!target) return;
          btn.disabled = true;
          try {
            await sendFriendRequest(target);
            toast(`Đã gửi lời mời kết bạn tới ${target.displayName}!`, 'success');
            btn.textContent = '✓ Đã gửi';
          } catch (err) {
            toast(err.message || 'Không gửi được lời mời', 'error');
            btn.disabled = false;
          }
        });
      });

      el.querySelectorAll('[data-req-accept]').forEach((btn) => {
        btn.addEventListener('click', async () => {
          await respondFriendRequest(btn.dataset.reqAccept, true).catch((e) => toast(e.message, 'error'));
          toast('Đã chấp nhận kết bạn!', 'success');
        });
      });

      el.querySelectorAll('[data-req-decline]').forEach((btn) => {
        btn.addEventListener('click', async () => {
          await respondFriendRequest(btn.dataset.reqDecline, false).catch((e) => toast(e.message, 'error'));
        });
      });

      el.querySelectorAll('[data-chat-uid]').forEach((btn) => {
        btn.addEventListener('click', () => {
          const f = state.friends.find((x) => x.uid === btn.dataset.chatUid);
          if (f) openChatWith(f);
        });
      });

      el.querySelectorAll('[data-unfriend]').forEach((btn) => {
        btn.addEventListener('click', async () => {
          const ok = await confirmDialog(`Huỷ kết bạn với ${btn.dataset.fname}?`, 'Xoá bạn bè');
          if (!ok) return;
          await removeFriendRelation(btn.dataset.unfriend);
          if (state.selectedFriend && !state.friends.some((x) => x.uid === state.selectedFriend.uid)) {
            state.selectedFriend = null;
          }
          toast('Đã xoá bạn bè.', 'info');
        });
      });

      el.querySelectorAll('[data-accept-inv]').forEach((btn) => {
        btn.addEventListener('click', async () => {
          const invId = btn.dataset.acceptInv;
          const roomId = btn.dataset.room;
          try {
            await joinRoom(roomId);
            await dismissInvite(invId);
            navigate(`/room/${roomId}`);
          } catch (err) {
            toast(err.message || 'Không vào được phòng', 'error');
          }
        });
      });

      el.querySelectorAll('[data-dismiss-inv]').forEach((btn) => {
        btn.addEventListener('click', () => dismissInvite(btn.dataset.dismissInv));
      });
    }

    async function init() {
      stopRealtimeSubs();
      const fb = await ensureFirebase();
      if (!fb.configured || !fb.db) {
        el.innerHTML = getFirebaseErrorBannerHtml('Bạn bè & Chat realtime đang Offline', fb.error || '');
        return;
      }
      const me = getCurrentUser();
      if (!me) {
        el.innerHTML = `
          <div class="card">
            <div class="card-title-row"><h2>👥 Bạn bè & Chat 1-1</h2></div>
            <p class="muted">Vui lòng đăng nhập để tìm kiếm bạn bè, xem trạng thái online và nhắn tin realtime.</p>
            <button type="button" class="btn btn-primary" id="frLoginBtn">🔑 Đăng nhập / Đăng ký</button>
          </div>
        `;
        el.querySelector('#frLoginBtn')?.addEventListener('click', () => openAuthModal('login'));
        return;
      }

      renderMain();
      friendsUnsub = await subscribeFriendsAndRequests(({ friends, incoming, outgoing }) => {
        state.friends = friends;
        state.incoming = incoming;
        state.outgoing = outgoing;
        renderMain();
      });
      invitesUnsub = await subscribeIncomingInvites((invs) => {
        state.invites = invs;
        renderMain();
      });
    }

    if (authUnsub) authUnsub();
    authUnsub = subscribeAuth(() => {
      init();
    });
  },
  unmount() {
    stopRealtimeSubs();
    if (authUnsub) {
      authUnsub();
      authUnsub = null;
    }
  }
};

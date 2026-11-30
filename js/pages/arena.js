import { ensureFirebase, getFirebaseErrorBannerHtml } from '../online/firebase.js';
import { getCurrentUser, subscribeAuth, openAuthModal } from '../online/auth.js';
import { subscribeActiveRooms, createRoom, joinRoom, findRoomByCode } from '../online/rooms.js';
import { startMatchmaking } from '../online/matchmaking.js';
import { EVENTS, getEvent } from '../data/events.js';
import { navigate } from '../core/router.js';
import { showModal, toast } from '../core/ui.js';
import { escapeHtml } from '../core/utils.js';

let authUnsub = null;
let roomsUnsub = null;
let activeMatchmaker = null;

async function stopMatchmaking() {
  if (activeMatchmaker) {
    await activeMatchmaker.cancel().catch(() => {});
    activeMatchmaker = null;
  }
}

export default {
  async mount(el) {
    let rooms = [];
    let matchStatus = '';
    let matchEvent = '333';

    function openCreateRoomModal() {
      const me = getCurrentUser();
      if (!me) {
        openAuthModal('login');
        return;
      }

      const body = document.createElement('form');
      body.style.cssText = 'display:flex; flex-direction:column; gap:10px;';
      body.innerHTML = `
        <div>
          <label class="muted" style="font-size:0.8rem;">Tên phòng</label>
          <input class="input" id="crName" maxlength="40" value="Phòng ${escapeHtml(me.displayName || 'KanjiCube')}" required>
        </div>
        <div class="grid-2">
          <div>
            <label class="muted" style="font-size:0.8rem;">Chế độ</label>
            <select class="input" id="crMode">
              <option value="1v1">1v1 (2 người)</option>
              <option value="2v2">2v2 Đồng đội (4 người)</option>
              <option value="ffa">FFA Tự do (tối đa 4 người)</option>
            </select>
          </div>
          <div>
            <label class="muted" style="font-size:0.8rem;">Bộ môn</label>
            <select class="input" id="crEvent">
              ${EVENTS.map((ev) => `<option value="${ev.id}" ${ev.id === '333' ? 'selected' : ''}>${escapeHtml(ev.name)}</option>`).join('')}
            </select>
          </div>
        </div>
        <div class="grid-2">
          <div>
            <label class="muted" style="font-size:0.8rem;">Thể thức</label>
            <select class="input" id="crFormat">
              <option value="bo3">BO3 (3 ván)</option>
              <option value="bo5" selected>BO5 (5 ván)</option>
              <option value="bo10">BO10 (10 ván)</option>
            </select>
          </div>
          <div>
            <label class="muted" style="font-size:0.8rem;">Mật khẩu phòng (tuỳ chọn)</label>
            <input class="input" id="crPass" type="password" maxlength="24" placeholder="Để trống nếu công khai">
          </div>
        </div>
        <label style="display:flex; align-items:center; gap:8px; font-size:0.88rem; cursor:pointer;">
          <input type="checkbox" id="crRanked" checked>
          Tính điểm Thăng hạng (ELO &amp; ⚔ Điểm Kiếm)
        </label>
        <div style="display:flex; justify-content:flex-end; gap:8px; margin-top:6px;">
          <button type="button" class="btn" id="crCancel">Huỷ</button>
          <button type="submit" class="btn btn-primary" id="crSubmit">Tạo phòng ngay</button>
        </div>
      `;

      const modal = showModal({
        title: '+ Tạo phòng đấu Online',
        body,
        size: 'md'
      });

      body.querySelector('#crCancel').addEventListener('click', () => modal.close());
      body.addEventListener('submit', async (ev) => {
        ev.preventDefault();
        const btn = body.querySelector('#crSubmit');
        btn.disabled = true;
        btn.textContent = 'Đang tạo scramble...';
        try {
          const res = await createRoom({
            name: body.querySelector('#crName').value,
            mode: body.querySelector('#crMode').value,
            event: body.querySelector('#crEvent').value,
            format: body.querySelector('#crFormat').value,
            ranked: body.querySelector('#crRanked').checked,
            password: body.querySelector('#crPass').value
          });
          modal.close();
          toast(`Đã tạo phòng (Mã: ${res.code})`, 'success');
          navigate(`/room/${res.roomId}`);
        } catch (err) {
          toast(err.message || 'Không tạo được phòng', 'error');
          btn.disabled = false;
          btn.textContent = 'Tạo phòng ngay';
        }
      });
    }

    async function handleJoinRoom(room) {
      const me = getCurrentUser();
      if (!me) {
        openAuthModal('login');
        return;
      }
      if ((room.players || []).includes(me.uid)) {
        navigate(`/room/${room.id}`);
        return;
      }
      if (room.hasPassword) {
        const body = document.createElement('form');
        body.style.cssText = 'display:flex; flex-direction:column; gap:10px;';
        body.innerHTML = `
          <p class="muted" style="margin:0;">Phòng <strong>${escapeHtml(room.name)}</strong> được bảo vệ bằng mật khẩu.</p>
          <input class="input" id="jpPass" type="password" placeholder="Nhập mật khẩu..." required>
          <div style="display:flex; justify-content:flex-end; gap:8px;">
            <button type="button" class="btn" id="jpCancel">Huỷ</button>
            <button type="submit" class="btn btn-primary">Vào phòng</button>
          </div>
        `;
        const modal = showModal({ title: '🔒 Nhập mật khẩu phòng', body, size: 'sm' });
        body.querySelector('#jpCancel').addEventListener('click', () => modal.close());
        body.addEventListener('submit', async (ev) => {
          ev.preventDefault();
          try {
            await joinRoom(room.id, body.querySelector('#jpPass').value);
            modal.close();
            navigate(`/room/${room.id}`);
          } catch (err) {
            toast(err.message || 'Sai mật khẩu', 'error');
          }
        });
        return;
      }

      try {
        await joinRoom(room.id);
        navigate(`/room/${room.id}`);
      } catch (err) {
        toast(err.message || 'Không thể vào phòng', 'error');
      }
    }

    function renderArena(fbConfigured, fbError = '') {
      if (!fbConfigured) {
        el.innerHTML = getFirebaseErrorBannerHtml('Đấu trường Online chưa kết nối Firebase', fbError);
        return;
      }

      const me = getCurrentUser();
      const totalActive = rooms.length;
      const playingCount = rooms.filter((r) => r.status === 'playing').length;
      const waitingCount = rooms.filter((r) => r.status === 'waiting').length;
      const lockedCount = rooms.filter((r) => r.hasPassword).length;

      el.innerHTML = `
        <div class="card">
          <div class="card-title-row">
            <div>
              <h2 style="margin:0;">⛩ Đạo Trường Online</h2>
              <span class="muted" style="font-size:0.84rem;">Đấu realtime P2P WebRTC Handcam • Thăng hạng ELO &amp; ⚔ Điểm Kiếm</span>
            </div>
            <div style="display:flex; gap:8px; flex-wrap:wrap;">
              ${me ? `
                <button type="button" class="btn btn-primary" id="arenaCreateBtn">+ Tạo phòng</button>
                <a class="btn" href="#/invite">📲 Mã mời / QR</a>
                <a class="btn" href="#/friends">👥 Bạn bè</a>
              ` : `
                <button type="button" class="btn btn-primary" id="arenaLoginBtn">🔑 Đăng nhập để giao đấu</button>
              `}
            </div>
          </div>

          <div class="stat-tiles" style="grid-template-columns:repeat(auto-fit, minmax(150px, 1fr));">
            <div class="stat-tile">
              <div class="stat-tile-label">Phòng mở</div>
              <div class="stat-tile-val" style="color:var(--accent);">${totalActive}</div>
            </div>
            <div class="stat-tile">
              <div class="stat-tile-label">Đang giao đấu</div>
              <div class="stat-tile-val" style="color:var(--accent-2);">${playingCount}</div>
            </div>
            <div class="stat-tile">
              <div class="stat-tile-label">Chờ đối thủ</div>
              <div class="stat-tile-val" style="color:var(--green);">${waitingCount}</div>
            </div>
            <div class="stat-tile">
              <div class="stat-tile-label">Phòng riêng</div>
              <div class="stat-tile-val" style="color:var(--amber);">${lockedCount}</div>
            </div>
          </div>
        </div>

        <div class="grid-2">
          <div class="card">
            <div class="card-title-row">
              <h3>⚡ Ghép trận nhanh (Ranked 1v1 BO5)</h3>
              <span class="badge badge-accent">±200 ELO</span>
            </div>
            <div style="display:flex; gap:8px; flex-wrap:wrap; align-items:center;">
              <select class="input" id="mmEventSel" style="flex:1; min-width:140px;" ${activeMatchmaker ? 'disabled' : ''}>
                ${EVENTS.slice(0, 12).map((ev) => `<option value="${ev.id}" ${matchEvent === ev.id ? 'selected' : ''}>${escapeHtml(ev.name)}</option>`).join('')}
              </select>
              ${activeMatchmaker
                ? `<button type="button" class="btn btn-danger btn-lg" id="mmCancelBtn">✕ Huỷ tìm đối thủ</button>`
                : `<button type="button" class="btn btn-gold btn-lg" id="mmStartBtn">⚔ Tìm đối thủ</button>`}
            </div>
            ${matchStatus ? `<p class="muted" style="margin:10px 0 0; font-size:0.88rem;">⏳ ${escapeHtml(matchStatus)}</p>` : `
              <p class="muted" style="margin:10px 0 0; font-size:0.84rem;">Nhấn <strong>⚔ Tìm đối thủ</strong> để ghép cặp Thăng hạng 1v1 BO5 cùng bộ môn và trình độ tương đương.</p>
            `}
          </div>

          <div class="card">
            <div class="card-title-row">
              <h3>🔑 Vào phòng bằng mã 6 ký tự</h3>
            </div>
            <form id="joinByCodeForm" style="display:flex; gap:8px;">
              <input class="input mono" id="joinCodeInp" maxlength="6" placeholder="VD: KJC7A9" style="text-transform:uppercase; letter-spacing:0.14em;" required>
              <button type="submit" class="btn btn-primary">Tham gia</button>
            </form>
            <p class="muted" style="margin:10px 0 0; font-size:0.84rem;">Hoặc nhấn trực tiếp vào một phòng đang chờ bên dưới.</p>
          </div>
        </div>

        <div class="card">
          <div class="card-title-row">
            <h3>📋 Danh sách phòng đấu (${rooms.length})</h3>
          </div>
          ${rooms.length === 0 ? `<p class="muted">Hiện chưa có phòng nào đang mở. Hãy nhấn <strong>+ Tạo phòng</strong> hoặc <strong>START</strong>!</p>` : `
            <div class="grid-auto">
              ${rooms.map((r) => {
                const ev = getEvent(r.event || '333');
                const pCount = (r.players || []).length;
                const maxP = r.maxPlayers || 2;
                const isMine = me && (r.players || []).includes(me.uid);
                return `
                  <div class="mode-card" style="cursor:default;">
                    <div>
                      <div style="display:flex; justify-content:space-between; align-items:center; gap:6px; margin-bottom:6px;">
                        <span class="badge ${r.status === 'playing' ? 'badge-warn' : 'badge-pass'}">
                          ${r.status === 'playing' ? '● Đang đấu' : '● Đang chờ'}
                        </span>
                        <span class="mono muted" style="font-size:0.78rem;">#${escapeHtml(r.code || '')}</span>
                      </div>
                      <h4 style="margin:0 0 6px;">${r.hasPassword ? '🔒 ' : ''}${escapeHtml(r.name || 'Phòng đấu')}</h4>
                      <div style="display:flex; gap:6px; flex-wrap:wrap; font-size:0.78rem;">
                        <span class="badge">${escapeHtml(ev.short)}</span>
                        <span class="badge">${escapeHtml((r.mode || '1v1').toUpperCase())}</span>
                        <span class="badge">${escapeHtml((r.format || 'bo5').toUpperCase())}</span>
                        ${r.ranked ? '<span class="badge badge-accent">Thăng hạng</span>' : '<span class="badge">Giao hữu</span>'}
                      </div>
                    </div>
                    <div style="display:flex; justify-content:space-between; align-items:center; margin-top:8px;">
                      <span class="mono" style="font-size:0.85rem;">👥 ${pCount}/${maxP}</span>
                      <button type="button" class="btn btn-sm ${isMine ? 'btn-gold' : 'btn-primary'}" data-join-room="${escapeHtml(r.id)}" ${!isMine && (r.status !== 'waiting' || pCount >= maxP) ? 'disabled' : ''}>
                        ${isMine ? 'Quay lại phòng' : (r.status === 'waiting' && pCount < maxP ? 'Vào phòng' : 'Đã đầy')}
                      </button>
                    </div>
                  </div>
                `;
              }).join('')}
            </div>
          `}
        </div>
      `;

      el.querySelector('#arenaLoginBtn')?.addEventListener('click', () => openAuthModal('login'));
      el.querySelector('#arenaCreateBtn')?.addEventListener('click', openCreateRoomModal);

      el.querySelector('#mmEventSel')?.addEventListener('change', (ev) => {
        matchEvent = ev.target.value;
      });

      el.querySelector('#mmStartBtn')?.addEventListener('click', async () => {
        if (!getCurrentUser()) {
          openAuthModal('login');
          return;
        }
        try {
          matchStatus = 'Đang kết nối hàng chờ...';
          renderArena(true);
          activeMatchmaker = await startMatchmaking({
            event: matchEvent,
            onStatus: (s) => {
              matchStatus = s;
              renderArena(true);
            },
            onMatched: (roomId) => {
              activeMatchmaker = null;
              matchStatus = '';
              toast('Đã tìm thấy đối thủ! Đang vào phòng...', 'success');
              navigate(`/room/${roomId}`);
            }
          });
        } catch (err) {
          activeMatchmaker = null;
          matchStatus = '';
          toast(err.message || 'Lỗi ghép trận', 'error');
          renderArena(true);
        }
      });

      el.querySelector('#mmCancelBtn')?.addEventListener('click', async () => {
        await stopMatchmaking();
        matchStatus = '';
        renderArena(true);
      });

      el.querySelector('#joinByCodeForm')?.addEventListener('submit', async (ev) => {
        ev.preventDefault();
        const code = el.querySelector('#joinCodeInp').value.trim().toUpperCase();
        if (code.length !== 6) {
          toast('Vui lòng nhập đủ 6 ký tự mã phòng.', 'warn');
          return;
        }
        try {
          const found = await findRoomByCode(code);
          if (!found) {
            toast(`Không tìm thấy phòng có mã ${code}.`, 'error');
            return;
          }
          await handleJoinRoom(found);
        } catch (err) {
          toast(err.message || 'Lỗi tìm phòng', 'error');
        }
      });

      el.querySelectorAll('[data-join-room]').forEach((btn) => {
        btn.addEventListener('click', () => {
          const r = rooms.find((x) => x.id === btn.dataset.joinRoom);
          if (r) handleJoinRoom(r);
        });
      });
    }

    async function init() {
      if (roomsUnsub) { roomsUnsub(); roomsUnsub = null; }
      const fb = await ensureFirebase();
      if (!fb.configured || !fb.db) {
        renderArena(false, fb.error || '');
        return;
      }
      renderArena(true);
      if (getCurrentUser()) {
        roomsUnsub = await subscribeActiveRooms((list) => {
          rooms = list;
          renderArena(true);
        });
      }
    }

    if (authUnsub) authUnsub();
    authUnsub = subscribeAuth(() => init());
  },
  async unmount() {
    await stopMatchmaking();
    if (roomsUnsub) { roomsUnsub(); roomsUnsub = null; }
    if (authUnsub) { authUnsub(); authUnsub = null; }
  }
};

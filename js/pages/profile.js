import { ensureFirebase } from '../online/firebase.js';
import { getCurrentUser, subscribeAuth, openAuthModal, signOutUser } from '../online/auth.js';
import {
  getLocalProfileSnapshot,
  fetchUserProfile,
  updateMyProfile,
  downloadProfileCardPng,
  getRankTier
} from '../online/profile.js';
import { syncNow } from '../online/sync.js';
import { isOnline, formatLastSeen } from '../online/presence.js';
import { sendFriendRequest } from '../online/friends.js';
import { EVENTS, getEvent } from '../data/events.js';
import { resizeImageToDataUrl } from '../core/media.js';
import { store } from '../core/store.js';
import { toast } from '../core/ui.js';
import { escapeHtml, formatTime } from '../core/utils.js';

let authUnsub = null;

function renderAvatarHtml(prof, size = 78) {
  const initials = escapeHtml((prof.displayName || 'HK').slice(0, 2).toUpperCase());
  if (prof.avatar) {
    return `<img src="${escapeHtml(prof.avatar)}" alt="${escapeHtml(prof.displayName)}" style="width:${size}px;height:${size}px;border-radius:50%;object-fit:cover;border:2px solid var(--accent);flex-shrink:0;">`;
  }
  return `<div style="width:${size}px;height:${size}px;border-radius:50%;background:linear-gradient(135deg,var(--accent),var(--accent-2));color:#051310;font-weight:800;font-size:${Math.round(size * 0.36)}px;display:flex;align-items:center;justify-content:center;flex-shrink:0;">${initials}</div>`;
}

export default {
  async mount(el, params = {}) {
    const viewUid = params.uid || null;

    async function render() {
      const fb = await ensureFirebase();
      const me = getCurrentUser();
      const isOwn = !viewUid || (me && viewUid === me.uid);

      let profile = null;
      if (viewUid && !isOwn) {
        if (!fb.configured) {
          el.innerHTML = `
            <div class="card">
              <h2>Hồ sơ người chơi</h2>
              <p class="muted">Cần cấu hình Firebase để xem hồ sơ trực tuyến của người chơi khác.</p>
              <a class="btn btn-primary" href="#/profile">Về hồ sơ của bạn</a>
            </div>
          `;
          return;
        }
        profile = await fetchUserProfile(viewUid);
        if (!profile) {
          el.innerHTML = `
            <div class="card">
              <h2>Không tìm thấy người chơi</h2>
              <p class="muted">Tài khoản này chưa tồn tại hoặc đã bị xoá.</p>
              <a class="btn" href="#/friends">← Quay lại Bạn bè</a>
            </div>
          `;
          return;
        }
      } else {
        const localSnap = await getLocalProfileSnapshot();
        if (me && fb.configured) {
          const cloud = await fetchUserProfile(me.uid).catch(() => null);
          profile = cloud ? { ...localSnap, ...cloud, bests: Object.keys(cloud.bests || {}).length ? cloud.bests : localSnap.bests } : localSnap;
        } else {
          profile = localSnap;
        }
      }

      const sp = profile.swordPoints ?? 0;
      const tier = getRankTier(sp);
      const online = !profile.isLocal && isOnline(profile.lastSeen);
      const favEv = getEvent(profile.favEvent || '333');
      const xpInLevel = (profile.xp ?? 0) % 100;
      const coverBg = profile.cover
        ? `url('${escapeHtml(profile.cover)}') center/cover no-repeat`
        : 'linear-gradient(125deg, rgba(0,229,163,0.22), rgba(0,184,255,0.18), rgba(16,22,34,0.9))';

      const bestRows = Object.entries(profile.bests || {});
      const mottoText = profile.motto || profile.bio || '';

      el.innerHTML = `
        <div class="card" style="padding:0; overflow:hidden;">
          <div style="height:140px; background:${coverBg}; position:relative; border-bottom:1px solid var(--border);">
            <div style="position:absolute; inset:0; background:linear-gradient(180deg, transparent, rgba(7,11,18,0.85));"></div>
          </div>
          <div style="padding:16px; margin-top:-44px; position:relative;">
            <div style="display:flex; justify-content:space-between; align-items:flex-end; gap:14px; flex-wrap:wrap;">
              <div style="display:flex; align-items:center; gap:14px;">
                ${renderAvatarHtml(profile, 82)}
                <div>
                  <div style="display:flex; align-items:center; gap:8px; flex-wrap:wrap;">
                    <h2 style="margin:0;">${escapeHtml(profile.displayName || 'HùngKanji')}</h2>
                    <span class="badge" style="color:${tier.color}; border-color:${tier.color}66;">${tier.icon} ${tier.name}</span>
                    ${!profile.isLocal ? `<span class="badge ${online ? 'badge-pass' : ''}">${online ? '● Online' : escapeHtml(formatLastSeen(profile.lastSeen))}</span>` : '<span class="badge badge-accent">Thẻ Cuber Cục bộ</span>'}
                  </div>
                  <p class="muted" style="margin:4px 0 0;">“${escapeHtml(mottoText)}”</p>
                  <div style="display:flex; gap:12px; flex-wrap:wrap; margin-top:6px; font-size:0.84rem;">
                    <span>Phương pháp chính: <strong>${escapeHtml(profile.method || 'CFOP')}</strong></span>
                    <span>Mục tiêu hiện tại: <strong>${escapeHtml(profile.sub || 'Sub-15')}</strong></span>
                    <span>Cube &amp; setup: <strong>${escapeHtml(profile.mainCube || '—')}</strong></span>
                    <span>Môn sở trường: <strong>${escapeHtml(favEv.name)}</strong></span>
                    <span>Tay thuận: <strong>${escapeHtml(profile.handedness || 'Phải')}</strong></span>
                  </div>
                </div>
              </div>

              <div style="display:flex; gap:8px; flex-wrap:wrap;">
                <button type="button" class="btn btn-gold" id="profCardBtn">🖼 Tải thẻ Cuber (.png)</button>
                ${isOwn ? `
                  ${fb.configured ? (me
                    ? `<button type="button" class="btn btn-primary" id="profSyncBtn">☁ Đồng bộ Cloud</button>
                       <button type="button" class="btn btn-danger" id="profLogoutBtn">Đăng xuất</button>`
                    : `<button type="button" class="btn btn-primary" id="profLoginBtn">🔑 Đăng nhập / Đăng ký</button>`)
                  : `<a class="btn" href="#/settings">⚙ Cấu hình Cloud</a>`}
                ` : `
                  <button type="button" class="btn btn-primary" id="profAddFriendBtn">➕ Kết bạn</button>
                  <a class="btn" href="#/friends">💬 Nhắn tin</a>
                `}
              </div>
            </div>

            <div class="stat-tiles" style="grid-template-columns:repeat(auto-fit, minmax(135px, 1fr)); margin-top:16px;">
              <div class="stat-tile">
                <div class="stat-tile-label">ELO Xếp hạng</div>
                <div class="stat-tile-val" style="color:var(--accent);">${profile.elo ?? 1000}</div>
              </div>
              <div class="stat-tile">
                <div class="stat-tile-label">Điểm Kiếm</div>
                <div class="stat-tile-val">⚔ ${sp}</div>
              </div>
              <div class="stat-tile">
                <div class="stat-tile-label">Cấp độ (XP)</div>
                <div class="stat-tile-val">Lv.${profile.level ?? 1} (${profile.xp ?? 0})</div>
              </div>
              <div class="stat-tile">
                <div class="stat-tile-label">Thắng / Thua</div>
                <div class="stat-tile-val">${profile.wins ?? 0}W - ${profile.losses ?? 0}L</div>
              </div>
              <div class="stat-tile">
                <div class="stat-tile-label">Thượng võ</div>
                <div class="stat-tile-val" style="color:var(--green);">${profile.trust ?? 100}%</div>
              </div>
            </div>
            <div style="margin-top:10px;">
              <div class="xp-bar-track"><div class="xp-bar-fill" style="width:${Math.min(100, xpInLevel)}%;"></div></div>
            </div>
          </div>
        </div>

        <div class="${isOwn ? 'grid-2' : ''}">
          ${isOwn ? `
            <div class="card">
              <div class="card-title-row">
                <h3>✏ Chỉnh sửa Thẻ Cuber</h3>
                <span class="badge">${me ? 'Tự đồng bộ Cloud' : 'Lưu trên máy'}</span>
              </div>
              <form id="profEditForm" style="display:flex; flex-direction:column; gap:10px;">
                <div class="grid-2">
                  <div>
                    <label class="muted" style="font-size:0.8rem;">Tên Cuber (2–12 ký tự)</label>
                    <input class="input" id="edName" minlength="2" maxlength="12" value="${escapeHtml(profile.displayName || '')}" required>
                  </div>
                  <div>
                    <label class="muted" style="font-size:0.8rem;">Phương pháp chính</label>
                    <select class="input" id="edMethod">
                      ${['CFOP', 'Roux', 'ZZ', 'Petrus', 'Beginner'].map((m) => `<option value="${m}" ${profile.method === m ? 'selected' : ''}>${m}</option>`).join('')}
                    </select>
                  </div>
                </div>
                <div class="grid-2">
                  <div>
                    <label class="muted" style="font-size:0.8rem;">Mục tiêu hiện tại</label>
                    <input class="input" id="edSub" maxlength="24" value="${escapeHtml(profile.sub || '')}" placeholder="VD: Sub-15">
                  </div>
                  <div>
                    <label class="muted" style="font-size:0.8rem;">Môn sở trường</label>
                    <select class="input" id="edFavEvent">
                      ${EVENTS.map((ev) => `<option value="${ev.id}" ${profile.favEvent === ev.id ? 'selected' : ''}>${escapeHtml(ev.name)}</option>`).join('')}
                    </select>
                  </div>
                </div>
                <div class="grid-2">
                  <div>
                    <label class="muted" style="font-size:0.8rem;">Cube &amp; setup (nam châm/tension)</label>
                    <input class="input" id="edCube" maxlength="48" value="${escapeHtml(profile.mainCube || '')}" placeholder="VD: Tornado V4 Flagship">
                  </div>
                  <div>
                    <label class="muted" style="font-size:0.8rem;">Tay thuận fingertrick</label>
                    <select class="input" id="edHand">
                      ${['Phải', 'Trái', 'Hai tay'].map((h) => `<option value="${h}" ${(profile.handedness || 'Phải') === h ? 'selected' : ''}>${h}</option>`).join('')}
                    </select>
                  </div>
                </div>
                <div>
                  <label class="muted" style="font-size:0.8rem;">Châm ngôn</label>
                  <textarea class="input" id="edMotto" rows="2" maxlength="180">${escapeHtml(mottoText)}</textarea>
                </div>
                <div class="grid-2">
                  <div>
                    <label class="muted" style="font-size:0.8rem;">Đổi Avatar (tự nén ≤ 256px / 80KB)</label>
                    <input class="input" id="edAvatarFile" type="file" accept="image/*">
                  </div>
                  <div>
                    <label class="muted" style="font-size:0.8rem;">URL Ảnh bìa (Cover)</label>
                    <input class="input" id="edCover" type="url" value="${escapeHtml(profile.cover || '')}" placeholder="https://...">
                  </div>
                </div>
                <label style="display:flex; align-items:center; gap:8px; font-size:0.86rem; cursor:pointer;">
                  <input type="checkbox" id="edOptIn" ${profile.leaderboardOptIn !== false ? 'checked' : ''}>
                  Hiển thị tên tôi trên Bảng xếp hạng Online
                </label>
                <div style="display:flex; gap:8px; justify-content:flex-end;">
                  <button type="submit" class="btn btn-primary" id="edSaveBtn">💾 Lưu thay đổi</button>
                </div>
              </form>
            </div>
          ` : ''}

          <div class="card">
            <div class="card-title-row">
              <h3>🏅 Thành tích cá nhân (Personal Bests)</h3>
              <span class="muted" style="font-size:0.82rem;">${profile.totalSolves ?? 0} lượt giải</span>
            </div>
            ${bestRows.length ? `
              <div class="table-wrap">
                <table class="data-table">
                  <thead>
                    <tr><th>Bộ môn</th><th>Single</th><th>Ao5</th><th>Số lượt</th></tr>
                  </thead>
                  <tbody>
                    ${bestRows.map(([evId, b]) => {
                      const ev = getEvent(evId);
                      return `
                        <tr>
                          <td><strong>${escapeHtml(ev.name)}</strong></td>
                          <td class="mono">${b.bestSingle ? formatTime(b.bestSingle, 2) : '—'}</td>
                          <td class="mono">${b.bestAo5 ? formatTime(b.bestAo5, 2) : '—'}</td>
                          <td class="mono muted">${b.count ?? '—'}</td>
                        </tr>
                      `;
                    }).join('')}
                  </tbody>
                </table>
              </div>
            ` : `<p class="muted">Chưa có thành tích nào được ghi nhận. Hãy bấm giờ vài lượt ở <a href="#/timer">Timer</a> hoặc đồng bộ Cloud!</p>`}
          </div>
        </div>
      `;

      el.querySelector('#profCardBtn')?.addEventListener('click', async () => {
        try {
          await downloadProfileCardPng(profile);
          toast('Đã tạo và tải xuống thẻ Profile PNG!', 'success');
        } catch (err) {
          toast(err.message || 'Lỗi tạo thẻ PNG', 'error');
        }
      });

      el.querySelector('#profLoginBtn')?.addEventListener('click', () => openAuthModal('login'));

      el.querySelector('#profLogoutBtn')?.addEventListener('click', async () => {
        await signOutUser();
        toast('Đã đăng xuất tài khoản.', 'info');
      });

      el.querySelector('#profSyncBtn')?.addEventListener('click', async (ev) => {
        const btn = ev.currentTarget;
        btn.disabled = true;
        btn.textContent = '⏳ Đang đồng bộ...';
        try {
          const res = await syncNow();
          toast(`Đồng bộ xong: tải về ${res.pulled}, đẩy lên ${res.pushed} lượt giải!`, 'success', 3800);
          render();
        } catch (err) {
          toast(err.message || 'Đồng bộ thất bại', 'error');
          btn.disabled = false;
          btn.textContent = '☁ Đồng bộ Cloud';
        }
      });

      el.querySelector('#profAddFriendBtn')?.addEventListener('click', async (ev) => {
        const btn = ev.currentTarget;
        if (!me) {
          openAuthModal('login');
          return;
        }
        btn.disabled = true;
        try {
          await sendFriendRequest(profile);
          toast(`Đã gửi lời mời kết bạn tới ${profile.displayName}!`, 'success');
          btn.textContent = '✓ Đã gửi lời mời';
        } catch (err) {
          toast(err.message || 'Không gửi được lời mời', 'error');
          btn.disabled = false;
        }
      });

      let pendingAvatarDataUrl = undefined;
      el.querySelector('#edAvatarFile')?.addEventListener('change', async (ev) => {
        const file = ev.target.files?.[0];
        if (!file) return;
        try {
          pendingAvatarDataUrl = await resizeImageToDataUrl(file, 256, 80 * 1024);
          toast('Đã xử lý ảnh đại diện (≤ 256px). Nhấn Lưu để áp dụng.', 'info');
        } catch {
          toast('Không đọc được file ảnh này.', 'error');
        }
      });

      el.querySelector('#profEditForm')?.addEventListener('submit', async (ev) => {
        ev.preventDefault();
        const btn = el.querySelector('#edSaveBtn');
        btn.disabled = true;
        try {
          const patch = {
            displayName: el.querySelector('#edName').value,
            method: el.querySelector('#edMethod').value,
            sub: el.querySelector('#edSub').value,
            favEvent: el.querySelector('#edFavEvent').value,
            mainCube: el.querySelector('#edCube').value,
            handedness: el.querySelector('#edHand').value,
            motto: el.querySelector('#edMotto').value,
            cover: el.querySelector('#edCover').value.trim(),
            leaderboardOptIn: el.querySelector('#edOptIn').checked
          };
          if (pendingAvatarDataUrl !== undefined) {
            patch.avatar = pendingAvatarDataUrl;
          }
          const res = await updateMyProfile(patch);
          toast(res.synced ? 'Đã lưu hồ sơ & đồng bộ Cloud!' : 'Đã lưu hồ sơ trên thiết bị!', 'success');
          render();
        } catch (err) {
          toast(err.message || 'Lỗi lưu hồ sơ', 'error');
        } finally {
          btn.disabled = false;
        }
      });
    }

    if (authUnsub) authUnsub();
    authUnsub = subscribeAuth(() => {
      render();
    });
  },
  unmount() {
    if (authUnsub) {
      authUnsub();
      authUnsub = null;
    }
  }
};

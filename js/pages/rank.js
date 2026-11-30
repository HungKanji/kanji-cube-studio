import { ensureFirebase, getFirebaseErrorBannerHtml } from '../online/firebase.js';
import { getCurrentUser, subscribeAuth, openAuthModal } from '../online/auth.js';
import { fetchLeaderboard } from '../online/leaderboard.js';
import { getAcceptedFriendUids } from '../online/friends.js';
import { getLocalProfileSnapshot } from '../online/profile.js';
import { KENDO_GRADES, getRankInfo, getCurrentSeasonInfo } from '../data/ranks.js';
import { EVENTS, getEvent } from '../data/events.js';
import { escapeHtml, formatTime } from '../core/utils.js';

let authUnsub = null;
let seasonTimer = null;

export default {
  async mount(el) {
    let scope = 'global';
    let sortBy = 'swordPoints';
    let eventId = '333';
    let page = 1;
    const PAGE_SIZE = 10;

    async function render() {
      const fb = await ensureFirebase();
      const me = getCurrentUser();
      const localSnap = await getLocalProfileSnapshot();
      const myElo = localSnap.elo ?? 1000;
      const mySp = localSnap.swordPoints ?? 0;
      const rankInfo = getRankInfo(mySp);
      const myTier = rankInfo.tier;
      const nextTier = rankInfo.nextTier;
      const season = getCurrentSeasonInfo();
      const pct = rankInfo.progress;

      let lbResult = { configured: false, rows: [], meRow: null };
      let lbError = '';
      if (fb.configured && fb.db) {
        try {
          const friendUids = scope === 'friends' && me ? await getAcceptedFriendUids() : [];
          lbResult = await fetchLeaderboard({ scope, sortBy, eventId, friendUids });
        } catch (err) {
          lbError = err.message || 'Lỗi tải bảng xếp hạng';
        }
      }

      const totalPages = Math.max(1, Math.ceil(lbResult.rows.length / PAGE_SIZE));
      if (page > totalPages) page = totalPages;
      const slice = lbResult.rows.slice((page - 1) * PAGE_SIZE, page * PAGE_SIZE);

      const valLabel = sortBy === 'elo'
        ? 'ELO'
        : sortBy === 'swordPoints'
          ? '⚔ Điểm Kiếm'
          : sortBy === 'event_single'
            ? `Single (${getEvent(eventId).short})`
            : `Ao5 (${getEvent(eventId).short})`;

      const formatRowVal = (u) => {
        if (sortBy === 'elo') return `${u.elo ?? 1000}`;
        if (sortBy === 'swordPoints') return `⚔ ${u.swordPoints ?? 0}`;
        if (sortBy === 'event_single') return formatTime(u.bests?.[eventId]?.bestSingle, 2);
        return formatTime(u.bests?.[eventId]?.bestAo5, 2);
      };

      el.innerHTML = `
        <div class="grid-2">
          <div class="card">
            <div class="card-title-row">
              <h2>⛩ Đẳng cấp &amp; Kỳ thăng đẳng</h2>
              <span class="badge badge-accent">Kỳ ${season.season}</span>
            </div>
            <div style="display:flex; align-items:center; gap:12px; margin-bottom:10px;">
              <div style="font-size:2.2rem;">${myTier.icon}</div>
              <div>
                <div style="font-size:1.15rem; font-weight:800; color:${myTier.color};">${myTier.name}</div>
                <div class="muted" style="font-size:0.86rem;">
                  ⚔ <strong>${mySp} Điểm Kiếm</strong> • ELO <strong class="mono">${myElo}</strong>
                  ${nextTier ? ` • Cần thêm ${rankInfo.neededForNext} ⚔ để lên ${nextTier.name}` : ' • Đã đạt đỉnh Kiếm Thánh!'}
                </div>
              </div>
            </div>
            <div class="xp-bar-track"><div class="xp-bar-fill" style="width:${pct}%;"></div></div>
            <p class="muted" style="margin:10px 0 0; font-size:0.84rem;">
              ⏳ <strong id="seasonCountdown">${escapeHtml(season.label)}</strong>
            </p>
          </div>

          <div class="card">
            <div class="card-title-row">
              <h3>🗡 Hệ thống 10 Bậc Đẳng cấp</h3>
              <span class="muted" style="font-size:0.8rem;">6 Kyū → Kiếm Thánh HùngKanji</span>
            </div>
            <div style="display:grid; grid-template-columns:repeat(2, 1fr); gap:6px; font-size:0.83rem;">
              ${KENDO_GRADES.map((t) => `
                <div style="display:flex; justify-content:space-between; align-items:center; padding:6px 9px; border-radius:8px; border:1px solid ${t.id === myTier.id ? t.color : 'var(--border)'}; background:rgba(0,0,0,0.2);">
                  <span>${t.icon} <strong style="color:${t.color};">${t.name}</strong></span>
                  <span class="mono muted">${t.max === Infinity ? `${t.min}+` : `${t.min}–${t.max}`}</span>
                </div>
              `).join('')}
            </div>
          </div>
        </div>

        ${!fb.configured ? getFirebaseErrorBannerHtml('Bảng xếp hạng toàn cầu đang Offline', fb.error || '') : `
          <div class="card">
            <div class="card-title-row">
              <h3>🌐 Bảng xếp hạng Đạo trường</h3>
              <div style="display:flex; gap:8px; flex-wrap:wrap; align-items:center;">
                <div class="tabs-bar" style="margin:0;">
                  <button type="button" class="tab-chip ${scope === 'global' ? 'active' : ''}" data-scope="global">Toàn cầu</button>
                  <button type="button" class="tab-chip ${scope === 'friends' ? 'active' : ''}" data-scope="friends">Bạn bè</button>
                </div>
                <select class="input" id="rankSortSel" style="width:auto;">
                  <option value="swordPoints" ${sortBy === 'swordPoints' ? 'selected' : ''}>Theo ⚔ Điểm Kiếm</option>
                  <option value="elo" ${sortBy === 'elo' ? 'selected' : ''}>Theo ELO</option>
                  <option value="event_single" ${sortBy === 'event_single' ? 'selected' : ''}>PB Single theo Event</option>
                  <option value="event_ao5" ${sortBy === 'event_ao5' ? 'selected' : ''}>PB Ao5 theo Event</option>
                </select>
                ${(sortBy === 'event_single' || sortBy === 'event_ao5') ? `
                  <select class="input" id="rankEventSel" style="width:auto;">
                    ${EVENTS.map((ev) => `<option value="${ev.id}" ${eventId === ev.id ? 'selected' : ''}>${escapeHtml(ev.name)}</option>`).join('')}
                  </select>
                ` : ''}
              </div>
            </div>

            ${scope === 'friends' && !me ? `
              <div style="padding:14px 0;">
                <p class="muted">Đăng nhập để xem bảng xếp hạng giữa bạn và bạn bè.</p>
                <button type="button" class="btn btn-primary" id="rankLoginBtn">🔑 Đăng nhập</button>
              </div>
            ` : lbError ? `
              <div class="badge badge-fail">${escapeHtml(lbError)}</div>
            ` : `
              ${lbResult.meRow ? `
                <div style="margin-bottom:10px; padding:10px 12px; border-radius:10px; border:1px solid var(--accent); background:color-mix(in srgb, var(--accent) 12%, transparent); display:flex; justify-content:space-between; align-items:center; flex-wrap:wrap; gap:8px;">
                  <div>
                    <span class="badge badge-accent">BẠN</span>
                    <strong style="margin-left:6px;">Hạng #${lbResult.meRow.rank}</strong> — ${escapeHtml(lbResult.meRow.displayName)}
                  </div>
                  <div class="mono"><strong>${escapeHtml(formatRowVal(lbResult.meRow))}</strong></div>
                </div>
              ` : ''}

              ${slice.length === 0 ? `<p class="muted">Chưa có dữ liệu xếp hạng cho bộ lọc này.</p>` : `
                <div class="table-wrap">
                  <table class="data-table">
                    <thead>
                      <tr>
                        <th>#</th>
                        <th>Kiếm khách</th>
                        <th>Đẳng cấp</th>
                        <th>${escapeHtml(valLabel)}</th>
                        <th>Thắng/Thua</th>
                      </tr>
                    </thead>
                    <tbody>
                      ${slice.map((u) => {
                        const t = getRankInfo(u.swordPoints ?? 0).tier;
                        const isMe = me && u.uid === me.uid;
                        return `
                          <tr style="${isMe ? 'background:color-mix(in srgb, var(--accent) 10%, transparent);' : ''}">
                            <td class="mono"><strong>#${u.rank}</strong></td>
                            <td>
                              <a href="#/profile/${encodeURIComponent(u.uid)}" style="font-weight:700;">
                                ${escapeHtml(u.displayName || 'Cuber')}
                              </a>
                              ${isMe ? '<span class="badge badge-accent" style="margin-left:6px;">BẠN</span>' : ''}
                            </td>
                            <td><span style="color:${t.color}; font-weight:700;">${t.icon} ${t.name}</span></td>
                            <td class="mono"><strong>${escapeHtml(formatRowVal(u))}</strong></td>
                            <td class="mono muted">${u.wins ?? 0}W / ${u.losses ?? 0}L</td>
                          </tr>
                        `;
                      }).join('')}
                    </tbody>
                  </table>
                </div>

                <div style="display:flex; justify-content:space-between; align-items:center; margin-top:12px;">
                  <span class="muted" style="font-size:0.84rem;">Trang ${page}/${totalPages} (${lbResult.rows.length} cubers)</span>
                  <div style="display:flex; gap:6px;">
                    <button type="button" class="btn btn-sm" id="rankPrevBtn" ${page <= 1 ? 'disabled' : ''}>← Trước</button>
                    <button type="button" class="btn btn-sm" id="rankNextBtn" ${page >= totalPages ? 'disabled' : ''}>Sau →</button>
                  </div>
                </div>
              `}
            `}
          </div>
        `}
      `;

      el.querySelectorAll('[data-scope]').forEach((btn) => {
        btn.addEventListener('click', () => {
          scope = btn.dataset.scope;
          page = 1;
          render();
        });
      });

      el.querySelector('#rankSortSel')?.addEventListener('change', (ev) => {
        sortBy = ev.target.value;
        page = 1;
        render();
      });

      el.querySelector('#rankEventSel')?.addEventListener('change', (ev) => {
        eventId = ev.target.value;
        page = 1;
        render();
      });

      el.querySelector('#rankPrevBtn')?.addEventListener('click', () => {
        if (page > 1) { page--; render(); }
      });
      el.querySelector('#rankNextBtn')?.addEventListener('click', () => {
        if (page < totalPages) { page++; render(); }
      });
      el.querySelector('#rankLoginBtn')?.addEventListener('click', () => openAuthModal('login'));
    }

    if (seasonTimer) clearInterval(seasonTimer);
    seasonTimer = setInterval(() => {
      const cd = el.querySelector('#seasonCountdown');
      if (cd) cd.textContent = getCurrentSeasonInfo().label;
    }, 60000);

    if (authUnsub) authUnsub();
    authUnsub = subscribeAuth(() => render());
  },
  unmount() {
    if (authUnsub) {
      authUnsub();
      authUnsub = null;
    }
    if (seasonTimer) {
      clearInterval(seasonTimer);
      seasonTimer = null;
    }
  }
};

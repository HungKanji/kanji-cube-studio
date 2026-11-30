import { ensureFirebase } from '../online/firebase.js';
import { getCurrentUser, subscribeAuth, openAuthModal } from '../online/auth.js';
import { fetchReviews, submitReview } from '../online/reviews.js';
import { toast } from '../core/ui.js';
import { escapeHtml } from '../core/utils.js';
import { toMillis } from '../online/presence.js';

let authUnsub = null;

export default {
  async mount(el) {
    let selectedStars = 5;

    async function render() {
      const fb = await ensureFirebase();
      const me = getCurrentUser();
      let res = { configured: false, items: [] };
      let loadErr = '';
      try {
        res = await fetchReviews();
      } catch (err) {
        loadErr = err.message || 'Không tải được đánh giá.';
      }

      const items = res.items || [];
      const total = items.length;
      const avg = total ? (items.reduce((a, b) => a + (Number(b.rating) || 5), 0) / total).toFixed(1) : '—';
      const dist = [5, 4, 3, 2, 1].map((s) => ({
        star: s,
        count: items.filter((x) => Math.round(Number(x.rating)) === s).length
      }));

      el.innerHTML = `
        <div class="grid-2">
          <div class="card">
            <div class="card-title-row">
              <h2>💬 Góp ý & Đánh giá</h2>
              <span class="badge ${res.configured ? 'badge-pass' : 'badge-warn'}">${res.configured ? 'Cloud Reviews' : 'Lưu cục bộ (Offline)'}</span>
            </div>

            ${res.configured && !me ? `
              <div style="margin-bottom:12px; padding:10px; border-radius:10px; border:1px solid var(--border); background:rgba(0,0,0,0.2);">
                <p class="muted" style="margin:0 0 8px;">Đăng nhập để đánh giá được đồng bộ lên cộng đồng Cloud (hoặc gửi đánh giá xem trước cục bộ).</p>
                <button type="button" class="btn btn-primary btn-sm" id="fbLoginBtn">🔑 Đăng nhập</button>
              </div>
            ` : ''}

            <form id="fbForm" style="display:flex; flex-direction:column; gap:10px;">
              <div>
                <label class="muted" style="font-size:0.82rem; display:block; margin-bottom:4px;">Mức độ hài lòng</label>
                <div id="starPicker" style="display:flex; gap:6px;">
                  ${[1, 2, 3, 4, 5].map((s) => `
                    <button type="button" class="btn btn-sm ${s <= selectedStars ? 'btn-gold' : ''}" data-star="${s}" style="font-size:1.1rem; min-width:42px;">
                      ${s <= selectedStars ? '★' : '☆'}
                    </button>
                  `).join('')}
                </div>
              </div>
              <div>
                <label class="muted" style="font-size:0.82rem;">Chuyên mục</label>
                <select class="input" id="fbCat">
                  <option value="Giao diện & Trải nghiệm">Giao diện & Trải nghiệm</option>
                  <option value="Timer & Solver">Timer & Solver</option>
                  <option value="Đấu Online & WebRTC">Đấu Online & WebRTC</option>
                  <option value="Báo lỗi / Đề xuất mới">Báo lỗi / Đề xuất mới</option>
                </select>
              </div>
              <div>
                <label class="muted" style="font-size:0.82rem;">Nội dung góp ý</label>
                <textarea class="input" id="fbComment" rows="3" maxlength="500" placeholder="Chia sẻ cảm nhận hoặc lỗi bạn gặp phải..." required></textarea>
              </div>
              <button type="submit" class="btn btn-primary" id="fbSubmitBtn">📨 Gửi đánh giá</button>
            </form>
          </div>

          <div class="card">
            <div class="card-title-row">
              <h3>⭐ Điểm trung bình</h3>
              <span class="muted">${total} đánh giá</span>
            </div>
            <div style="display:flex; align-items:center; gap:18px; margin-bottom:14px;">
              <div style="font-size:3rem; font-weight:800; color:var(--amber); line-height:1;">${avg}</div>
              <div style="flex:1; display:flex; flex-direction:column; gap:4px;">
                ${dist.map((d) => {
                  const pct = total ? Math.round((d.count / total) * 100) : 0;
                  return `
                    <div style="display:flex; align-items:center; gap:8px; font-size:0.8rem;">
                      <span class="mono" style="width:28px;">${d.star}★</span>
                      <div class="xp-bar-track" style="flex:1; height:7px;">
                        <div class="xp-bar-fill" style="width:${pct}%; background:var(--amber);"></div>
                      </div>
                      <span class="mono muted" style="width:26px; text-align:right;">${d.count}</span>
                    </div>
                  `;
                }).join('')}
              </div>
            </div>
            ${loadErr ? `<div class="badge badge-fail">${escapeHtml(loadErr)}</div>` : ''}
          </div>
        </div>

        <div class="card">
          <div class="card-title-row">
            <h3>📝 Đánh giá gần đây</h3>
          </div>
          ${items.length === 0 ? `<p class="muted">Chưa có đánh giá nào. Hãy là người đầu tiên góp ý cho KanjiCube Studio!</p>` : `
            <div style="display:flex; flex-direction:column; gap:10px;">
              ${items.map((r) => {
                const ms = toMillis(r.createdAt);
                const dateStr = ms ? new Date(ms).toLocaleDateString('vi-VN') : 'Vừa xong';
                const starsStr = '★'.repeat(Math.max(1, Math.min(5, Math.round(r.rating || 5))));
                return `
                  <div style="padding:12px; border-radius:10px; border:1px solid var(--border); background:rgba(0,0,0,0.2);">
                    <div style="display:flex; justify-content:space-between; align-items:center; gap:8px; flex-wrap:wrap; margin-bottom:6px;">
                      <div>
                        <strong>${escapeHtml(r.displayName || 'Cuber')}</strong>
                        <span class="badge" style="margin-left:6px;">${escapeHtml(r.category || 'Chung')}</span>
                        ${r.isLocal ? '<span class="badge badge-warn" style="margin-left:4px;">Local</span>' : ''}
                      </div>
                      <div style="display:flex; align-items:center; gap:10px;">
                        <span style="color:var(--amber); font-weight:700;">${starsStr}</span>
                        <span class="muted" style="font-size:0.78rem;">${dateStr}</span>
                      </div>
                    </div>
                    <p style="margin:0; font-size:0.9rem; white-space:pre-wrap;">${escapeHtml(r.comment || '')}</p>
                  </div>
                `;
              }).join('')}
            </div>
          `}
        </div>
      `;

      el.querySelectorAll('#starPicker [data-star]').forEach((btn) => {
        btn.addEventListener('click', () => {
          selectedStars = Number(btn.dataset.star);
          el.querySelectorAll('#starPicker [data-star]').forEach((b) => {
            const s = Number(b.dataset.star);
            b.classList.toggle('btn-gold', s <= selectedStars);
            b.textContent = s <= selectedStars ? '★' : '☆';
          });
        });
      });

      el.querySelector('#fbLoginBtn')?.addEventListener('click', () => openAuthModal('login'));

      el.querySelector('#fbForm')?.addEventListener('submit', async (ev) => {
        ev.preventDefault();
        const btn = el.querySelector('#fbSubmitBtn');
        btn.disabled = true;
        try {
          const resSubmit = await submitReview({
            rating: selectedStars,
            category: el.querySelector('#fbCat').value,
            comment: el.querySelector('#fbComment').value
          });
          toast(
            resSubmit.mode === 'cloud'
              ? 'Cảm ơn bạn! Đánh giá đã được gửi lên Cloud.'
              : 'Đã lưu góp ý xem trước trên máy (chế độ Offline).',
            'success'
          );
          render();
        } catch (err) {
          toast(err.message || 'Không gửi được đánh giá.', 'error');
        } finally {
          btn.disabled = false;
        }
      });
    }

    if (authUnsub) authUnsub();
    authUnsub = subscribeAuth(() => render());
  },
  unmount() {
    if (authUnsub) {
      authUnsub();
      authUnsub = null;
    }
  }
};

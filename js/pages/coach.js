import { store } from '../core/store.js';
import { db } from '../core/db.js';
import { formatTime, escapeHtml } from '../core/utils.js';
import { toast } from '../core/ui.js';

const historyMsgs = [];

async function buildStatsContext() {
  const solves = await db.getAll('solves');
  const s333 = solves.filter((s) => s.event === '333' && s.penalty !== 'DNF');
  const best = s333.length ? Math.min(...s333.map((s) => s.time + (s.penalty === '+2' ? 2000 : 0))) : null;
  const recent = s333.slice(-12).map((s) => formatTime(s.time + (s.penalty === '+2' ? 2000 : 0)));
  const st = store.get();
  const learnedCount = Object.values(st.algStatus || {}).filter((v) => v === 'learned').length;

  const caseStats = st.caseStats || {};
  const slowCases = Object.entries(caseStats)
    .map(([k, arr]) => ({ k, avg: arr.reduce((a, b) => a + b, 0) / arr.length }))
    .sort((a, b) => b.avg - a.avg)
    .slice(0, 5)
    .map((x) => `${x.k}: ${formatTime(x.avg)}s`);

  return `Hồ sơ người chơi: ${st.profile?.name || 'HùngKanji'}, phương pháp ${st.profile?.method || 'CFOP'}, mục tiêu ${st.profile?.sub || 'Sub-15'}.
Tổng solve: ${solves.length}, PB 3x3: ${best ? formatTime(best) + 's' : 'chưa có'}.
12 lượt 3x3 gần nhất: ${recent.join(', ') || 'chưa có'}.
Công thức đã thuộc: ${learnedCount}/119.
Các case chậm nhất: ${slowCases.join(', ') || 'chưa có dữ liệu'}.`;
}

export default {
  async mount(el) {
    const key = store.get().geminiApiKey || '';
    el.innerHTML = `
      <div class="card">
        <div class="card-title-row">
          <h2>Coach AI (Gemini 2.5 Flash)</h2>
          <a class="btn btn-sm" href="#/settings">🔑 Nhập API Key ở Cài đặt</a>
        </div>
        ${!key ? `
          <div class="badge badge-warn" style="display:block;border-radius:10px;padding:10px 12px;margin-bottom:10px;">
            Chưa có Gemini API Key. Hãy vào <a href="#/settings">Cài đặt → Coach AI</a> để dán key (chỉ lưu trên trình duyệt của bạn, miễn phí qua Google AI Studio).
          </div>
        ` : ''}
        <div style="display:flex;gap:8px;flex-wrap:wrap;margin-bottom:12px;">
          <button type="button" class="btn btn-sm" data-prompt="Phân tích điểm yếu hiện tại của tôi dựa trên số liệu và gợi ý cách khắc phục.">🔍 Phân tích điểm yếu</button>
          <button type="button" class="btn btn-sm" data-prompt="Lập lịch luyện tập Rubik 7 ngày chi tiết (mỗi ngày 30-45 phút) phù hợp với trình độ hiện tại của tôi.">📅 Lập lịch tập 7 ngày</button>
          <button type="button" class="btn btn-sm" data-prompt="Giải thích cách nhận diện nhanh và fingertrick tối ưu cho các G-Perm (Ga, Gb, Gc, Gd) và V-Perm.">🧠 Giải thích case khó</button>
        </div>

        <div id="coachChatLog" style="min-height:240px;max-height:440px;overflow-y:auto;background:rgba(0,0,0,0.28);border:1px solid var(--border);border-radius:12px;padding:12px;display:flex;flex-direction:column;gap:10px;margin-bottom:12px;">
          <div class="muted">Xin chào! Hãy hỏi bất cứ điều gì về CFOP, Lookahead, Fingertrick, hoặc nhờ phân tích số liệu của bạn.</div>
        </div>

        <form id="coachForm" style="display:flex;gap:8px;">
          <input id="coachInput" class="input" placeholder="Nhập câu hỏi cho Coach AI..." autocomplete="off">
          <button class="btn btn-primary" type="submit">Gửi</button>
        </form>
      </div>
    `;

    const logEl = el.querySelector('#coachChatLog');
    const inp = el.querySelector('#coachInput');

    function renderLog() {
      if (!historyMsgs.length) return;
      logEl.innerHTML = historyMsgs.map((m) => `
        <div style="align-self:${m.role === 'user' ? 'flex-end' : 'flex-start'};max-width:85%;padding:9px 13px;border-radius:12px;background:${m.role === 'user' ? 'rgba(0,229,163,0.16)' : 'var(--surface-2)'};border:1px solid var(--border);white-space:pre-wrap;font-size:0.88rem;">
          <div style="font-size:0.72rem;color:var(--muted);margin-bottom:3px;">${m.role === 'user' ? 'Bạn' : 'Coach AI'}</div>
          ${escapeHtml(m.text)}
        </div>
      `).join('');
      logEl.scrollTop = logEl.scrollHeight;
    }
    renderLog();

    async function askCoach(question) {
      const apiKey = store.get().geminiApiKey?.trim();
      if (!apiKey) {
        toast('Chưa có Gemini API Key! Vào Cài đặt để nhập key.', 'warn');
        return;
      }
      historyMsgs.push({ role: 'user', text: question });
      renderLog();

      const ctx = await buildStatsContext();
      const systemText = `Bạn là huấn luyện viên Speedcubing chuyên nghiệp, trả lời ngắn gọn, thực tế bằng tiếng Việt.\nDữ liệu hiện tại của học viên:\n${ctx}`;

      try {
        const res = await fetch(`https://generativelanguage.googleapis.com/v1beta/models/gemini-2.5-flash:generateContent?key=${encodeURIComponent(apiKey)}`, {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            systemInstruction: { parts: [{ text: systemText }] },
            contents: [{ role: 'user', parts: [{ text: question }] }]
          })
        });
        const data = await res.json();
        if (!res.ok) throw new Error(data.error?.message || `HTTP ${res.status}`);
        const reply = data.candidates?.[0]?.content?.parts?.map((p) => p.text).join('\n') || 'Không có phản hồi.';
        historyMsgs.push({ role: 'model', text: reply });
        renderLog();
      } catch (e) {
        historyMsgs.push({ role: 'model', text: 'Lỗi gọi Gemini API: ' + e.message });
        renderLog();
      }
    }

    el.querySelectorAll('[data-prompt]').forEach((btn) => {
      btn.addEventListener('click', () => askCoach(btn.getAttribute('data-prompt')));
    });

    el.querySelector('#coachForm').addEventListener('submit', (e) => {
      e.preventDefault();
      const q = inp.value.trim();
      if (!q) return;
      inp.value = '';
      askCoach(q);
    });
  },
  unmount() {}
};

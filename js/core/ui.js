import { escapeHtml } from './utils.js';

export function toast(message, type = 'info', duration = 3000) {
  let host = document.getElementById('toastHost');
  if (!host) {
    host = document.createElement('div');
    host.id = 'toastHost';
    host.className = 'toast-host';
    document.body.appendChild(host);
  }
  const el = document.createElement('div');
  el.className = `toast toast-${type}`;
  el.innerHTML = `<span>${escapeHtml(message)}</span>`;
  host.appendChild(el);
  requestAnimationFrame(() => el.classList.add('show'));
  setTimeout(() => {
    el.classList.remove('show');
    setTimeout(() => el.remove(), 250);
  }, duration);
}

export function showModal({ title = '', body = '', footer = '', size = 'md', onClose = null }) {
  let root = document.getElementById('modalRoot');
  if (!root) {
    root = document.createElement('div');
    root.id = 'modalRoot';
    document.body.appendChild(root);
  }
  const backdrop = document.createElement('div');
  backdrop.className = 'modal-backdrop';
  backdrop.innerHTML = `
    <div class="modal-dialog modal-${size}" role="dialog" aria-modal="true">
      <div class="modal-header">
        <h3 class="modal-title">${escapeHtml(title)}</h3>
        <button type="button" class="icon-btn modal-close-btn" aria-label="Đóng">✕</button>
      </div>
      <div class="modal-body"></div>
      ${footer ? '<div class="modal-footer"></div>' : ''}
    </div>
  `;
  const bodyEl = backdrop.querySelector('.modal-body');
  if (typeof body === 'string') bodyEl.innerHTML = body;
  else if (body instanceof Node) bodyEl.appendChild(body);

  const footerEl = backdrop.querySelector('.modal-footer');
  if (footerEl) {
    if (typeof footer === 'string') footerEl.innerHTML = footer;
    else if (footer instanceof Node) footerEl.appendChild(footer);
  }

  function close() {
    document.removeEventListener('keydown', onEsc);
    backdrop.remove();
    if (onClose) onClose();
  }
  function onEsc(e) {
    if (e.key === 'Escape') close();
  }
  backdrop.querySelector('.modal-close-btn').addEventListener('click', close);
  backdrop.addEventListener('click', (e) => {
    if (e.target === backdrop) close();
  });
  document.addEventListener('keydown', onEsc);
  root.appendChild(backdrop);

  return { el: backdrop, bodyEl, footerEl, close };
}

export function confirmDialog(message, title = 'Xác nhận') {
  return new Promise((resolve) => {
    let settled = false;
    const finish = (val) => {
      if (settled) return;
      settled = true;
      resolve(val);
    };
    const footer = document.createElement('div');
    footer.className = 'modal-actions';
    footer.innerHTML = `
      <button type="button" class="btn btn-secondary" data-act="no">Huỷ</button>
      <button type="button" class="btn btn-danger" data-act="yes">Đồng ý</button>
    `;
    const m = showModal({
      title,
      body: `<p style="margin:0">${escapeHtml(message)}</p>`,
      footer,
      size: 'sm',
      onClose: () => finish(false)
    });
    footer.querySelector('[data-act="no"]').addEventListener('click', () => {
      finish(false);
      m.close();
    });
    footer.querySelector('[data-act="yes"]').addEventListener('click', () => {
      finish(true);
      m.close();
    });
  });
}

export async function copyToClipboard(text, btnEl = null) {
  try {
    await navigator.clipboard.writeText(text);
  } catch {
    const ta = document.createElement('textarea');
    ta.value = text;
    ta.style.position = 'fixed';
    ta.style.opacity = '0';
    document.body.appendChild(ta);
    ta.select();
    document.execCommand('copy');
    ta.remove();
  }
  if (btnEl) {
    const old = btnEl.textContent;
    btnEl.textContent = 'Đã chép!';
    setTimeout(() => { btnEl.textContent = old; }, 1100);
  } else {
    toast('Đã sao chép vào bộ nhớ tạm', 'success', 1800);
  }
}

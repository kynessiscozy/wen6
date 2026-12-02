/**
 * Lightweight toast notifications mounted in a single polite live region.
 */

let stackEl = null;

function ensureStack() {
  if (stackEl && document.body && document.body.contains(stackEl)) {
    return stackEl;
  }
  const existing = document.querySelector('.tj-toast-stack');
  if (existing) {
    stackEl = existing;
    return stackEl;
  }
  stackEl = document.createElement('div');
  stackEl.className = 'tj-toast-stack';
  stackEl.setAttribute('aria-live', 'polite');
  stackEl.setAttribute('aria-atomic', 'false');
  (document.body || document.documentElement).appendChild(stackEl);
  return stackEl;
}

/**
 * Show a temporary toast notification.
 * @param {string} message
 * @param {{ type?: 'info' | 'error' | 'success', duration?: number }} [opts]
 */
export function showToast(message, opts = {}) {
  const text = String(message ?? '').trim();
  if (!text) return;
  const type = opts && opts.type ? String(opts.type) : 'info';
  const duration = Number(opts && opts.duration) > 0 ? Number(opts.duration) : (type === 'error' ? 3800 : 2800);

  const stack = ensureStack();
  while (stack.children.length >= 3) {
    stack.firstElementChild?.remove();
  }

  const toast = document.createElement('div');
  toast.className = 'tj-toast' + (type === 'error' ? ' tj-toast-error' : '');
  toast.setAttribute('role', type === 'error' ? 'alert' : 'status');
  toast.textContent = text;
  stack.appendChild(toast);

  const dismiss = () => {
    if (!toast.isConnected) return;
    toast.classList.add('is-leaving');
    setTimeout(() => toast.remove(), 220);
  };

  toast.addEventListener('click', dismiss, { once: true });
  setTimeout(dismiss, duration);
}

/**
 * HTML escaping helpers shared across Tools 2.0 and AI insight cards.
 */

const ESC_MAP = {
  '&': '&amp;',
  '<': '&lt;',
  '>': '&gt;',
  '"': '&quot;',
  "'": '&#39;',
};

export function esc(value) {
  return String(value ?? '').replace(/[&<>"']/g, (ch) => ESC_MAP[ch]);
}

export const escHtml = esc;

export function escWithBreaks(value) {
  return esc(value).replace(/\r\n|\r|\n/g, '<br>');
}

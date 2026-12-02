/**
 * Tools 2.0 shared runtime helpers.
 * Re-exports attachToolAI for western-view.js and tool renderers, plus
 * modal mount and HTML formatting helpers.
 */

export { attachToolAI } from './ai-insight.js';
export { esc, escHtml, escWithBreaks } from './escape.js';

export function getToolModalNodes() {
  return {
    modal: document.getElementById('toolModal'),
    content: document.getElementById('toolModalContent'),
  };
}

export function setToolModalFullscreen(enabled) {
  const modal = document.getElementById('toolModal');
  if (!modal) return;
  modal.classList.toggle('cal-fullscreen', Boolean(enabled));
}

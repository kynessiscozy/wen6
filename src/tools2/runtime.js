/**
 * Tools 2.0 shared runtime helpers.
 * Keeps the legacy tool modules on the same escaping, form, result, and AI
 * primitives as the active Tools 2.0 dispatcher.
 */

import { attachToolAI } from './ai-insight.js';
import { esc } from './escape.js';

export { attachToolAI } from './ai-insight.js';
export { esc, escHtml, escWithBreaks } from './escape.js';

export function masthead(tool = {}, { sub = tool.desc, step = '' } = {}) {
  const category = esc(tool.cat || '问问大师');
  const title = esc(tool.name || '工具');
  const description = sub == null ? '' : String(sub);
  const stepLabel = step ? `<span class="tw-mast-step">${esc(step)}</span>` : '';

  return `<header class="tw-mast">
    <div class="tw-mast-top"><span class="tw-mast-cat">${category}</span>${stepLabel}</div>
    <h2 class="tw-mast-title">${title}</h2>
    ${description ? `<p class="tw-mast-sub">${esc(description)}</p>` : ''}
  </header>`;
}

/** Render trusted, source-authored inline help markup. Dynamic values must be escaped by callers. */
export function notice(content = '') {
  return `<div class="tw-note" role="note">${String(content ?? '')}</div>`;
}

export function viewShell(content = '') {
  return `<div class="tw-view tw-view-form"><div class="tw-card">${String(content ?? '')}</div></div>`;
}

function setViewVisible(node, visible) {
  if (!node) return;
  node.classList.toggle('tw-view-hidden', !visible);
  node.setAttribute('aria-hidden', String(!visible));
}

function closeToolModal() {
  if (typeof window !== 'undefined' && typeof window.closeToolPage === 'function') {
    window.closeToolPage();
    return;
  }
  if (typeof document !== 'undefined') {
    document.getElementById('toolModal')?.classList.remove('open', 'cal-fullscreen');
  }
}

/**
 * Switch a legacy tool from its form to a result view and mount its optional AI helper.
 * The form node is kept in the DOM so returning from the result preserves input state.
 */
export function goResult(container, title, content = '', options = {}) {
  if (!container || typeof document === 'undefined') return null;

  const form = container.querySelector('.tw-view-form');
  const mast = container.querySelector('.tw-mast');
  let result = container.querySelector('.tw-view-result');

  if (!result) {
    result = document.createElement('section');
    result.className = 'tw-view tw-view-result tw-view-hidden';
    container.appendChild(result);
  }

  const safeTitle = esc(title || '推演结果');
  const aiMount = options.noAI ? '' : '<div class="tw-ai-mount" data-result-ai></div>';
  result.innerHTML = `<div class="tw-result-page">
    <div class="tw-result-bar">
      <button type="button" class="tw-result-back" data-result-back aria-label="返回表单" title="返回表单">←</button>
      <div class="tw-result-meta">
        <span class="tw-result-kicker">RESULT</span>
        <strong class="tw-result-bar-title">${safeTitle}</strong>
      </div>
    </div>
    <div class="tw-result-page-body" aria-live="polite">${String(content ?? '')}${aiMount}</div>
    <div class="tw-result-ops">
      <button type="button" class="tw-btn tw-btn-ghost" data-result-back>重新填写</button>
      <button type="button" class="tw-btn tw-btn-primary" data-result-done>完成</button>
    </div>
  </div>`;

  setViewVisible(form, false);
  setViewVisible(mast, false);
  setViewVisible(result, true);

  const showForm = () => {
    setViewVisible(result, false);
    setViewVisible(form, true);
    setViewVisible(mast, true);
  };
  result.querySelectorAll('[data-result-back]').forEach(button => {
    button.addEventListener('click', showForm);
  });
  result.querySelector('[data-result-done]')?.addEventListener('click', closeToolModal);

  if (!options.noAI) {
    const body = result.querySelector('.tw-result-page-body');
    const slot = result.querySelector('[data-result-ai]');
    attachToolAI({
      root: result,
      slot,
      typeLabel: String(title || '工具结果'),
      getSource: typeof options.getSource === 'function'
        ? options.getSource
        : () => body?.innerText || body?.textContent || '',
      extraSystem: options.aiExtraSystem || '',
      depth: Boolean(options.aiDepth),
    });
  }

  return result;
}

/**
 * AI Provider & Preference Settings UI.
 * Supports:
 * - Google Gemini (default, keyless via server-side /api/gemini/* proxy)
 * - WorkBuddy Cloud (keyless built-in)
 * - DeepSeek (optional user API key)
 * - OpenRouter (optional user API key)
 *
 * NOTE: Gemini never renders an API key input field; its key is managed
 * strictly on the server via process.env.GEMINI_API_KEY.
 */

import {
  PROVIDERS,
  PROVIDER_META,
  getProvider,
  setProvider,
  providerNeedsKey,
  probeConnection,
  getConnState,
  onConnChange,
  modelLabel,
} from '../ai/index.js';
import { showToast } from './toast.js';
import { focusSafely } from './focus.js';
import { esc } from '../tools2/escape.js';

const KEY_PREFIX = 'tj_ai_key_';
const LEGACY_KEY = 'tj_ai_key';
const PREFS_KEY = 'tj_ai_prefs_v1';

let modalReturnFocus = null;
const mountedContainers = new Set();

function storageKeyFor(provider) {
  return `${KEY_PREFIX}${provider}`;
}

export function getApiKey(provider = getProvider()) {
  if (!providerNeedsKey(provider)) return '';
  try {
    const specific = localStorage.getItem(storageKeyFor(provider));
    if (specific) return specific.trim();
    if (provider === 'deepseek') {
      return (localStorage.getItem(LEGACY_KEY) || '').trim();
    }
  } catch { /* ignore */ }
  return '';
}

function setApiKey(provider, key) {
  const clean = String(key || '').trim();
  try {
    if (clean) localStorage.setItem(storageKeyFor(provider), clean);
    else localStorage.removeItem(storageKeyFor(provider));
  } catch { /* ignore */ }
}

export function getAiPrefs() {
  const defaults = { natural: true, length: 'standard' };
  try {
    const raw = localStorage.getItem(PREFS_KEY);
    if (!raw) return defaults;
    const parsed = JSON.parse(raw);
    return {
      natural: typeof parsed?.natural === 'boolean' ? parsed.natural : true,
      length: parsed?.length === 'short' ? 'short' : 'standard',
    };
  } catch {
    return defaults;
  }
}

function saveAiPrefs(next) {
  try {
    localStorage.setItem(PREFS_KEY, JSON.stringify({ ...getAiPrefs(), ...next }));
  } catch { /* ignore */ }
}

function maskKey(key) {
  if (!key) return '';
  if (key.length <= 8) return '••••••••';
  return `${key.slice(0, 4)}••••${key.slice(-4)}`;
}

function connLabel(conn) {
  const state = typeof conn === 'string' ? conn : (conn?.state || 'unknown');
  if (state === 'online' || state === 'ok') {
    return { cls: 'builtin', tag: '已就绪', text: '服务端连接正常，可直接对话与解读' };
  }
  if (state === 'checking') {
    return { cls: 'custom', tag: '检测中', text: '正在检测服务连接…' };
  }
  if (state === 'offline' || state === 'fail') {
    return { cls: 'none', tag: '未就绪', text: '暂未检测到可用密钥或网络不可达，点击「测试连接」重试' };
  }
  return { cls: 'builtin', tag: '免密钥', text: '点击「测试连接」验证实时状态' };
}

function renderPanel(container) {
  if (!container) return;
  const current = getProvider();
  const meta = PROVIDER_META[current] || PROVIDER_META.gemini;
  const needsKey = providerNeedsKey(current);
  const savedKey = getApiKey(current);
  const prefs = getAiPrefs();
  const conn = getConnState(current);
  const statusInfo = connLabel(conn);

  const optionsHtml = PROVIDERS.map((id) => {
    const m = PROVIDER_META[id];
    const selected = id === current ? ' selected' : '';
    const suffix = m.needsKey ? '（需自备 Key）' : '（免密钥）';
    return `<option value="${esc(id)}"${selected}>${esc(m.name)}${suffix}</option>`;
  }).join('');

  const keyStatusHtml = needsKey
    ? (savedKey
      ? `<div class="ai-key-status">
           <span class="ai-key-badge custom">已配置</span>
           <span class="ai-key-masked">${esc(maskKey(savedKey))}</span>
         </div>`
      : `<div class="ai-key-status">
           <span class="ai-key-badge none">未配置</span>
           <span class="ai-key-hint">请输入 ${esc(meta.name)} API Key，或切换回 Google Gemini 免密钥使用</span>
         </div>`)
    : `<div class="ai-key-status">
         <span class="ai-key-badge ${statusInfo.cls}">${esc(statusInfo.tag)}</span>
         <span class="ai-key-hint">${esc(statusInfo.text)}</span>
       </div>`;

  const keyInputBlock = needsKey
    ? `<div class="ai-key-input-row">
         <input type="password" class="ai-key-input" data-ais-key-input placeholder="${esc(meta.placeholder || 'sk-...')}" value="${esc(savedKey)}" autocomplete="off" spellcheck="false">
         <button type="button" class="ai-key-save" data-ais-save>保存</button>
       </div>
       <div class="ai-key-actions">
         <button type="button" class="ai-key-action" data-ais-test>测试连接</button>
         ${savedKey ? '<button type="button" class="ai-key-action danger" data-ais-clear>清除 Key</button>' : ''}
       </div>
       <p class="ai-key-note">密钥仅保存在本机浏览器 localStorage 中，请求时直接发送至所选第三方服务商。${meta.helpUrl ? ` <a href="${esc(meta.helpUrl)}" target="_blank" rel="noopener noreferrer">获取 ${esc(meta.name)} Key ↗</a>` : ''}</p>`
    : `<div class="ai-key-actions">
         <button type="button" class="ai-key-action" data-ais-test>测试连接</button>
       </div>
       <p class="ai-key-note">当前使用服务端代理的 <b>${esc(meta.name)}</b>（${esc(modelLabel(current))}），无需填写 API Key，开箱即用。</p>`;

  container.innerHTML = `
    <div class="ai-setting-section">
      <div class="ai-setting-section-title">对话与工具 AI 引擎</div>
      <select class="ai-provider-select" data-ais-provider aria-label="选择 AI 服务商">
        ${optionsHtml}
      </select>
      <p class="ai-setting-hint">${esc(meta.desc || '')}</p>
    </div>

    <div class="ai-setting-section">
      <div class="ai-setting-section-title">${needsKey ? 'API Key 配置' : '连接状态'}</div>
      ${keyStatusHtml}
      ${keyInputBlock}
    </div>

    <div class="ai-setting-section">
      <div class="ai-setting-section-title">回答风格偏好</div>
      <div class="ai-key-actions" style="flex-wrap:wrap;gap:8px;margin-bottom:8px">
        <button type="button" class="ai-key-action" data-ais-natural="${prefs.natural ? '1' : '0'}" style="${prefs.natural ? 'border-color:var(--ac4);background:var(--ac1);color:var(--ac-text);font-weight:600' : ''}">
          ${prefs.natural ? '✓ 自然口语表达' : '自然口语表达（已关）'}
        </button>
        <button type="button" class="ai-key-action" data-ais-length="short" style="${prefs.length === 'short' ? 'border-color:var(--ac4);background:var(--ac1);color:var(--ac-text);font-weight:600' : ''}">
          精简回答
        </button>
        <button type="button" class="ai-key-action" data-ais-length="standard" style="${prefs.length === 'standard' ? 'border-color:var(--ac4);background:var(--ac1);color:var(--ac-text);font-weight:600' : ''}">
          标准详尽
        </button>
      </div>
      <p class="ai-key-note">偏好仅作用于「问问」对话与工具深度解读；报告中的本地八字与星盘计算不依赖 AI。</p>
    </div>
  `;
}

function rerenderAll() {
  mountedContainers.forEach((el) => {
    if (el.isConnected) renderPanel(el);
    else mountedContainers.delete(el);
  });
}

function bindPanelEvents(container) {
  if (container.dataset.aisBound === '1') return;
  container.dataset.aisBound = '1';

  container.addEventListener('change', (e) => {
    const sel = e.target.closest('[data-ais-provider]');
    if (!sel) return;
    setProvider(sel.value);
    rerenderAll();
    const next = getProvider();
    if (!providerNeedsKey(next)) {
      probeConnection('').then(() => rerenderAll());
    }
  });

  container.addEventListener('click', async (e) => {
    const saveBtn = e.target.closest('[data-ais-save]');
    if (saveBtn) {
      const inp = container.querySelector('[data-ais-key-input]');
      const provider = getProvider();
      const val = inp?.value.trim() || '';
      if (!val) {
        showToast('请输入有效的 API Key', { type: 'error' });
        return;
      }
      setApiKey(provider, val);
      showToast('API Key 已保存到本机');
      rerenderAll();
      await probeConnection(val);
      rerenderAll();
      return;
    }

    const clearBtn = e.target.closest('[data-ais-clear]');
    if (clearBtn) {
      setApiKey(getProvider(), '');
      showToast('已清除本机 API Key');
      rerenderAll();
      return;
    }

    const testBtn = e.target.closest('[data-ais-test]');
    if (testBtn) {
      const provider = getProvider();
      const key = getApiKey(provider);
      if (providerNeedsKey(provider) && !key) {
        showToast('请先输入并保存 API Key', { type: 'error' });
        return;
      }
      testBtn.disabled = true;
      testBtn.textContent = '检测中…';
      const res = await probeConnection(key);
      rerenderAll();
      if (res?.ok) showToast(res.msg || (res.label ? `已连接：${res.label}` : '连接测试成功'));
      else showToast(res?.error || res?.msg || '连接测试失败', { type: 'error', duration: 4200 });
      return;
    }

    const natBtn = e.target.closest('[data-ais-natural]');
    if (natBtn) {
      const cur = getAiPrefs();
      saveAiPrefs({ natural: !cur.natural });
      rerenderAll();
      return;
    }

    const lenBtn = e.target.closest('[data-ais-length]');
    if (lenBtn) {
      saveAiPrefs({ length: lenBtn.dataset.aisLength });
      rerenderAll();
    }
  });
}

export function buildAISettingsPanel(container) {
  if (!container) return;
  mountedContainers.add(container);
  bindPanelEvents(container);
  renderPanel(container);
}

export function closeAISettingsModal() {
  const modal = document.getElementById('aiSettingsModal');
  if (!modal) return;
  modal.classList.remove('open');
  modal.setAttribute('aria-hidden', 'true');
  modal.setAttribute('inert', '');
  document.querySelector('.ai-settings')?.setAttribute('aria-expanded', 'false');
  if (modalReturnFocus?.isConnected) {
    focusSafely(modalReturnFocus);
  }
  modalReturnFocus = null;
}

export function toggleAISettings(force) {
  const modal = document.getElementById('aiSettingsModal');
  const panel = document.getElementById('aiSettingsPanel');
  if (!modal) return;
  const shouldOpen = typeof force === 'boolean' ? force : !modal.classList.contains('open');
  if (!shouldOpen) {
    closeAISettingsModal();
    return;
  }
  modalReturnFocus = document.activeElement;
  if (panel) buildAISettingsPanel(panel);
  modal.removeAttribute('inert');
  modal.setAttribute('aria-hidden', 'false');
  modal.classList.add('open');
  document.querySelector('.ai-settings')?.setAttribute('aria-expanded', 'true');
  focusSafely(modal.querySelector('.modal-close'));
  if (!providerNeedsKey(getProvider())) {
    probeConnection('').then(() => rerenderAll());
  }
}

export function initAISettings() {
  if (typeof window !== 'undefined') {
    window.closeAISettingsModal = closeAISettingsModal;
    window.toggleAISettings = toggleAISettings;
  }
  onConnChange(() => rerenderAll());

  // Soft background health check for keyless Gemini proxy
  if (!providerNeedsKey(getProvider())) {
    setTimeout(() => {
      probeConnection('').catch(() => {});
    }, 600);
  }
}

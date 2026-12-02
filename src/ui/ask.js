/**
 * WEN Ask Chat Controller (#aiSheet).
 * - Supports full-page WEN tab above the bottom dock (`body.wen-page` + `#aiSheet.open.wen-sheet`)
 *   as well as overlay sheet mode when opened from outside the report.
 * - Defaults to Google Gemini (keyless server-side streaming proxy via `/api/gemini/chat`),
 *   with seamless switching to WorkBuddy / DeepSeek / OpenRouter in AI Settings.
 * - Includes local smart answers (`smartAnswer`) for term lookups & high-confidence FAQs,
 *   plus explicit one-click local fallback (`generateAnswerFallback`) and retry on network/API errors.
 */

import {
  streamAskAnswer,
  providerNeedsKey,
  getProvider,
  PROVIDER_META,
  modelLabel,
} from '../ai/index.js';
import {
  KBSearch,
  smartAnswer,
  buildBaziContext,
  buildWesternContext,
} from '../ai/smart-answer.js';
import { generateAnswerFallback } from '../ai/fallback.js';
import { filterAiResponse } from '../ai/filter.js';
import { getCtx } from '../state/context.js';
import { loadMasterPortraits, masterAvatarMarkup } from '../character/chat-master.js';
import { renderRouteButtons } from '../render/ai.js';
import { getApiKey, getAiPrefs, toggleAISettings } from './ai-settings.js';
import { focusSafely } from './focus.js';
import { esc, escWithBreaks } from '../tools2/escape.js';

let currentBasis = 'eastern';
let isStreaming = false;
let activeController = null;
let returnFocusEl = null;
let uiWired = false;

const STARTER_PROMPTS = {
  eastern: [
    '结合我的四柱和用神，我最大的天赋与短板是什么？',
    '今年事业上更适合稳守还是主动争取变动？',
    '今年财运如何，有哪些需要避开的消费或投资坑？',
    '我的感情模式有什么特点？最近该如何相处？',
  ],
  western: [
    '结合我的太阳、月亮和上升星座，剖析我的核心性格张力。',
    '我今年处在个人灵数第几年？最值得深耕什么方向？',
    '从我的本命星盘看，我在亲密关系里最在意什么？',
    '最近有些迷茫，星盘与生命灵数给我什么现实建议？',
  ],
};

function getHistory() {
  if (!Array.isArray(window._aiConversation)) {
    window._aiConversation = [];
  }
  return window._aiConversation;
}

function setLiveStatus(text) {
  const el = document.getElementById('aiLiveStatus');
  if (el) el.textContent = text;
}

function syncContextBanner() {
  const el = document.getElementById('aiContext');
  if (!el) return;
  const ctx = getCtx();
  const provider = getProvider();
  const providerName = PROVIDER_META[provider]?.name || 'Google Gemini';

  if (currentBasis === 'western') {
    const w = window.__w3dData;
    const sun = w?.astro?.sun?.name || w?.horo?.sunName || '';
    const moon = w?.astro?.moon?.name || '';
    const asc = w?.astro?.asc?.name || '';
    const summary = sun
      ? `太阳${sun}${moon ? ` · 月亮${moon}` : ''}${asc ? ` · 上升${asc}` : ''}`
      : '请先生成个人报告，获取精准本命星盘依据';
    el.innerHTML = `<span>西方星相 · ${esc(providerName)}</span><b>${esc(summary)}</b>`;
  } else {
    const dg = ctx?.dg && ctx?.dw ? `${ctx.dg}${ctx.dw}` : '';
    const ys = ctx?.wx?.ys ? `用神${ctx.wx.ys}` : '';
    const dy = ctx?.cDy ? `大运${ctx.cDy.g || ''}${ctx.cDy.z || ''}` : '';
    const summary = dg
      ? [dg, ys, dy].filter(Boolean).join(' · ')
      : '请先生成个人报告，获取精准四柱命盘依据';
    el.innerHTML = `<span>东方命理 · ${esc(providerName)}</span><b>${esc(summary)}</b>`;
  }
}

function buildSystemPrompt(basis) {
  const ctx = getCtx();
  const prefs = getAiPrefs();
  const isWestern = basis === 'western';
  const chartText = ctx
    ? (isWestern ? buildWesternContext(ctx) : buildBaziContext(ctx))
    : '用户尚未填写个人出生信息，请基于通用视角给出温和、清醒、可落地的建议，绝不编造命盘或星盘数据。';

  const toneNote = prefs.natural
    ? '语言自然温暖、像一位清醒可靠的朋友面对面聊天，少堆砌术语，先接住对方情绪再给实操建议。'
    : '语言清晰条理、逻辑严谨，先给核心结论再分点阐述依据与行动建议。';
  const lengthNote = prefs.length === 'short'
    ? '回答精炼直接，控制在 140～220 字之间。'
    : '回答详略得当，控制在 240～420 字之间，可适当分段。';

  const role = isWestern
    ? '你是「问问大师」，精通现代西方占星学、本命星盘与毕达哥拉斯生命灵数的专业对话陪伴者。'
    : '你是「问问大师」，精通东方传统四柱八字、五行生克、紫微斗数与大运流年的专业对话陪伴者。';

  return `${role}
${toneNote}
${lengthNote}
安全与事实边界：
1. 只依据下方提供的真实命盘/星盘数据作答，严禁凭空编造未提供的干支、星位或经历。
2. 不把推演说成宿命定论，不制造焦虑或恐吓；强调人的主动选择与现实行动更重要。
3. 涉及医疗、投资、法律或重大人生决策时，提醒用户结合现实信息并咨询专业人士。
4. 直接输出纯文本分段，不要使用过多 Markdown 标题符号。

【当前参考依据】
${chartText}`;
}

function renderWelcomeIfEmpty() {
  const body = document.getElementById('askResult');
  if (!body || body.children.length > 0) return;

  const prompts = STARTER_PROMPTS[currentBasis] || STARTER_PROMPTS.eastern;
  const chipsHtml = prompts.map((q) => (
    `<button type="button" class="ai-starter-chip" data-starter-q="${esc(q)}" style="display:inline-flex;align-items:center;text-align:left;padding:8px 12px;border-radius:12px;border:1px solid var(--c-border-2);background:var(--c-surface-2);color:var(--c-text-hi);font:500 .8em/1.45 var(--sf);cursor:pointer">${esc(q)}</button>`
  )).join('');

  body.innerHTML = `
    <div class="ai-welcome" style="padding:10px 4px 16px">
      <div style="font-size:.78em;color:var(--c-text-3);margin-bottom:10px">你可以直接点一个问题开始，或在下方向问问自由提问：</div>
      <div class="ai-starter-list" style="display:flex;flex-wrap:wrap;gap:8px">${chipsHtml}</div>
    </div>
  `;
}

function clearWelcome() {
  document.querySelector('#askResult .ai-welcome')?.remove();
}

function appendUserBubble(question) {
  const body = document.getElementById('askResult');
  if (!body) return;
  clearWelcome();
  const wrap = document.createElement('div');
  wrap.className = 'ai-turn ai-turn-user';
  wrap.style.cssText = 'display:flex;justify-content:flex-end;margin:10px 0';
  wrap.innerHTML = `<div style="max-width:85%;padding:10px 14px;border-radius:16px 16px 4px 16px;background:var(--c-accent);color:var(--c-on-accent,#fff);font-size:.86em;line-height:1.65;word-break:break-word">${escWithBreaks(question)}</div>`;
  body.appendChild(wrap);
  body.scrollTop = body.scrollHeight;
}

function createAssistantTurn(providerTag) {
  const body = document.getElementById('askResult');
  if (!body) return null;
  clearWelcome();
  const wrap = document.createElement('div');
  wrap.className = 'ai-turn ai-turn-assistant';
  wrap.style.cssText = 'margin:12px 0';
  wrap.innerHTML = `
    <div class="ai-dialogue">
      <div class="ai-dialogue-line" style="display:flex;gap:10px;align-items:flex-start">
        <div class="ai-dialogue-avatar" style="width:28px;height:28px;border-radius:50%;overflow:hidden;flex-shrink:0;display:flex;align-items:center;justify-content:center;background:var(--ac1);color:var(--ac-text);font-size:.82em">✦</div>
        <div class="ai-dialogue-text" style="flex:1;min-width:0;padding:12px 14px;border-radius:4px 16px 16px 16px;background:var(--c-surface-2);border:1px solid var(--c-border);font-size:.86em;line-height:1.78;color:var(--c-text-hi)">
          <div class="ai-dialogue-label" style="display:flex;align-items:center;justify-content:space-between;gap:8px;margin-bottom:6px;font-size:.78em;color:var(--c-text-3)">
            <span>问问大师 · ${esc(providerTag)}</span>
          </div>
          <div class="ai-answer-content"><span class="loading-state" style="color:var(--c-text-3)">正在结合你的${currentBasis === 'western' ? '星盘' : '命盘'}思考…</span></div>
        </div>
      </div>
    </div>
  `;
  body.appendChild(wrap);
  body.scrollTop = body.scrollHeight;
  return wrap;
}

function renderSmartAnswerCard(turnEl, result) {
  const content = turnEl.querySelector('.ai-answer-content');
  if (!content || !result) return;
  const parts = (result.sections || []).map((s) => (
    `<div style="margin-bottom:8px"><b style="color:var(--ac-text)">${esc(s.title)}：</b>${escWithBreaks(s.content)}</div>`
  )).join('');
  const routesHtml = result.links?.length ? renderRouteButtons(result.links, '前往报告查看') : '';
  const relatedHtml = result.related?.length
    ? `<div style="margin-top:10px;display:flex;flex-wrap:wrap;gap:6px">${result.related.slice(0, 3).map((r) => (
      `<button type="button" class="ai-starter-chip" data-starter-q="${esc(r.q)}" style="padding:5px 10px;border-radius:10px;border:1px solid var(--c-border-2);background:var(--c-surface);color:var(--c-text-2);font-size:.82em;cursor:pointer">${esc(r.q)}</button>`
    )).join('')}</div>`
    : '';
  content.innerHTML = parts + routesHtml + relatedHtml;
}

function renderStreamError(turnEl, question, errMessage) {
  const content = turnEl.querySelector('.ai-answer-content');
  if (!content) return;
  const isMissingKey = /API Key|密钥|未配置/i.test(errMessage);
  content.innerHTML = `
    <div style="color:#d4654a;margin-bottom:10px">${esc(errMessage || '连接 AI 服务失败，请稍后重试。')}</div>
    <div style="display:flex;flex-wrap:wrap;gap:8px">
      <button type="button" class="ai-key-action" data-ask-retry="${esc(question)}">重试 AI 回答</button>
      <button type="button" class="ai-key-action" data-ask-local="${esc(question)}">使用本地命盘解读</button>
      ${isMissingKey ? '<button type="button" class="ai-key-action" data-ask-open-settings>打开 AI 设置</button>' : ''}
    </div>
  `;
}

function runLocalFallbackInto(turnEl, question) {
  const content = turnEl.querySelector('.ai-answer-content');
  if (!content) return;
  content.innerHTML = '';
  const ctx = getCtx() || {};
  generateAnswerFallback(question, ctx, content);
  const body = document.getElementById('askResult');
  if (body) body.scrollTop = body.scrollHeight;
}

function wireAskSheetOnce() {
  if (uiWired) return;
  uiWired = true;

  const sheet = document.getElementById('aiSheet');
  const input = document.getElementById('askInput');
  const toggleBtn = document.getElementById('aiHeaderToggle');
  const resultBox = document.getElementById('askResult');

  if (toggleBtn && sheet) {
    toggleBtn.addEventListener('click', () => {
      const collapsed = sheet.classList.toggle('ai-header-collapsed');
      toggleBtn.setAttribute('aria-expanded', collapsed ? 'false' : 'true');
      const label = toggleBtn.querySelector('span');
      if (label) label.textContent = collapsed ? '展开顶部' : '收起顶部';
    });
  }

  if (input) {
    input.addEventListener('input', () => {
      input.style.height = 'auto';
      input.style.height = `${Math.min(input.scrollHeight, 120)}px`;
      aiOnInputSuggest(input.value);
    });
    input.addEventListener('keydown', (e) => {
      if (e.key === 'Enter' && !e.shiftKey) {
        e.preventDefault();
        doAskCustom();
      }
    });
  }

  if (resultBox) {
    resultBox.addEventListener('click', (e) => {
      const starter = e.target.closest('[data-starter-q]');
      if (starter) {
        doAsk(starter.dataset.starterQ);
        return;
      }
      const retryBtn = e.target.closest('[data-ask-retry]');
      if (retryBtn) {
        doAsk(retryBtn.dataset.askRetry, { skipLocalMatch: true });
        return;
      }
      const localBtn = e.target.closest('[data-ask-local]');
      if (localBtn) {
        const turnEl = localBtn.closest('.ai-turn-assistant');
        if (turnEl) runLocalFallbackInto(turnEl, localBtn.dataset.askLocal);
        return;
      }
      if (e.target.closest('[data-ask-open-settings]')) {
        toggleAISettings(true);
      }
    });
  }

  const suggestBox = document.getElementById('aiSuggest');
  if (suggestBox) {
    suggestBox.addEventListener('click', (e) => {
      const item = e.target.closest('[data-suggest-q]');
      if (!item) return;
      const q = item.dataset.suggestQ;
      suggestBox.innerHTML = '';
      suggestBox.classList.remove('show');
      if (input) input.value = '';
      doAsk(q);
    });
  }
}

export function setAiBasis(basis = 'eastern') {
  currentBasis = basis === 'western' ? 'western' : 'eastern';
  const eastBtn = document.getElementById('aiBasisEastern');
  const westBtn = document.getElementById('aiBasisWestern');
  if (eastBtn) {
    const on = currentBasis === 'eastern';
    eastBtn.classList.toggle('active', on);
    eastBtn.setAttribute('aria-checked', on ? 'true' : 'false');
    eastBtn.tabIndex = on ? 0 : -1;
  }
  if (westBtn) {
    const on = currentBasis === 'western';
    westBtn.classList.toggle('active', on);
    westBtn.setAttribute('aria-checked', on ? 'true' : 'false');
    westBtn.tabIndex = on ? 0 : -1;
  }
  syncContextBanner();
  const body = document.getElementById('askResult');
  if (body && body.querySelector('.ai-welcome')) {
    body.innerHTML = '';
    renderWelcomeIfEmpty();
  }
}

export function openAskPage() {
  wireAskSheetOnce();
  const sheet = document.getElementById('aiSheet');
  const overlay = document.getElementById('aiOverlay');
  if (!sheet) return;

  returnFocusEl = document.activeElement;
  loadMasterPortraits(sheet);
  syncContextBanner();
  renderWelcomeIfEmpty();

  const inReport = document.body.classList.contains('report-active');
  if (inReport) {
    document.body.classList.add('wen-page');
    document.body.dataset.resultView = 'wen';
    sheet.classList.add('wen-sheet');
    document.querySelectorAll('#tabBar .tab-item').forEach((btn) => {
      btn.classList.remove('active');
      btn.setAttribute('aria-current', 'false');
    });
    const aiFab = document.getElementById('aiFab');
    if (aiFab) {
      aiFab.classList.add('active');
      aiFab.setAttribute('aria-current', 'page');
    }
  } else if (overlay) {
    overlay.classList.add('open');
  }

  sheet.removeAttribute('inert');
  sheet.setAttribute('aria-hidden', 'false');
  sheet.classList.add('open');

  requestAnimationFrame(() => {
    focusSafely(document.getElementById('askInput') || document.getElementById('aiTitleText'));
  });
}

export function closeAskPage({ silent = false } = {}) {
  const sheet = document.getElementById('aiSheet');
  const overlay = document.getElementById('aiOverlay');
  if (activeController) {
    try { activeController.abort(); } catch { /* ignore */ }
    activeController = null;
  }
  isStreaming = false;
  if (sheet) {
    sheet.classList.remove('open', 'wen-sheet');
    sheet.setAttribute('aria-hidden', 'true');
    sheet.setAttribute('inert', '');
  }
  overlay?.classList.remove('open');
  document.body.classList.remove('wen-page');
  const aiFab = document.getElementById('aiFab');
  if (aiFab) {
    aiFab.classList.remove('active');
    aiFab.setAttribute('aria-current', 'false');
  }
  if (!silent && returnFocusEl?.isConnected) {
    focusSafely(returnFocusEl);
  }
  returnFocusEl = null;
}

export function openAsk() {
  const sheet = document.getElementById('aiSheet');
  if (sheet?.classList.contains('open') && document.body.classList.contains('wen-page')) {
    return;
  }
  openAskPage();
}

export function closeAsk() {
  const wasWenPage = document.body.classList.contains('wen-page');
  closeAskPage();
  if (wasWenPage && document.body.classList.contains('report-active')) {
    const activeSec = document.querySelector('#p2Inner .sec.active')?.id || 's-ming';
    window.TJOpenResultView?.(activeSec);
  }
}

export function newAskChat() {
  if (activeController) {
    try { activeController.abort(); } catch { /* ignore */ }
    activeController = null;
  }
  isStreaming = false;
  window._aiConversation = [];
  const body = document.getElementById('askResult');
  if (body) {
    body.innerHTML = '';
    renderWelcomeIfEmpty();
  }
  setLiveStatus('已开启新的对话');
}

export function aiOnInputSuggest(val) {
  const box = document.getElementById('aiSuggest');
  if (!box) return;
  const raw = typeof val === 'string'
    ? val
    : (val?.target && typeof val.target.value === 'string'
      ? val.target.value
      : (document.getElementById('askInput')?.value || ''));
  const q = String(raw || '').trim();
  if (q.length < 2) {
    box.innerHTML = '';
    box.classList.remove('show');
    return;
  }
  const list = KBSearch.suggest(q, 4) || [];
  if (!list.length) {
    box.innerHTML = '';
    box.classList.remove('show');
    return;
  }
  box.innerHTML = list.map((item) => (
    `<button type="button" class="ai-suggest-item" data-suggest-q="${esc(item.q)}" style="display:block;width:100%;text-align:left;padding:8px 12px;border:0;background:transparent;color:var(--c-text-hi);font-size:.82em;cursor:pointer">${esc(item.q)}</button>`
  )).join('');
  box.classList.add('show');
}

export async function doAsk(question, { skipLocalMatch = false } = {}) {
  const q = String(question || '').trim();
  if (!q) return;
  if (isStreaming && activeController) {
    try { activeController.abort(); } catch { /* ignore */ }
  }

  wireAskSheetOnce();
  syncContextBanner();
  appendUserBubble(q);

  const ctx = getCtx();
  const history = getHistory();

  // Quick local dictionary lookup for short terminology questions (e.g. "用神是什么")
  if (!skipLocalMatch && ctx && currentBasis === 'eastern') {
    const quick = smartAnswer(q, ctx);
    if (quick && quick.kind === 'term') {
      const turnEl = createAssistantTurn('命理词典');
      renderSmartAnswerCard(turnEl, quick);
      history.push({ role: 'user', content: q });
      history.push({
        role: 'assistant',
        content: (quick.sections || []).map((s) => `${s.title}：${s.content}`).join('\n'),
      });
      return;
    }
  }

  const provider = getProvider();
  const key = getApiKey(provider);
  const label = modelLabel(provider);
  const turnEl = createAssistantTurn(label);
  if (!turnEl) return;

  if (providerNeedsKey(provider) && !key) {
    renderStreamError(
      turnEl,
      q,
      `当前选择的服务商「${PROVIDER_META[provider]?.name || provider}」尚未配置 API Key。你可以在 AI 设置中填写密钥、切回免密钥的 Google Gemini，或直接使用本地命盘解读。`
    );
    return;
  }

  const contentEl = turnEl.querySelector('.ai-answer-content');
  const body = document.getElementById('askResult');
  const systemPrompt = buildSystemPrompt(currentBasis);
  const chartContext = ctx
    ? (currentBasis === 'western' ? buildWesternContext(ctx) : buildBaziContext(ctx))
    : '';
  const aiPrefs = getAiPrefs();
  const priorTurns = history.slice(-8);

  isStreaming = true;
  activeController = new AbortController();
  setLiveStatus('问问大师正在回答…');

  let fullText = '';
  try {
    const result = await streamAskAnswer({
      apiKey: key,
      systemPrompt,
      chartContext,
      question: q,
      aiPrefs,
      previousTurns: priorTurns,
      signal: activeController.signal,
      onDelta(latestText) {
        if (typeof latestText !== 'string') return;
        fullText = latestText;
        if (contentEl) {
          contentEl.innerHTML = escWithBreaks(fullText);
        }
        if (body) body.scrollTop = body.scrollHeight;
      },
    });

    const finalText = typeof result === 'string'
      ? result.trim()
      : String(result?.text || fullText || '').trim();

    if (finalText) {
      // 合规兜底：命中的吉凶断言打码并追加提示，渲染层不再直接吃原始文本。
      const { html } = filterAiResponse(finalText, escWithBreaks(finalText));
      if (contentEl) contentEl.innerHTML = html;
      history.push({ role: 'user', content: q });
      history.push({ role: 'assistant', content: finalText });
      if (history.length > 20) history.splice(0, history.length - 20);
      setLiveStatus('回答完成');
    } else {
      renderStreamError(turnEl, q, '未能获取到有效回复，请重试或使用本地命盘解读。');
    }
  } catch (err) {
    if (err?.name === 'AbortError') return;
    renderStreamError(turnEl, q, err?.message || 'AI 服务连接失败，请稍后重试。');
    setLiveStatus('回答未能完成');
  } finally {
    isStreaming = false;
    activeController = null;
    if (body) body.scrollTop = body.scrollHeight;
  }
}

export function doAskCustom() {
  const input = document.getElementById('askInput');
  const suggestBox = document.getElementById('aiSuggest');
  if (!input) return;
  const q = input.value.trim();
  if (!q) return;
  input.value = '';
  input.style.height = 'auto';
  if (suggestBox) {
    suggestBox.innerHTML = '';
    suggestBox.classList.remove('show');
  }
  doAsk(q);
}

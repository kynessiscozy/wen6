/* ============================================================
   问问大师 · Google Gemini 服务端流式提供方
   ------------------------------------------------------------
   与 workbuddy-cloud.js / deepseek.js / openrouter.js 保持一致的
   导出签名，由 src/ai/index.js 统一路由。所有模型请求经服务端
   /api/gemini/* 代理，免前端填密钥。
   ============================================================ */

export const GEMINI_MODEL = 'gemini-4-hydrogen';
export const ASK_MODELS = [GEMINI_MODEL];
export const TOOL_MODELS = [GEMINI_MODEL];
export const MODEL_LABELS = {
  [GEMINI_MODEL]: 'Google Gemini (4 Hydrogen)',
};

let _connState = 'unknown'; // unknown | checking | online | offline
let _connListeners = [];

export function getConnState() {
  return _connState;
}

export function onConnChange(fn) {
  _connListeners.push(fn);
  return () => {
    _connListeners = _connListeners.filter((x) => x !== fn);
  };
}

function _notifyConn(state) {
  _connState = state;
  _connListeners.forEach((fn) => {
    try {
      fn(state);
    } catch (_) {}
  });
}

export function modelLabel(id) {
  return MODEL_LABELS[id] || id || MODEL_LABELS[GEMINI_MODEL];
}

export async function probeConnection() {
  _notifyConn('checking');
  try {
    const res = await fetch('/api/gemini/health', { cache: 'no-store' });
    const data = await res.json().catch(() => ({}));
    if (res.ok && data.ok) {
      _notifyConn('online');
      return { ok: true, model: data.model || GEMINI_MODEL, label: data.label || MODEL_LABELS[GEMINI_MODEL] };
    }
    _notifyConn('offline');
    return { ok: false, error: '服务端暂未检测到 GEMINI_API_KEY' };
  } catch (err) {
    _notifyConn('offline');
    return { ok: false, error: err?.message || '无法连接服务端' };
  }
}

async function consumeSSEStream(url, body, onDelta, signal) {
  const res = await fetch(url, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(body),
    signal,
  });

  if (!res.ok) {
    const errData = await res.json().catch(() => ({}));
    _notifyConn('offline');
    throw new Error(errData?.error || `Google Gemini 请求失败 (${res.status})`);
  }

  if (!res.body) {
    throw new Error('当前环境不支持流式读取响应');
  }

  const reader = res.body.getReader();
  const decoder = new TextDecoder('utf-8');
  let buffer = '';
  let fullText = '';
  let model = GEMINI_MODEL;

  const processBlock = (rawBlock) => {
    const lines = rawBlock.split(/\r?\n/);
    let eventName = 'message';
    let dataLines = [];
    for (const line of lines) {
      if (line.startsWith('event:')) eventName = line.slice(6).trim();
      else if (line.startsWith('data:')) dataLines.push(line.slice(5).trim());
    }
    if (!dataLines.length) return;
    let payload = null;
    try {
      payload = JSON.parse(dataLines.join('\n'));
    } catch (_) {
      return;
    }
    if (eventName === 'delta') {
      fullText = typeof payload.text === 'string' ? payload.text : fullText + (payload.delta || '');
      if (typeof onDelta === 'function') onDelta(fullText);
    } else if (eventName === 'done') {
      if (typeof payload.text === 'string') fullText = payload.text;
      if (payload.model) model = payload.model;
    } else if (eventName === 'error') {
      throw new Error(payload.message || 'Google Gemini 生成失败');
    }
  };

  while (true) {
    const { value, done } = await reader.read();
    if (done) break;
    buffer += decoder.decode(value, { stream: true });
    const parts = buffer.split(/\r?\n\r?\n/);
    buffer = parts.pop() || '';
    for (const part of parts) {
      if (part.trim()) processBlock(part);
    }
  }
  if (buffer.trim()) processBlock(buffer);

  _notifyConn('online');
  return { text: fullText.trim(), model };
}

export async function streamAskAnswer({
  systemPrompt,
  chartContext,
  question,
  aiPrefs,
  previousTurns,
  signal,
  onDelta,
} = {}) {
  const result = await consumeSSEStream(
    '/api/gemini/chat',
    { systemPrompt, chartContext, question, aiPrefs, previousTurns },
    onDelta,
    signal
  );
  if (!result.text) {
    throw new Error('Google Gemini 返回了空回复，请重试。');
  }
  return result;
}

export async function askToolInsight({
  typeLabel,
  source,
  chartSummary,
  extraSystem = '',
  depth = false,
  onDelta,
} = {}) {
  const result = await consumeSSEStream(
    '/api/gemini/insight',
    { typeLabel, source, chartSummary, extraSystem, depth },
    onDelta
  );
  if (!result.text) {
    throw new Error('Google Gemini 暂未生成解读，请重试。');
  }
  return result.text;
}

/* ============================================================
   问问大师 · AI 提供方门面
   ------------------------------------------------------------
   统一导出，调用方无需感知底层是哪家服务。
   默认提供方：workbuddy（应用内置模型，免密钥），可在设置中切换。
   切换状态存于 localStorage['tj_ai_provider']。
   ============================================================ */

import * as openrouter from './openrouter.js';
import * as deepseek from './deepseek.js';
import * as workbuddy from './workbuddy-cloud.js';
import * as gemini from './gemini.js';

const LS_PROVIDER = 'tj_ai_provider';
export const PROVIDERS = ['gemini', 'workbuddy', 'deepseek', 'openrouter'];

export const PROVIDER_META = {
  gemini: {
    id: 'gemini',
    name: 'Google Gemini',
    needsKey: false,
    desc: '通过服务端安全代理接入 Google Gemini，免填写密钥，支持实时流式中文回答与多轮追问。',
  },
  workbuddy: {
    id: 'workbuddy',
    name: '内置模型',
    needsKey: false,
    desc: '应用内置免密钥模型通道。',
  },
  deepseek: {
    id: 'deepseek',
    name: 'DeepSeek',
    needsKey: true,
    placeholder: 'sk-...',
    helpUrl: 'https://platform.deepseek.com/api_keys',
    desc: '使用你自己的 DeepSeek API Key，直接调用 deepseek-chat / deepseek-reasoner。',
  },
  openrouter: {
    id: 'openrouter',
    name: 'OpenRouter',
    needsKey: true,
    placeholder: 'sk-or-v1-...',
    helpUrl: 'https://openrouter.ai/keys',
    desc: '使用你自己的 OpenRouter API Key，可路由多种第三方模型。',
  },
};

export function getProvider() {
  try {
    const saved = localStorage.getItem(LS_PROVIDER);
    return PROVIDERS.includes(saved) ? saved : 'gemini';
  } catch (_) {
    return 'gemini';
  }
}
export function setProvider(p) {
  if (!PROVIDERS.includes(p)) return;
  try { localStorage.setItem(LS_PROVIDER, p); } catch (_) {}
}
/** Google Gemini 与内置模型免前端密钥。 */
export function providerNeedsKey(p = getProvider()) {
  return p !== 'gemini' && p !== 'workbuddy';
}
function active() {
  const p = getProvider();
  if (p === 'openrouter') return openrouter;
  if (p === 'deepseek') return deepseek;
  if (p === 'workbuddy') return workbuddy;
  return gemini;
}

/* —— 自动路由到当前提供方（签名一致）—— */
export const streamAskAnswer = (opts) => active().streamAskAnswer(opts);
export const askToolInsight  = (opts) => active().askToolInsight(opts);
export const probeConnection = (key) => active().probeConnection(key);
export const getConnState    = () => active().getConnState();
export const modelLabel      = (id) => active().modelLabel(id);

// 连接状态监听挂到所有提供方，保证切换后 UI 仍能收到更新
export function onConnChange(fn) {
  const offGemini = gemini.onConnChange(fn);
  const offOpenrouter = openrouter.onConnChange(fn);
  const offDeepseek = deepseek.onConnChange(fn);
  const offWorkbuddy = workbuddy.onConnChange(fn);
  return () => {
    offGemini && offGemini();
    offOpenrouter && offOpenrouter();
    offDeepseek && offDeepseek();
    offWorkbuddy && offWorkbuddy();
  };
}

/* —— 提供方常量（供设置页读取）—— */
export const DEEPSEEK_BASE        = deepseek.DEEPSEEK_BASE;
export const DEEPSEEK_ASK_MODELS  = deepseek.ASK_MODELS;
export const DEEPSEEK_TOOL_MODELS = deepseek.TOOL_MODELS;
export const OPENROUTER_BASE      = openrouter.OPENROUTER_BASE;
export const ASK_MODELS           = openrouter.ASK_MODELS;
export const TOOL_MODELS          = openrouter.TOOL_MODELS;
export const MODEL_LABELS         = openrouter.MODEL_LABELS;

/* —— 内置模型诊断入口 —— */
export { getCloudModels, rotateConversation } from './workbuddy-cloud.js';

/* —— 命理/知识库能力（与提供方无关）—— */
export { KB } from './kb.js';
export { KBSearch, smartAnswer, extractIntents, buildBaziContext, buildWesternContext } from './smart-answer.js';
export { getLayoffAstroRisk } from './risk.js';
export { generateAnswerFallback } from './fallback.js';

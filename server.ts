import express from 'express';
import path from 'node:path';
import fs from 'node:fs';
import { fileURLToPath } from 'node:url';
import { GoogleGenAI } from '@google/genai';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
for (const envFile of ['.env', '.env.local']) {
  const full = path.join(__dirname, envFile);
  if (fs.existsSync(full) && typeof process.loadEnvFile === 'function') {
    try { process.loadEnvFile(full); } catch { /* ignore */ }
  }
}
const PORT = Number(process.env.PORT) || 3000;
const IS_PROD = process.env.NODE_ENV === 'production';
const GEMINI_MODEL = 'gemini-4-hydrogen';

function createGeminiClient() {
  const apiKey = (process.env.GEMINI_API_KEY || process.env.API_KEY || '').trim();
  if (!apiKey) return null;
  return new GoogleGenAI({
    apiKey,
    httpOptions: {
      headers: {
        'User-Agent': 'aistudio-build',
      },
    },
  });
}

function buildAskSystemInstruction({ systemPrompt, aiPrefs, chartContext }) {
  const base =
    String(
      systemPrompt ||
        '你是「问问大师」的决策与自我反思助理，用温和、清醒、有分寸的自然中文回答。不把命理或星象说成必然事实，不制造焦虑；涉及健康、财务、法律与重大关系决定时提醒结合现实信息与专业意见。'
    );
  const tone = aiPrefs?.natural ? '使用自然口语。' : '直接清晰、少寒暄。';
  const length =
    aiPrefs?.length === 'standard'
      ? '回复可放宽到 180 至 280 字。'
      : '保持简洁，优先控制在 160 字以内。';
  const chart = String(chartContext || '').trim().slice(0, 5000);
  return `${base}\n回复偏好：${tone}${length}${chart ? `\n用户参考依据：\n${chart}` : ''}\n当前时间：${new Date().toLocaleString('zh-CN')}`;
}

function buildInsightSystemInstruction({ typeLabel, chartSummary, extraSystem, depth }) {
  const targetLen = depth ? '控制在 240 至 360 字以内' : '控制在 160 至 240 字以内';
  return (
    `你是「问问大师」的工具解读顾问。用户刚刚完成了「${String(typeLabel || '综合工具')}」测算。\n` +
    `请结合工具测算结果与用户参考依据，用自然、清醒、可落地的中文给出核心洞察与 1-2 条具体行动建议。\n` +
    `${targetLen}，不堆砌生僻术语，不把推演说成必然结果，不虚构未提供的个人命盘或星盘信息。` +
    (extraSystem ? `\n${String(extraSystem)}` : '') +
    (chartSummary ? `\n\n【参考依据】\n${String(chartSummary).slice(0, 2000)}` : '')
  );
}

function formatTurns(previousTurns, question) {
  const contents = [];
  const safeTurns = Array.isArray(previousTurns) ? previousTurns.slice(-8) : [];
  for (const turn of safeTurns) {
    const text = String(turn?.content || '').trim().slice(0, 1200);
    if (!text) continue;
    contents.push({
      role: turn.role === 'assistant' || turn.role === 'model' ? 'model' : 'user',
      parts: [{ text }],
    });
  }
  const q = String(question || '').trim().slice(0, 2000);
  if (q) {
    contents.push({ role: 'user', parts: [{ text: q }] });
  }
  return contents;
}

function formatGeminiError(error) {
  const msg = String(error?.message || error || 'Gemini 服务调用失败');
  if (/API_KEY_INVALID|PERMISSION_DENIED|403|401/i.test(msg)) {
    return {
      status: 403,
      message: 'Google Gemini API 密钥无效或无权限，请在 Settings > Secrets 中检查 GEMINI_API_KEY。',
    };
  }
  if (/RESOURCE_EXHAUSTED|429/i.test(msg)) {
    return {
      status: 429,
      message: 'Google Gemini 当前请求配额已满，请稍后再试或切换其他服务商。',
    };
  }
  if (/NOT_FOUND|404/i.test(msg)) {
    return {
      status: 404,
      message: '所选 Gemini 模型暂不可用，请稍后重试。',
    };
  }
  return { status: 502, message: `Google Gemini 暂时无法连接：${msg.slice(0, 140)}` };
}

function initSSE(res) {
  res.setHeader('Content-Type', 'text/event-stream; charset=utf-8');
  res.setHeader('Cache-Control', 'no-cache, no-transform');
  res.setHeader('Connection', 'keep-alive');
  res.flushHeaders?.();
}

function sendSSE(res, event, payload) {
  res.write(`event: ${event}\ndata: ${JSON.stringify(payload)}\n\n`);
}

async function startServer() {
  const app = express();
  app.use(express.json({ limit: '1mb' }));

  app.get('/api/gemini/health', (_req, res) => {
    const configured = Boolean((process.env.GEMINI_API_KEY || '').trim());
    res.json({
      ok: configured,
      configured,
      model: GEMINI_MODEL,
      label: 'Google Gemini (gemini-4-hydrogen)',
    });
  });

  app.post('/api/gemini/chat', async (req, res) => {
    const ai = createGeminiClient();
    if (!ai) {
      res.status(503).json({
        error: '服务端尚未配置 GEMINI_API_KEY，请在 Settings > Secrets 中配置后再试，或在 AI 设置中切换服务商。',
      });
      return;
    }

    const { question, systemPrompt, chartContext, aiPrefs, previousTurns } = req.body || {};
    const contents = formatTurns(previousTurns, question);
    if (!contents.length) {
      res.status(400).json({ error: '请输入你想询问的问题。' });
      return;
    }

    initSSE(res);
    let closed = false;
    req.on('close', () => {
      closed = true;
    });

    try {
      const stream = await ai.models.generateContentStream({
        model: GEMINI_MODEL,
        contents,
        config: {
          systemInstruction: buildAskSystemInstruction({ systemPrompt, aiPrefs, chartContext }),
        },
      });

      let fullText = '';
      for await (const chunk of stream) {
        if (closed) break;
        const delta = chunk.text || '';
        if (delta) {
          fullText += delta;
          sendSSE(res, 'delta', { delta, text: fullText });
        }
      }
      if (!closed) {
        sendSSE(res, 'done', { text: fullText, model: GEMINI_MODEL });
        res.end();
      }
    } catch (error) {
      const info = formatGeminiError(error);
      if (!closed) {
        sendSSE(res, 'error', { message: info.message, status: info.status });
        res.end();
      }
    }
  });

  app.post('/api/gemini/insight', async (req, res) => {
    const ai = createGeminiClient();
    if (!ai) {
      res.status(503).json({
        error: '服务端尚未配置 GEMINI_API_KEY，请在 Settings > Secrets 中配置后再试，或在 AI 设置中切换服务商。',
      });
      return;
    }

    const { typeLabel, source, chartSummary, extraSystem, depth } = req.body || {};
    const prompt = `【工具测算结果】\n${String(source || '').trim().slice(0, 2200)}\n\n请基于以上信息给出针对性深度解读与具体行动建议。`;

    initSSE(res);
    let closed = false;
    req.on('close', () => {
      closed = true;
    });

    try {
      const stream = await ai.models.generateContentStream({
        model: GEMINI_MODEL,
        contents: prompt,
        config: {
          systemInstruction: buildInsightSystemInstruction({
            typeLabel,
            chartSummary,
            extraSystem,
            depth,
          }),
        },
      });

      let fullText = '';
      for await (const chunk of stream) {
        if (closed) break;
        const delta = chunk.text || '';
        if (delta) {
          fullText += delta;
          sendSSE(res, 'delta', { delta, text: fullText });
        }
      }
      if (!closed) {
        sendSSE(res, 'done', { text: fullText, model: GEMINI_MODEL });
        res.end();
      }
    } catch (error) {
      const info = formatGeminiError(error);
      if (!closed) {
        sendSSE(res, 'error', { message: info.message, status: info.status });
        res.end();
      }
    }
  });

  if (IS_PROD) {
    const distDir = path.join(__dirname, 'dist');
    app.use(express.static(distDir, { index: 'index.html' }));
    app.use((_req, res) => {
      const indexFile = path.join(distDir, 'index.html');
      if (fs.existsSync(indexFile)) {
        res.sendFile(indexFile);
      } else {
        res.status(404).send('Build output not found. Run npm run build first.');
      }
    });
  } else {
    const { createServer: createViteServer } = await import('vite');
    const vite = await createViteServer({
      server: { middlewareMode: true, hmr: false },
      appType: 'mpa',
    });
    app.use(vite.middlewares);
  }

  app.listen(PORT, '0.0.0.0', () => {
    console.log(`[wen] server listening on http://0.0.0.0:${PORT} (${IS_PROD ? 'prod' : 'dev'})`);
  });
}

startServer().catch((err) => {
  console.error('[wen] failed to start server', err);
  process.exit(1);
});

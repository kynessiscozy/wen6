/**
 * Western Interactive Tools for Tools 2.0:
 * - horoscope (星座助手): 12 signs, today/week/month forecast, 12x12 compatibility
 * - tarot (塔罗大师): 22 Major Arcana, 5 spreads, upright/reversed interactive flip
 * - mbti (人格大师): 12-question E/I, S/N, T/F, J/P assessment, 16 types, history
 */

import {
  SIGNS,
  SIGN_MAP,
  getHoroscopeForecast,
  getCompatibility,
} from '../engines/horoscope.js';
import { getWesternProfile } from '../engines/western-context.js';
import { getCtx } from '../state/context.js';
import { attachToolAI } from './ai-insight.js';
import { esc } from './escape.js';
import { TAROT_CARDS, TAROT_SPREADS as TAROT_SPREADS_SOURCE } from './tarot.js';

/* 22 张大阿卡纳与牌阵都取自 tarot.js 的唯一数据源，避免同一套牌意写两遍。
   工具页只用到牌名 / 正逆位关键词与牌位名称，这里做一次薄适配。 */
const MAJOR_ARCANA = TAROT_CARDS
  .filter(card => card.arcana === 'major')
  .map(card => ({
    n: card.roman,
    name: card.name,
    en: card.en,
    up: card.upright?.kw || '',
    rev: card.reversed?.kw || '',
    symbol: card.symbol,
  }));

/* 牌阵直接沿用 tarot.js 的五款（1/3/3/4/4 张），牌位名称也用它自己的定义：
   主工具页与塔罗工具说的是同一套牌阵，不再各自维护一份。 */
const TAROT_SPREADS = TAROT_SPREADS_SOURCE.map(spread => ({
  id: spread.id,
  name: `${spread.name}（${spread.cardCount}张）`,
  slots: spread.positions.map(position => position.name),
}));


const MBTI_QUESTIONS = [
  { dim: 'EI', q: '忙完高强度的一周，你更倾向哪种方式恢复电量？', a: '约朋友吃饭聊天，在热闹里松口气', b: '一个人安静待着、看书追剧或发呆' },
  { dim: 'EI', q: '进入一个陌生社交场合时，你通常会：', a: '自然开启话题，很快认识新朋友', b: '先观察氛围，只和少数投缘的人深聊' },
  { dim: 'EI', q: '想到一个好点子时，你习惯：', a: '边和别人讨论边把想法说清楚', b: '自己在心里推演成熟后再开口' },
  { dim: 'SN', q: '接手一个新任务，你最先关注的是：', a: '具体步骤、现状数据和可执行细节', b: '整体方向、背后逻辑和未来可能性' },
  { dim: 'SN', q: '你更信任哪种判断依据？', a: '亲眼所见、过往验证过的可靠经验', b: '模式洞察、直觉联想与长远趋势' },
  { dim: 'SN', q: '描述一次旅行时，你更常说起：', a: '吃了什么、去了哪些地方、具体发生了什么', b: '那座城市给你的整体氛围与启发' },
  { dim: 'TF', q: '帮朋友分析难题时，你本能会先做哪件事？', a: '先理清利弊与逻辑，帮对方找最优解', b: '先接住情绪和处境，顾及各方感受' },
  { dim: 'TF', q: '做重要选择时，更能说服你的是：', a: '客观标准、投入产出与长期效率', b: '内心是否认同、是否符合个人价值' },
  { dim: 'TF', q: '团队出现分歧时，你更在意：', a: '方案本身是否正确、经得起推敲', b: '大家的合作关系是否保持和谐真诚' },
  { dim: 'JP', q: '面对一个期限两周的项目，你的真实节奏是：', a: '提前拆解日程，按计划稳步推进', b: '保持灵活探索，灵感来了或临近时集中冲刺' },
  { dim: 'JP', q: '周末出行计划临时被天气打乱，你会：', a: '有点不舒服，希望尽快定好替代方案', b: '顺势改玩别的，把意外当成新鲜感' },
  { dim: 'JP', q: '关于日常安排，你更喜欢：', a: '事情尘埃落定、清单逐项打勾的踏实感', b: '保留开放选项、随时调整节奏的自由感' },
];

const MBTI_PROFILES = {
  INTJ: { title: '战略建筑师', stack: 'Ni · Te · Fi · Se', desc: '擅长从全局看清系统规律，追求长期最优解与独立掌控感。', tip: '在推进宏大目标时，多留一点空间倾听身边人的真实情绪与节奏。' },
  INTP: { title: '逻辑探索者', stack: 'Ti · Ne · Si · Fe', desc: '好奇心极强、思维敏锐，热爱拆解复杂概念背后的第一性原理。', tip: '把「想清楚」和「先做出 60 分版本」分开，行动力会成倍放大。' },
  ENTJ: { title: '决断指挥官', stack: 'Te · Ni · Se · Fi', desc: '目标感清晰、执行果断，天生擅长整合资源并带领团队破局。', tip: '偶尔放慢脚步确认方向与人心，比单纯提速更有复利。' },
  ENTP: { title: '灵感辩论家', stack: 'Ne · Ti · Fe · Si', desc: '脑洞大开、反应敏捷，善于发现别人忽视的新路径与破局点。', tip: '同时开展的事控制在 2 件以内，让最好的创意真正落地闭环。' },
  INFJ: { title: '洞察提倡者', stack: 'Ni · Fe · Ti · Se', desc: '兼具深刻直觉与共情力，渴望做有意义、能真正帮到他人的事。', tip: '守好情绪边界，不必把所有人的期待都背在自己肩上。' },
  INFP: { title: '理想调停者', stack: 'Fi · Ne · Si · Te', desc: '内心丰盈、忠于真实价值，拥有独特的审美敏感度与创造力。', tip: '把宏大理想拆成每天 20 分钟的小步行动，焦虑会迅速消散。' },
  ENFJ: { title: '温暖引路人', stack: 'Fe · Ni · Se · Ti', desc: '善于看见他人潜能，富有感染力，能把松散的关系凝聚成合力。', tip: '在照顾别人之前，先确认自己的精力与真实需求是否被满足。' },
  ENFP: { title: '热情追光者', stack: 'Ne · Fi · Te · Si', desc: '活力充沛、创意不断，擅长连接人与灵感，让生活充满可能性。', tip: '给高价值目标配一个简单的固定日程，热情就能转化为长期成果。' },
  ISTJ: { title: '稳健践行者', stack: 'Si · Te · Fi · Ne', desc: '踏实可靠、注重承诺与细节，是团队和生活中最稳的压舱石。', tip: '面对变化时不必一次推翻旧习惯，试着留 10% 预算做小步尝试。' },
  ISFJ: { title: '细致守护者', stack: 'Si · Fe · Ti · Ne', desc: '温和体贴、记忆力出众，总能用扎实行动默默照亮身边人。', tip: '学会温和地说「不」，清晰的边界反而让关系更长久。' },
  ESTJ: { title: '高效执行官', stack: 'Te · Si · Ne · Fi', desc: '务实干练、组织力强，擅长把混乱局面快速整理出清晰秩序。', tip: '在强调标准和结果的同时，给不同风格的人留出一点缓冲空间。' },
  ESFJ: { title: '热忱协调者', stack: 'Fe · Si · Ne · Ti', desc: '敏锐体察氛围、乐于付出，擅长营造温暖有序的社群与家庭关系。', tip: '不必追求让每个人都满意，优先经营真正双向奔赴的关系。' },
  ISTP: { title: '冷静匠人', stack: 'Ti · Se · Ni · Fe', desc: '动手与应变能力极强，遇事沉着，喜欢在实战中快速找到解法。', tip: '在关键节点主动同步一下自己的想法，能减少很多误解。' },
  ISFP: { title: '自由艺术家', stack: 'Fi · Se · Ni · Te', desc: '细腻敏锐、活在当下，对美感、体验与真诚关系有天然感知力。', tip: '把灵感随手记录下来，定期整理会让你的作品和选择更有辨识度。' },
  ESTP: { title: '行动破局者', stack: 'Se · Ti · Fe · Ni', desc: '果敢机敏、直面现实，擅长在变化中迅速捕捉机会并拿到结果。', tip: '重大决定前留出 24 小时冷静期，能帮你避开大多数冲动损耗。' },
  ESFP: { title: '活力表演者', stack: 'Se · Fi · Te · Ni', desc: '乐观热情、极具感染力，总能把平淡日子过得生动有光彩。', tip: '为长期目标建立一点自动化储蓄或习惯机制，自由度会更高。' },
};

const MBTI_HIST_KEY = 'tj_mbti_history_v1';

export function renderHoroscopeTool(root) {
  const ctx = getCtx();
  const profile = ctx ? getWesternProfile(ctx) : null;
  const defaultSignId = profile?.chart?.sun?.id || SIGNS[0].id;
  let activeSignId = defaultSignId;
  let activePeriod = 'today';
  let partnerSignId = SIGNS[(SIGNS.findIndex((s) => s.id === defaultSignId) + 4) % 12].id;

  root.innerHTML = `
    <div class="tw-shell">
      <div class="tw-head">
        <span class="tw-kicker">WESTERN ASTROLOGY</span>
        <h2 class="tw-title">星座助手</h2>
        <p class="tw-sub">查看十二星座今日 / 本周 / 本月参考运势与 12×12 双人星座速配，并支持 AI 深度解读。</p>
      </div>
      ${profile ? `<div class="tw-card" style="display:flex;flex-wrap:wrap;gap:10px;align-items:center;justify-content:space-between">
        <div><b>你的本命三核</b><div style="font-size:.82rem;color:var(--c-text-3);margin-top:2px">太阳 ${esc(profile.chart.sun.name)} · 月亮 ${esc(profile.chart.moon.name)} · 上升 ${esc(profile.chart.asc.name)}</div></div>
        <span class="tw-pill">主导元素：${esc(profile.chart.dominantElem.name)}</span>
      </div>` : ''}
      <div class="tw-card">
        <div class="tw-row">
          <div class="tw-field">
            <label for="twHoroSign">选择星座</label>
            <select id="twHoroSign" class="tw-select">${SIGNS.map((s) => `<option value="${s.id}"${s.id === activeSignId ? ' selected' : ''}>${s.symbol} ${s.name}（${s.elem}象）</option>`).join('')}</select>
          </div>
          <div class="tw-field">
            <label for="twHoroPeriod">时间维度</label>
            <select id="twHoroPeriod" class="tw-select">
              <option value="today">今日参考</option>
              <option value="week">本周节奏</option>
              <option value="month">本月趋势</option>
            </select>
          </div>
        </div>
        <div id="twHoroResult" style="margin-top:12px"></div>
      </div>

      <div class="tw-card">
        <div style="font-weight:700;font-size:.92rem;margin-bottom:8px;color:var(--c-text-hi)">12×12 星座契合度速配</div>
        <div class="tw-row">
          <div class="tw-field">
            <label for="twHoroPartner">对方星座</label>
            <select id="twHoroPartner" class="tw-select">${SIGNS.map((s) => `<option value="${s.id}"${s.id === partnerSignId ? ' selected' : ''}>${s.symbol} ${s.name}</option>`).join('')}</select>
          </div>
          <div class="tw-field" style="justify-content:flex-end">
            <button type="button" class="tw-btn" id="twHoroMatchBtn">查看契合度</button>
          </div>
        </div>
        <div id="twHoroMatchOut" style="margin-top:10px"></div>
      </div>
      <div id="twHoroAI"></div>
    </div>
  `;

  const renderForecast = () => {
    const sign = SIGN_MAP[activeSignId] || SIGNS[0];
    const fc = getHoroscopeForecast(sign, activePeriod);
    const out = root.querySelector('#twHoroResult');
    if (out) {
      out.innerHTML = `
        <div class="tw-grid-3" style="margin-bottom:10px">
          <div class="tw-stat"><small>综合参考</small><b>${fc.baseScore} 分</b></div>
          <div class="tw-stat"><small>气场关键词</small><b>${esc(fc.mood)}</b></div>
          <div class="tw-stat"><small>幸运色 / 贵人</small><b>${esc(fc.luckyColor)} · ${esc(fc.noble)}</b></div>
        </div>
        <div style="font-size:.84rem;line-height:1.75;color:var(--c-text-2)">
          <div><b style="color:var(--c-text-hi)">事业：</b>${esc(fc.career)}</div>
          <div><b style="color:var(--c-text-hi)">感情：</b>${esc(fc.love)}</div>
          <div><b style="color:var(--c-text-hi)">财富：</b>${esc(fc.wealth)}</div>
          <div style="margin-top:6px"><b style="color:#4f9d69">宜：</b>${esc((fc.yi || []).join(' · '))}　<b style="color:#d4654a">忌：</b>${esc((fc.ji || []).join(' · '))}</div>
        </div>
      `;
    }

    const aiBox = root.querySelector('#twHoroAI');
    if (aiBox) {
      aiBox.innerHTML = '';
      attachToolAI({
        root: aiBox,
        type: 'horoscope',
        typeLabel: '星座助手',
        getSource: () => `${sign.name}（${activePeriod}）：综合${fc.baseScore}分，气场「${fc.mood}」，事业：${fc.career}；感情：${fc.love}；财富：${fc.wealth}；宜：${(fc.yi || []).join('、')}；忌：${(fc.ji || []).join('、')}。`,
      });
    }
  };

  const renderMatch = () => {
    const a = SIGN_MAP[activeSignId] || SIGNS[0];
    const b = SIGN_MAP[partnerSignId] || SIGNS[1];
    const comp = getCompatibility(a, b);
    const box = root.querySelector('#twHoroMatchOut');
    if (!box || !comp) return;
    box.innerHTML = `
      <div style="padding:10px 12px;border-radius:12px;background:var(--c-surface-3);font-size:.84rem;line-height:1.7">
        <div style="display:flex;justify-content:space-between;align-items:center;margin-bottom:4px">
          <b>${esc(a.name)} × ${esc(b.name)}</b>
          <span style="color:var(--c-accent);font-weight:700">${comp.score} 分 · ${esc(comp.tag || comp.label || '契合参考')}</span>
        </div>
        <div style="color:var(--c-text-2)">${esc(comp.summary || comp.desc || comp.advice || '')}</div>
      </div>
    `;
  };

  root.querySelector('#twHoroSign')?.addEventListener('change', (e) => {
    activeSignId = e.target.value;
    renderForecast();
    renderMatch();
  });
  root.querySelector('#twHoroPeriod')?.addEventListener('change', (e) => {
    activePeriod = e.target.value;
    renderForecast();
  });
  root.querySelector('#twHoroPartner')?.addEventListener('change', (e) => {
    partnerSignId = e.target.value;
    renderMatch();
  });
  root.querySelector('#twHoroMatchBtn')?.addEventListener('click', renderMatch);

  renderForecast();
  renderMatch();
}

export function renderTarotTool(root) {
  let selectedSpread = TAROT_SPREADS[1];
  let drawnCards = [];

  root.innerHTML = `
    <div class="tw-shell">
      <div class="tw-head">
        <span class="tw-kicker">TAROT READING</span>
        <h2 class="tw-title">塔罗大师</h2>
        <p class="tw-sub">默念眼前的具体问题，选择牌阵并抽牌翻转。22 张大阿卡纳含正逆位核心牌意，并支持 AI 结合星盘深度解牌。</p>
      </div>
      <div class="tw-card">
        <div class="tw-field" style="margin-bottom:10px">
          <label for="twTarotQ">你此刻最想问的问题（可选）</label>
          <input id="twTarotQ" class="tw-input" type="text" maxlength="80" placeholder="例如：接下来三个月，我适合推进这个新计划吗？">
        </div>
        <div class="tw-row">
          <div class="tw-field">
            <label for="twTarotSpread">选择牌阵</label>
            <select id="twTarotSpread" class="tw-select">${TAROT_SPREADS.map((sp, i) => `<option value="${sp.id}"${i === 1 ? ' selected' : ''}>${sp.name}</option>`).join('')}</select>
          </div>
          <div class="tw-field" style="justify-content:flex-end">
            <button type="button" class="tw-btn" id="twTarotDraw">洗牌并抽牌</button>
          </div>
        </div>
      </div>
      <div id="twTarotStage"></div>
      <div id="twTarotReading"></div>
      <div id="twTarotAI"></div>
    </div>
  `;

  const draw = () => {
    const pool = [...MAJOR_ARCANA];
    for (let i = pool.length - 1; i > 0; i--) {
      const j = Math.floor(Math.random() * (i + 1));
      [pool[i], pool[j]] = [pool[j], pool[i]];
    }
    drawnCards = selectedSpread.slots.map((slot, idx) => {
      const card = pool[idx];
      const reversed = Math.random() < 0.36;
      return { slot, card, reversed, flipped: false };
    });
    renderStage();
  };

  const renderReading = () => {
    const readBox = root.querySelector('#twTarotReading');
    const aiBox = root.querySelector('#twTarotAI');
    const allFlipped = drawnCards.length > 0 && drawnCards.every((d) => d.flipped);
    if (!readBox) return;

    const flippedList = drawnCards.filter((d) => d.flipped);
    if (!flippedList.length) {
      readBox.innerHTML = '<div class="tw-card" style="text-align:center;color:var(--c-text-3);font-size:.84rem">点击上方牌背逐张翻转，查看牌意解读。</div>';
      if (aiBox) aiBox.innerHTML = '';
      return;
    }

    readBox.innerHTML = `
      <div class="tw-card">
        <div style="font-weight:700;margin-bottom:8px;color:var(--c-text-hi)">牌面解析（${esc(selectedSpread.name)}）</div>
        ${flippedList.map((d) => `
          <div style="padding:9px 0;border-bottom:1px solid var(--c-border);font-size:.84rem;line-height:1.7">
            <div><b style="color:var(--c-accent)">[${esc(d.slot)}]</b> <b>${esc(d.card.n)} · ${esc(d.card.name)}</b> <span style="font-size:.78rem;color:${d.reversed ? '#d4654a' : '#4f9d69'}">${d.reversed ? '逆位' : '正位'}</span></div>
            <div style="color:var(--c-text-2);margin-top:3px">${esc(d.reversed ? d.card.rev : d.card.up)}</div>
          </div>
        `).join('')}
      </div>
    `;

    if (allFlipped && aiBox) {
      aiBox.innerHTML = '';
      const q = root.querySelector('#twTarotQ')?.value.trim() || '近期核心方向';
      attachToolAI({
        root: aiBox,
        type: 'tarot',
        typeLabel: '塔罗大师',
        getSource: () => `提问：${q}；牌阵：${selectedSpread.name}；牌面：` +
          drawnCards.map((d) => `${d.slot}=${d.card.name}(${d.reversed ? '逆位：' + d.card.rev : '正位：' + d.card.up})`).join('；'),
      });
    }
  };

  const renderStage = () => {
    const stage = root.querySelector('#twTarotStage');
    if (!stage) return;
    stage.innerHTML = `
      <div class="tarot-deck-row">
        ${drawnCards.map((d, idx) => `
          <button type="button" class="tarot-card-btn${d.flipped ? ' is-flipped' : ''}" data-card-idx="${idx}">
            <span class="tarot-slot-label">${esc(d.slot)}</span>
            ${d.flipped
              ? `<span style="font-size:.76rem;color:var(--c-text-3)">${esc(d.card.n)}</span>
                 <b style="font-size:1.05rem;font-family:var(--serif);color:var(--c-text-hi)">${esc(d.card.name)}</b>
                 <span style="font-size:.74rem;color:${d.reversed ? '#d4654a' : 'var(--c-accent)'}">${d.reversed ? '逆位 ↓' : '正位 ↑'}</span>`
              : `<span style="font-size:1.6rem;color:var(--c-accent)">✦</span>
                 <span style="font-size:.78rem;color:var(--c-text-3)">点击翻牌</span>`
            }
          </button>
        `).join('')}
      </div>
    `;
    stage.querySelectorAll('[data-card-idx]').forEach((btn) => {
      btn.addEventListener('click', () => {
        const idx = Number(btn.dataset.cardIdx);
        if (!drawnCards[idx] || drawnCards[idx].flipped) return;
        drawnCards[idx].flipped = true;
        renderStage();
        renderReading();
      });
    });
    renderReading();
  };

  root.querySelector('#twTarotSpread')?.addEventListener('change', (e) => {
    selectedSpread = TAROT_SPREADS.find((s) => s.id === e.target.value) || TAROT_SPREADS[1];
  });
  root.querySelector('#twTarotDraw')?.addEventListener('click', draw);
  draw();
}

export function renderMbtiTool(root) {
  let step = 0;
  const answers = [];

  const readHistory = () => {
    try {
      const raw = localStorage.getItem(MBTI_HIST_KEY);
      return raw ? JSON.parse(raw) : [];
    } catch {
      return [];
    }
  };

  const saveHistory = (code) => {
    try {
      const list = readHistory();
      list.unshift({ code, at: new Date().toLocaleDateString('zh-CN') });
      localStorage.setItem(MBTI_HIST_KEY, JSON.stringify(list.slice(0, 6)));
    } catch { /* ignore */ }
  };

  const renderQuiz = () => {
    const q = MBTI_QUESTIONS[step];
    const hist = readHistory();
    root.innerHTML = `
      <div class="tw-shell">
        <div class="tw-head">
          <span class="tw-kicker">PERSONALITY · MBTI</span>
          <h2 class="tw-title">人格大师</h2>
          <p class="tw-sub">12 题情境测评，快速定位你的 MBTI 人格类型与八维认知功能序列。</p>
        </div>
        <div class="tw-card">
          <div style="display:flex;justify-content:space-between;font-size:.78rem;color:var(--c-text-3);margin-bottom:8px">
            <span>第 ${step + 1} / ${MBTI_QUESTIONS.length} 题</span>
            <span>${Math.round((step / MBTI_QUESTIONS.length) * 100)}%</span>
          </div>
          <div style="height:5px;border-radius:99px;background:var(--c-surface-3);overflow:hidden;margin-bottom:14px">
            <div style="height:100%;width:${Math.round(((step + 1) / MBTI_QUESTIONS.length) * 100)}%;background:var(--c-accent)"></div>
          </div>
          <div style="font-size:.96rem;font-weight:700;color:var(--c-text-hi);margin-bottom:12px;line-height:1.55">${esc(q.q)}</div>
          <div style="display:grid;gap:8px">
            <button type="button" class="tw-btn tw-btn-ghost" data-pick="0" style="justify-content:flex-start;text-align:left;padding:12px 14px">${esc(q.a)}</button>
            <button type="button" class="tw-btn tw-btn-ghost" data-pick="1" style="justify-content:flex-start;text-align:left;padding:12px 14px">${esc(q.b)}</button>
          </div>
        </div>
        ${hist.length ? `<div class="tw-card" style="font-size:.8rem;color:var(--c-text-3)">最近测评记录：${hist.map((h) => `<b style="color:var(--c-text-hi);margin-right:8px">${esc(h.code)}</b>(${esc(h.at)})`).join(' · ')}</div>` : ''}
      </div>
    `;

    root.querySelectorAll('[data-pick]').forEach((btn) => {
      btn.addEventListener('click', () => {
        answers[step] = Number(btn.dataset.pick);
        if (step + 1 < MBTI_QUESTIONS.length) {
          step++;
          renderQuiz();
        } else {
          renderResult();
        }
      });
    });
  };

  const renderResult = () => {
    const score = { E: 0, I: 0, S: 0, N: 0, T: 0, F: 0, J: 0, P: 0 };
    MBTI_QUESTIONS.forEach((q, idx) => {
      const pair = q.dim;
      const pick = answers[idx] === 1 ? pair[1] : pair[0];
      score[pick]++;
    });
    const code = `${score.E >= score.I ? 'E' : 'I'}${score.S >= score.N ? 'S' : 'N'}${score.T >= score.F ? 'T' : 'F'}${score.J >= score.P ? 'J' : 'P'}`;
    const info = MBTI_PROFILES[code] || MBTI_PROFILES.INFJ;
    saveHistory(code);

    root.innerHTML = `
      <div class="tw-shell">
        <div class="tw-head">
          <span class="tw-kicker">MBTI RESULT</span>
          <h2 class="tw-title">${code} · ${esc(info.title)}</h2>
          <p class="tw-sub">认知功能序列：${esc(info.stack)}</p>
        </div>
        <div class="tw-card">
          <div class="tw-grid-2" style="margin-bottom:10px">
            <div class="tw-stat"><small>能量取向</small><b>${score.E >= score.I ? '外倾 E' : '内倾 I'} (${Math.max(score.E, score.I)}/3)</b></div>
            <div class="tw-stat"><small>信息获取</small><b>${score.S >= score.N ? '实感 S' : '直觉 N'} (${Math.max(score.S, score.N)}/3)</b></div>
            <div class="tw-stat"><small>决策偏好</small><b>${score.T >= score.F ? '思考 T' : '情感 F'} (${Math.max(score.T, score.F)}/3)</b></div>
            <div class="tw-stat"><small>生活节奏</small><b>${score.J >= score.P ? '判断 J' : '感知 P'} (${Math.max(score.J, score.P)}/3)</b></div>
          </div>
          <p style="font-size:.86rem;line-height:1.75;color:var(--c-text-hi);margin:0 0 8px">${esc(info.desc)}</p>
          <p style="font-size:.83rem;line-height:1.7;color:var(--c-text-2);margin:0"><b>成长建议：</b>${esc(info.tip)}</p>
          <div style="margin-top:12px">
            <button type="button" class="tw-btn tw-btn-ghost" id="twMbtiRedo">重新测评</button>
          </div>
        </div>
        <div id="twMbtiAI"></div>
      </div>
    `;

    root.querySelector('#twMbtiRedo')?.addEventListener('click', () => {
      step = 0;
      answers.length = 0;
      renderQuiz();
    });

    const aiBox = root.querySelector('#twMbtiAI');
    if (aiBox) {
      attachToolAI({
        root: aiBox,
        type: 'mbti',
        typeLabel: '人格大师 MBTI',
        getSource: () => `MBTI 测评结果：${code}（${info.title}），认知功能序列 ${info.stack}。特征：${info.desc} 建议：${info.tip}`,
      });
    }
  };

  renderQuiz();
}

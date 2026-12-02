/**
 * Eastern, Life Decision, Relationship, Fun & Calendar Interactive Tools for Tools 2.0:
 * calendar, career, date, fengshui, daily, relation, zodiac, answerbook, oracle, name, lottery, wealth, layoff
 */

import { getCtx } from '../state/context.js';
import { getDayGZ, calcLiuRi, buildDailyCopy, dailyOneLiner } from '../engines/liuri.js';
import { solarToLunar, lunarDateLabel } from '../engines/lunar.js';
import { buildPartnerChart, calcSynastry } from '../engines/synastry.js';
import { drawLotteryRows } from '../engines/lottery.js';
import { SIGNS as ZODIAC_LIST } from '../engines/zodiac-data.js';
import { attachToolAI } from './ai-insight.js';
import { esc } from './escape.js';

const ANSWER_BOOK_LINES = [
  '先把手头最重要的一件事做完，答案自然会清晰。',
  '现在不是仓促拍板的最佳时机，再多观察三天。',
  '把标准放低一格，把行动提前一步。',
  '你心里已经偏向那个更真诚的选项了，相信它。',
  '先问清楚对方的真实底线，再决定要不要让步。',
  '主动开口沟通，比在心里反复推演省力十倍。',
  '这件小事值得试一次，最坏结果也在你可控范围内。',
  '把注意力收回到自己能掌控的 20% 上。',
  '适当拒绝消耗你的人和事，好运才会腾出位置。',
  '先做小成本验证，看到反馈再加码。',
  '换一个时间、换一种语气再谈，结果会完全不同。',
  '别急着证明自己，先安静把成果做出来。',
  '你需要一顿好饭、一场好觉，而不是继续焦虑。',
  '这次机会偏向长期主义，耐心一点更有回报。',
  '把复杂问题拆成今天就能完成的 15 分钟小动作。',
  '顺势借力，找一位有经验的人聊十分钟。',
  '暂停不是放弃，是为了看清真正的方向。',
  '诚实面对自己的感受，别再用「应该」勉强自己。',
  '时机正在靠近，请把准备工作提前收尾。',
  '保留备选方案，你就拥有说「不」的底气。',
  '轻装上阵，放下那件已经无法改变的旧事。',
  '值得期待，但请稳住节奏，不要透支精力。',
  '重点不在速度，而在方向是否与你的核心一致。',
  '现在就迈出第一步，行动本身会带来新的线索。',
];

const ORACLE_TEMPLES = {
  guanyin: {
    name: '观音灵签',
    lots: [
      { level: '上上签', num: '第十一签', poem: '欲求胜事可非常，争奈亲姻日暂忙；到头竟必成鹿箭，贵人指引贵人乡。', meaning: '前期略显周折，但贵人助力已近，保持耐心与诚意，事情会朝有利方向落定。' },
      { level: '上签', num: '第三十二签', poem: '归程杳杳定无疑，石中藏玉有谁知；一朝良匠分明剖，始觉其中碧玉奇。', meaning: '你的实力与积累终将被看见，当下宜沉心打磨核心作品，静待伯乐与窗口。' },
      { level: '中平签', num: '第五十八签', poem: '直言说话君须记，莫在莫方求别艺；切须守己旧生涯，除是其余都不利。', meaning: '守住主业与基本盘比盲目追新更稳妥，先把已有优势放大再谈扩张。' },
      { level: '上签', num: '第八十六签', poem: '春来花发映阳台，万里舟行进宝来；跃过禹门三级浪，恰如平地一声雷。', meaning: '蓄势已久的计划迎来突破期，主动出击、明确目标即可打开新局面。' },
    ],
  },
  guandi: {
    name: '关帝灵签',
    lots: [
      { level: '上吉', num: '第三签', poem: '衣食自然生处有，劝君不用苦劳心；但能孝悌存忠信，福禄来成祸不侵。', meaning: '踏实守信自有回报，不必被短期杂音搅乱心神，稳步推进即可。' },
      { level: '中吉', num: '第四十五签', poem: '温柔自是胜强刚，积善之门大吉昌；若是有人占此卦，宛如正渴遇琼浆。', meaning: '以柔克刚、合作共赢是当前最佳解法，沟通放缓语气事半功倍。' },
      { level: '中平', num: '第七十二签', poem: '河渠傍路有高低，可叹长途日已西；纵有荣华好光景，直须防备小人欺。', meaning: '推进事务时务必留好书面记录与风控底线，切忌轻信口头承诺。' },
    ],
  },
  caishen: {
    name: '财神灵签',
    lots: [
      { level: '大吉', num: '第八签', poem: '年年耕作有收成，今岁仓箱分外盈；稳步经营无差错，四方财气自然生。', meaning: '正财稳健上扬，适合深耕主业、谈定合作与整理现金流结构。' },
      { level: '中吉', num: '第二十四签', poem: '莫贪捷径莫心急，细水长流最有余；守得云开见明月，利名双收正合时。', meaning: '远离高杠杆与情绪化消费，按节奏储蓄与小步试水副业更有复利。' },
      { level: '平签', num: '第四十一签', poem: '财来财去本寻常，先算成本再商量；若把根基筑得稳，秋风过后稻花香。', meaning: '先盘点支出与风险敞口，把安全垫打牢再寻找新的增长点。' },
    ],
  },
};

const NAME_CHARS = {
  木: ['林', '森', '柏', '楠', '桐', '茗', '若', '嘉', '言', '景'],
  火: ['明', '晴', '暖', '昭', '煜', '朗', '宁', '昕', '知', '灿'],
  土: ['安', '宇', '辰', '远', '墨', '衡', '屹', '岚', '宥', '坤'],
  金: ['锦', '铭', '钧', '舒', '思', '悦', '瑞', '书', '宸', '铮'],
  水: ['清', '溪', '澜', '泽', '润', '涵', '沐', '帆', '云', '汐'],
};

const SX_NAMES = ['鼠', '牛', '虎', '兔', '龙', '蛇', '马', '羊', '猴', '鸡', '狗', '猪'];
const SX_LIUHE = { 鼠: '牛', 牛: '鼠', 虎: '猪', 猪: '虎', 兔: '狗', 狗: '兔', 龙: '鸡', 鸡: '龙', 蛇: '猴', 猴: '蛇', 马: '羊', 羊: '马' };
const SX_CHONG = { 鼠: '马', 马: '鼠', 牛: '羊', 羊: '牛', 虎: '猴', 猴: '虎', 兔: '鸡', 鸡: '兔', 龙: '狗', 狗: '龙', 蛇: '猪', 猪: '蛇' };
const SX_SANHE = [
  ['猴', '鼠', '龙'],
  ['虎', '马', '狗'],
  ['蛇', '鸡', '牛'],
  ['猪', '兔', '羊'],
];

function getTodayStr(d = new Date()) {
  const y = d.getFullYear();
  const m = String(d.getMonth() + 1).padStart(2, '0');
  const day = String(d.getDate()).padStart(2, '0');
  return `${y}-${m}-${day}`;
}

export function renderCalendarTool(root) {
  let cursor = new Date();
  let selected = new Date();

  const render = () => {
    const ctx = getCtx();
    const year = cursor.getFullYear();
    const month = cursor.getMonth();
    const firstDay = new Date(year, month, 1);
    const startWeekday = firstDay.getDay();
    const daysInMonth = new Date(year, month + 1, 0).getDate();
    const todayStr = getTodayStr(new Date());
    const selStr = getTodayStr(selected);

    const cells = [];
    for (let i = 0; i < startWeekday; i++) {
      cells.push('<div class="cal-cell is-muted"></div>');
    }
    for (let d = 1; d <= daysInMonth; d++) {
      const dt = new Date(year, month, d);
      const ds = getTodayStr(dt);
      const lun = solarToLunar(year, month + 1, d);
      const lunTxt = lun ? (lun.day === 1 ? `${lun.month}月` : lunarDateLabel(lun).slice(-2)) : '';
      const cls = ['cal-cell'];
      if (ds === todayStr) cls.push('is-today');
      if (ds === selStr) cls.push('is-selected');
      cells.push(`<button type="button" class="${cls.join(' ')}" data-cal-day="${d}"><b>${d}</b><small>${esc(lunTxt)}</small></button>`);
    }

    const selGZ = getDayGZ(selected);
    const selLun = solarToLunar(selected.getFullYear(), selected.getMonth() + 1, selected.getDate());
    const liuri = ctx?.b ? calcLiuRi(ctx.b, ctx.wx?.ys, selected) : null;
    const copy = liuri ? buildDailyCopy(liuri) : null;

    root.innerHTML = `
      <div class="tw-shell">
        <div class="tw-head" style="display:flex;flex-wrap:wrap;align-items:center;justify-content:space-between;gap:10px">
          <div>
            <span class="tw-kicker">PERPETUAL CALENDAR · 万年历与流日</span>
            <h2 class="tw-title">${year} 年 ${month + 1} 月</h2>
          </div>
          <div style="display:flex;gap:8px;align-items:center">
            <button type="button" class="tw-btn tw-btn-ghost" data-cal-nav="-1">‹ 上月</button>
            <button type="button" class="tw-btn tw-btn-ghost" data-cal-nav="0">今天</button>
            <button type="button" class="tw-btn tw-btn-ghost" data-cal-nav="1">下月 ›</button>
            <button type="button" class="tw-btn" data-fill onclick="TJOpenForm()">${ctx ? '切换生辰' : '填写生辰'}</button>
          </div>
        </div>

        <div class="tw-card">
          <div class="cal-grid" style="margin-bottom:6px;text-align:center;font-size:.76rem;color:var(--c-text-3)">
            <span>日</span><span>一</span><span>二</span><span>三</span><span>四</span><span>五</span><span>六</span>
          </div>
          <div class="cal-grid">${cells.join('')}</div>
        </div>

        <div class="tw-card">
          <div style="display:flex;flex-wrap:wrap;justify-content:space-between;align-items:center;gap:8px;margin-bottom:8px">
            <b style="font-size:1.05rem;font-family:var(--serif)">${selected.getFullYear()}年${selected.getMonth() + 1}月${selected.getDate()}日 · ${esc(selGZ.gz)}日</b>
            <span class="tw-pill">农历 ${esc(selLun ? lunarDateLabel(selLun) : '—')}</span>
          </div>
          ${copy
            ? `<div style="font-size:.86rem;line-height:1.75;color:var(--c-text-hi);margin-bottom:6px"><b>${esc(copy.headline || dailyOneLiner(liuri))}</b></div>
               <div style="font-size:.82rem;line-height:1.7;color:var(--c-text-2)">${esc(copy.summary || copy.body || '')}</div>
               <div style="margin-top:8px;font-size:.8rem"><b style="color:#4f9d69">宜：</b>${esc((copy.yi || []).join(' · ') || '稳步推进')}　<b style="color:#d4654a">忌：</b>${esc((copy.ji || []).join(' · ') || '急躁冒进')}</div>`
            : `<div style="font-size:.84rem;color:var(--c-text-2);line-height:1.7">当日干支为 <b>${esc(selGZ.gz)}</b>。填写出生信息后，可解锁结合你个人日主与用神的专属流日宜忌。</div>`
          }
        </div>
        <div id="twCalAI"></div>
      </div>
    `;

    root.querySelectorAll('[data-cal-nav]').forEach((btn) => {
      btn.addEventListener('click', () => {
        const step = Number(btn.dataset.calNav);
        if (step === 0) {
          cursor = new Date();
          selected = new Date();
        } else {
          cursor = new Date(year, month + step, 1);
          selected = new Date(cursor.getFullYear(), cursor.getMonth(), 1);
        }
        render();
      });
    });

    root.querySelectorAll('[data-cal-day]').forEach((btn) => {
      btn.addEventListener('click', () => {
        selected = new Date(year, month, Number(btn.dataset.calDay));
        render();
      });
    });

    const aiBox = root.querySelector('#twCalAI');
    if (aiBox) {
      attachToolAI({
        root: aiBox,
        type: 'calendar',
        typeLabel: '万年历流日',
        getSource: () => `所选日期：${selStr}（${selGZ.gz}日，农历${selLun ? lunarDateLabel(selLun) : ''}）。${copy ? `个人流日：${copy.headline || ''} ${copy.summary || ''}` : '通用干支日历查询。'}`,
      });
    }
  };

  const onProfileReady = () => {
    if (root.isConnected) render();
    else window.removeEventListener('tj:profile-ready', onProfileReady);
  };
  window.addEventListener('tj:profile-ready', onProfileReady);
  render();
}

export function renderDailyTool(root) {
  const ctx = getCtx();
  const today = new Date();
  const gz = getDayGZ(today);
  const lun = solarToLunar(today.getFullYear(), today.getMonth() + 1, today.getDate());
  const liuri = ctx?.b ? calcLiuRi(ctx.b, ctx.wx?.ys, today) : null;
  const copy = liuri ? buildDailyCopy(liuri) : null;

  root.innerHTML = `
    <div class="tw-shell">
      <div class="tw-head">
        <span class="tw-kicker">DAILY SIGN · 今日日签</span>
        <h2 class="tw-title">${esc(gz.gz)}日 · ${today.getMonth() + 1}月${today.getDate()}日</h2>
        <p class="tw-sub">农历 ${esc(lun ? lunarDateLabel(lun) : '')} · 结合当日干支与你的命盘用神生成行动基调。</p>
      </div>
      <div class="tw-card">
        <div style="font-size:1.05rem;font-weight:700;font-family:var(--serif);color:var(--c-text-hi);margin-bottom:8px">${esc(copy?.headline || (liuri ? dailyOneLiner(liuri) : '今日宜稳中求进，先完成最核心的一件小事。'))}</div>
        <p style="font-size:.85rem;line-height:1.78;color:var(--c-text-2);margin:0 0 10px">${esc(copy?.summary || copy?.body || '先处理确定性高、耗时短的任务来建立正反馈，下午留出不被打扰的专注时段。')}</p>
        <div class="tw-grid-2">
          <div class="tw-stat"><small>今日宜</small><b style="color:#4f9d69;font-size:.88rem">${esc((copy?.yi || ['整理计划', '推进主线', '适度运动']).join(' · '))}</b></div>
          <div class="tw-stat"><small>今日忌</small><b style="color:#d4654a;font-size:.88rem">${esc((copy?.ji || ['情绪化决策', '熬夜透支']).join(' · '))}</b></div>
        </div>
      </div>
      <div id="twDailyAI"></div>
    </div>
  `;

  attachToolAI({
    root: root.querySelector('#twDailyAI'),
    type: 'daily',
    typeLabel: '今日日签',
    getSource: () => `今日干支：${gz.gz}日，${copy?.headline || ''} ${copy?.summary || ''}`,
  });
}

export function renderDateTool(root) {
  const ctx = getCtx();
  const events = ['签约合作', '面试谈薪', '搬家入宅', '出行远游', '告白约会', '开业启动'];
  let activeEvent = events[0];

  const render = () => {
    const base = new Date();
    const list = [];
    for (let i = 0; i < 14; i++) {
      const dt = new Date(base.getFullYear(), base.getMonth(), base.getDate() + i);
      const gz = getDayGZ(dt);
      const lun = solarToLunar(dt.getFullYear(), dt.getMonth() + 1, dt.getDate());
      const lr = ctx?.b ? calcLiuRi(ctx.b, ctx.wx?.ys, dt) : null;
      const rawScore = lr?.score != null ? lr.score : (68 + ((gz.gan.charCodeAt(0) + gz.zhi.charCodeAt(0) + activeEvent.length * 7) % 25));
      list.push({
        dateStr: getTodayStr(dt),
        label: `${dt.getMonth() + 1}/${dt.getDate()} 周${'日一二三四五六'[dt.getDay()]}`,
        gz: gz.gz,
        lun: lun ? lunarDateLabel(lun) : '',
        score: Math.min(96, Math.max(55, Math.round(rawScore))),
        note: lr ? dailyOneLiner(lr) : `${gz.gz}日气场平稳，适合提前确认细节。`,
      });
    }
    const top = [...list].sort((a, b) => b.score - a.score).slice(0, 5);

    root.innerHTML = `
      <div class="tw-shell">
        <div class="tw-head">
          <span class="tw-kicker">AUSPICIOUS DATES · 择日助手</span>
          <h2 class="tw-title">未来 14 天良辰优选</h2>
          <p class="tw-sub">结合当日干支与个人命盘用神，为「${esc(activeEvent)}」筛出更顺手的时间窗口。</p>
        </div>
        <div class="tw-card">
          <div style="display:flex;flex-wrap:wrap;gap:8px">
            ${events.map((ev) => `<button type="button" class="tw-btn${ev === activeEvent ? '' : ' tw-btn-ghost'}" data-ev="${esc(ev)}">${esc(ev)}</button>`).join('')}
          </div>
        </div>
        <div class="tw-card">
          <div style="font-weight:700;margin-bottom:8px">推荐日期（前 5 优选）</div>
          ${top.map((item, i) => `
            <div style="display:flex;justify-content:space-between;align-items:center;gap:10px;padding:9px 0;border-bottom:1px solid var(--c-border)">
              <div>
                <b>${i === 0 ? '★ ' : ''}${esc(item.label)} · ${esc(item.gz)}日</b>
                <div style="font-size:.78rem;color:var(--c-text-3);margin-top:2px">农历${esc(item.lun)} · ${esc(item.note)}</div>
              </div>
              <span class="tw-pill">${item.score} 分</span>
            </div>
          `).join('')}
        </div>
        <div id="twDateAI"></div>
      </div>
    `;

    root.querySelectorAll('[data-ev]').forEach((btn) => {
      btn.addEventListener('click', () => {
        activeEvent = btn.dataset.ev;
        render();
      });
    });

    attachToolAI({
      root: root.querySelector('#twDateAI'),
      type: 'date',
      typeLabel: '择日助手',
      getSource: () => `事项：${activeEvent}；未来14天优选日期：` + top.map((x) => `${x.dateStr}(${x.gz}日,${x.score}分)`).join('、'),
    });
  };

  render();
}

export function renderFengshuiTool(root) {
  const ctx = getCtx();
  const birthYear = ctx?.input?.by || 1995;
  const gen = ctx?.gen || 'male';

  const calcKua = (y, g) => {
    const sum = String(y).split('').reduce((a, b) => a + Number(b), 0);
    const r = ((sum - 1) % 9) + 1;
    let kua = g === 'female' ? ((r + 4 - 1) % 9) + 1 : ((11 - r - 1) % 9) + 1;
    if (kua === 5) kua = g === 'female' ? 8 : 2;
    const isEast = [1, 3, 4, 9].includes(kua);
    const names = { 1: '坎命（水）', 2: '坤命（土）', 3: '震命（木）', 4: '巽命（木）', 6: '乾命（金）', 7: '兑命（金）', 8: '艮命（土）', 9: '离命（火）' };
    return {
      kua,
      group: isEast ? '东四命' : '西四命',
      name: names[kua] || '东四命',
      good: isEast ? ['正东（生气）', '东南（延年）', '正南（天医）', '正北（伏位）'] : ['正西（生气）', '西北（天医）', '西南（延年）', '东北（伏位）'],
      avoid: isEast ? ['西北', '正西'] : ['正东', '东南'],
    };
  };

  let curYear = birthYear;
  let curGen = gen;
  let facing = '南';

  const render = () => {
    const res = calcKua(curYear, curGen);
    root.innerHTML = `
      <div class="tw-shell">
        <div class="tw-head">
          <span class="tw-kicker">FENG SHUI · 八宅命卦与布局</span>
          <h2 class="tw-title">风水大师</h2>
          <p class="tw-sub">根据出生年份与性别推演八宅命卦，定位书桌、床头与工位的吉凶方位参考。</p>
        </div>
        <div class="tw-card">
          <div class="tw-row">
            <div class="tw-field">
              <label for="twFsYear">出生年份</label>
              <input id="twFsYear" class="tw-input" type="number" min="1930" max="2025" value="${curYear}">
            </div>
            <div class="tw-field">
              <label for="twFsGen">性别</label>
              <select id="twFsGen" class="tw-select">
                <option value="male"${curGen === 'male' ? ' selected' : ''}>男（乾造）</option>
                <option value="female"${curGen === 'female' ? ' selected' : ''}>女（坤造）</option>
              </select>
            </div>
            <div class="tw-field">
              <label for="twFsFace">当前朝向</label>
              <select id="twFsFace" class="tw-select">
                ${['南', '东', '东南', '北', '西', '西北', '西南', '东北'].map((d) => `<option value="${d}"${d === facing ? ' selected' : ''}>坐北/朝${d}</option>`).join('')}
              </select>
            </div>
          </div>
          <div class="tw-grid-2" style="margin-top:12px">
            <div class="tw-stat"><small>八宅命卦</small><b>${esc(res.name)} · ${esc(res.group)}</b></div>
            <div class="tw-stat"><small>当前关注朝向</small><b>朝${esc(facing)}</b></div>
          </div>
          <div style="margin-top:10px;font-size:.84rem;line-height:1.75;color:var(--c-text-2)">
            <div><b style="color:#4f9d69">四吉方位（宜放书桌/办公/床头）：</b>${esc(res.good.join('、'))}</div>
            <div><b style="color:#d4654a">宜保持整洁通风方位：</b>${esc(res.avoid.join('、'))}（忌堆放杂物与尖角直冲）</div>
            <div style="margin-top:6px"><b>实用调理：</b>工位背后有实墙或靠背、桌面左侧保持略高且整洁、采光柔和不背光，是最容易落地的现代居家办公布局原则。</div>
          </div>
        </div>
        <div id="twFsAI"></div>
      </div>
    `;

    root.querySelector('#twFsYear')?.addEventListener('change', (e) => { curYear = Number(e.target.value) || 1995; render(); });
    root.querySelector('#twFsGen')?.addEventListener('change', (e) => { curGen = e.target.value; render(); });
    root.querySelector('#twFsFace')?.addEventListener('change', (e) => { facing = e.target.value; render(); });

    attachToolAI({
      root: root.querySelector('#twFsAI'),
      type: 'fengshui',
      typeLabel: '风水大师',
      getSource: () => `出生年${curYear}（${curGen === 'male' ? '男' : '女'}），八宅命卦：${res.name}（${res.group}），四吉方位：${res.good.join('、')}，当前环境朝向：朝${facing}。`,
    });
  };

  render();
}

export function renderCareerTool(root) {
  const ctx = getCtx();
  const baseScore = Number.isFinite(ctx?.cs) ? ctx.cs : 74;

  root.innerHTML = `
    <div class="tw-shell">
      <div class="tw-head">
        <span class="tw-kicker">CAREER COMPASS · 事业大师</span>
        <h2 class="tw-title">事业与职场风控评估</h2>
        <p class="tw-sub">整合转行/副业准备度与职场现金流风控，结合你的命盘事业趋势生成落地建议。</p>
      </div>
      <div class="tw-card">
        <div class="tw-row">
          <div class="tw-field">
            <label for="twCarGoal">当前核心议题</label>
            <select id="twCarGoal" class="tw-select">
              <option value="jump">跳槽 / 换赛道</option>
              <option value="side">发展副业 / 自由职业</option>
              <option value="promo">内部晋升 / 谈薪</option>
              <option value="risk">职场风控 / 防优化预案</option>
            </select>
          </div>
          <div class="tw-field">
            <label for="twCarCash">应急储蓄缓冲</label>
            <select id="twCarCash" class="tw-select">
              <option value="high">6 个月以上生活费</option>
              <option value="mid">3～6 个月生活费</option>
              <option value="low">不足 3 个月生活费</option>
            </select>
          </div>
        </div>
        <div class="tw-row" style="margin-top:10px">
          <div class="tw-field">
            <label for="twCarSkill">代表作品 / 可迁移筹码</label>
            <select id="twCarSkill" class="tw-select">
              <option value="high">已有明确案例、口碑或面试邀约</option>
              <option value="mid">能力具备，但尚未系统包装</option>
              <option value="low">刚萌生想法，尚未开始验证</option>
            </select>
          </div>
          <div class="tw-field" style="justify-content:flex-end">
            <button type="button" class="tw-btn" id="twCarRun">生成行动方案</button>
          </div>
        </div>
      </div>
      <div id="twCarOut"></div>
      <div id="twCarAI"></div>
    </div>
  `;

  const run = () => {
    const goal = root.querySelector('#twCarGoal')?.value || 'jump';
    const cash = root.querySelector('#twCarCash')?.value || 'mid';
    const skill = root.querySelector('#twCarSkill')?.value || 'mid';
    const goalLabels = { jump: '跳槽换赛道', side: '副业探索', promo: '晋升谈薪', risk: '职场风控' };
    const cashScore = cash === 'high' ? 30 : cash === 'mid' ? 20 : 8;
    const skillScore = skill === 'high' ? 32 : skill === 'mid' ? 20 : 10;
    const total = Math.min(98, Math.round(baseScore * 0.4 + cashScore + skillScore));
    const verdict = total >= 76 ? '准备度较高 · 可积极推进' : total >= 60 ? '稳中试水 · 边验证边动' : '先筑安全垫 · 暂不宜裸辞冒险';
    const steps = total >= 76
      ? ['整理 3 个可量化的代表项目成果，两周内约 3～5 场外部交流校准市场身价。', '同步列出底线条件（薪资、成长空间、团队文化），避免被单一焦虑推着选。']
      : ['把现金流缓冲优先拉升到 6 个月以上，同时每周固定投入 4 小时沉淀可展示的作品集。', '先用低成本方式（兼职试单、行业访谈或内部跨组项目）拿到第一份外部正反馈。'];

    root.querySelector('#twCarOut').innerHTML = `
      <div class="tw-card">
        <div class="tw-grid-2" style="margin-bottom:10px">
          <div class="tw-stat"><small>综合准备度</small><b>${total} / 100</b></div>
          <div class="tw-stat"><small>节奏定调</small><b>${esc(verdict)}</b></div>
        </div>
        <div style="font-size:.84rem;line-height:1.75;color:var(--c-text-2)">
          ${steps.map((s, i) => `<div><b>第 ${i + 1} 步：</b>${esc(s)}</div>`).join('')}
        </div>
      </div>
    `;

    const aiBox = root.querySelector('#twCarAI');
    aiBox.innerHTML = '';
    attachToolAI({
      root: aiBox,
      type: 'career',
      typeLabel: '事业大师',
      getSource: () => `议题：${goalLabels[goal]}，综合准备度${total}分（${verdict}），命盘年度事业参考${baseScore}分。建议：${steps.join(' ')}`,
    });
  };

  root.querySelector('#twCarRun')?.addEventListener('click', run);
  run();
}

export function renderRelationTool(root) {
  const ctx = getCtx();
  root.innerHTML = `
    <div class="tw-shell">
      <div class="tw-head">
        <span class="tw-kicker">SYNASTRY · 八字合盘助手</span>
        <h2 class="tw-title">双人八字合盘</h2>
        <p class="tw-sub">为对方真实排盘，逐柱比对日主、五行互补与夫妻宫互动，给出可落地的相处建议。</p>
      </div>
      ${!ctx ? '<div class="tw-card" style="font-size:.84rem;color:var(--c-text-2)">你尚未生成个人命盘，请先 <button type="button" class="tw-btn" style="padding:4px 10px;margin:0 4px" onclick="TJOpenForm()">填写自己生辰</button> 后再进行双人合盘。</div>' : `
      <div class="tw-card">
        <div class="tw-row">
          <div class="tw-field"><label for="twRelName">对方称呼（可选）</label><input id="twRelName" class="tw-input" placeholder="例如：伴侣 / 合伙人" maxlength="16"></div>
          <div class="tw-field"><label for="twRelDate">对方出生日期</label><input id="twRelDate" class="tw-input" type="date" value="1992-08-18"></div>
          <div class="tw-field"><label for="twRelHour">对方时辰</label><select id="twRelHour" class="tw-select"><option value="">时辰不详（三柱比对）</option>${'子丑寅卯辰巳午未申酉戌亥'.split('').map((z, i) => `<option value="${i}">${z}时</option>`).join('')}</select></div>
        </div>
        <div style="margin-top:10px"><button type="button" class="tw-btn" id="twRelGo">开始真实合盘</button></div>
      </div>
      <div id="twRelOut"></div>
      <div id="twRelAI"></div>
      `}
    </div>
  `;

  if (!ctx) return;
  const run = () => {
    const name = root.querySelector('#twRelName')?.value.trim() || '对方';
    const bd = root.querySelector('#twRelDate')?.value;
    if (!bd) return;
    const [y, m, d] = bd.split('-').map(Number);
    const hourVal = root.querySelector('#twRelHour')?.value;
    const partner = buildPartnerChart({ y, m, d, hourZhi: hourVal === '' ? null : Number(hourVal) });
    const res = calcSynastry({
      myChart: ctx.b,
      myPillars: ctx.b,
      myYongShen: ctx.wx?.ys,
      partner,
    });

    const out = root.querySelector('#twRelOut');
    const score = res?.score ?? 78;
    const highlights = (res?.highlights || res?.notes || res?.dimensions || []).slice(0, 4);
    out.innerHTML = `
      <div class="tw-card">
        <div class="tw-grid-2" style="margin-bottom:10px">
          <div class="tw-stat"><small>合盘契合度</small><b>${score} / 100</b></div>
          <div class="tw-stat"><small>对方日主</small><b>${esc(partner?.b?.D?.g || '—')}${esc(partner?.b?.D?.z || '')}</b></div>
        </div>
        <div style="font-size:.84rem;line-height:1.75;color:var(--c-text-2)">
          <div><b style="color:var(--c-text-hi)">总体评价：</b>${esc(res?.summary || res?.tier || '双方性格各有侧重，重在明确分工与情绪沟通方式。')}</div>
          ${highlights.map((h) => `<div>· ${esc(typeof h === 'string' ? h : (h.title ? `${h.title}：${h.desc || h.text || ''}` : JSON.stringify(h)))}</div>`).join('')}
        </div>
      </div>
    `;

    const aiBox = root.querySelector('#twRelAI');
    aiBox.innerHTML = '';
    attachToolAI({
      root: aiBox,
      type: 'relation',
      typeLabel: '双人八字合盘',
      getSource: () => `本人日主${ctx.dg}${ctx.dw}，${name}（${bd}）日主${partner?.b?.D?.g || ''}${partner?.b?.D?.z || ''}，合盘评分${score}分，结论：${res?.summary || ''}`,
    });
  };

  root.querySelector('#twRelGo')?.addEventListener('click', run);
}

export function renderZodiacTool(root) {
  const ctx = getCtx();
  let mine = ctx?.b?.sx && SX_NAMES.includes(ctx.b.sx) ? ctx.b.sx : '龙';
  let other = '猴';

  const render = () => {
    const liuhe = SX_LIUHE[mine] === other;
    const chong = SX_CHONG[mine] === other;
    const sanhe = SX_SANHE.some((g) => g.includes(mine) && g.includes(other) && mine !== other);
    const same = mine === other;
    const tag = liuhe ? '六合上吉' : sanhe ? '三合默契' : chong ? '六冲张力' : same ? '同频共振' : '平和互补';
    const score = liuhe ? 92 : sanhe ? 88 : chong ? 64 : same ? 80 : 76;
    const desc = liuhe
      ? `${mine}与${other}互为六合，容易形成天然信任与互补，沟通成本低。`
      : sanhe
        ? `${mine}与${other}同属三合局，目标感和步调容易一致，合作与相处都较顺畅。`
        : chong
          ? `${mine}与${other}存在六冲张力，看问题的视角差异较大；互相尊重边界反而能补齐彼此盲区。`
          : `${mine}与${other}关系平和，没有明显冲克，相处质量主要取决于日常沟通与习惯磨合。`;

    root.innerHTML = `
      <div class="tw-shell">
        <div class="tw-head">
          <span class="tw-kicker">CHINESE ZODIAC · 生肖助手</span>
          <h2 class="tw-title">十二生肖合冲速查</h2>
          <p class="tw-sub">查看三合、六合与六冲关系，理解彼此节奏差异与沟通重点。</p>
        </div>
        <div class="tw-card">
          <div class="tw-row">
            <div class="tw-field"><label for="twZodA">我的生肖</label><select id="twZodA" class="tw-select">${SX_NAMES.map((s) => `<option value="${s}"${s === mine ? ' selected' : ''}>属${s}</option>`).join('')}</select></div>
            <div class="tw-field"><label for="twZodB">对方生肖</label><select id="twZodB" class="tw-select">${SX_NAMES.map((s) => `<option value="${s}"${s === other ? ' selected' : ''}>属${s}</option>`).join('')}</select></div>
          </div>
          <div class="tw-grid-2" style="margin-top:12px">
            <div class="tw-stat"><small>合冲关系</small><b>${esc(tag)}</b></div>
            <div class="tw-stat"><small>参考契合分</small><b>${score} 分</b></div>
          </div>
          <p style="margin:10px 0 0;font-size:.85rem;line-height:1.75;color:var(--c-text-2)">${esc(desc)}</p>
        </div>
        <div id="twZodAI"></div>
      </div>
    `;

    root.querySelector('#twZodA')?.addEventListener('change', (e) => { mine = e.target.value; render(); });
    root.querySelector('#twZodB')?.addEventListener('change', (e) => { other = e.target.value; render(); });

    attachToolAI({
      root: root.querySelector('#twZodAI'),
      type: 'zodiac',
      typeLabel: '生肖助手',
      getSource: () => `属${mine} × 属${other}：${tag}（${score}分）。${desc}`,
    });
  };

  render();
}

export function renderAnswerBookTool(root) {
  let currentAnswer = '';
  let currentQ = '';

  const reveal = () => {
    currentQ = root.querySelector('#twAnsQ')?.value.trim() || '心中的问题';
    currentAnswer = ANSWER_BOOK_LINES[Math.floor(Math.random() * ANSWER_BOOK_LINES.length)];
    const out = root.querySelector('#twAnsOut');
    if (out) {
      out.innerHTML = `
        <div class="tw-card" style="text-align:center;padding:26px 18px">
          <div style="font-size:.76rem;letter-spacing:.22em;color:var(--c-accent);margin-bottom:10px">THE BOOK OF ANSWERS</div>
          <div style="font-family:var(--serif);font-size:1.25rem;line-height:1.65;color:var(--c-text-hi);font-weight:700">「${esc(currentAnswer)}」</div>
        </div>
      `;
    }
    const aiBox = root.querySelector('#twAnsAI');
    if (aiBox) {
      aiBox.innerHTML = '';
      attachToolAI({
        root: aiBox,
        type: 'answerbook',
        typeLabel: '答案之书',
        getSource: () => `心中所问：${currentQ}；翻开的答案：「${currentAnswer}」。`,
      });
    }
  };

  root.innerHTML = `
    <div class="tw-shell">
      <div class="tw-head">
        <span class="tw-kicker">BOOK OF ANSWERS</span>
        <h2 class="tw-title">答案之书</h2>
        <p class="tw-sub">静下心默念一个正在犹豫的问题，然后翻开属于此刻的一页启发。</p>
      </div>
      <div class="tw-card">
        <div class="tw-field" style="margin-bottom:10px">
          <label for="twAnsQ">写下或默念你的问题（可选）</label>
          <input id="twAnsQ" class="tw-input" maxlength="80" placeholder="例如：这件事我应该再争取一次吗？">
        </div>
        <button type="button" class="tw-btn" id="twAnsBtn">翻开答案之书</button>
      </div>
      <div id="twAnsOut"></div>
      <div id="twAnsAI"></div>
    </div>
  `;

  root.querySelector('#twAnsBtn')?.addEventListener('click', reveal);
}

export function renderOracleTool(root) {
  let templeKey = 'guanyin';

  const drawLot = () => {
    const t = ORACLE_TEMPLES[templeKey] || ORACLE_TEMPLES.guanyin;
    const lot = t.lots[Math.floor(Math.random() * t.lots.length)];
    const out = root.querySelector('#twOraOut');
    if (out) {
      out.innerHTML = `
        <div class="tw-card">
          <div style="display:flex;justify-content:space-between;align-items:center;margin-bottom:8px">
            <b>${esc(t.name)} · ${esc(lot.num)}</b>
            <span class="tw-pill">${esc(lot.level)}</span>
          </div>
          <div style="font-family:var(--serif);font-size:1.04rem;line-height:1.85;color:var(--c-text-hi);padding:10px 12px;border-radius:10px;background:var(--c-surface-3);margin-bottom:10px">${esc(lot.poem)}</div>
          <div style="font-size:.84rem;line-height:1.75;color:var(--c-text-2)"><b>签意解说：</b>${esc(lot.meaning)}</div>
        </div>
      `;
    }
    const aiBox = root.querySelector('#twOraAI');
    if (aiBox) {
      aiBox.innerHTML = '';
      attachToolAI({
        root: aiBox,
        type: 'oracle',
        typeLabel: '摇签问卜',
        getSource: () => `${t.name} ${lot.num}（${lot.level}），签诗：${lot.poem} 签意：${lot.meaning}`,
      });
    }
  };

  root.innerHTML = `
    <div class="tw-shell">
      <div class="tw-head">
        <span class="tw-kicker">TEMPLE ORACLE · 摇签问卜</span>
        <h2 class="tw-title">传统灵签抽签</h2>
        <p class="tw-sub">选择签筒并静心摇签，签文仅用于文化体验与理清思路。</p>
      </div>
      <div class="tw-card">
        <div class="tw-row">
          <div class="tw-field">
            <label for="twOraTemple">选择签筒</label>
            <select id="twOraTemple" class="tw-select">
              <option value="guanyin">观音灵签（综合/姻缘/心愿）</option>
              <option value="guandi">关帝灵签（事业/决策/风控）</option>
              <option value="caishen">财神灵签（财运/经营/守成）</option>
            </select>
          </div>
          <div class="tw-field" style="justify-content:flex-end">
            <button type="button" class="tw-btn" id="twOraDraw">摇签抽一支</button>
          </div>
        </div>
      </div>
      <div id="twOraOut"></div>
      <div id="twOraAI"></div>
    </div>
  `;

  root.querySelector('#twOraTemple')?.addEventListener('change', (e) => { templeKey = e.target.value; });
  root.querySelector('#twOraDraw')?.addEventListener('click', drawLot);
  drawLot();
}

export function renderNameTool(root) {
  const ctx = getCtx();
  const defaultWx = ctx?.wx?.ys && NAME_CHARS[ctx.wx.ys] ? ctx.wx.ys : '水';

  root.innerHTML = `
    <div class="tw-shell">
      <div class="tw-head">
        <span class="tw-kicker">NAMING STUDIO · 起名助手</span>
        <h2 class="tw-title">五行意境起名灵感</h2>
        <p class="tw-sub">输入姓氏与偏好的五行意境，生成音律和谐的名字组合灵感。</p>
      </div>
      <div class="tw-card">
        <div class="tw-row">
          <div class="tw-field"><label for="twNameSur">姓氏</label><input id="twNameSur" class="tw-input" value="林" maxlength="2" placeholder="输入姓氏"></div>
          <div class="tw-field"><label for="twNameWx">首选五行</label><select id="twNameWx" class="tw-select">${Object.keys(NAME_CHARS).map((w) => `<option value="${w}"${w === defaultWx ? ' selected' : ''}>补${w}</option>`).join('')}</select></div>
          <div class="tw-field" style="justify-content:flex-end"><button type="button" class="tw-btn" id="twNameGen">生成名字灵感</button></div>
        </div>
      </div>
      <div id="twNameOut"></div>
      <div id="twNameAI"></div>
    </div>
  `;

  const generate = () => {
    const sur = root.querySelector('#twNameSur')?.value.trim() || '林';
    const wx = root.querySelector('#twNameWx')?.value || '水';
    const poolA = NAME_CHARS[wx] || NAME_CHARS.水;
    const secondWx = { 木: '火', 火: '土', 土: '金', 金: '水', 水: '木' }[wx] || '木';
    const poolB = NAME_CHARS[secondWx];
    const picks = [];
    for (let i = 0; i < 6; i++) {
      const a = poolA[(i * 2 + Math.floor(Math.random() * 3)) % poolA.length];
      const b = poolB[(i * 3 + Math.floor(Math.random() * 3)) % poolB.length];
      picks.push(`${sur}${a}${b}`);
    }
    const out = root.querySelector('#twNameOut');
    out.innerHTML = `
      <div class="tw-card">
        <div style="font-weight:700;margin-bottom:8px">名字灵感（${wx}生${secondWx}）</div>
        <div class="tw-grid-3">
          ${picks.map((n) => `<div class="tw-stat"><b style="font-family:var(--serif);font-size:1.1rem">${esc(n)}</b><small>${wx} · ${secondWx}</small></div>`).join('')}
        </div>
      </div>
    `;
    const aiBox = root.querySelector('#twNameAI');
    aiBox.innerHTML = '';
    attachToolAI({
      root: aiBox,
      type: 'name',
      typeLabel: '起名助手',
      getSource: () => `姓氏：${sur}，五行偏好：${wx}生${secondWx}，候选名字：${picks.join('、')}。`,
    });
  };

  root.querySelector('#twNameGen')?.addEventListener('click', generate);
  generate();
}

export function renderLotteryTool(root) {
  let game = 'ssq';

  const draw = () => {
    const rows = drawLotteryRows(game, 3);
    const out = root.querySelector('#twLotOut');
    if (out) {
      out.innerHTML = `
        <div class="tw-card">
          <div style="font-weight:700;margin-bottom:10px">${game === 'ssq' ? '双色球' : '大乐透'} 随机参考（3 组）</div>
          ${rows.map((r, idx) => `
            <div style="display:flex;flex-wrap:wrap;align-items:center;gap:6px;padding:8px 0;border-bottom:1px solid var(--c-border)">
              <span style="font-size:.76rem;color:var(--c-text-3);width:24px">#${idx + 1}</span>
              ${(r.front || r.reds || []).map((n) => `<span style="width:28px;height:28px;border-radius:50%;display:inline-grid;place-items:center;background:#d4654a;color:#fff;font-size:.78rem;font-weight:700">${String(n).padStart(2, '0')}</span>`).join('')}
              ${(r.back || r.blues || []).map((n) => `<span style="width:28px;height:28px;border-radius:50%;display:inline-grid;place-items:center;background:#3d6cb9;color:#fff;font-size:.78rem;font-weight:700">${String(n).padStart(2, '0')}</span>`).join('')}
            </div>
          `).join('')}
          <p style="margin:10px 0 0;font-size:.76rem;color:var(--c-text-3)">提示：号码完全由本地随机生成，仅供娱乐体验，请理性控制娱乐预算。</p>
        </div>
      `;
    }
  };

  root.innerHTML = `
    <div class="tw-shell">
      <div class="tw-head">
        <span class="tw-kicker">LUCKY NUMBERS · 趣味选号</span>
        <h2 class="tw-title">双色球 / 大乐透</h2>
        <p class="tw-sub">随机生成娱乐号码组合，仅供休闲体验，切勿沉迷。</p>
      </div>
      <div class="tw-card">
        <div class="tw-row">
          <div class="tw-field">
            <label for="twLotGame">玩法类型</label>
            <select id="twLotGame" class="tw-select">
              <option value="ssq">双色球（6 红 + 1 蓝）</option>
              <option value="dlt">大乐透（5 前 + 2 后）</option>
            </select>
          </div>
          <div class="tw-field" style="justify-content:flex-end">
            <button type="button" class="tw-btn" id="twLotBtn">换一批号码</button>
          </div>
        </div>
      </div>
      <div id="twLotOut"></div>
    </div>
  `;

  root.querySelector('#twLotGame')?.addEventListener('change', (e) => { game = e.target.value; draw(); });
  root.querySelector('#twLotBtn')?.addEventListener('click', draw);
  draw();
}

export function renderStyleTool(root) {
  const ctx = getCtx();
  const ys = ctx?.wx?.ys || '水';
  const colorMap = {
    木: { colors: ['松石绿', '青竹色', '浅卡其'], style: '自然松弛、棉麻质感与植物元素' },
    火: { colors: ['暖陶红', '日落橘', '柔雾紫'], style: '利落廓形、暖调点缀与明亮配饰' },
    土: { colors: ['燕麦米', '焦糖棕', '大地灰'], style: '极简质感、结构挺括、低饱和高级感' },
    金: { colors: ['月光白', '银灰', '香槟金'], style: '干净利落、金属细饰、清爽极简线条' },
    水: { colors: ['海盐蓝', '墨蓝', '曜石黑'], style: '流动垂坠感、层次叠穿与冷调优雅' },
  };
  const info = colorMap[ys] || colorMap.水;
  root.innerHTML = `
    <div class="tw-shell">
      <div class="tw-head">
        <span class="tw-kicker">DAILY STYLE · 五行穿搭参考</span>
        <h2 class="tw-title">今日穿搭与幸运色</h2>
        <p class="tw-sub">结合喜用五行「${esc(ys)}」提供今日配色与质感搭配灵感。</p>
      </div>
      <div class="tw-card">
        <div class="tw-grid-3" style="margin-bottom:10px">
          ${info.colors.map((c) => `<div class="tw-stat"><small>推荐色</small><b>${esc(c)}</b></div>`).join('')}
        </div>
        <p style="font-size:.85rem;line-height:1.75;color:var(--c-text-2);margin:0"><b>质感建议：</b>${esc(info.style)}。</p>
      </div>
      <div id="twStyleAI"></div>
    </div>
  `;
  attachToolAI({
    root: root.querySelector('#twStyleAI'),
    type: 'style',
    typeLabel: '穿搭参考',
    getSource: () => `喜用五行：${ys}，推荐色：${info.colors.join('、')}，风格建议：${info.style}。`,
  });
}

// Keep ZODIAC_LIST referenced cleanly for compatibility
void ZODIAC_LIST;

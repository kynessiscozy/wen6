/**
 * Pure data synthesis for the redesigned Editorial Destiny Dossier (#s-report).
 * Zero DOM dependencies — computes personalized headlines, emotional hooks,
 * Four Pillars / Western coordinates, year-momentum spotlights, and reading chapters
 * strictly from the real calculated Eastern & Western engines.
 */

import { GW, ZW } from '../engines/shared.js';

const STEM_IMAGERY = Object.freeze({
  甲: { title: '参天乔木', quality: '生发与立纲', persona: '目标清晰、自带主见，习惯自己搭起结构再往前走' },
  乙: { title: '柔韧藤萝', quality: '借势与通变', persona: '细腻敏锐、善于周旋，擅长在复杂处境里找到柔性出口' },
  丙: { title: '盛阳烈焰', quality: '赤诚与照耀', persona: '思维发散、自带热度，做事凭一股直观的信念与感染力' },
  丁: { title: '静夜烛火', quality: '专注与洞幽', persona: '内敛深沉、喜欢追根究底，表面克制但心里分寸极清' },
  戊: { title: '厚重城垣', quality: '沉稳与承托', persona: '务实可靠、重长期秩序，不爱冒进却最能扛住大局' },
  己: { title: '沃野良田', quality: '包容与调和', persona: '细致周全、善解人意，常在无声处把分散的局拢在一起' },
  庚: { title: '淬火寒锋', quality: '果决与破局', persona: '逻辑干脆、黑白分明，遇到关键节点敢于快刀斩乱麻' },
  辛: { title: '琢玉清辉', quality: '克制与精微', persona: '审美挑剔、追求质感，慢热而有原则，宁缺毋滥' },
  壬: { title: '奔涌江海', quality: '宏阔与流动', persona: '视野开阔、顺势而行，不喜被单一框架长久束缚' },
  癸: { title: '润物清露', quality: '直觉与澄明', persona: '洞察细腻、共情极深，往往比旁人更早察觉潜流变化' },
});

const ELEM_CLASS = Object.freeze({
  木: 'wx-mu',
  火: 'wx-huo',
  土: 'wx-tu',
  金: 'wx-jin',
  水: 'wx-shui',
});

const SIGN_POETIC = Object.freeze({
  白羊座: '破局之锐',
  金牛座: '守成之定',
  双子座: '流转之智',
  巨蟹座: '藏锋之柔',
  狮子座: '昭明之气',
  处女座: '精微之度',
  天秤座: '权衡之雅',
  天蝎座: '深潜之志',
  射手座: '远行之阔',
  摩羯座: '登高之韧',
  水瓶座: '独立之观',
  双鱼座: '通感之境',
});

const DIM_LABELS = Object.freeze([
  { key: 'cs', id: 'career', label: '事业', hintHigh: '今年位置与话语权具备上行窗口，适合主动争取关键项目', hintLow: '事业节奏宜稳扎稳打，先把既有成果做实' },
  { key: 'ws', id: 'wealth', label: '财运', hintHigh: '资源变现与主副业回流更顺畅，适合建立清晰账目', hintLow: '财务以守为上，减少情绪化投入与高杠杆决策' },
  { key: 'ls', id: 'love', label: '情感', hintHigh: '人际与亲密互动升温，真诚表达比试探更有回响', hintLow: '关系里先顾好情绪边界，少在疲惫时做重要决定' },
  { key: 'hs', id: 'health', label: '身心', hintHigh: '精力与恢复节奏较稳，保持规律作息即可稳步续航', hintLow: '体能与睡眠容易被思虑透支，留出固定放空时间' },
]);

function trimSentence(text, maxLen = 64) {
  const s = String(text || '').replace(/\s+/g, ' ').trim();
  if (!s) return '';
  if (s.length <= maxLen) return s;
  const cut = s.slice(0, maxLen);
  const punc = Math.max(cut.lastIndexOf('。'), cut.lastIndexOf('；'), cut.lastIndexOf('，'));
  return (punc > maxLen * 0.55 ? cut.slice(0, punc) : cut) + '…';
}

export function buildReportDossier({ ctx, westernProfile, westernData, theme, route } = {}) {
  const dg = ctx?.dg || '';
  const dw = ctx?.dw || (dg ? GW[dg] : '') || '';
  const stBool = typeof ctx?.wx?.st === 'boolean' ? ctx.wx.st : null;
  const stLabel = stBool === null ? '' : (stBool ? '身旺' : '身弱');
  const ys = ctx?.wx?.ys || '';
  const xs = ctx?.wx?.xs || '';
  const pattern = Array.isArray(ctx?.pa) && ctx.pa.length ? ctx.pa[0] : '';
  const cDy = ctx?.cDy ? `${ctx.cDy.g || ''}${ctx.cDy.z || ''}` : '';
  const cLn = ctx?.cLn ? `${ctx.cLn.g || ''}${ctx.cLn.z || ''}` : '';
  const cLnSS = ctx?.cLnSS || ctx?.lnSS || '';

  const chart = westernProfile?.chart || null;
  const numerology = westernProfile?.numerology || null;
  const sun = chart?.sun || westernData?.astro?.sun || null;
  const moon = chart?.moon || westernData?.astro?.moon || null;
  const asc = chart?.asc || westernData?.astro?.asc || null;
  const sunName = sun?.name || westernData?.horo?.sunName || '';
  const moonName = moon?.name || '';
  const ascName = asc?.name || '';
  const lifePath = numerology?.lifePath || westernData?.num?.lifePath || null;

  const stemInfo = STEM_IMAGERY[dg] || {
    title: '命局本底',
    quality: '平衡与节奏',
    persona: '东西两套坐标已经排定，正等待你按自己的节奏展开',
  };

  // 1. Personalized Editorial Headline & Emotional Hook
  const signPhrase = SIGN_POETIC[sunName] || '';
  const headline = (dg && signPhrase)
    ? `外具${sunName.replace('座', '')}${signPhrase}，内蕴${dg}${dw}${stemInfo.quality}`
    : (dg ? `${dg}${dw}${stemInfo.title}，${stLabel ? `${stLabel}见` : '自有'}${stemInfo.quality}` : (route?.reportLead || theme?.reportLead || '先把底牌看清，再决定下一步往哪走。'));

  const hookParts = [];
  if (dg && dw) {
    if (stBool === false) {
      hookParts.push(`你命局日主为${dg}${dw}偏弱，${ys ? `喜${ys}${xs ? `、${xs}` : ''}滋养` : '重在蓄力借势'}`);
    } else if (stBool === true) {
      hookParts.push(`你命局日主为${dg}${dw}身旺，${ys ? `以${ys}${xs ? `、${xs}` : ''}疏导成器` : '能量充沛宜主动破局'}`);
    } else {
      hookParts.push(`你命局日主为${dg}${dw}`);
    }
  }
  if (cLn) {
    hookParts.push(`今年行至${cLn}流年${cLnSS ? `（${cLnSS}主事）` : ''}`);
  }
  if (moonName) {
    hookParts.push(`配合月亮${moonName}的内在感受力，${stBool === false ? '更适合顺势借力、留出呼吸空间，而非独自硬扛' : '正宜收束杂念，把心力押在最值得的一件事上'}`);
  }
  const hook = hookParts.length
    ? `${hookParts.join('；')}。`
    : (route?.reportLead || '同源算法已完成东西双盘排定，以下是此刻最值得先看的三处落点。');

  // 2. Eyebrow identity line
  const eyebrowParts = [];
  if (ctx?.input?.name) eyebrowParts.push(ctx.input.name);
  if (dg && dw) eyebrowParts.push(`${dg}${dw}${stLabel ? ` · ${stLabel}` : ''}`);
  if (sunName) eyebrowParts.push(sunName);
  if (cLn) eyebrowParts.push(`${cLn}年`);
  const eyebrow = eyebrowParts.join(' · ') || '个人命盘档案';

  // 3. Architectural Coordinates (Eastern Four Pillars + Western Trio)
  const b = ctx?.b;
  const pillars = b
    ? [
        { label: '年柱', g: b.Y?.g || '—', z: b.Y?.z || '' },
        { label: '月柱', g: b.M?.g || '—', z: b.M?.z || '' },
        { label: '日柱', g: b.D?.g || '—', z: b.D?.z || '' },
        { label: '时柱', g: b.H?.g || '—', z: b.H?.z || '' },
      ].map((p) => ({
        ...p,
        gClass: ELEM_CLASS[GW[p.g]] || '',
        zClass: ELEM_CLASS[ZW[p.z]] || '',
      }))
    : [];

  const easternMeta = [
    ys ? `喜用 ${ys}${xs ? ` · ${xs}` : ''}` : '',
    pattern || '',
    cDy ? `${cDy}大运` : '',
  ].filter(Boolean).join(' ｜ ');

  const westernCoords = [
    { label: '太阳', value: sunName || '待定' },
    { label: '月亮', value: moonName || '待定' },
    { label: '上升', value: ascName || '待定' },
    { label: '生命灵数', value: lifePath ? `${lifePath} 号` : '已算' },
  ];

  // 4. Year Momentum 4-Dimension Scores
  const dims = DIM_LABELS.map((d) => ({
    ...d,
    score: Number.isFinite(ctx?.[d.key]) ? Math.round(ctx[d.key]) : 70,
  }));
  const sortedDims = [...dims].sort((a, b2) => b2.score - a.score);
  const peakDim = sortedDims[0];
  const watchDim = sortedDims[sortedDims.length - 1];

  // 5. Three High-Signal Editorial Insights
  const insightCoreBody = [
    `${stemInfo.persona}。`,
    pattern ? `原局透出「${pattern}」，` : '',
    sun?.tag ? `西方太阳${sunName}对应「${sun.tag}」` : (sunName ? `西方太阳落在${sunName}` : ''),
    moonName ? `，月亮${moonName}则决定了你在私密关系与独处时最真实的安放方式。` : '。',
  ].join('');

  const insightYearBody = cLn
    ? `当前走在${cDy ? `${cDy}大运 · ` : ''}${cLn}流年${cLnSS ? `（${cLnSS}）` : ''}。四维势能中「${peakDim.label} ${peakDim.score}」最为突出：${peakDim.hintHigh}；「${watchDim.label} ${watchDim.score}」相对需留心：${watchDim.hintLow}。`
    : `今年「${peakDim.label} ${peakDim.score}」为主要发力点，${peakDim.hintHigh}。`;

  const domElemText = chart?.dominantElem
    ? `星盘主导元素为${chart.dominantElem.name}（${chart.dominantElem.pct}%）`
    : '';
  const numText = numerology?.archetype
    ? `生命灵数 ${numerology.lifePath} 号「${numerology.archetype.name}」，今年步入个人流年数 ${numerology.personalYear}（${numerology.personalYearGuide?.theme || '节奏转换'}）。`
    : (lifePath ? `生命灵数为 ${lifePath} 号，与你的星盘坐标彼此呼应。` : '');
  const sunExcerpt = sun?.summary ? trimSentence(sun.summary, 52) : '';
  const insightAstroBody = [domElemText ? `${domElemText}。` : '', sunExcerpt, numText].filter(Boolean).join(' ') || '太阳、月亮、上升与生命灵数已完成排定，可在 3D 星相剧场中旋转检视每一颗星体的落座与相位。';

  const insights = [
    {
      index: '01',
      kicker: '本命底色 · 性格与原局',
      title: dg ? `${dg}${dw}${stemInfo.title}${pattern ? ` · ${pattern}` : ''}` : '先天格局与底色',
      body: insightCoreBody,
      cta: '深读性格与四柱原局',
      action: { type: 'jump', sec: 's-ming', card: 'persona' },
    },
    {
      index: '02',
      kicker: cLn ? `流年气象 · ${cLn}年走势` : '当年流年气象',
      title: `${peakDim.label}领跑（${peakDim.score}分），${watchDim.label}宜留余地`,
      body: insightYearBody,
      scores: dims.map((d) => ({
        id: d.id,
        label: d.label,
        score: d.score,
        isPeak: d.id === peakDim.id,
      })),
      cta: '展开流年与十二流月',
      action: { type: 'jump', sec: 's-yun', card: 'trend' },
    },
    {
      index: '03',
      kicker: '东西共振 · 星盘与灵数',
      title: sunName && numerology?.archetype
        ? `${sunName} × 灵数 ${numerology.lifePath} · ${numerology.personalYearGuide?.theme || numerology.archetype.name}`
        : (sunName ? `${sunName}星盘坐标与生命灵数` : '3D 星盘与生命灵数'),
      body: insightAstroBody,
      cta: '进入 3D 星相剧场',
      action: { type: 'astro', tab: 'astro' },
    },
  ];

  // 6. Curated Reading Chapters
  const chapters = (route?.steps || []).map((step, i) => ({
    num: String(i + 1).padStart(2, '0'),
    label: step.label,
    hint: step.hint,
    idx: i,
  }));

  return {
    eyebrow,
    headline,
    hook,
    pillars,
    easternMeta,
    westernCoords,
    insights,
    chapters,
    peakDim,
    watchDim,
  };
}

// ============ Bagholder Simulator 引擎 ============

// ---- 种子随机 ----
function xmur3(str) {
  let h = 1779033703 ^ str.length;
  for (let i = 0; i < str.length; i++) {
    h = Math.imul(h ^ str.charCodeAt(i), 3432918353);
    h = (h << 13) | (h >>> 19);
  }
  return function () {
    h = Math.imul(h ^ (h >>> 16), 2246822507);
    h = Math.imul(h ^ (h >>> 13), 3266489909);
    return (h ^= h >>> 16) >>> 0;
  };
}
function mulberry32(a) {
  return function () {
    a |= 0; a = (a + 0x6D2B79F5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}
function makeRng(seedStr) { return mulberry32(xmur3(seedStr)()); }

// ---- 工具 ----
const $ = sel => document.querySelector(sel);
const fmt$ = n => {
  const sign = n < 0 ? '-' : '';
  n = Math.abs(n);
  if (n >= 1e6) return sign + '$' + (n / 1e6).toFixed(2) + 'M';
  if (n >= 1e4) return sign + '$' + (n / 1e3).toFixed(1) + 'k';
  return sign + '$' + n.toFixed(0);
};
const sleep = ms => new Promise(r => setTimeout(r, ms));
const todayReal = new Date();
const END_Y = todayReal.getFullYear();
const END_M = todayReal.getMonth() + 1;
const LAUNCH_EPOCH = new Date('2026-06-13');
const DAILY_NO = Math.max(1, Math.floor((todayReal - LAUNCH_EPOCH) / 86400000) + 1);
const dkey = (y, m) => `${y}-${String(m).padStart(2, '0')}`;

// ---- 游戏状态 ----
let S = null;
let choiceResolver = null;

function newState(mode) {
  const seedStr = mode === 'daily'
    ? 'bagholder-daily-' + todayReal.toISOString().slice(0, 10)
    : 'free-' + Math.random().toString(36).slice(2);
  const rng = makeRng(seedStr);
  const entry = ENTRY_POINTS[Math.floor(rng() * ENTRY_POINTS.length)];
  const [ey, em] = entry.split('-').map(Number);
  return {
    mode, seedStr, rng,
    y: ey, m: em, entryYear: ey, entryKey: entry,
    monthIdx: 0,
    cash: 5000, salary: 4000, expenses: 3000,
    mood: 100, layoffMonths: 0,
    positions: [], // {name, profile, value, basis, path[], born, minRatio, allin}
    talents: [], fired: {}, flags: {},
    stats: { buys: 0, sells: 0, allIns: 0, onlyIndex: true, peak: 5000 },
    curve: [], notable: [],
    dead: false, won: false, deathCause: null,
    lastEventMonth: -99, auntUsed: -99,
    netWorth() {
      return this.cash + this.positions.reduce((a, p) => a + p.value, 0);
    },
    has(id) { return this.talents.includes(id); },
  };
}

// ---- 屏幕切换 ----
function show(id) {
  document.querySelectorAll('section.screen').forEach(s => s.classList.remove('active'));
  $('#' + id).classList.add('active');
}

// ---- 标题页 ----
function initTitle() {
  $('#daily-no').textContent = '#' + DAILY_NO;
  $('#btn-daily').onclick = () => beginRun('daily');
  $('#btn-free').onclick = () => beginRun('free');
}

// ---- 天赋选择 ----
function beginRun(mode) {
  S = newState(mode);
  const pool = [...TALENTS];
  const offered = [];
  for (let i = 0; i < 6; i++) {
    offered.push(pool.splice(Math.floor(S.rng() * pool.length), 1)[0]);
  }
  const grid = $('#talent-grid');
  grid.innerHTML = '';
  const picked = new Set();
  offered.forEach(t => {
    const card = document.createElement('div');
    card.className = 'talent-card';
    card.innerHTML = `<div class="t-emoji">${t.emoji}</div><div class="t-name">${t.name}</div><div class="t-desc">${t.desc}</div>`;
    card.onclick = () => {
      if (picked.has(t.id)) { picked.delete(t.id); card.classList.remove('picked'); }
      else if (picked.size < 3) { picked.add(t.id); card.classList.add('picked'); }
      $('#btn-start').disabled = picked.size !== 3;
      $('#btn-start').textContent = picked.size === 3 ? '开始你的韭菜人生 →' : `选择天赋 (${picked.size}/3)`;
    };
    grid.appendChild(card);
  });
  $('#btn-start').disabled = true;
  $('#btn-start').textContent = '选择天赋 (0/3)';
  $('#btn-start').onclick = () => {
    S.talents = [...picked];
    applyTalents();
    show('scr-run');
    $('#log').innerHTML = '';
    $('#event-card').classList.add('hidden');
    runLoop();
  };
  show('scr-talents');
  $('#talent-mode').textContent = mode === 'daily' ? `每日挑战 ${'#' + DAILY_NO}` : '自由模式';
}

function applyTalents() {
  if (S.has('home')) S.expenses = Math.round(S.expenses * 0.2);
  if (S.has('coder')) S.salary *= 3;
}

// ---- 日志 ----
function log(text, cls = '') {
  const div = document.createElement('div');
  div.className = 'log-line ' + cls;
  div.textContent = text;
  $('#log').appendChild(div);
  $('#log').scrollTop = $('#log').scrollHeight;
}

function renderHud() {
  $('#hud-date').textContent = `${S.y}.${String(S.m).padStart(2, '0')}`;
  $('#hud-cash').textContent = fmt$(S.cash);
  const posVal = S.positions.reduce((a, p) => a + p.value, 0);
  $('#hud-pos').textContent = fmt$(posVal);
  const nw = S.netWorth();
  $('#hud-net').textContent = fmt$(nw);
  const moodEmoji = S.mood > 70 ? '😎' : S.mood > 40 ? '😐' : S.mood > 15 ? '😰' : '💀';
  $('#hud-mood').textContent = `${moodEmoji} ${Math.round(S.mood)}`;
}

// ---- 主循环 ----
async function runLoop() {
  log(`📅 ${S.y}年${S.m}月，你带着 $5,000 和一个梦想入场了。`, 'l-event');
  log(`💼 月薪 ${fmt$(S.salary)}，月开销 ${fmt$(S.expenses)}。天赋：${S.talents.map(id => TALENTS.find(t => t.id === id).emoji).join(' ')}`, 'l-dim');
  renderHud();
  await sleep(600);

  while (!S.dead && !S.won) {
    advanceMonth();
    renderHud();
    if (S.dead) break;
    if (S.y > END_Y || (S.y === END_Y && S.m >= END_M)) { S.won = true; break; }

    const ev = findEvent();
    if (ev) {
      S.fired[ev.id] = true;
      S.lastEventMonth = S.monthIdx;
      await presentEvent(ev);
      renderHud();
      if (S.dead) break;
      await sleep(350);
    } else if (S.m % 3 === 0) {
      const nw = S.netWorth();
      const prev = S.curve.length > 3 ? S.curve[S.curve.length - 4] : 5000;
      const pct = prev > 0 ? ((nw - prev) / prev * 100) : 0;
      log(`${S.y}.${String(S.m).padStart(2, '0')} ▸ 净资产 ${fmt$(nw)} (${pct >= 0 ? '+' : ''}${pct.toFixed(1)}%)`, pct >= 0 ? 'l-up' : 'l-down');
      await sleep(55);
    }
  }
  endRun();
}

function advanceMonth() {
  S.m++; if (S.m > 12) { S.m = 1; S.y++; }
  S.monthIdx++;
  const key = dkey(S.y, S.m);

  // 工资与开销
  const salary = S.layoffMonths > 0 ? 0 : S.salary;
  if (S.layoffMonths > 0) S.layoffMonths--;
  S.cash += salary - S.expenses;

  // 大盘月度收益
  const annual = MARKET_ANNUAL[S.y] ?? 6;
  let mkt = SHOCKS[key] !== undefined
    ? SHOCKS[key]
    : (Math.pow(1 + annual / 100, 1 / 12) - 1) * 100 + (S.rng() * 3 - 1.5);

  // 持仓更新
  const prevNW = S.curve.length ? S.curve[S.curve.length - 1] : S.netWorth();
  for (const p of [...S.positions]) {
    let ret;
    if (p.path.length > 0) {
      ret = p.path.shift();
    } else {
      const pf = PROFILES[p.profile];
      ret = pf.beta * mkt + (S.rng() * 2 - 1) * pf.vol + pf.drift;
    }
    if (S.has('ape') && p.profile === 'meme' && ret > 0) ret *= 1.7;
    p.value *= (1 + ret / 100);
    const ratio = p.value / p.basis;
    if (ratio < p.minRatio) p.minRatio = ratio;

    // 归零
    if (p.value < Math.max(5, p.basis * 0.02)) {
      S.positions.splice(S.positions.indexOf(p), 1);
      hitMood(-25);
      log(`💀 ${p.name} 归零了。${fmt$(p.basis)} 灰飞烟灭。`, 'l-down');
      S.notable.push(`💀 ${p.name} 归零 (-${fmt$(p.basis)})`);
      if (p.name === 'LUNA' && p.allin) S.flags.lunaWiped = true;
      continue;
    }
    // 纸手自动割肉
    if (S.has('paper') && ratio < 0.8) {
      doSell(p, true);
    }
  }

  // 现金流断裂：被迫割肉
  while (S.cash < 0 && S.positions.length > 0) {
    const p = S.positions[0];
    doSell(p, false, true);
  }

  // 心态：月度盈亏
  const nw = S.netWorth();
  if (prevNW > 0) {
    const chg = (nw - prevNW) / prevNW;
    if (chg < -0.15) hitMood(-10);
    else if (chg < -0.05) hitMood(-4);
    else if (chg > 0.10) hitMood(4);
  }
  if (nw > S.stats.peak) S.stats.peak = nw;
  S.curve.push(Math.max(0, nw));

  // 死亡判定
  if (S.mood <= 0) { S.dead = true; S.deathCause = 'mood'; return; }
  if (nw < S.expenses) { S.dead = true; S.deathCause = 'bankrupt'; return; }
}

function hitMood(d) {
  if (d < 0) {
    if (S.has('zen')) return;
    S.mood += d;
    if (S.has('buffett') && S.mood < 40) S.mood = 40;
  } else {
    S.mood = Math.min(100, S.mood + d);
  }
}

// ---- 事件查找 ----
function findEvent() {
  const key = dkey(S.y, S.m);
  for (const ev of EVENTS) {
    if (ev.date !== key || S.fired[ev.id]) continue;
    if (!checkReq(ev)) continue;
    return ev;
  }
  // 常青事件
  if (S.monthIdx - S.lastEventMonth >= 4 && S.rng() < 0.16) {
    const pool = EVERGREEN.filter(ev => checkReq(ev) && !(ev.minCash && S.cash < ev.minCash) && !(ev.once && S.fired[ev.id]));
    if (pool.length) {
      const ev = pool[Math.floor(S.rng() * pool.length)];
      // 常青事件可重复触发，复制一个唯一id避免被 fired 拦截
      return { ...ev, id: ev.id + '@' + S.monthIdx };
    }
  }
  return null;
}

function checkReq(ev) {
  if (ev.requires && !S.positions.find(p => p.name === ev.requires)) return false;
  if (ev.requiresNot && S.positions.find(p => p.name === ev.requiresNot)) return false;
  if (ev.requiresFlag && !S.flags[ev.requiresFlag]) return false;
  if (ev.requiresAny && S.positions.length === 0) return false;
  return true;
}

// ---- 事件呈现 ----
function presentEvent(ev) {
  return new Promise(resolve => {
    choiceResolver = resolve;
    const card = $('#event-card');
    $('#ev-emoji').textContent = ev.emoji;
    $('#ev-title').textContent = ev.title;
    $('#ev-text').textContent = ev.text;

    // 内幕姨妈提示
    let hint = '';
    if (S.has('aunt') && S.monthIdx - S.auntUsed >= 12) {
      const buyChoice = ev.choices.find(c => c.t === 'buy');
      if (buyChoice && buyChoice.path && buyChoice.path.length) {
        const sum3 = buyChoice.path.slice(0, 3).reduce((a, b) => a + b, 0);
        hint = `👵 姨妈密报：「这个……${sum3 > 0 ? '能搞，会涨' : '别碰，会崩'}。别问我怎么知道的。」`;
        S.auntUsed = S.monthIdx;
      }
    }
    $('#ev-hint').textContent = hint;
    $('#ev-hint').style.display = hint ? 'block' : 'none';

    const box = $('#ev-choices');
    box.innerHTML = '';
    ev.choices.forEach(c => {
      const btn = document.createElement('button');
      btn.className = 'choice-btn';
      btn.textContent = c.label;
      let disabled = null;
      if (c.t === 'buy' || c.t === 'buyRand') {
        if (S.cash < 100) disabled = '没钱了';
        else if (S.has('ape') && c.profile !== 'meme' && c.profile !== 'crypto') disabled = '🦍只买meme';
        else if (S.has('buffett') && !['index', 'value'].includes(c.profile)) disabled = '👴只买价值';
      }
      if ((c.t === 'sell' || c.t === 'sellAll' || c.t === 'pathSet') && c.t !== 'pathSet') {
        if (S.has('diamond')) {
          const targets = c.t === 'sell' ? S.positions.filter(p => p.name === c.name) : S.positions;
          if (targets.length && targets.every(p => S.monthIdx - p.born < 6)) disabled = '💎锁仓中';
        }
        if (c.t === 'sellAll' && S.positions.length === 0) disabled = '没有持仓';
      }
      if (c.t === 'pass' && ev.moon && S.has('fomo')) {
        const anyBuyable = ev.choices.some(x => (x.t === 'buy' || x.t === 'buyRand') && S.cash >= 100);
        if (anyBuyable) disabled = '🐔FOMO发作';
      }
      if (disabled) {
        btn.classList.add('disabled');
        btn.textContent += `（${disabled}）`;
      } else {
        btn.onclick = () => resolveChoice(ev, c);
      }
      box.appendChild(btn);
    });
    card.classList.remove('hidden');
    log(`${ev.emoji} 【${ev.title}】`, 'l-event');
  });
}

async function resolveChoice(ev, c) {
  $('#event-card').classList.add('hidden');
  switch (c.t) {
    case 'buy': {
      const invested = await pickSize();
      if (invested > 0) doBuy(c, invested);
      else applyPass(ev, c);
      break;
    }
    case 'buyRand': {
      const invested = await pickSize();
      if (invested > 0) {
        const lucky = S.rng() < 0.4;
        doBuy({ ...c, path: lucky ? [45, -12, -22] : [-35, -25, 8] }, invested);
      }
      break;
    }
    case 'pass': applyPass(ev, c); break;
    case 'sell': {
      const p = S.positions.find(p => p.name === c.name);
      if (p) doSell(p);
      break;
    }
    case 'sellAll': [...S.positions].forEach(p => doSell(p)); break;
    case 'pathSet': {
      const p = S.positions.find(p => p.name === c.name);
      if (p) { p.path = [...c.path]; log(`💎 你选择死拿 ${p.name}。愿钻石与你同在。`, 'l-dim'); }
      break;
    }
    case 'ftxDeposit': {
      if (S.cash > 100) {
        const amt = S.cash;
        S.positions.push({ name: 'FTX理财', profile: 'crypto', value: amt, basis: amt, path: [1, 1], born: S.monthIdx, minRatio: 1, allin: true });
        S.cash = 0;
        S.flags.ftxIn = true;
        log(`🏦 你把 ${fmt$(amt)} 全部存入了FTX理财。年化8%，美滋滋。`, 'l-dim');
        S.notable.push(`🏦 全部身家存入FTX理财`);
      }
      break;
    }
    case 'die': {
      S.dead = true; S.deathCause = c.cause;
      const ftxPos = S.positions.filter(p => p.name === 'FTX理财');
      ftxPos.forEach(p => S.positions.splice(S.positions.indexOf(p), 1));
      break;
    }
    case 'gamble': {
      if (S.positions.length) {
        const p = S.positions[Math.floor(S.rng() * S.positions.length)];
        const win = S.rng() < 0.5;
        p.value *= win ? 1.25 : 0.75;
        log(win ? `📊 财报炸裂！${p.name} +25%` : `📊 财报暴雷！${p.name} -25%`, win ? 'l-up' : 'l-down');
        hitMood(win ? 8 : -10);
      }
      break;
    }
    case 'layoff': {
      const hitYou = S.has('coder') || S.rng() < 0.5;
      if (hitYou) {
        S.layoffMonths = 4;
        hitMood(-20);
        log(`📦 你被裁了。"感谢你的贡献。" 未来4个月没有工资。`, 'l-down');
        S.notable.push('📦 被裁员');
      } else {
        hitMood(5);
        log(`📦 裁员名单上没有你。你假装悲伤地收拾了同事的工位。`, 'l-up');
      }
      break;
    }
    case 'cash': {
      S.cash += c.amt;
      if (c.mood) hitMood(c.mood);
      log(`${ev.emoji} ${ev.title}：现金 ${c.amt > 0 ? '+' : ''}${fmt$(c.amt)}`, c.amt < 0 ? 'l-down' : 'l-up');
      break;
    }
    case 'mood': {
      hitMood(c.amt);
      log(`${ev.emoji} ${ev.title}。（心态 ${c.amt > 0 ? '+' : ''}${c.amt}）`, 'l-dim');
      break;
    }
    case 'statement': {
      const nw = S.netWorth();
      const up = nw >= 5000;
      hitMood(up ? 5 : -8);
      log(up ? `✉️ 对账单显示你居然是赚的。今晚加个鸡腿。` : `✉️ 对账单红得像过年。你把它塞回了信封。`, up ? 'l-up' : 'l-down');
      break;
    }
  }
  if (c.flag) S.flags[c.flag] = true;
  const r = choiceResolver; choiceResolver = null; r && r();
}

function applyPass(ev, c) {
  if (ev.moon && c.fomoMood) {
    hitMood(c.fomoMood);
    log(`🍿 你选择了观望。后来你看着别人起飞。（心态 ${c.fomoMood}）`, 'l-dim');
  } else {
    log(`…… 你选择了不动。`, 'l-dim');
  }
}

// ---- 买卖 ----
function pickSize() {
  return new Promise(resolve => {
    const modal = $('#modal-size');
    const box = $('#size-options');
    box.innerHTML = '';
    const sizes = S.has('lottery') ? [100] : [10, 25, 50, 100];
    sizes.forEach(pct => {
      const amt = Math.floor(S.cash * pct / 100);
      if (amt < 50) return;
      const btn = document.createElement('button');
      btn.className = 'size-btn' + (pct === 100 ? ' allin' : '');
      btn.innerHTML = pct === 100 ? `🚀 ALL IN<span>${fmt$(amt)}</span>` : `${pct}%<span>${fmt$(amt)}</span>`;
      btn.onclick = () => { modal.classList.add('hidden'); resolve(amt); };
      box.appendChild(btn);
    });
    const cancel = document.createElement('button');
    cancel.className = 'size-btn cancel';
    cancel.textContent = '算了，再想想';
    cancel.onclick = () => { modal.classList.add('hidden'); resolve(0); };
    box.appendChild(cancel);
    modal.classList.remove('hidden');
  });
}

function doBuy(c, invested) {
  const isAllIn = invested >= S.cash * 0.99;
  S.cash -= invested;
  const value = S.has('paper') ? invested * 1.1 : invested;
  S.positions.push({
    name: c.name, profile: c.profile, value, basis: invested,
    path: [...(c.path || [])], born: S.monthIdx, minRatio: 1, allin: isAllIn,
  });
  S.stats.buys++;
  if (isAllIn) S.stats.allIns++;
  if (c.profile !== 'index') S.stats.onlyIndex = false;
  log(`🛒 ${isAllIn ? '梭哈' : '买入'} ${c.name}：${fmt$(invested)}`, 'l-event');
  if (isAllIn) S.notable.push(`🚀 梭哈 ${c.name} (${fmt$(invested)})`);
}

function doSell(p, isPaperAuto = false, isForced = false) {
  const idx = S.positions.indexOf(p);
  if (idx === -1) return;
  let proceeds = p.value;
  const profit = p.value - p.basis;
  if (S.has('diamond') && S.monthIdx - p.born >= 6 && profit > 0) {
    proceeds = p.basis + profit * 1.3;
  }
  S.positions.splice(idx, 1);
  S.cash += proceeds;
  S.stats.sells++;
  const mult = proceeds / p.basis;
  if (p.name === 'GME 游戏驿站' && mult >= 8) S.flags.gmeSoldHigh = true;
  if (p.minRatio <= 0.4 && mult >= 2) S.flags.diamondRecover = true;

  if (isForced) {
    hitMood(-10);
    log(`🔪 现金流断裂，被迫割肉 ${p.name}：${fmt$(proceeds)} (${mult >= 1 ? '+' : ''}${((mult - 1) * 100).toFixed(0)}%)`, 'l-down');
  } else if (isPaperAuto) {
    hitMood(-5);
    log(`🧻 纸手发作，自动割肉 ${p.name}：${fmt$(proceeds)} (${((mult - 1) * 100).toFixed(0)}%)`, 'l-down');
  } else {
    hitMood(profit > 0 ? 8 : -6);
    log(`💰 卖出 ${p.name}：${fmt$(proceeds)} (${mult >= 1 ? '+' : ''}${((mult - 1) * 100).toFixed(0)}%)`, profit > 0 ? 'l-up' : 'l-down');
    if (mult >= 3) S.notable.push(`💰 ${p.name} 获利了结 ×${mult.toFixed(1)}`);
    if (mult <= 0.5) S.notable.push(`🔻 ${p.name} 割肉 (${((mult - 1) * 100).toFixed(0)}%)`);
  }
}

// ---- 结局 ----
function endRun() {
  // 结算持仓（账面计入净值即可，不强制卖出）
  const finalNW = S.netWorth();
  const months = S.monthIdx;
  const years = Math.floor(months / 12);
  const remM = months % 12;

  const title = TITLES.find(t => {
    try { return t.cond(S); } catch (e) { return false; }
  });

  // “X%的人比你强”——本地估算分布
  let pctBetter;
  if (S.won) {
    pctBetter = Math.max(1, Math.min(40, Math.round(40 - Math.log10(Math.max(finalNW, 100) / 1000) * 10)));
  } else {
    pctBetter = Math.max(2, Math.min(97, Math.round(97 * Math.exp(-months / 28))));
  }
  S.pctBetter = pctBetter;
  S.title = title;

  // 渲染
  $('#end-emoji').textContent = title.emoji;
  $('#end-title').textContent = title.name;
  $('#end-title-en').textContent = title.en + ' · ' + title.rarity;
  $('#end-rarity').className = 'rarity r-' + ({'常见':'common','罕见':'uncommon','稀有':'rare','史诗':'epic','传说':'legendary'}[title.rarity] || 'common');
  $('#end-rarity').textContent = title.rarity;

  const causeText = S.won
    ? `🎉 你活到了今天（${END_Y}.${String(END_M).padStart(2, '0')}）。在这个市场里，活着就是胜利。`
    : DEATH_TEXT[S.deathCause] || DEATH_TEXT.bankrupt;
  $('#end-cause').textContent = causeText;

  $('#end-stats').innerHTML = `
    <div class="stat"><span>生存时间</span><b>${years > 0 ? years + '年' : ''}${remM}个月</b></div>
    <div class="stat"><span>入场时间</span><b>${S.entryKey.replace('-', '.')}</b></div>
    <div class="stat"><span>巅峰资产</span><b class="up">${fmt$(S.stats.peak)}</b></div>
    <div class="stat"><span>最终资产</span><b class="${finalNW >= 5000 ? 'up' : 'down'}">${fmt$(finalNW)}</b></div>
  `;

  const nb = S.notable.slice(-3);
  $('#end-notable').innerHTML = nb.length
    ? '<div class="nb-title">本局名场面</div>' + nb.map(n => `<div class="nb-line">${n}</div>`).join('')
    : '';

  $('#end-pct').textContent = `📊 ${pctBetter}% 的玩家比你强`;
  drawCurve($('#end-curve'), S.curve, 320, 80);

  $('#btn-again').onclick = () => beginRun(S.mode);
  $('#btn-share').onclick = showShareCard;
  $('#btn-home').onclick = () => show('scr-title');
  show('scr-end');
}

// ---- 资产曲线 ----
function drawCurve(canvas, data, w, h) {
  canvas.width = w * 2; canvas.height = h * 2;
  canvas.style.width = w + 'px'; canvas.style.height = h + 'px';
  const ctx = canvas.getContext('2d');
  ctx.scale(2, 2);
  ctx.clearRect(0, 0, w, h);
  if (data.length < 2) return;
  const max = Math.max(...data, 5000), min = Math.min(...data, 0);
  const px = i => i / (data.length - 1) * (w - 4) + 2;
  const py = v => h - 4 - (v - min) / (max - min || 1) * (h - 8);
  const lastUp = data[data.length - 1] >= 5000;
  ctx.beginPath();
  data.forEach((v, i) => i === 0 ? ctx.moveTo(px(i), py(v)) : ctx.lineTo(px(i), py(v)));
  ctx.strokeStyle = lastUp ? '#00d26a' : '#ff4d5e';
  ctx.lineWidth = 2;
  ctx.stroke();
  // 起点参考线
  ctx.beginPath();
  ctx.setLineDash([3, 4]);
  ctx.moveTo(0, py(5000)); ctx.lineTo(w, py(5000));
  ctx.strokeStyle = 'rgba(255,255,255,0.25)';
  ctx.lineWidth = 1;
  ctx.stroke();
  ctx.setLineDash([]);
}

// ---- 战报卡片 ----
function showShareCard() {
  const cv = $('#share-canvas');
  const W = 1200, H = 675;
  cv.width = W; cv.height = H;
  const ctx = cv.getContext('2d');

  // 背景
  ctx.fillStyle = '#0d1117';
  ctx.fillRect(0, 0, W, H);
  ctx.strokeStyle = '#21262d';
  ctx.lineWidth = 6;
  ctx.strokeRect(12, 12, W - 24, H - 24);

  ctx.textBaseline = 'top';
  // 头部
  ctx.fillStyle = '#8b949e';
  ctx.font = 'bold 30px -apple-system, "PingFang SC", sans-serif';
  ctx.fillText('BAGHOLDER SIMULATOR · 接盘侠模拟器', 60, 52);
  ctx.textAlign = 'right';
  ctx.fillStyle = '#f0b429';
  ctx.fillText(S.mode === 'daily' ? `Daily #${DAILY_NO}` : 'FREE RUN', W - 60, 52);
  ctx.textAlign = 'left';

  // 称号
  ctx.font = '110px sans-serif';
  ctx.fillText(S.title.emoji, 60, 120);
  ctx.fillStyle = '#e6edf3';
  ctx.font = 'bold 72px -apple-system, "PingFang SC", sans-serif';
  ctx.fillText(S.title.name, 200, 135);
  ctx.fillStyle = '#8b949e';
  ctx.font = '32px -apple-system, sans-serif';
  ctx.fillText(`${S.title.en} · ${S.title.rarity}`, 202, 215);

  // 数据
  const months = S.monthIdx;
  const years = Math.floor(months / 12), remM = months % 12;
  const finalNW = S.netWorth();
  const rows = [
    ['生存时间', `${years > 0 ? years + '年' : ''}${remM}个月（${S.entryKey.replace('-', '.')} 入场）`],
    ['巅峰资产', fmt$(S.stats.peak)],
    ['最终资产', fmt$(finalNW)],
    ['结局', S.won ? '活到了今天' : (S.deathCause === 'mood' ? '心态崩了' : S.deathCause === 'ftx' ? '资产在FTX里' : '破产')],
  ];
  ctx.font = '34px -apple-system, "PingFang SC", sans-serif';
  rows.forEach(([k, v], i) => {
    const y = 300 + i * 58;
    ctx.fillStyle = '#8b949e';
    ctx.fillText(k, 60, y);
    ctx.fillStyle = i === 2 ? (finalNW >= 5000 ? '#00d26a' : '#ff4d5e') : '#e6edf3';
    ctx.fillText(v, 240, y);
  });

  // 曲线
  if (S.curve.length > 1) {
    const cx = 660, cy = 300, cw = 480, ch = 220;
    ctx.strokeStyle = '#21262d';
    ctx.strokeRect(cx, cy, cw, ch);
    const data = S.curve;
    const max = Math.max(...data, 5000), min = Math.min(...data, 0);
    const px = i => cx + 8 + i / (data.length - 1) * (cw - 16);
    const py = v => cy + ch - 8 - (v - min) / (max - min || 1) * (ch - 16);
    ctx.beginPath();
    data.forEach((v, i) => i === 0 ? ctx.moveTo(px(i), py(v)) : ctx.lineTo(px(i), py(v)));
    ctx.strokeStyle = finalNW >= 5000 ? '#00d26a' : '#ff4d5e';
    ctx.lineWidth = 4;
    ctx.stroke();
  }

  // 底部
  ctx.fillStyle = '#f0b429';
  ctx.font = 'bold 40px -apple-system, "PingFang SC", sans-serif';
  ctx.fillText('Can you do worse?', 60, 568);
  ctx.fillStyle = '#8b949e';
  ctx.font = '32px -apple-system, sans-serif';
  ctx.textAlign = 'right';
  ctx.fillText(`bagholder.lol · 📊 ${S.pctBetter}%的人比你强`, W - 60, 572);
  ctx.textAlign = 'left';

  $('#modal-share').classList.remove('hidden');
  $('#btn-download').onclick = () => {
    const a = document.createElement('a');
    a.download = `bagholder-${S.mode === 'daily' ? 'daily' + DAILY_NO : 'free'}.png`;
    a.href = cv.toDataURL('image/png');
    a.click();
  };
  $('#btn-copytext').onclick = async () => {
    const months2 = S.monthIdx;
    const txt = `我在「接盘侠模拟器」里获得了称号【${S.title.emoji} ${S.title.name}】，从 ${S.entryKey.replace('-', '.')} 活了 ${Math.floor(months2 / 12)}年${months2 % 12}个月，最终资产 ${fmt$(S.netWorth())}。${S.pctBetter}%的人比我强。你能比我惨吗？ bagholder.lol ${S.mode === 'daily' ? '#Daily' + DAILY_NO : ''}`;
    try {
      await navigator.clipboard.writeText(txt);
      $('#btn-copytext').textContent = '✅ 已复制';
      setTimeout(() => $('#btn-copytext').textContent = '复制战报文案', 1500);
    } catch (e) { alert(txt); }
  };
  $('#btn-closeshare').onclick = () => $('#modal-share').classList.add('hidden');
}

// ---- 启动 ----
initTitle();
show('scr-title');

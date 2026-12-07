// 《最後一小時》主程式
// 數據：只匿名送年齡層、性別、人生階段＋時間。Wing 部署完 Google Apps Script，將網址貼入 ENDPOINT。
const ENDPOINT = '';
const IMG_W = 941, IMG_H = 1672;
const CH1_END = 40; // 11:40 第 2 章
const KEY = 'last-hour-2026';

const $ = s => document.querySelector(s);
const el = (tag, attrs, html) => { const e = document.createElement(tag); if (attrs) Object.assign(e, attrs); if (html != null) e.innerHTML = html; return e; };
const esc = s => String(s).replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
const sleep = ms => new Promise(r => setTimeout(r, ms));

let S = fresh();
function fresh() {
  return { phase: 'intro', profile: {}, group: 'W', t: 0, answers: {}, revealed: [], ch2: null, board: {}, selfLine: '', later: [] };
}
function save() { try { localStorage.setItem(KEY, JSON.stringify(S)); } catch (e) {} }
function load() { try { return JSON.parse(localStorage.getItem(KEY)); } catch (e) { return null; } }
function wipe() { try { localStorage.removeItem(KEY); } catch (e) {} }

// ---------- 共用 ----------
function showScreen(html, cls) {
  const s = $('#screen'); s.className = cls || ''; s.innerHTML = `<div class="wrap">${html}</div>`; s.hidden = false; s.scrollTop = 0; return s;
}
function hideScreen() { $('#screen').hidden = true; }
function toast(msg, ms) {
  const t = $('#toast'); t.innerHTML = msg; t.hidden = false;
  clearTimeout(toast.h); toast.h = setTimeout(() => t.hidden = true, ms || 3600);
}
function clockText(t) {
  const m = Math.min(t, 60);
  return m >= 60 ? '12:00' : `11:${String(m).padStart(2, '0')}`;
}
function updateHud(anim) {
  $('#clockTime').textContent = clockText(S.t);
  $('#leftMin').textContent = `仲有 ${Math.max(0, 60 - S.t)} 分鐘`;
  $('#boxCount').textContent = `2026 盒：${Object.keys(S.answers).length} 件`;
  if (anim) { const c = $('.clock'); c.classList.remove('tick'); void c.offsetWidth; c.classList.add('tick'); }
}
function groupOf(p) {
  const st = p.stage;
  if (st === '中學生' || st === '大專生') return 'S';
  if (st === '返工' || st === '休息中／搵緊工') return 'W';
  if (st === '照顧緊屋企人（小朋友或長輩）' || st === '退休') return 'C';
  const a = +p.age;
  if (a && a < 23) return 'S';
  if (a && a >= 60) return 'C';
  return 'W';
}
function ageBand(a) {
  a = +a; if (!a) return '';
  if (a < 12) return '11 或以下'; if (a <= 17) return '12–17'; if (a <= 22) return '18–22';
  if (a <= 30) return '23–30'; if (a <= 45) return '31–45'; if (a <= 64) return '46–64'; return '65+';
}
function relById(id) { return RELS.find(r => r.id === id); }
function chipGroup(container, options, multi, onChange, selected) {
  container.innerHTML = '';
  const sel = new Set(selected || []);
  options.forEach((o, i) => {
    const b = el('button', { className: 'chip' + (sel.has(i) ? ' sel' : ''), type: 'button' }, esc(o));
    b.onclick = () => {
      if (multi) { sel.has(i) ? sel.delete(i) : sel.add(i); }
      else { sel.clear(); sel.add(i); }
      [...container.children].forEach((c, j) => c.classList.toggle('sel', sel.has(j)));
      onChange([...sel]);
    };
    container.appendChild(b);
  });
}

// ---------- 開場 ----------
function intro() {
  $('#stage').className = 'dim'; $('#hud').hidden = true; $('#doneBtn').hidden = true;
  const old = load();
  const canResume = old && old.phase && old.phase !== 'intro' && old.phase !== 'end';
  const s = showScreen(`
    <p class="sub" style="margin-top:12vh">2026 年 12 月 31 日 · 晚上 11:00</p>
    <h1>最後一小時</h1>
    <p>2026 淨低 60 分鐘。<br>房入面有 12 件物件，每件都裝住你今年嘅一段日子。<br>時間唔夠睇晒，所以要揀。</p>
    <p class="sub">大約 10 分鐘 · 用你自己部手機嘅相簿會更好玩</p>
    <button class="btn" id="go">開始</button>
    ${canResume ? '<button class="btn ghost" id="resume">繼續上次</button>' : ''}
    <p class="foot">thisLifehk 尚在人間 · 生死教育<br>你寫嘅字只會留喺你部手機。</p>`);
  s.querySelector('#go').onclick = () => { wipe(); S = fresh(); questions(); };
  if (canResume) s.querySelector('#resume').onclick = () => { S = old; resume(); };
}

function questions() {
  const STAGES = ['中學生', '大專生', '返工', '照顧緊屋企人（小朋友或長輩）', '休息中／搵緊工', '退休'];
  const GENDERS = ['女', '男', '其他', '唔想講'];
  const WHERE = ['自己屋企', '同屋企人一齊', '同朋友一齊', '喺外面'];
  const s = showScreen(`
    <h2>開始之前，想知多少少你</h2>
    <p class="sub">遊戲會跟你嘅答案，俾你更貼身嘅選擇。</p>
    <h3>你今年幾歲？</h3>
    <input type="number" id="age" inputmode="numeric" min="5" max="110" placeholder="例如 16、28、67">
    <h3>你而家主要係：</h3><div class="chips" id="stageQ"></div>
    <h3>性別</h3><div class="chips" id="gender"></div>
    <h3>你今晚喺邊度？</h3><div class="chips" id="where"></div>
    <p class="note" style="margin-top:16px">你嘅年齡層、性別同身份會匿名記錄，只用作統計分析。</p>
    <button class="btn" id="ok">準備好</button>
    <button class="btn ghost" id="skip">跳過問題</button>`, 'solid');
  const p = S.profile;
  chipGroup(s.querySelector('#stageQ'), STAGES, false, v => p.stage = STAGES[v[0]]);
  chipGroup(s.querySelector('#gender'), GENDERS, false, v => p.gender = GENDERS[v[0]]);
  chipGroup(s.querySelector('#where'), WHERE, false, v => p.where = WHERE[v[0]]);
  s.querySelector('#ok').onclick = () => { p.age = s.querySelector('#age').value; begin(true); };
  s.querySelector('#skip').onclick = () => { S.profile = {}; begin(false); };
}

function sendStats() {
  const p = S.profile;
  const row = { ageGroup: ageBand(p.age), gender: p.gender || '', stage: p.stage || '' };
  if (!ENDPOINT || (!row.ageGroup && !row.gender && !row.stage)) return;
  try {
    fetch(ENDPOINT, { method: 'POST', mode: 'no-cors', headers: { 'Content-Type': 'text/plain;charset=utf-8' }, body: JSON.stringify(row) });
  } catch (e) {}
}

async function begin(answered) {
  S.group = groupOf(S.profile);
  if (answered) sendStats();
  S.phase = 'room'; S.revealed = ['cal']; save();
  showScreen(`<div class="big" style="font-size:64px">11:00 PM</div><p style="text-align:center">2026 年 12 月 31 日 · 仲有 60 分鐘</p>`, 'solid');
  $('#stage').className = 'dark';
  await sleep(2400);
  hideScreen(); $('#stage').className = '';
  enterRoom();
  const w = S.profile.where;
  const line = w === '同屋企人一齊' ? '出面傳嚟屋企人睇電視嘅聲。' : w === '同朋友一齊' ? '朋友喺廳度傾緊偈，你走入房靜一靜。' : w === '喺外面' ? '你喺外面，不過諗住屋企間房。' : '屋企好靜，淨係聽到冷氣機嘅聲。';
  toast(`${line}<br><b>打開你自己手機嘅相簿，等陣會用到。</b><br>先撳書枱上面發緊光嘅日曆。`, 6500);
}

function resume() {
  S.group = S.group || groupOf(S.profile);
  if (S.phase === 'room') { hideScreen(); $('#stage').className = ''; enterRoom(); }
  else if (S.phase === 'ch2') chapter2();
  else if (S.phase === 'ch3') chapter3();
  else intro();
}

// ---------- 房間 / 第 1 章 ----------
function enterRoom() {
  $('#hud').hidden = false; updateHud();
  renderSpots();
  $('#doneBtn').hidden = Object.keys(S.answers).length < 1;
}
function renderSpots() {
  const box = $('#spots'); box.innerHTML = '';
  ITEMS.forEach(it => {
    const b = el('button', { className: 'spot', type: 'button', ariaLabel: it.name });
    b.style.left = (it.x / IMG_W * 100) + '%'; b.style.top = (it.y / IMG_H * 100) + '%';
    const on = S.phase === 'room' && S.revealed.includes(it.id) && !S.answers[it.id];
    if (on) b.classList.add('on');
    b.onclick = () => openItem(it);
    box.appendChild(b);
  });
}
function presetsFor(it) { return it[S.group] || it.W; }

function openItem(it) {
  const left = CH1_END - S.t;
  const sh = $('#sheet'); sh.hidden = false;
  const fits = it.min <= left;
  sh.innerHTML = `<div class="card">
    <div class="photo"><img src="img/${it.id}.jpg" alt="${it.name}"></div>
    <div class="meta"><span>${it.name}</span><span>收好會用 ${it.min} 分鐘${fits ? '' : '（時間唔夠，會一直用到 11:40）'}</span></div>
    <h2>${esc(it.q)}</h2>
    <div class="tip">${esc(it.tip)}</div>
    <div id="relBox"></div>
    <div id="ansBox"></div>
    <div class="stick"><div class="preview empty" id="pv">揀一個答案，或者自己寫，呢度會出返成句。</div>
    <div class="row"><button class="btn ghost" id="cancel">放返低</button><button class="btn" id="keep" disabled>收入 2026 盒</button></div></div>
  </div>`;
  const st = { rel: null, pick: null, custom: '', words: [] };
  const pv = sh.querySelector('#pv'), keep = sh.querySelector('#keep');
  const sentence = () => {
    if (it.words) {
      const w = [...st.words.map(i => WORDS[i])];
      if (st.custom.trim()) w.push(...st.custom.trim().split(/[\s,，、]+/).filter(Boolean));
      return w.length === 3 ? `用三個字形容 2026 嘅自己：${w.join('、')}。` : '';
    }
    if (it.rel && !st.rel) return '';
    const R = st.rel ? relById(st.rel).n : '';
    if (st.custom.trim()) return it.custom(st.custom.trim().replace(/[。.！!]+$/, ''), R);
    if (st.pick != null) return presetsFor(it)[st.pick].s.replace('{R}', R);
    return '';
  };
  const refresh = () => {
    const s = sentence();
    pv.textContent = s || (it.words ? '揀啱 3 個字（或者自己寫），呢度會出返成句。' : it.rel && !st.rel ? '先揀關係。' : '揀一個答案，或者自己寫，呢度會出返成句。');
    pv.classList.toggle('empty', !s); keep.disabled = !s;
  };
  const ans = sh.querySelector('#ansBox');
  const drawAnswers = () => {
    if (it.words) {
      ans.innerHTML = '<h3>揀 3 個字</h3><div class="chips" id="c"></div><h3>或者自己寫</h3><input type="text" id="cu" maxlength="12" placeholder="例如：忙 痛 長">';
      chipGroup(ans.querySelector('#c'), WORDS, true, v => {
        if (v.length > 3) { v = v.slice(-3); [...ans.querySelector('#c').children].forEach((c, j) => c.classList.toggle('sel', v.includes(j))); }
        st.words = v; refresh();
      });
    } else {
      const ps = presetsFor(it);
      ans.innerHTML = '<h3>揀一個最接近嘅</h3><div class="chips" id="c"></div><h3>或者自己寫（更好）</h3><input type="text" id="cu" maxlength="40" placeholder="' + esc(it.ph) + '">';
      chipGroup(ans.querySelector('#c'), ps.map(p => p.t), false, v => { st.pick = v[0]; st.custom = ''; ans.querySelector('#cu').value = ''; refresh(); });
    }
    ans.querySelector('#cu').oninput = e => {
      st.custom = e.target.value;
      if (!it.words && st.custom) { st.pick = null; [...ans.querySelector('#c').children].forEach(c => c.classList.remove('sel')); }
      refresh();
    };
  };
  if (it.rel) {
    const rb = sh.querySelector('#relBox');
    const rels = RELS.filter(r => !(it.noSelf && r.id === 'self'));
    rb.innerHTML = `<h3>${esc(it.relQ)}</h3><div class="chips" id="rc"></div>`;
    chipGroup(rb.querySelector('#rc'), rels.map(r => r.t), false, v => { st.rel = rels[v[0]].id; refresh(); });
  }
  drawAnswers(); refresh();
  sh.querySelector('#cancel').onclick = () => { sh.hidden = true; };
  keep.onclick = () => {
    const a = { s: sentence(), rel: st.rel };
    if (!it.words && st.pick != null && !st.custom.trim()) { const p = presetsFor(it)[st.pick]; a.k = p.k; a.act = p.act; }
    if (st.custom.trim()) { a.custom = st.custom.trim(); if (it.id === 'phone') a.act = a.custom; }
    S.answers[it.id] = a;
    S.t = Math.min(CH1_END, S.t + it.min);
    // 教學：日曆之後亮 3 件；之後全部亮
    if (it.id === 'cal') S.revealed = ['cal', 'photo', 'phone', 'letter'];
    else S.revealed = ITEMS.map(i => i.id);
    save(); sh.hidden = true; updateHud(true); renderSpots();
    $('#doneBtn').hidden = false;
    const n = Object.keys(S.answers).length;
    if (S.t >= CH1_END) { setTimeout(endChapter1, 900); return; }
    if (it.id === 'cal') toast(`收咗入「2026 盒」。時鐘行到 ${clockText(S.t)}。<br>房入面又有 3 件嘢亮起。<b>每件都用時間，你冇可能睇晒，要揀。</b>`, 6000);
    else if (n === 2) toast('其他物件都亮起喇。11:40 會去下一步。', 3500);
  };
}
$('#doneBtn').onclick = () => {
  const left = CH1_END - S.t;
  if (confirm(`仲有 ${left} 分鐘先到 11:40。確定去下一步？`)) { S.t = CH1_END; endChapter1(); }
};

async function endChapter1() {
  S.t = CH1_END; updateHud(true); S.phase = 'ch2'; save(); renderSpots();
  $('#doneBtn').hidden = true;
  const n = Object.keys(S.answers).length;
  toast(`11:40。你開咗 ${n} 件，有 ${12 - n} 件冇開。<br>冇所謂啱唔啱，只係你揀咗。`, 3800);
  await sleep(3200);
  chapter2();
}

// ---------- 第 2 章 ----------
function chapter2() {
  S.phase = 'ch2'; S.t = Math.max(S.t, CH1_END); save();
  $('#hud').hidden = true; updateHud(); $('#doneBtn').hidden = true; renderSpots();
  $('#stage').className = 'dim';
  const A = S.answers;
  const cand = [];
  if (A.letter && A.letter.rel) cand.push({ rel: A.letter.rel, k: A.letter.k || 'thanks', from: '未寄嘅信' });
  if (A.phone && A.phone.rel && !cand.some(c => c.rel === A.phone.rel)) cand.push({ rel: A.phone.rel, k: 'thanks', act: A.phone.act, from: '電話' });
  if (A.phone && A.phone.rel) cand.forEach(c => { if (c.rel === A.phone.rel) c.act = A.phone.act; });
  const st = { rel: cand[0] ? cand[0].rel : null, k: cand[0] ? cand[0].k : 'thanks', act: cand[0] ? cand[0].act : '' };

  const s = showScreen(`
    <p class="sub">11:40 · 第 2 章</p>
    <h2>有啲說話，要及時講</h2>
    <p>${cand.length ? '由你頭先嘅答案，有一個人喺度：' : '揀一個你今晚想同佢講句說話嘅人：'}</p>
    <div class="chips" id="who"></div>
    <h3>你想講咩？</h3><div class="chips" id="kind"></div>
    <h3>呢段說話（可以改字）</h3>
    <textarea id="txt"></textarea>
    ${S.group === 'S' ? '<p class="note">如果唔想 send，寫低都已經係一步。</p>' : ''}
    <div id="acts"></div>
    <p class="note">遊戲唔會幫你 send，亦睇唔到你嘅聯絡人。撳「現在講」會打開你部手機嘅分享選單，send 唔 send 由你決定。</p>
    <button class="btn ghost" id="next">去 2027 願景板</button>`);
  const who = s.querySelector('#who'), txt = s.querySelector('#txt'), acts = s.querySelector('#acts');
  const opts = cand.map(c => ({ rel: c.rel, label: `${relById(c.rel).t}（${c.from}）`, k: c.k, act: c.act }));
  RELS.forEach(r => { if (!opts.some(o => o.rel === r.id)) opts.push({ rel: r.id, label: r.t }); });
  const compose = () => {
    if (!st.rel) { txt.value = ''; return; }
    const r = relById(st.rel), g = GROUP_RELS[r.g];
    txt.value = g[st.k](r.addr || '', st.act || '');
    drawActs();
  };
  const drawActs = () => {
    const r = st.rel && relById(st.rel);
    const elder = r && (r.g === 'parent' || r.g === 'fam');
    acts.innerHTML = `<div class="row"><button class="btn" id="share">現在講</button><button class="btn ghost" id="copy">複製文字</button></div>
      <div class="row"><button class="btn ghost" id="later">留低遲啲講</button>${elder ? '<button class="btn ghost" id="face">當面講</button>' : ''}</div>`;
    acts.querySelector('#share').onclick = async () => {
      const text = txt.value.trim(); if (!text) return;
      if (navigator.share) { try { await navigator.share({ text }); toast('講咗出口，好叻。'); markMsg('shared'); } catch (e) {} }
      else { copy(text); toast('呢部機開唔到分享選單，已經幫你複製咗，貼去 WhatsApp 就得。'); markMsg('copied'); }
    };
    acts.querySelector('#copy').onclick = () => { copy(txt.value.trim()); toast('複製咗。'); markMsg('copied'); };
    acts.querySelector('#later').onclick = () => { remember(`遲啲同${relById(st.rel).t}講：「${txt.value.trim()}」`); toast('記低咗，最尾會提你。'); };
    if (elder) acts.querySelector('#face').onclick = () => { remember(`聽日當面同${relById(st.rel).t}講：「${txt.value.trim()}」`); toast('記低咗。當面講，佢會記得好耐。'); };
  };
  const markMsg = how => { S.ch2 = { rel: st.rel, k: st.k, how }; save(); };
  const remember = line => { S.later = S.later.filter(l => !l.includes(relById(st.rel).t)); S.later.push(line); S.ch2 = { rel: st.rel, k: st.k, how: 'later' }; save(); };
  chipGroup(who, opts.map(o => o.label), false, v => { const o = opts[v[0]]; st.rel = o.rel; st.act = o.act || ''; if (o.k) { st.k = o.k; chipGroup(s.querySelector('#kind'), KINDS.map(k => k.t), false, kv => { st.k = KINDS[kv[0]].id; compose(); }, [KINDS.findIndex(k => k.id === st.k)]); } compose(); }, st.rel ? [0] : []);
  chipGroup(s.querySelector('#kind'), KINDS.map(k => k.t), false, v => { st.k = KINDS[v[0]].id; compose(); }, [KINDS.findIndex(k => k.id === st.k)]);
  compose(); if (!st.rel) acts.innerHTML = '';
  s.querySelector('#next').onclick = () => { S.t = 50; chapter3(); };
}
function copy(text) {
  if (navigator.clipboard) navigator.clipboard.writeText(text).catch(() => fallbackCopy(text)); else fallbackCopy(text);
}
function fallbackCopy(text) { const t = el('textarea'); t.value = text; document.body.appendChild(t); t.select(); try { document.execCommand('copy'); } catch (e) {} t.remove(); }

// ---------- 第 3 章 ----------
function chapter3() {
  S.phase = 'ch3'; S.t = Math.max(S.t, 50); save();
  $('#hud').hidden = true; updateHud(); $('#stage').className = 'dim'; renderSpots();
  const s = showScreen(`
    <p class="sub">11:50 · 第 3 章</p>
    <h2>2027 願景板</h2>
    <p>好多人喺人生最後嘅日子，講返 5 個最常見嘅遺憾。我哋將佢反過嚟寫：唔使等到最後先後悔。</p>
    <p class="sub">每格撳一下就可以填，寫得愈具體愈好：同邊個、做咩、幾時。</p>
    <div class="board" id="board"></div>
    <h3>人生尺</h3>
    <div id="rulerBox"></div>
    <button class="btn" id="fin">準備倒數</button>`);
  const draw = () => {
    const b = s.querySelector('#board'); b.innerHTML = '';
    BOARD.forEach(c => {
      const v = S.board[c.id];
      const d = el('div', { className: 'cell' + (v ? ' filled' : '') }, `<div class="rg">${esc(c.regret)}</div><div class="nm">${c.name}</div><div class="val ${v ? '' : 'empty'}">${v ? esc(v.s) : '撳我填'}</div>`);
      d.onclick = () => openCell(c, draw);
      b.appendChild(d);
    });
  };
  draw(); drawRuler(s.querySelector('#rulerBox'));
  s.querySelector('#fin').onclick = () => countdown();
}
function openCell(c, done) {
  const sh = $('#sheet'); sh.hidden = false;
  const ps = c.ALL || c[S.group] || c.W;
  sh.innerHTML = `<div class="card">
    <div class="meta"><span>${c.name}</span><span>${esc(c.regret)}</span></div>
    <h2>2027，你想點樣${c.name}？</h2>
    <h3>揀一張卡</h3><div class="chips" id="c"></div>
    <h3>或者自己寫</h3><div class="ask" id="ask" hidden>可唔可以再具體啲？同邊個？幾時？喺邊度？</div><input type="text" id="cu" maxlength="40" placeholder="${esc(c.ph)}">
    <div class="stick"><div class="preview empty" id="pv">揀一張卡或者自己寫。</div>
    <div class="row"><button class="btn ghost" id="cancel">返回</button><button class="btn" id="keep" disabled>放上願景板</button></div></div></div>`;
  const st = { pick: null, custom: '' };
  const pv = sh.querySelector('#pv'), keep = sh.querySelector('#keep'), ask = sh.querySelector('#ask'), cu = sh.querySelector('#cu');
  let asked = false;
  const sent = () => st.custom.trim() ? c.custom(st.custom.trim().replace(/[。.！!]+$/, '')) : st.pick != null ? ps[st.pick].s : '';
  const refresh = () => { const x = sent(); pv.textContent = x || '揀一張卡或者自己寫。'; pv.classList.toggle('empty', !x); keep.disabled = !x; };
  chipGroup(sh.querySelector('#c'), ps.map(p => p.t), false, v => { st.pick = v[0]; st.custom = ''; cu.value = ''; ask.hidden = true; refresh(); });
  cu.oninput = e => { st.custom = e.target.value; st.pick = null; [...sh.querySelector('#c').children].forEach(x => x.classList.remove('sel')); refresh(); };
  sh.querySelector('#cancel').onclick = () => sh.hidden = true;
  keep.onclick = () => {
    const raw = st.custom.trim();
    if (raw && raw.replace(/\s/g, '').length < 6 && !asked) { asked = true; ask.hidden = false; cu.focus(); keep.textContent = '咁樣就得'; return; }
    S.board[c.id] = { s: sent() }; save(); sh.hidden = true; done();
  };
  refresh();
}
function drawRuler(box) {
  const age = +S.profile.age;
  if (!age) {
    box.innerHTML = '<p class="sub">輸入你嘅年紀（可以唔填，只會留喺你部手機）：</p><input type="number" id="ra" inputmode="numeric" placeholder="例如 28">';
    box.querySelector('#ra').onchange = e => { S.profile.age = e.target.value; save(); drawRuler(box); };
    return;
  }
  const total = 90, cur = Math.min(age, total - 1);
  let h = '<div class="ruler">';
  for (let i = 0; i < total; i++) h += `<i class="${i < cur ? 'past' : i === cur ? 'now' : ''}"></i>`;
  h += '</div>';
  box.innerHTML = h + `<p class="note">每一格係一年（畫到 90 歲）。灰色係你行過嘅 ${cur} 年，白色係未嚟嘅日子。發光嗰格係 2027。</p><p>呢一格，你想點畫？</p>`;
}

// ---------- 倒數＋煙花 ----------
async function countdown() {
  S.phase = 'count'; save();
  $('#stage').className = 'dim'; $('#hud').hidden = true;
  const s = showScreen('<div class="big" id="cd">10</div><p style="text-align:center" class="sub">2026 年 12 月 31 日 · 11:59:50 PM</p>', 'clear');
  for (let i = 10; i >= 1; i--) { s.querySelector('#cd').textContent = i; await sleep(1000); }
  $('#stage').className = '';
  fireworks($('#app'), 6500);
  showScreen('<div class="big" style="font-size:56px;margin-top:24vh">2027</div><p style="text-align:center;font-size:20px;color:#fff">1 月 1 日 · 新年快樂</p>', 'clear');
  await sleep(3800);
  ending();
}
function fireworks(host, ms) {
  const cv = el('canvas', { id: 'fw' }); host.appendChild(cv);
  const ctx = cv.getContext('2d'); const dpr = Math.min(2, devicePixelRatio || 1);
  cv.width = host.clientWidth * dpr; cv.height = host.clientHeight * dpr;
  const parts = []; const cols = ['#f6d58a', '#ffffff', '#f4b6a6', '#ffe9b0', '#e9b95a'];
  let last = 0; const t0 = performance.now();
  const burst = () => {
    const x = cv.width * (0.2 + Math.random() * 0.6), y = cv.height * (0.15 + Math.random() * 0.35);
    const c = cols[Math.random() * cols.length | 0];
    for (let i = 0; i < 70; i++) { const a = Math.random() * Math.PI * 2, v = (1 + Math.random() * 3.5) * dpr; parts.push({ x, y, vx: Math.cos(a) * v, vy: Math.sin(a) * v, life: 1, c }); }
  };
  const step = now => {
    if (now - last > 420 && now - t0 < ms - 1200) { burst(); last = now; }
    ctx.clearRect(0, 0, cv.width, cv.height);
    for (let i = parts.length - 1; i >= 0; i--) {
      const p = parts[i]; p.x += p.vx; p.y += p.vy; p.vy += 0.04 * dpr; p.vx *= 0.985; p.life -= 0.012;
      if (p.life <= 0) { parts.splice(i, 1); continue; }
      ctx.globalAlpha = p.life; ctx.fillStyle = p.c; ctx.beginPath(); ctx.arc(p.x, p.y, 2 * dpr, 0, 7); ctx.fill();
    }
    if (now - t0 < ms) requestAnimationFrame(step); else cv.remove();
  };
  requestAnimationFrame(step);
}

// ---------- 結局＋分享卡 ----------
function ending() {
  S.phase = 'end'; save();
  $('#stage').className = 'dim';
  const ans = ITEMS.filter(i => S.answers[i.id]).map(i => S.answers[i.id].s);
  const board = BOARD.filter(b => S.board[b.id]).map(b => S.board[b.id].s);
  const n = ans.length;
  const pick26 = new Set(ans.slice(0, 3).map((_, i) => i));
  const pick27 = new Set(board.slice(0, 3).map((_, i) => i));
  const s = showScreen(`
    <h2>2027 年 1 月 1 日</h2>
    <p>今晚你揀咗 ${n} 件嘢回望，有 ${12 - n} 件冇開。<br>時間一直都唔夠，所以我哋要揀。</p>
    ${S.later.length ? '<h3>記得</h3>' + S.later.map(l => `<p class="msg">${esc(l)}</p>`).join('') : ''}
    <h3>整你嘅分享卡</h3>
    <p class="sub">揀要放上卡嘅句子（最多 2026 三句、2027 三句）。私人嘅可以唔放。</p>
    <div id="l26"></div><div id="l27"></div>
    <h3>同自己講一句說話</h3>
    <input type="text" id="self" maxlength="24" placeholder="例如：慢慢嚟，你做得到。">
    <img class="cardPrev" id="prev" alt="分享卡預覽">
    <div class="row"><button class="btn" id="png">儲存／分享相</button><button class="btn ghost" id="vid">5 秒短片</button></div>
    <p class="note" id="vnote"></p>
    <button class="btn ghost" id="again">重新開始（清晒答案）</button>
    <p class="foot">thisLifehk 尚在人間 · 向死而生，以終為始<br>你寫嘅字只留喺你部手機。</p>`);
  const list = (box, arr, set, title) => {
    box.innerHTML = arr.length ? `<p class="sub" style="margin-top:12px">${title}</p>` : '';
    arr.forEach((t, i) => {
      const lab = el('label', { className: 'check' }, `<input type="checkbox" ${set.has(i) ? 'checked' : ''}><span>${esc(t)}</span>`);
      lab.querySelector('input').onchange = e => {
        if (e.target.checked) { if (set.size >= 3) { e.target.checked = false; toast('最多揀 3 句。'); return; } set.add(i); } else set.delete(i);
        redraw();
      };
      box.appendChild(lab);
    });
  };
  const self = s.querySelector('#self'); self.value = S.selfLine || '';
  const data = () => ({ a: ans.filter((_, i) => pick26.has(i)), b: board.filter((_, i) => pick27.has(i)), self: self.value.trim() || '慢慢嚟，你做得到。' });
  let bg;
  const redraw = () => { const cv = drawCard(data(), bg, 1); s.querySelector('#prev').src = cv.toDataURL('image/jpeg', .85); };
  list(s.querySelector('#l26'), ans, pick26, '2026，我……');
  list(s.querySelector('#l27'), board, pick27, '2027，我想……');
  self.oninput = () => { S.selfLine = self.value; save(); redraw(); };
  bg = new Image(); bg.onload = redraw; bg.src = 'img/room.jpg';
  s.querySelector('#png').onclick = () => { const cv = drawCard(data(), bg, 1); cv.toBlob(b => shareFile(b, 'last-hour-2027.png', 'image/png'), 'image/png'); };
  s.querySelector('#vid').onclick = () => makeVideo(data(), bg, s.querySelector('#vnote'));
  s.querySelector('#again').onclick = () => { if (confirm('會清晒今晚嘅答案，確定？')) { wipe(); location.reload(); } };
}

const CW = 1080, CH = 1920;
function wrap(ctx, text, maxW) {
  const lines = []; let cur = ''; const noStart = '，。、！？：；」』）…';
  for (const ch of text) {
    if (ctx.measureText(cur + ch).width > maxW && cur && !noStart.includes(ch)) { lines.push(cur); cur = ch; } else cur += ch;
  }
  if (cur) lines.push(cur); return lines;
}
// p：0→1 動畫進度（1＝靜態相）
function drawCard(d, bg, p, cv) {
  cv = cv || el('canvas'); cv.width = CW; cv.height = CH;
  const c = cv.getContext('2d');
  c.fillStyle = '#0f1a33'; c.fillRect(0, 0, CW, CH);
  if (bg && bg.complete && bg.naturalWidth) {
    const sc = Math.max(CW / bg.naturalWidth, CH / bg.naturalHeight);
    c.globalAlpha = 1; c.drawImage(bg, (CW - bg.naturalWidth * sc) / 2, (CH - bg.naturalHeight * sc) / 2, bg.naturalWidth * sc, bg.naturalHeight * sc);
  }
  const g = c.createLinearGradient(0, 0, 0, CH);
  g.addColorStop(0, 'rgba(10,18,40,.78)'); g.addColorStop(.5, 'rgba(10,18,40,.86)'); g.addColorStop(1, 'rgba(10,18,40,.93)');
  c.fillStyle = g; c.fillRect(0, 0, CW, CH);
  const F = '"PingFang HK","PingFang TC","Noto Sans TC","Microsoft JhengHei",sans-serif';
  // 計總行數，逐行出現
  const blocks = [];
  c.font = `600 40px ${F}`;
  blocks.push({ t: '2026，我……', f: `700 66px ${F}`, col: '#f6d58a', gap: 30 });
  (d.a.length ? d.a : ['（今晚我冇揀，下年再嚟。）']).forEach(x => blocks.push({ t: x, f: `400 48px ${F}`, col: '#f6ecd8', gap: 30 }));
  blocks.push({ t: '2027，我想……', f: `700 66px ${F}`, col: '#f6d58a', gap: 30, top: 70 });
  (d.b.length ? d.b : ['（我會慢慢諗。）']).forEach(x => blocks.push({ t: x, f: `400 48px ${F}`, col: '#f6ecd8', gap: 30 }));
  blocks.push({ t: `「${d.self}」`, f: `600 56px ${F}`, col: '#ffffff', gap: 0, top: 80, center: true });
  const total = blocks.length;
  let hsum = 0;
  blocks.forEach(b => { c.font = b.f; const sz = parseInt(b.f.split(' ')[1]); hsum += (b.top || 0) + wrap(c, b.t, CW - 180).length * sz * 1.45 + b.gap; });
  let y = Math.max(230, 230 + (CH - 330 - 230 - hsum) / 2);
  c.textBaseline = 'top';
  c.font = `500 30px ${F}`; c.fillStyle = 'rgba(246,236,216,.75)'; c.fillText('最後一小時 · 2026 → 2027', 90, 150);
  blocks.forEach((b, i) => {
    const show = Math.max(0, Math.min(1, p * (total + 1) - i));
    y += b.top || 0; c.font = b.f;
    const lines = wrap(c, b.t, CW - 180);
    if (show > 0) {
      c.globalAlpha = show; c.fillStyle = b.col;
      lines.forEach((ln, k) => { const w = c.measureText(ln).width; c.fillText(ln, b.center ? (CW - w) / 2 : 90, y + k * (parseInt(b.f.split(' ')[1]) * 1.45)); });
      c.globalAlpha = 1;
    }
    y += lines.length * parseInt(b.f.split(' ')[1]) * 1.45 + b.gap;
  });
  // 金色漣漪＋底部
  const rp = (p * 3) % 1;
  c.strokeStyle = `rgba(246,213,138,${0.7 * (1 - rp)})`; c.lineWidth = 4;
  c.beginPath(); c.arc(CW / 2, CH - 240, 30 + rp * 70, 0, 7); c.stroke();
  c.fillStyle = '#f6d58a'; c.beginPath(); c.arc(CW / 2, CH - 240, 14, 0, 7); c.fill();
  c.font = `600 36px ${F}`; c.fillStyle = '#f6ecd8'; const ft = 'thisLifehk 尚在人間'; c.fillText(ft, (CW - c.measureText(ft).width) / 2, CH - 170);
  c.font = `400 28px ${F}`; c.fillStyle = 'rgba(246,236,216,.7)'; const f2 = '向死而生 · 以終為始'; c.fillText(f2, (CW - c.measureText(f2).width) / 2, CH - 118);
  return cv;
}
async function shareFile(blob, name, type) {
  const file = new File([blob], name, { type });
  if (navigator.canShare && navigator.canShare({ files: [file] })) { try { await navigator.share({ files: [file] }); return; } catch (e) { if (e.name === 'AbortError') return; } }
  const a = el('a', { href: URL.createObjectURL(blob), download: name }); document.body.appendChild(a); a.click(); a.remove();
  toast('已經下載。iPhone 可以喺「檔案」App 搵到，再分享去 IG。');
}
async function makeVideo(d, bg, note) {
  const types = ['video/mp4;codecs=avc1', 'video/mp4', 'video/webm;codecs=vp9', 'video/webm'];
  const mt = window.MediaRecorder && types.find(t => MediaRecorder.isTypeSupported(t));
  const cv = el('canvas'); cv.width = CW; cv.height = CH;
  if (!mt || !cv.captureStream) { note.textContent = '呢部手機整唔到短片，已經改為儲存相。'; drawCard(d, bg, 1).toBlob(b => shareFile(b, 'last-hour-2027.png', 'image/png'), 'image/png'); return; }
  note.textContent = '整緊短片，大約 6 秒……';
  const stream = cv.captureStream(30); const rec = new MediaRecorder(stream, { mimeType: mt, videoBitsPerSecond: 4e6 });
  const chunks = []; rec.ondataavailable = e => e.data.size && chunks.push(e.data);
  const done = new Promise(r => rec.onstop = r);
  rec.start(200);
  const t0 = performance.now(), dur = 5000;
  await new Promise(res => {
    const f = now => { const p = Math.min(1, (now - t0) / (dur * 0.8)); drawCard(d, bg, p, cv); if (now - t0 < dur) requestAnimationFrame(f); else res(); };
    requestAnimationFrame(f);
  });
  rec.stop(); await done;
  const ext = mt.includes('mp4') ? 'mp4' : 'webm';
  const blob = new Blob(chunks, { type: mt.split(';')[0] });
  note.textContent = '';
  shareFile(blob, `last-hour-2027.${ext}`, mt.split(';')[0]);
}

// ---------- 開機 ----------
intro();

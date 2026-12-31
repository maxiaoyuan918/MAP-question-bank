(function(){
  'use strict';
  const MANIFEST = window.MAP_MANIFEST || {title:'', series:[]};
  const SERIES_DATA = window.MAP_SERIES = window.MAP_SERIES || {};
  const $ = s => document.querySelector(s);
  const storeKey = 'map_teacher_bank_v1';
  let saved = {};
  try { saved = JSON.parse(localStorage.getItem(storeKey) || '{}'); } catch(e){ saved = {}; }
  saved = Object.assign({starred:{}, wrong:{}, done:{}, answers:{}, progress:{}}, saved);
  const persist = () => { try { localStorage.setItem(storeKey, JSON.stringify(saved)); } catch(e){} };

  const state = {
    grade: 'ALL',
    seriesId: null,
    setId: null,
    qIndex: 0,
    mode: 'teacher',
    viewMode: 'single',
    view: 'set',
    query: '',
    expanded: {},
    printing: false,
    pendingNo: null,
    pendingIndex: null
  };

  // 目录（全量元数据）与按系列懒加载的数据
  const BANK = { series: MANIFEST.series };
  const allSets = [];
  const setById = {};
  const seriesById = {};
  const seriesLoads = {};
  const qidOf = (setId, no) => setId + '#' + no;
  BANK.series.forEach(se => {
    se.loaded = false;
    seriesById[se.id] = se;
    se.sets.forEach(s => { s.seriesId = se.id; allSets.push(s); setById[s.id] = s; });
  });
  const setQuestions = s => (s && s.questions) ? s.questions : [];
  const qCount = s => (s && s.questions) ? s.questions.length : (s && s.questionCount) || 0;

  function attachSeries(id){
    const se = seriesById[id];
    if (!se || se.loaded) return;
    const full = SERIES_DATA[id];
    if (!full) return;
    (full.sets || []).forEach(fs => {
      const ms = setById[fs.id];
      if (ms) Object.assign(ms, fs);
    });
    se.loaded = true;
  }
  function loadSeries(id){
    const se = seriesById[id];
    if (!se) return Promise.resolve();
    if (se.loaded) return Promise.resolve();
    if (seriesLoads[id]) return seriesLoads[id];
    seriesLoads[id] = new Promise((resolve, reject) => {
      const sc = document.createElement('script');
      sc.src = 'data/series/' + id + '.js';
      sc.async = true;
      sc.onload = () => { attachSeries(id); resolve(); };
      sc.onerror = () => { delete seriesLoads[id]; reject(new Error('系列数据加载失败 ' + id)); };
      document.head.appendChild(sc);
    });
    return seriesLoads[id];
  }

  const firstSet = allSets[0];
  state.seriesId = firstSet.seriesId;
  state.setId = firstSet.id;
  state.qIndex = 0;
  state.expanded[firstSet.seriesId] = true;

  // ---------- helpers ----------
  const esc = s => String(s == null ? '' : s).replace(/[&<>"']/g, c => ({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
  const qid = (s, q) => qidOf(s.id, q.no);
  const isStar = (s,q) => !!saved.starred[qid(s,q)];
  const isWrong = (s,q) => !!saved.wrong[qid(s,q)];
  const isDone = (s,q) => !!saved.done[qid(s,q)];
  const answerOf = (s,q) => saved.answers[qid(s,q)] || '';
  const hl = (text, q) => {
    const safe = esc(text || '');
    if (!state.query.trim()) return safe;
    const re = new RegExp('(' + state.query.trim().replace(/[.*+?^${}()|[\]\\]/g,'\\$&') + ')', 'gi');
    return safe.replace(re, '<mark>$1</mark>');
  };
  const visibleSets = () => {
    const g = state.grade;
    return allSets.filter(s => g === 'ALL' || seriesById[s.seriesId].grade === g);
  };

  // ---------- sidebar ----------
  function renderGrades(){
    const grades = [{id:'ALL', name:'全部年级'}];
    const seen = {};
    BANK.series.forEach(se => { if(!seen[se.grade]){ seen[se.grade]=1; grades.push({id:se.grade, name:se.gradeName}); } });
    $('#gradeChips').innerHTML = grades.map(g =>
      `<button class="grade-chip ${state.grade===g.id?'active':''}" data-grade="${g.id}">${g.name}</button>`).join('');
  }
  function renderTree(){
    const sets = visibleSets();
    $('#setSummary').textContent = `${sets.length}套`;
    const groups = {};
    sets.forEach(s => { (groups[s.seriesId] = groups[s.seriesId] || []).push(s); });
    const progSets = new Set();
    Object.keys(saved.done).forEach(k => progSets.add(k.split('#')[0]));
    Object.keys(saved.starred).forEach(k => progSets.add(k.split('#')[0]));
    Object.keys(saved.wrong).forEach(k => progSets.add(k.split('#')[0]));
    let html = '';
    BANK.series.forEach(se => {
      const list = groups[se.id];
      if (!list) return;
      const open = state.expanded[se.id] !== false;
      html += `<div class="series-group ${open?'open':''}" data-series="${se.id}">
        <button class="series-head" data-toggle-series="${se.id}">
          <span class="s-title">${esc(se.name)}</span>
          <span class="s-meta">${list.length}套 · ${list.reduce((a,s)=>a+qCount(s),0)}题 <span class="arrow">▶</span></span>
        </button>
        <div class="set-list">` +
        list.map(s => {
          const hasProgress = progSets.has(s.id);
          return `<button class="set-item ${s.id===state.setId&&state.view==='set'?'active':''}" data-set="${s.id}">
            <span class="no">${String(s.setNo).padStart(2,'0')}</span>
            <span class="st">${esc(s.shortTitle)}</span>
            ${hasProgress?'<span class="done-dot" title="已有讲评记录"></span>':''}
            <span class="cnt">${qCount(s)}</span>
          </button>`;
        }).join('') + `</div></div>`;
    });
    $('#setTree').innerHTML = html;
    $('#starCount').textContent = Object.keys(saved.starred).length;
    $('#wrongCount').textContent = Object.keys(saved.wrong).length;
    document.querySelectorAll('.quick-btn').forEach(b => b.classList.toggle('active', b.dataset.view === state.view));
  }
  const syncHash = (s, q) => {
    try { history.replaceState(null, '', '#' + s.id + (q ? '/' + q.no : '')); } catch(e){}
  };
  function selectSet(setId, qIndex){
    const s = setById[setId];
    if (!s) return;
    state.setId = setId;
    state.seriesId = s.seriesId;
    state.view = 'set';
    state.expanded[s.seriesId] = true;
    state.pendingNo = null;
    state.pendingIndex = Math.max(0, qIndex || 0);
    closeSidebar();
    render();
    $('#content').scrollTop = 0;
  }

  function resolvePending(){
    const s = setById[state.setId];
    const qs = setQuestions(s);
    if (!qs.length) return;
    let idx;
    if (state.pendingNo != null){
      const f = qs.findIndex(q => q.no === state.pendingNo);
      idx = f < 0 ? 0 : f;
      state.pendingNo = null;
    } else if (state.pendingIndex != null){
      idx = state.pendingIndex;
      state.pendingIndex = null;
    } else if (saved.progress[s.id] != null){
      idx = saved.progress[s.id];
    } else {
      idx = state.qIndex || 0;
    }
    state.qIndex = Math.max(0, Math.min(idx, qs.length - 1));
    saved.progress[s.id] = state.qIndex;
  }

  function loadingHTML(text){
    return `<div class="wrap"><div class="empty"><div class="big">◌</div>${esc(text || '正在加载…')}</div></div>`;
  }
  function loadErrorHTML(msg){
    return `<div class="wrap"><div class="empty"><div class="big">!</div>${esc(msg || '题库数据加载失败')}<br><span style="font-size:13px;color:var(--muted)">请检查网络后刷新页面重试</span></div></div>`;
  }

  // ---------- question rendering ----------
  function questionHTML(s, q, opt){
    opt = opt || {};
    const listMode = !!opt.listMode;
    const student = state.mode === 'student' && !state.printing;
    const chosen = answerOf(s, q);
    const revealed = !student || !!chosen || !!opt.forceAnswer;
    const ansLetter = q.answerLetter || (q.answer && /^[A-D]\b/.test(q.answer) ? q.answer[0] : '');
    const isCorrect = chosen && ansLetter && chosen === ansLetter;
    let h = `<article class="q-card ${listMode?'list-card':''} ${student?'student-mode':''}" data-qno="${q.no}">
      <div class="q-card-head">
        <div class="q-title"><span class="q-num">第 ${q.no} 题</span>
          ${q.pageRef ? `<span class="pill">${esc(q.pageRef)}</span>` : ''}
          ${q.source ? `<span class="pill">${esc(q.source)}</span>` : ''}
        </div>
        <div class="q-tools">
          <button class="tool-btn ${isDone(s,q)?'on-done':''}" data-act="done" data-set="${s.id}" data-no="${q.no}">${isDone(s,q)?'✓ 已讲':'标记已讲'}</button>
          <button class="tool-btn ${isStar(s,q)?'on-star':''}" data-act="star" data-set="${s.id}" data-no="${q.no}">${isStar(s,q)?'★ 已重点':'☆ 重点'}</button>
          <button class="tool-btn ${isWrong(s,q)?'on-wrong':''}" data-act="wrong" data-set="${s.id}" data-no="${q.no}">${isWrong(s,q)?'✕ 已收错题':'＋ 错题'}</button>
        </div>
      </div>
      <div class="q-body">`;
    if (q.stem) h += `<p class="q-stem">${hl(q.stem, q)}</p>`;
    if (q.images && q.images.length){
      h += `<div class="q-images">` + q.images.map(im => `<img src="${esc(im)}" alt="第${q.no}题原题" loading="lazy" data-zoom="${esc(im)}">`).join('') + `</div>`;
    }
    if (q.options && q.options.length && q.options.some(o => o.text && o.text !== '（请见原卷页面图）')){
      h += `<div class="options">` + q.options.map(o => {
        let cls = '';
        if (student && chosen){
          if (o.letter === ansLetter) cls = ' correct';
          else if (o.letter === chosen) cls = ' incorrect';
        } else if (student && chosen === o.letter) cls = ' selected';
        return `<div class="opt ${cls}" ${student?`data-act="choose" data-set="${s.id}" data-no="${q.no}" data-choice="${o.letter}"`:''}>
          <span class="letter">${o.letter}</span><span class="otext">${hl(o.text, q)}</span>
        </div>`;
      }).join('') + `</div>`;
    }
    if (student && !revealed){
      h += `<div class="answer-box hidden-answer"><span class="badge">待作答</span><span class="aval">选择答案后查看中文解析；也可点右上角「教师讲解」切换</span></div>`;
    } else {
      h += `<div class="answer-box"><span class="badge">参考答案</span><span class="aval">${esc(q.answer || ansLetter || '见原卷')}</span>
        ${student ? `<span class="pill ${isCorrect?'teal':'amber'}" style="margin-left:auto">${isCorrect?'回答正确':'正确答案见左'}</span>` : ''}</div>`;
      const b = q.bilingual || {};
      const zhOpts = (b.optionsZh || []);
      const zhOptOf = L => { const x = zhOpts.find(o => o.letter === L); return x ? x.text : ''; };
      // 1) 官方英文答案解析（原版）置顶
      if (q.officialReason){
        h += `<div class="official-en"><div class="block-label">官方英文答案解析（原版）</div><p>${esc(q.officialReason)}</p></div>`;
      }
      // 2) 中文对应翻译：题目 · 选项 · 答案 · 官方解析译文
      {
        let zh = `<div class="zh-trans"><div class="block-label">中文对应翻译 · 题目与答案</div>`;
        if (b.stemZh) zh += `<div class="zh-row"><span class="zh-k">题目</span><span class="zh-v zh-stem">${hl(b.stemZh, q)}</span></div>`;
        if (zhOpts.length){
          zh += `<div class="zh-row"><span class="zh-k">选项</span><div class="zh-v zh-options">` + zhOpts.map(o =>
            `<span class="zh-opt ${ansLetter && o.letter === ansLetter ? 'is-answer' : ''}"><b>${esc(o.letter)}.</b> ${hl(o.text, q)}</span>`).join('') + `</div></div>`;
        }
        if (b.answerZh || q.answer || ansLetter){
          const shown = b.answerZh || (ansLetter ? ansLetter + (zhOptOf(ansLetter) ? '. ' + zhOptOf(ansLetter) : '') : (q.answer || ''));
          zh += `<div class="zh-row"><span class="zh-k">答案</span><span class="zh-v zh-answer">${hl(shown, q)}</span></div>`;
        }
        if (q.officialReasonZh){
          zh += `<div class="zh-row"><span class="zh-k">解析译文</span><span class="zh-v zh-exp">${hl(q.officialReasonZh, q)}</span></div>`;
        }
        if (b.vocab && b.vocab.length){
          zh += `<div class="vocab-list">` + b.vocab.map(([en, zhv]) =>
            `<span class="vocab-item"><b>${esc(en)}</b> ${esc(zhv)}</span>`).join('') + `</div>`;
        }
        zh += `</div>`;
        h += zh;
      }
      if ((b.sentences && b.sentences.length) || (b.reasonSentences && b.reasonSentences.length)){
        const rows = arr => (arr || []).map(x => `<div class="sg-row">
          <div class="sg-en">${esc(x.en)}</div>
          ${x.zh ? `<div class="sg-zh">${hl(x.zh, q)}</div>` : ''}
          ${x.hint ? `<div class="sg-hint">${esc(x.hint)}</div>` : ''}
        </div>`).join('');
        let sh = `<details class="sentence-gloss"><summary>中英对照逐句精讲（英文原句 · 中文对照 · 句型点拨）</summary>`;
        if (b.sentences && b.sentences.length)
          sh += `<div class="sg-group"><div class="sg-title">题干逐句对照</div>${rows(b.sentences)}</div>`;
        if (b.reasonSentences && b.reasonSentences.length)
          sh += `<div class="sg-group"><div class="sg-title">官方英文理由逐句对照</div>${rows(b.reasonSentences)}</div>`;
        h += sh + `</details>`;
      }
      if (q.analysis){
        h += `<div class="analysis-box"><div class="block-label">详细解析（中文）</div><p>${hl(q.analysis, q)}</p></div>`;
      }
      const extra = [
        ['knowledge','系统知识点 / 考点','k-knowledge'],
        ['extension','引申讲解','k-extension'],
        ['transfer','考点与迁移','k-transfer'],
        ['note', /原卷|原书|扫描|校勘|答案页|识别/.test(q.note || '') ? '原题校勘 / 核验提示' : '易错 / 干扰项分析', 'k-note']
      ].filter(([k]) => q[k]);
      if (extra.length){
        h += `<div class="extra-blocks">` + extra.map(([k,label,cls]) =>
          `<div class="extra-block ${cls}"><div class="block-label">${label}</div><p>${hl(q[k], q)}</p></div>`).join('') + `</div>`;
      }
      if (q.answerImages && q.answerImages.length){
        h += `<details class="answer-page"><summary>官方答案页原图${q.officialReason?'（整页答案表，供核对）':'（原版英文解析见此页）'}</summary>
          ${q.answerImages.map(im => `<img src="${esc(im)}" alt="官方答案页" loading="lazy" data-zoom="${esc(im)}">`).join('')}
        </details>`;
      }
    }
    h += `</div><div class="q-footer">
      <span>来源：${esc(seriesById[s.seriesId].name)} · ${esc(s.shortTitle)}</span>
      <span class="nav-mini">
        <button class="nav-btn" data-act="prev" data-no="${q.no}" ${q.no<=1?'disabled':''}>← 上一题</button>
        <button class="nav-btn" data-act="next" data-no="${q.no}" ${q.no>=s.questions.length?'disabled':''}>下一题 →</button>
      </span>
    </div></article>`;
    return h;
  }

  function setHeaderHTML(s){
    const se = seriesById[s.seriesId];
    const idx = allSets.findIndex(x => x.id === s.id);
    return `<div class="set-header">
      <div class="eyebrow">${esc(se.gradeName)} · ${esc(se.subject)} ｜ ${esc(se.name)}</div>
      <h2>${esc(s.title)}</h2>
      <div class="meta-row">
        <span class="pill primary">${esc(s.difficulty)}</span>
        <span class="pill teal">${qCount(s)} 题</span>
        <span class="pill">第 ${idx+1} / ${allSets.length} 套</span>
        ${s.pageRef ? `<span class="pill">${esc(s.pageRef)}</span>` : ''}
      </div>
      <div class="source-note">${esc(s.sourceNote || se.description)}</div>
    </div>`;
  }

  function navStripHTML(s){
    const q = s.questions[state.qIndex];
    const dots = s.questions.map((qq,i) => {
      const cls = [i===state.qIndex?'active':'', isStar(s,qq)?'starred':'', isWrong(s,qq)?'wrong':'', answerOf(s,qq)?'answered':''].filter(Boolean).join(' ');
      return `<button class="q-dot ${cls}" data-act="jump" data-idx="${i}" title="第${qq.no}题">${qq.no}</button>`;
    }).join('');
    const vis = visibleSets();
    const vi = vis.findIndex(x => x.id === s.id);
    const prevSet = vis[vi-1];
    const nextSet = vis[vi+1];
    return `<div class="nav-strip">
      <div class="nav-left">
        <button class="nav-btn" data-act="prev-set" ${prevSet?`data-set="${prevSet.id}"`:'disabled'}>« 上一套</button>
        <button class="nav-btn" data-act="next-set" ${nextSet?`data-set="${nextSet.id}"`:'disabled'}>下一套 »</button>
      </div>
      <div class="q-dots">${dots}</div>
      <div class="nav-right">
        <span class="nav-info">第 ${q.no} / ${s.questions.length} 题</span>
        <button class="nav-btn" data-act="prev" ${state.qIndex<=0?'disabled':''}>← 上一题</button>
        <button class="nav-btn primary" data-act="next" ${state.qIndex>=s.questions.length-1?'disabled':''}>下一题 →</button>
      </div>
    </div>`;
  }

  function renderSetView(){
    const s = setById[state.setId];
    const se = seriesById[s.seriesId];
    const q = s.questions[state.qIndex];
    let html = `<div class="wrap">` + setHeaderHTML(s);
    if (state.viewMode === 'list'){
      const answered = s.questions.filter(qq => answerOf(s,qq)).length;
      html += `<div class="list-toolbar">
        <span class="nav-info">套题总览 · 共 ${s.questions.length} 题${state.mode==='student'?` · 已作答 ${answered} 题`:''}</span>
        <span>
          ${state.mode==='student'?`<button class="nav-btn" data-act="reset-answers">重做本套</button>`:''}
          <button class="nav-btn" data-act="toggle-view">切换到逐题精讲</button>
        </span>
      </div>`;
      html += `<div class="list-grid">` + s.questions.map(qq => questionHTML(s, qq, {listMode:true})).join('') + `</div>`;
    } else {
      html += navStripHTML(s);
      if (state.mode === 'student'){
        const answered = s.questions.filter(qq => answerOf(s,qq)).length;
        const correct = s.questions.filter(qq => answerOf(s,qq) && answerOf(s,qq) === (qq.answerLetter || '')).length;
        html += `<div class="list-toolbar">
          <span class="nav-info">学生作答模式 · 已答 ${answered} 题，答对 ${correct} 题${answered?`（正确率 ${Math.round(correct/answered*100)}%）`:''}</span>
          <button class="nav-btn" data-act="reset-answers">重做本套</button>
        </div>`;
      }
      html += questionHTML(s, q);
      html += `<div style="display:flex;justify-content:center;gap:10px;margin-top:18px">
        <button class="nav-btn" data-act="prev" ${state.qIndex<=0?'disabled':''}>← 上一题</button>
        <button class="nav-btn primary" data-act="next" ${state.qIndex>=s.questions.length-1?'disabled':''}>下一题 →</button>
      </div>`;
    }
    html += `</div>`;
    return html;
  }

  let allSeriesPromise = null;
  function ensureAllSeries(){
    if (allSeriesPromise) return allSeriesPromise;
    const queue = BANK.series.filter(se => !se.loaded).map(se => se.id);
    if (!queue.length) return Promise.resolve();
    const worker = () => {
      if (!queue.length) return Promise.resolve();
      const id = queue.shift();
      return loadSeries(id).then(() => {
        if (state.view === 'search') render();
        return worker();
      }).catch(() => worker());
    };
    allSeriesPromise = Promise.all([worker(), worker(), worker(), worker()]).then(() => {
      allSeriesPromise = null;
      if (state.view === 'search') render();
    });
    return allSeriesPromise;
  }

  function renderSearch(){
    const q = state.query.trim().toLowerCase();
    if (!q) return `<div class="wrap"><div class="empty"><div class="big">⌕</div>请输入关键词搜索题干、参考答案或中文解析</div></div>`;
    const total = BANK.series.length;
    const loadedN = BANK.series.filter(se => se.loaded).length;
    if (loadedN < total){
      ensureAllSeries();
      return `<div class="wrap"><div class="empty"><div class="big">⌕</div>正在加载全库检索数据 · ${loadedN}/${total} 个系列<br>
        <span style="font-size:13px;color:var(--muted)">首次检索会加载全部题库（约 3 MB），之后命中浏览器缓存；只浏览当前套题不受影响。</span></div></div>`;
    }
    const hits = [];
    allSets.forEach(s => {
      setQuestions(s).forEach(qq => {
        const hay = [qq.stem, qq.answer, qq.analysis, qq.knowledge, qq.extension, qq.transfer, qq.note,
          qq.options.map(o=>o.text).join(' '), s.title, seriesById[s.seriesId].name].join(' ').toLowerCase();
        if (hay.includes(q)) hits.push({s, q:qq});
      });
    });
    let html = `<div class="wrap"><h2 class="section-title">搜索结果</h2>
      <p class="section-sub">关键词「${esc(state.query)}」共找到 ${hits.length} 道题</p>`;
    if (!hits.length) return html + `<div class="empty"><div class="big">○</div>没有找到匹配的题目，试试更短的关键词</div></div>`;
    html += hits.slice(0,200).map(({s,q:qq}) => {
      const snippet = (qq.analysis || qq.stem || qq.answer || '').slice(0,140);
      const title = (qq.stem || '原题见图片 / 原卷 PDF').slice(0,120);
      return `<div class="result-card" data-act="jump-result" data-set="${s.id}" data-no="${qq.no}">
        <div class="r-meta">${esc(seriesById[s.seriesId].gradeName)} · ${esc(s.shortTitle)} · 第${qq.no}题 · 答案：${esc((qq.answer||'').slice(0,28))}</div>
        <div class="r-title">${hl(title, q)}</div>
        <div class="r-desc">${hl(snippet, q)}</div>
      </div>`;
    }).join('');
    if (hits.length > 200) html += `<p class="section-sub">仅显示前 200 条，请细化关键词。</p>`;
    return html + `</div>`;
  }

  function missingSeriesForSaved(kind){
    const keys = Object.keys(kind === 'star' ? saved.starred : saved.wrong);
    const ids = new Set();
    keys.forEach(k => {
      const st = setById[String(k).split('#')[0]];
      const se = st && seriesById[st.seriesId];
      if (se && !se.loaded) ids.add(se.id);
    });
    return [...ids];
  }

  function renderSaved(kind){
    const items = [];
    allSets.forEach(s => setQuestions(s).forEach(qq => {
      const flag = kind === 'star' ? isStar(s,qq) : isWrong(s,qq);
      if (flag) items.push({s, q:qq});
    }));
    let html = `<div class="wrap"><h2 class="section-title">${kind==='star'?'★ 重点标记题目':'✕ 错题本'}</h2>
      <p class="section-sub">共 ${items.length} 题 · 点击卡片跳转到对应套题讲解${kind==='wrong'?' · 讲评后可在题目中取消标记':''}</p>`;
    if (!items.length) return html + `<div class="empty"><div class="big">${kind==='star'?'☆':'✓'}</div>暂无${kind==='star'?'重点标记':'错题'}，可在题目右上角添加</div></div>`;
    html += items.map(({s,q:qq}) => `<div class="result-card" data-act="jump-result" data-set="${s.id}" data-no="${qq.no}">
      <div class="r-meta">${esc(seriesById[s.seriesId].gradeName)} · ${esc(s.shortTitle)} · 第${qq.no}题 · 参考答案：${esc((qq.answer||'').slice(0,40))}</div>
      <div class="r-title">${esc((qq.stem||'原题见图片 / 原卷 PDF').slice(0,130))}</div>
      <div class="r-desc">${esc((qq.analysis||'').slice(0,140))}</div>
    </div>`).join('');
    return html + `</div>`;
  }

  function renderAbout(){
    let totalQ = 0, totalSet = 0;
    BANK.series.forEach(se => { totalSet += se.setCount; totalQ += se.questionCount; });
    return `<div class="wrap"><h2 class="section-title">资料来源与使用说明</h2>
      <p class="section-sub">覆盖资料夹内全部官方真题原卷（G2–G8 阅读/数学/语言运用、G9–12 阅读/数学、4 份摸底测试）。全部答案以原书官方答案页为准，不使用任何第三方 AI 生成的备课讲义/课件。</p>
      <div class="stat-grid">
        <div class="stat"><div class="v">${BANK.series.length}</div><div class="k">题库系列</div></div>
        <div class="stat"><div class="v">${totalSet}</div><div class="k">套题总数</div></div>
        <div class="stat"><div class="v">${totalQ}</div><div class="k">题目总数</div></div>
        <div class="stat"><div class="v">100%</div><div class="k">官方原卷来源</div></div>
      </div>
      <div class="about-card">
        <h3>解析深度与核验说明</h3>
        <ul>
          <li><b>题卡解析结构</b>：参考答案下方自上而下依次为「官方英文答案解析（原版，置顶）」→「中文对应翻译 · 题目与答案（题目、选项、答案、官方解析参考译文）」→「中英对照逐句精讲（折叠）」→「详细解析（中文）」→「系统知识点 / 考点」→「官方答案页原图（折叠）」。英文原版在上、中文译文在下，方便课堂逐题双语讲评。</li>
          <li><b>中文参考译文</b>：在 G2 数学、G2/G3 阅读逐题手写译文之外，其余各系列的题干、选项、正确答案与官方英文解析均由翻译引擎批量生成中文参考译文，并统一做了术语校订（如 thousands＝千位、like terms＝同类项）。译文仅供备课时快速对照，<b>以官方英文原版为准</b>。</li>
          <li><b>G2 数学（22 套 253 题）</b>：逐题手写题干中文翻译、核心词汇中英对照、官方英文理由中文解释与详细解题步骤；同时校正了原卷答案串行与伪题。</li>
          <li><b>二年级阅读（27 套 270 题）与三年级阅读（41 套 506 题）</b>：逐题手写中文详细解析与知识点，文中保留英文关键词对照，答案逐条核对官方 ANSWERS 页，原卷印刷笔误已在解析中标注校勘。</li>
          <li><b>其余各年级 reading / math / language use</b>：详细解析为结构化中文详解（题意与中英对照、重点词汇、解题思路、官方理由中文解释、答案指向）；逐句对照层把英文原句拆开，给出准确的中文句式翻译或逐词对照与句型点拨，英文原文一律并列保留。</li>
          <li><b>答案页扫描版式特殊（如 G6–G8 阅读答案表、摸底测试无答案页）</b>：凡未能可靠识别字母的题目，参考答案显示「见原卷」，并在题卡下方直接附带<b>官方答案页原图</b>，老师可对照原卷讲评，绝不臆造答案。</li>
          <li><b>原卷页面图</b>：每题均配对应 PDF 页面图（可点击放大），文字题干与选项用于快速检索与投屏，以原卷页面为准。</li>
        </ul>
        <h3>课堂使用建议</h3>
        <ul>
          <li><b>教师讲解模式</b>：逐题投屏，展示英文题干/选项或原卷页面、参考答案、中文详细解析与知识点；可标记「已讲 / 重点 / 错题」。</li>
          <li><b>学生作答模式</b>：隐藏答案，学生点选后即时反馈并展开解析，自动统计本套正确率。</li>
          <li><b>套题总览 + 打印讲义</b>：一次浏览整套，点击右上角「打印讲义」输出含答案解析的纸质版。</li>
          <li><b>快捷键</b>：← / → 切换上下题；学生作答模式下按 A / B / C / D 选择答案；点击原卷页面图片可放大查看。</li>
        </ul>
        <h3>页码与核验</h3>
        <ul>
          <li>题目卡片标注的「原卷P」为书内印刷页码，「PDF第X页」为文件页码（本册两者相差 1）；对照官方答案页时按套题号与题号核查。</li>
          <li>图片题以原卷页面为准，文字题干用于快速检索与投屏；若原卷印刷模糊，可点击图片放大核对。</li>
          <li>标记、作答与错题记录保存在本机浏览器中，不上传、不跨设备同步。</li>
        </ul>
      </div>
    </div>`;
  }

  function render(){
    renderGrades();
    renderTree();
    const crumbMap = {set:'套题讲解', search:'搜索结果', starred:'重点标记', wrong:'错题本', about:'资料说明'};
    const finish = () => {
      $('#modeSwitch').querySelectorAll('button').forEach(b => b.classList.toggle('active', b.dataset.mode === state.mode));
      $('#viewSwitch').querySelectorAll('button').forEach(b => b.classList.toggle('active', b.dataset.viewmode === state.viewMode));
    };
    if (state.view === 'set'){
      const s = setById[state.setId];
      const se = seriesById[s.seriesId];
      $('#crumb').innerHTML = `${esc(se.gradeName)} › ${esc(se.name)} › <b>${esc(s.shortTitle)}</b>`;
      if (!se.loaded){
        $('#content').innerHTML = loadingHTML('正在加载「' + se.name + '」…');
        const wantSet = s.id;
        loadSeries(se.id).then(() => {
          if (state.view === 'set' && state.setId === wantSet) render();
        }).catch(err => {
          if (state.view === 'set' && state.setId === wantSet) $('#content').innerHTML = loadErrorHTML(err && err.message);
        });
        finish();
        return;
      }
      resolvePending();
      syncHash(s, setQuestions(s)[state.qIndex]);
      $('#content').innerHTML = renderSetView();
    } else if (state.view === 'starred' || state.view === 'wrong'){
      const kind = state.view === 'starred' ? 'star' : 'wrong';
      const miss = missingSeriesForSaved(kind);
      $('#crumb').innerHTML = `<b>${crumbMap[state.view]}</b>`;
      if (miss.length){
        $('#content').innerHTML = loadingHTML('正在加载已标记的题目…');
        const view = state.view;
        Promise.all(miss.map(loadSeries)).then(() => { if (state.view === view) render(); })
          .catch(() => { if (state.view === view && $('#content')) $('#content').innerHTML = loadErrorHTML(); });
      } else {
        $('#content').innerHTML = renderSaved(kind);
      }
    } else {
      $('#crumb').innerHTML = `<b>${crumbMap[state.view]}</b>`;
      $('#content').innerHTML = state.view === 'search' ? renderSearch() : renderAbout();
    }
    finish();
  }

  // ---------- events ----------
  document.addEventListener('click', e => {
    const t = e.target;
    const btn = t.closest('button');
    if (btn && btn.dataset.grade){
      state.grade = btn.dataset.grade;
      const vs = visibleSets();
      if (!vs.some(s => s.id === state.setId) && vs.length){ state.setId = vs[0].id; state.pendingIndex = 0; }
      render(); return;
    }
    if (btn && btn.dataset.toggleSeries){
      const id = btn.dataset.toggleSeries;
      state.expanded[id] = state.expanded[id] === false;
      renderTree(); return;
    }
    if (btn && btn.dataset.set && !btn.dataset.act){
      selectSet(btn.dataset.set, 0); return;
    }
    if (btn && btn.dataset.viewmode){
      state.viewMode = btn.dataset.viewmode; render(); return;
    }
    if (btn && btn.dataset.mode){
      state.mode = btn.dataset.mode; render(); return;
    }
    if (btn && btn.dataset.view && btn.classList.contains('quick-btn')){
      state.view = btn.dataset.view; render(); $('#content').scrollTop = 0; return;
    }
    const actEl = t.closest('[data-act]');
    if (!actEl) return;
    const act = actEl.dataset.act;
    const s = setById[actEl.dataset.set || state.setId];
    const no = parseInt(actEl.dataset.no || '0', 10);
    const qq = s && setQuestions(s).find(x => x.no === no);
    const key = qq && qid(s, qq);
    switch(act){
      case 'star': if(key){ saved.starred[key] = !saved.starred[key]; persist(); render(); } break;
      case 'wrong': if(key){ saved.wrong[key] = !saved.wrong[key]; persist(); render(); } break;
      case 'done': if(key){ saved.done[key] = !saved.done[key]; persist(); render(); } break;
      case 'choose': {
        if(!key) break;
        const choice = actEl.dataset.choice;
        if (saved.answers[key]) { /* allow change */ }
        saved.answers[key] = choice;
        const ansLetter = qq.answerLetter || (qq.answer && /^[A-D]\b/.test(qq.answer) ? qq.answer[0] : '');
        if (ansLetter && choice !== ansLetter) saved.wrong[key] = true;
        persist(); render(); break;
      }
      case 'jump': state.qIndex = parseInt(actEl.dataset.idx,10); saved.progress[s.id] = state.qIndex; persist(); syncHash(s, s.questions[state.qIndex]); render(); $('#content').scrollTop = 0; break;
      case 'prev':
        if (state.viewMode === 'list'){
          const first = $('#content .q-card');
          if (first) first.scrollIntoView({behavior:'smooth',block:'start'});
        } else if (state.qIndex > 0){ state.qIndex--; saved.progress[s.id] = state.qIndex; persist(); syncHash(s, s.questions[state.qIndex]); render(); }
        break;
      case 'next':
        if (state.viewMode === 'list'){
          const cards = $('#content .q-card');
          const target = cards[Math.min(no, cards.length-1)];
          if (target) target.scrollIntoView({behavior:'smooth',block:'start'});
        } else if (state.qIndex < s.questions.length - 1){ state.qIndex++; saved.progress[s.id] = state.qIndex; persist(); syncHash(s, s.questions[state.qIndex]); render(); }
        break;
      case 'prev-set': case 'next-set': if(actEl.dataset.set) selectSet(actEl.dataset.set, 0); break;
      case 'jump-result': {
        const set = setById[actEl.dataset.set];
        if (!set) break;
        const idx = setQuestions(set).findIndex(x => x.no === no);
        state.viewMode = 'single';
        selectSet(set.id, idx < 0 ? 0 : idx);
        break;
      }
      case 'toggle-view': state.viewMode = state.viewMode === 'list' ? 'single' : 'list'; render(); break;
      case 'reset-answers':
        s.questions.forEach(qq => { delete saved.answers[qid(s,qq)]; });
        persist(); render(); break;
    }
  });

  // search
  let searchTimer;
  $('#searchInput').addEventListener('input', e => {
    clearTimeout(searchTimer);
    const v = e.target.value;
    searchTimer = setTimeout(() => {
      state.query = v;
      state.view = v.trim() ? 'search' : 'set';
      render();
      if (state.view === 'search') $('#content').scrollTop = 0;
    }, 140);
  });

  // lightbox
  document.addEventListener('click', e => {
    const img = e.target.closest('img[data-zoom]');
    if (img){ $('#lightboxImg').src = img.dataset.zoom; $('#lightbox').hidden = false; }
  });
  const closeLightbox = () => { $('#lightbox').hidden = true; $('#lightboxImg').src = ''; };
  $('#lightboxClose').addEventListener('click', closeLightbox);
  $('#lightbox').addEventListener('click', e => { if(e.target.id === 'lightbox') closeLightbox(); });

  // print
  $('#printBtn').addEventListener('click', () => {
    const cur = setById[state.setId];
    if (!cur || !cur.questions) return;
    const prevMode = state.mode, prevView = state.viewMode, prevViewName = state.view;
    state.printing = true; state.mode = 'teacher'; state.view = 'set'; state.viewMode = 'list';
    render();
    const restore = () => {
      if (!state.printing) return;
      state.printing = false; state.mode = prevMode; state.viewMode = prevView; state.view = prevViewName;
      render();
    };
    window.addEventListener('afterprint', restore, {once:true});
    setTimeout(() => { window.print(); setTimeout(restore, 600); }, 60);
  });

  // keyboard
  document.addEventListener('keydown', e => {
    if (e.target.tagName === 'INPUT' || !$('#lightbox').hidden) return;
    if (state.view !== 'set') return;
    const s = setById[state.setId];
    if (!s || !s.questions) return;
    if (e.key === 'ArrowLeft' && state.viewMode === 'single' && state.qIndex > 0){
      state.qIndex--; saved.progress[s.id] = state.qIndex; persist(); render();
    } else if (e.key === 'ArrowRight' && state.viewMode === 'single' && state.qIndex < s.questions.length - 1){
      state.qIndex++; saved.progress[s.id] = state.qIndex; persist(); render();
    } else if (state.mode === 'student' && /^[a-dA-D]$/.test(e.key)){
      const q = s.questions[state.qIndex];
      const letter = e.key.toUpperCase();
      if (q.options.some(o => o.letter === letter)){
        saved.answers[qid(s,q)] = letter;
        const ansLetter = q.answerLetter || '';
        if (ansLetter && letter !== ansLetter) saved.wrong[qid(s,q)] = true;
        persist(); render();
      }
    }
  });

  // mobile sidebar
  const closeSidebar = () => $('#sidebar').classList.remove('open');
  $('#menuToggle').addEventListener('click', () => $('#sidebar').classList.toggle('open'));

  // deep link: #setId or #setId/qNo
  function applyHash(){
    const m = (location.hash || '').replace(/^#/, '').match(/^([a-z0-9_-]+)(?:\/(\d+))?$/i);
    if (!(m && setById[m[1]])) return false;
    const s = setById[m[1]];
    state.view = 'set'; state.viewMode = 'single';
    state.setId = s.id; state.seriesId = s.seriesId;
    state.expanded[s.seriesId] = true;
    state.pendingIndex = null;
    state.pendingNo = m[2] ? parseInt(m[2], 10) : null;
    return true;
  }
  window.addEventListener('hashchange', () => { applyHash(); render(); });
  applyHash();
  render();
})();

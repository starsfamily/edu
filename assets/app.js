(function () {
  'use strict';

  const DATA = window.CURRICULUM || [];
  const LS_KEY = 'allreview_v2';
  const LETTERS = ['A', 'B', 'C', 'D', 'E', 'F'];
  const GRADE_LABEL = { 7: '七年级上', 8: '八年级上', 9: '九年级' };
  const app = document.getElementById('app');
  const searchInput = document.getElementById('searchInput');
  const searchResults = document.getElementById('searchResults');
  const wrongCountEl = document.getElementById('wrongCount');

  let state = loadState();
  let currentSubject = null;
  let activeObserver = null;
  let pendingTarget = null;
  let searchIndex = [];
  let lastHits = [];

  /* ---------------- 基础状态 ---------------- */
  function loadState() {
    try {
      const raw = JSON.parse(localStorage.getItem(LS_KEY) || 'null');
      if (raw && typeof raw === 'object') {
        return {
          grade: [7, 8, 9].includes(Number(raw.grade)) ? Number(raw.grade) : 8,
          answers: raw.answers && typeof raw.answers === 'object' ? raw.answers : {},
          quizFilter: raw.quizFilter && typeof raw.quizFilter === 'object' ? raw.quizFilter : {}
        };
      }
    } catch (e) { /* ignore */ }
    return { grade: 8, answers: {}, quizFilter: {} };
  }
  function saveState() {
    try { localStorage.setItem(LS_KEY, JSON.stringify(state)); } catch (e) { /* ignore */ }
  }
  function subjectById(id) { return DATA.find(s => s.id === id); }
  function answerKey(sid, i) { return sid + '#' + i; }
  function stripHtml(s) { return String(s == null ? '' : s).replace(/<[^>]*>/g, ''); }
  const KEEP_TAGS = new Set(['b', 'br', 'code', 'div', 'span', 'svg', 'path', 'rect', 'circle', 'ellipse', 'line', 'polygon', 'text', 'tspan', 'g', 'defs', 'polyline', 'strong', 'em', 'i', 'small', 'sup', 'sub', 'figure', 'figcaption']);
  function sanitizeHtml(s) {
    return String(s == null ? '' : s).replace(/<\/?([a-zA-Z][a-zA-Z0-9]*)/g, function (m, name) {
      return KEEP_TAGS.has(String(name).toLowerCase()) ? m : m.replace(/</g, '&lt;');
    });
  }
  function esc(s) {
    return String(s == null ? '' : s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  }
  function pct(a, b) { return b ? Math.round(a / b * 100) : 0; }
  function gradeLabel(g) { return GRADE_LABEL[g] || (g + '年级'); }

  function subjectStats(sub) {
    const points = sub.units.reduce((n, u) => n + u.k.length, 0);
    let answered = 0, right = 0;
    sub.quiz.forEach((q, i) => {
      const rec = state.answers[answerKey(sub.id, i)];
      if (rec) { answered++; if (rec.ok) right++; }
    });
    return { units: sub.units.length, points, cards: (sub.cards || []).length, quiz: sub.quiz.length, answered, right };
  }

  function getWrongItems() {
    const items = [];
    DATA.forEach(sub => {
      (sub.quiz || []).forEach((q, i) => {
        const rec = state.answers[answerKey(sub.id, i)];
        if (rec && !rec.ok && q.type !== 'answer' && (q.o || q.a)) {
          items.push({ sub, i, q, rec });
        }
      });
    });
    return items;
  }
  function updateWrongCount() {
    if (wrongCountEl) wrongCountEl.textContent = String(getWrongItems().length);
  }

  /* ---------------- 首页 ---------------- */
  function renderDashboard() {
    currentSubject = null;
    app.className = '';
    app.style.removeProperty('--sc');
    document.title = '全科期末复习站 · 2026—2027学年上学期';
    const subs = DATA.filter(s => s.grade === state.grade);
    let totalPoints = 0, totalCards = 0, totalQuiz = 0, totalAns = 0, totalRight = 0;
    subs.forEach(s => {
      const st = subjectStats(s);
      totalPoints += st.points; totalCards += st.cards; totalQuiz += st.quiz;
      totalAns += st.answered; totalRight += st.right;
    });
    const cardsHtml = subs.map(sub => {
      const st = subjectStats(sub);
      const p = pct(st.answered, st.quiz);
      return `
        <article class="scard" style="--sc:${sub.color}">
          <div class="scard-head">
            <div class="scard-ico" aria-hidden="true">${sub.icon}</div>
            <div class="scard-title">
              <h3>${sub.subject}</h3>
              <span>${gradeLabel(sub.grade)} · ${sub.edition}</span>
            </div>
            <div class="scard-arrow" aria-hidden="true">→</div>
          </div>
          <div class="scope-line"><b>考查范围</b>${sub.scope}</div>
          <div class="scard-meta">
            <span>章节 <b>${st.units}</b></span><span>考点 <b>${st.points}</b></span><span>卡片 <b>${st.cards}</b></span><span>练习 <b>${st.quiz}</b></span>
          </div>
          <div class="scard-progress">
            <div class="scard-progress-top"><span>练习进度</span><span><b>${st.answered}/${st.quiz}</b> 题${st.answered ? ' · 正确率 ' + pct(st.right, st.answered) + '%' : ''}</span></div>
            <div class="pbar"><i style="width:${p}%"></i></div>
          </div>
          <button class="scard-btn" type="button" data-go="${sub.id}">进入${sub.subject}复习 →</button>
        </article>`;
    }).join('');
    const gradeTabs = [7, 8, 9].map(g => `<button type="button" class="grade-btn${state.grade === g ? ' active' : ''}" data-grade="${g}" role="tab" aria-selected="${state.grade === g}">${gradeLabel(g)}</button>`).join('');
    app.innerHTML = `
      <section class="home-hero">
        <div class="hero-inner">
          <div class="hero-copy">
            <span class="kicker">2026—2027学年上学期 · 初中期末教学测评</span>
            <h1>全科期末<span>复习站</span></h1>
            <p>按学校考查范围整理：一个网站看完全科考点、背熟核心卡片、刷透带解析的选择题。</p>
            <div class="hero-badges">
              <span class="hero-badge">📚 知识精讲</span><span class="hero-badge">⚡ 必背速查</span><span class="hero-badge">🃏 翻面卡片</span><span class="hero-badge">✏️ 即时解析</span><span class="hero-badge">📕 自动错题本</span>
            </div>
          </div>
          <div class="hero-stats" aria-label="当前年级数据概览">
            <div class="stat"><b>${subs.length}<span style="font-size:13px;font-weight:600"> 门</span></b><span>学科</span></div>
            <div class="stat"><b>${totalPoints}</b><span>考点条目</span></div>
            <div class="stat"><b>${totalCards}</b><span>记忆卡片</span></div>
            <div class="stat"><b>${totalQuiz}</b><span>练习题</span></div>
          </div>
        </div>
      </section>
      <div class="gradebar-row">
        <div class="gradebar" role="tablist" aria-label="选择年级">${gradeTabs}</div>
        <div class="grade-note"><b>${gradeLabel(state.grade)}</b> · 共 ${subs.length} 门学科 · 已答 <b>${totalAns}/${totalQuiz}</b> 题${totalAns ? ' · 正确率 <b>' + pct(totalRight, totalAns) + '%</b>' : ''}</div>
      </div>
      <section aria-label="学科目录">
        <h2 class="section-title"><span class="bar"></span>${gradeLabel(state.grade)} · 学科目录</h2>
        <p class="section-desc">点击学科进入：先读考点精讲，再用记忆卡片自测，最后做专项练习查漏补缺。</p>
        <div class="subject-grid">${cardsHtml}</div>
      </section>
      <section class="block-gap" aria-label="复习方法">
        <h2 class="section-title"><span class="bar"></span>三步复习法</h2>
        <p class="section-desc">每一科都按同一节奏推进，知识、记忆、练习一条龙。</p>
        <div class="how-grid">
          <div class="how-card"><div class="how-num">01</div><div><b>读薄知识</b><p>按章节/单元看“知识精讲”，抓关键词和易错点，先理解再记忆。</p></div></div>
          <div class="how-card"><div class="how-num">02</div><div><b>卡片速记</b><p>正面回忆、点开翻面核对；排队、通勤时也能快速过一遍。</p></div></div>
          <div class="how-card"><div class="how-num">03</div><div><b>刷题查漏</b><p>选择题即时判分并给出解析，做错的题自动进入错题本，考前专攻。</p></div></div>
        </div>
      </section>`;
  }

  /* ---------------- 学科页 ---------------- */
  function renderSubject(id) {
    const sub = subjectById(id);
    if (!sub) { location.hash = '#/'; return; }
    currentSubject = sub;
    state.grade = sub.grade; saveState();
    document.title = `${sub.subject} · ${gradeLabel(sub.grade)} | 全科期末复习站`;
    app.className = 'subject-page';
    app.style.setProperty('--sc', sub.color);
    const st = subjectStats(sub);
    const hasTools = (sub.tools || []).length > 0;
    app.innerHTML = `
      <section class="sub-hero">
        <div class="sub-hero-inner">
          <a class="crumb" href="#/">← 返回全科目录</a>
          <div class="sub-title-row">
            <div class="sub-ico" aria-hidden="true">${sub.icon}</div>
            <div>
              <h1>${sub.subject}</h1>
              <div class="sub-tags"><span class="tag sc">${gradeLabel(sub.grade)}</span><span class="tag">${sub.edition}</span><span class="tag">期末复习</span></div>
            </div>
          </div>
          <div class="sub-scope"><span class="lab">考查范围</span><span>${sub.scope}</span></div>
          <p class="sub-intro">${sub.intro}</p>
          <div class="sub-hero-stats">
            <span class="hstat"><b>${st.units}</b>章节/单元</span><span class="hstat"><b>${st.points}</b>考点条目</span><span class="hstat"><b>${st.cards}</b>记忆卡片</span><span class="hstat"><b>${st.quiz}</b>练习题</span>${hasTools ? '<span class="hstat"><b>' + sub.tools.length + '</b>互动工具</span>' : ''}
          </div>
        </div>
      </section>
      <nav class="subnav" aria-label="本页导航">
        <button type="button" data-scroll="sec-knowledge" class="active">📚 知识精讲</button>
        <button type="button" data-scroll="sec-sheets">⚡ 必背速查</button>
        <button type="button" data-scroll="sec-cards">🃏 记忆卡片</button>
        ${hasTools ? '<button type="button" data-scroll="sec-tools">🧮 互动演练</button>' : ''}
        <button type="button" data-scroll="sec-quiz">✏️ 专项练习</button>
      </nav>
      <section class="sub-section" id="sec-knowledge">
        <div class="section-head"><h2 class="section-title"><span class="bar"></span>知识精讲</h2><p>${st.units} 个章节/单元 · ${st.points} 个考点条目</p></div>
        <p class="section-desc">对照课本目录逐章过一遍，加粗部分是关键词，<code>公式/符号</code> 为答题规范表达。</p>
        <div class="unit-list">${renderUnits(sub)}</div>
      </section>
      <section class="sub-section" id="sec-sheets">
        <div class="section-head"><h2 class="section-title"><span class="bar"></span>必背速查</h2><p>${(sub.sheets || []).length} 组速记清单</p></div>
        <p class="section-desc">公式、时间线、答题模板、易混对比——考前十分钟快速过。</p>
        <div class="sheets-grid">${(sub.sheets || []).map(renderSheet).join('')}</div>
      </section>
      <section class="sub-section" id="sec-cards">
        <div class="section-head"><h2 class="section-title"><span class="bar"></span>记忆卡片</h2><p>${st.cards} 张 · 点击翻面</p></div>
        <p class="section-desc">先看正面在心里回忆，再点击卡片翻到背面核对；答不上的回到上面知识精讲补看。</p>
        <div class="cards-toolbar"><button type="button" class="btn btn-soft" data-flip-all>全部翻到背面</button><span class="cards-hint">也支持键盘：Tab 聚焦卡片，按 Enter / 空格翻面</span></div>
        <div class="cardzone">${renderCards(sub)}</div>
      </section>
      ${hasTools ? renderToolsSection(sub) : ''}
      <section class="sub-section" id="sec-quiz">
        <div class="section-head"><h2 class="section-title"><span class="bar"></span>专项练习</h2><p>${st.quiz} 道选择题 · 即时判分 + 解析</p></div>
        <p class="section-desc">点击选项立即判断对错并显示答案与解析；每题只能作答一次，做错的题会自动收入错题本。</p>
        ${renderQuiz(sub)}
      </section>`;
    bindSubject(sub);
    updateWrongCount();
    if (pendingTarget) {
      const target = pendingTarget; pendingTarget = null;
      requestAnimationFrame(() => {
        const el = document.getElementById(target) || document.getElementById('sec-quiz');
        if (el) {
          el.scrollIntoView({ behavior: 'smooth', block: 'start' });
          if (el.classList.contains('unit')) { el.classList.add('flash'); setTimeout(() => el.classList.remove('flash'), 1800); }
        }
      });
    } else {
      window.scrollTo(0, 0);
    }
  }

  function renderUnits(sub) {
    return sub.units.map((u, ui) => {
      const pts = u.k.map(p => {
        const example = Array.isArray(p) && p.length > 2 && p[2] ? `<div class="point-example"><span class="ex-label">例题</span>${sanitizeHtml(p[2])}</div>` : '';
        return `<div class="point"><div class="pt-h">${sanitizeHtml(p[0])}</div><div class="pt-t">${sanitizeHtml(p[1])}</div>${example}</div>`;
      }).join('');
      return `<article class="unit" id="${sub.id}-u${ui}">
        <div class="unit-head"><span class="unit-no">${String(ui + 1).padStart(2, '0')}</span><h3>${u.t}</h3></div>
        <div class="points">${pts}</div>
      </article>`;
    }).join('');
  }

  function renderSheet(sh) {
    const t = sh.type || 'list';
    let body = '';
    if (t === 'formula') {
      body = `<div class="formula-list">${sh.items.map(it => `<div class="formula-item"><div class="f-name">${it[0]}</div><div class="f-expr">${it[1]}</div>${it[2] ? `<div class="f-note">${it[2]}</div>` : ''}</div>`).join('')}</div>`;
    } else if (t === 'table') {
      body = `<div class="table-wrap"><table><thead><tr>${sh.headers.map(h => `<th>${h}</th>`).join('')}</tr></thead><tbody>${sh.rows.map(r => `<tr>${r.map(c => `<td>${c}</td>`).join('')}</tr>`).join('')}</tbody></table></div>`;
    } else if (t === 'timeline') {
      body = `<div class="timeline">${sh.items.map(it => `<div class="tl-item"><div class="tl-time">${it[0]}</div><div class="tl-title">${it[1]}</div><div class="tl-text">${it[2]}</div></div>`).join('')}</div>`;
    } else if (t === 'flow') {
      body = `<div class="flow">${sh.items.map((it, i) => `<div class="flow-step"><i>${i + 1}</i><span>${it}</span></div>` + (i < sh.items.length - 1 ? '<span class="flow-arrow" aria-hidden="true">→</span>' : '')).join('')}</div>`;
    } else {
      body = `<ul>${(sh.items || []).map(it => `<li>${it}</li>`).join('')}</ul>`;
    }
    return `<div class="sheet"><h4>${sh.title}</h4>${body}${sh.note ? `<p style="margin:10px 0 0;font-size:12px;color:var(--muted)">${sh.note}</p>` : ''}</div>`;
  }

  function renderCards(sub) {
    return (sub.cards || []).map((c, i) => {
      const unitIdx = Number.isInteger(c[2]) ? c[2] : -1;
      const linked = unitIdx >= 0 && unitIdx < sub.units.length;
      return `
      <div class="flip" tabindex="0" role="button" aria-label="记忆卡 ${i + 1}：${esc(stripHtml(c[0]))}，点击翻面${linked ? '，背面可跳转对应考点' : ''}">
        <div class="flip-inner">
          <div class="face front">
            <div class="f-tag">记忆卡 · ${String(i + 1).padStart(2, '0')}</div>
            <div class="f-main">${esc(c[0])}</div>
            <div class="f-foot"><span>先回忆，再翻面</span><span>点击 / Enter ↻</span></div>
          </div>
          <div class="face back">
            <div class="f-tag">参考答案</div>
            <div class="f-main">${esc(c[1])}</div>
            <div class="f-foot"><span>${sub.subject} · ${gradeLabel(sub.grade)}</span>${linked ? `<button type="button" class="btn btn-soft card-link" data-card-unit="${unitIdx}">查看对应考点 →</button>` : '<span>再点翻回</span>'}</div>
          </div>
        </div>
      </div>`;
    }).join('');
  }

  function renderToolsSection(sub) {
    const cards = sub.tools.map(tool => {
      const fields = tool.inputs.map(inp => `<label class="tool-field">${inp.label}<input type="number" step="any" class="tool-input" data-key="${inp.key}" value="${inp.value}"></label>`).join('');
      return `<div class="tool-card" data-tool="${tool.id}">
        <h4><span class="tool-ico">🧮</span>${tool.title}</h4>
        <p class="tool-desc">${tool.desc || '输入参数，点击计算，自动展示过程与结果。'}</p>
        ${tool.formula ? `<div class="tool-formula">${tool.formula}</div>` : ''}
        <div class="tool-inputs">${fields}</div>
        <div class="tool-actions"><button type="button" class="btn btn-primary" data-tool-run="${tool.id}">开始计算</button><span style="font-size:12px;color:var(--muted)">结果保留合理小数位</span></div>
        <div class="tool-result" aria-live="polite">填写参数后点击“开始计算”，这里会显示结果和演算步骤。</div>
      </div>`;
    }).join('');
    return `<section class="sub-section" id="sec-tools">
      <div class="section-head"><h2 class="section-title"><span class="bar"></span>互动演练</h2><p>${sub.tools.length} 个学科小工具 · 把公式用起来</p></div>
      <p class="section-desc">输入数据现场演算，帮助理解公式中各量的关系。工具只作学习验证，计算结果保留近似值。</p>
      <div class="tools-grid">${cards}</div>
    </section>`;
  }

  function renderQuiz(sub) {
    const filter = state.quizFilter[sub.id];
    const indices = (filter && filter.length) ? filter : sub.quiz.map((_, i) => i);
    const shown = indices.map(i => ({ q: sub.quiz[i], i }));
    const isFiltered = indices.length !== sub.quiz.length;
    let answered = 0, right = 0;
    shown.forEach(({ q, i }) => { const rec = state.answers[answerKey(sub.id, i)]; if (rec) { answered++; if (rec.ok) right++; } });
    const groups = [
      { type: 'choice', label: '选择题', items: [] },
      { type: 'fill', label: '填空题', items: [] },
      { type: 'answer', label: '解答题 / 综合题', items: [] }
    ];
    shown.forEach(({ q, i }) => {
      const t = q.type || 'choice';
      const g = groups.find(x => x.type === t);
      if (g) g.items.push({ q, i });
    });
    let no = 0;
    const blocks = groups.filter(g => g.items.length).map(g => {
      const items = g.items.map(({ q, i }) => {
        no++;
        const badge = `<span class="qtype">${g.label}</span>`;
        if (g.type === 'choice') {
          const opts = q.o.map((o, j) => `<button type="button" class="opt" data-i="${j}"><span class="ol">${LETTERS[j]}</span><span class="ot">${sanitizeHtml(o)}</span></button>`).join('');
          return `<div class="qcard" data-sid="${sub.id}" data-qi="${i}" data-type="choice">
            <div class="q-head"><span class="q-no">${no}</span>${badge}<div class="q-text">${sanitizeHtml(q.q)}</div></div>
            <div class="options">${opts}</div>
            <div class="expl"></div>
          </div>`;
        }
        if (g.type === 'fill') {
          return `<div class="qcard" data-sid="${sub.id}" data-qi="${i}" data-type="fill">
            <div class="q-head"><span class="q-no">${no}</span>${badge}<div class="q-text">${sanitizeHtml(q.q)}</div></div>
            <div class="fill-row"><input type="text" class="fill-input" placeholder="在此填写答案" autocomplete="off"><button type="button" class="btn btn-primary" data-fill-check>检查</button></div>
            <div class="expl"></div>
          </div>`;
        }
        return `<div class="qcard" data-sid="${sub.id}" data-qi="${i}" data-type="answer">
          <div class="q-head"><span class="q-no">${no}</span>${badge}<div class="q-text">${q.q}</div></div>
          <textarea class="answer-input" rows="3" placeholder="写出主要步骤和结论…"></textarea>
          <div class="answer-actions"><button type="button" class="btn btn-primary" data-answer-show>查看参考答案</button><span class="answer-hint">先独立完成，再对照参考答案自评。</span></div>
          <div class="answer-ref hidden"></div>
        </div>`;
      }).join('');
      return `<div class="quiz-group"><h3 class="quiz-group-title">${g.label}<span>${g.items.length} 题</span></h3>${items}</div>`;
    }).join('');
    return `<div class="quiz-top">
        <div class="quiz-score"><div><div class="big" id="quizBig">${right} / ${shown.length}</div><div class="lab">答对题数 / 当前题数${isFiltered ? '（随机抽题）' : ''}</div></div><div class="lab" id="quizInfo">已答 ${answered} 题 · 正确率 ${answered ? pct(right, answered) + '%' : '—'}</div></div>
        <div class="quiz-controls">
          <span class="qc-label">随机抽题检测：</span>
          <select class="qc-select" id="quizCount">
            <option value="10">10 题</option><option value="20">20 题</option><option value="30">30 题</option><option value="50">50 题</option><option value="0">全部题目</option>
          </select>
          <button type="button" class="btn btn-soft" data-random-quiz>🎲 随机抽题</button>
          <button type="button" class="btn btn-ghost" data-quiz-all>显示全部</button>
          ${isFiltered ? `<span class="qc-info">当前随机抽取 ${indices.length} / ${sub.quiz.length} 题，点“显示全部”恢复</span>` : ''}
        </div>
        <button type="button" class="btn btn-ghost" data-reset-quiz style="margin-top:8px">↺ 重做本学科</button>
      </div>
      <div class="quiz-list">${blocks}</div>
      <div class="quiz-done" id="quizDone"></div>`;
  }

  function bindSubject(sub) {
    // 还原已作答题目
    document.querySelectorAll('.qcard').forEach(card => {
      const qi = Number(card.dataset.qi);
      const q = sub.quiz[qi];
      const rec = state.answers[answerKey(sub.id, qi)];
      if (!rec) return;
      if (card.dataset.type === 'fill') markFill(card, q, rec.pick);
      else if (card.dataset.type === 'answer') markAnswer(card, q);
      else markQuestion(card, q, rec.pick);
    });
    updateQuizTop(sub);
    // 顶部导航滚动高亮
    if (activeObserver) { try { activeObserver.disconnect(); } catch (e) { /* ignore */ } activeObserver = null; }
    if ('IntersectionObserver' in window) {
      const buttons = Array.from(app.querySelectorAll('[data-scroll]'));
      const sections = Array.from(app.querySelectorAll('.sub-section'));
      activeObserver = new IntersectionObserver(entries => {
          entries.forEach(en => {
            if (en.isIntersecting) {
              buttons.forEach(b => b.classList.toggle('active', b.dataset.scroll === en.target.id));
            }
          });
        }, { rootMargin: '-150px 0px -62% 0px', threshold: 0 });
      sections.forEach(s => activeObserver.observe(s));
    }
  }

  function normText(s) { return String(s == null ? '' : s).trim().replace(/\s+/g, '').replace(/[，。；：、,.!?！？"'“”‘’（）()]/g, ''); }
  function markFill(card, q, text) {
    card.classList.add('done', 'fill-done');
    const input = card.querySelector('.fill-input');
    const btn = card.querySelector('[data-fill-check]');
    if (input) input.disabled = true;
    if (btn) btn.disabled = true;
    const ok = normText(input ? input.value : text) === normText(q.a);
    card.classList.toggle('fill-ok', ok);
    const ex = card.querySelector('.expl');
    ex.className = 'expl ' + (ok ? 'ok' : 'no');
    ex.innerHTML = `<div class="ex-title">${ok ? '✓ 回答正确' : '✗ 回答错误'}</div><div class="ex-body"><b>参考答案：</b>${sanitizeHtml(q.a)}<br>${sanitizeHtml(q.e)}</div>`;
  }
  function markAnswer(card, q) {
    card.classList.add('done');
    const input = card.querySelector('.answer-input');
    const btn = card.querySelector('[data-answer-show]');
    if (input) input.disabled = true;
    if (btn) btn.disabled = true;
    const ref = card.querySelector('.answer-ref');
    ref.className = 'answer-ref';
    ref.innerHTML = `<div class="ex-title">参考答案</div><div class="ex-body">${sanitizeHtml(q.a)}</div>`;
  }

  function markQuestion(card, q, pick) {
    card.classList.add('done');
    card.querySelectorAll('.opt').forEach(o => {
      const j = Number(o.dataset.i);
      o.disabled = true;
      o.classList.remove('correct', 'wrong', 'dim');
      if (j === q.a) o.classList.add('correct');
      else if (j === pick) o.classList.add('wrong');
      else o.classList.add('dim');
    });
    const ok = pick === q.a;
    const ex = card.querySelector('.expl');
    ex.className = 'expl ' + (ok ? 'ok' : 'no');
    const title = ok ? '✓ 回答正确' : `✗ 回答错误 · 你选了 ${LETTERS[pick]}，正确答案是 ${LETTERS[q.a]}`;
    ex.innerHTML = `<div class="ex-title">${title}</div><div class="ex-body">${sanitizeHtml(q.e)}</div>`;
  }

  function updateQuizTop(sub) {
    const filter = state.quizFilter[sub.id];
    const indices = (filter && filter.length) ? filter : sub.quiz.map((_, i) => i);
    let answered = 0, right = 0;
    indices.forEach(i => { const rec = state.answers[answerKey(sub.id, i)]; if (rec) { answered++; if (rec.ok) right++; } });
    const big = document.getElementById('quizBig');
    const info = document.getElementById('quizInfo');
    const done = document.getElementById('quizDone');
    if (!big) return;
    big.textContent = `${right} / ${indices.length}`;
    info.textContent = `已答 ${answered} 题 · 正确率 ${answered ? pct(right, answered) + '%' : '—'}`;
    if (done) {
      if (answered >= indices.length) {
        const wrong = answered - right;
        done.classList.add('show');
        done.innerHTML = `🎉 当前 ${indices.length} 题已全部完成，答对 ${right} 题。` + (wrong > 0 ? `做错的 ${wrong} 题已收进<a href="#/wrong" style="color:#047857;text-decoration:underline;font-weight:800">错题本</a>。` : '全部正确，再来一轮随机抽题巩固一下！');
      } else {
        done.classList.remove('show'); done.innerHTML = '';
      }
    }
  }

  function resetCurrentQuiz() {
    if (!currentSubject) return;
    Object.keys(state.answers).forEach(k => { if (k.indexOf(currentSubject.id + '#') === 0) delete state.answers[k]; });
    delete state.quizFilter[currentSubject.id];
    saveState();
    updateWrongCount();
    pendingTarget = 'sec-quiz';
    renderSubject(currentSubject.id);
  }

  /* ---------------- 互动工具 ---------------- */
  function fmt(n, d) {
    if (d === undefined) d = 4;
    if (!isFinite(n)) return '—';
    if (n !== 0 && (Math.abs(n) >= 1e8 || Math.abs(n) < 1e-5)) return n.toExponential(3);
    return String(Number(n.toFixed(d)));
  }
  function toolErr(msg) { return { ok: false, html: msg }; }
  function toolOk(main, steps) { return { ok: true, html: `<div class="res-main">${main}</div><div class="res-steps">${(steps || []).map(s => `<div>${s}</div>`).join('')}</div>` }; }
  const TOOLS = {
    linear(v) {
      if (v.a === 0) return toolErr('一次项系数 a 不能为 0：当 a = 0 时它不是一元一次方程。');
      const x = (v.c - v.b) / v.a;
      return toolOk(`x = <b>${fmt(x)}</b>`, [
        `原方程：${fmt(v.a)}x + (${fmt(v.b)}) = ${fmt(v.c)}`,
        `移项：${fmt(v.a)}x = ${fmt(v.c)} − (${fmt(v.b)}) = ${fmt(v.c - v.b)}`,
        `系数化为 1：x = ${fmt(v.c - v.b)} ÷ ${fmt(v.a)} = ${fmt(x)}`
      ]);
    },
    pythagoras(v) {
      if (!(v.a > 0 && v.b > 0)) return toolErr('直角三角形的两条直角边都必须大于 0。');
      const c = Math.sqrt(v.a * v.a + v.b * v.b);
      return toolOk(`c = <b>${fmt(c)}</b>`, [
        `勾股定理：a² + b² = c²`,
        `c² = ${fmt(v.a)}² + ${fmt(v.b)}² = ${fmt(v.a * v.a)} + ${fmt(v.b * v.b)} = ${fmt(v.a * v.a + v.b * v.b)}`,
        `c = √${fmt(v.a * v.a + v.b * v.b)} ≈ ${fmt(c)}（取算术平方根）`
      ]);
    },
    quadratic(v) {
      if (v.a === 0) return toolErr('二次项系数 a 不能为 0，否则不是一元二次方程。');
      const D = v.b * v.b - 4 * v.a * v.c;
      const basis = `a = ${fmt(v.a)}，b = ${fmt(v.b)}，c = ${fmt(v.c)}；Δ = b² − 4ac = ${fmt(D)}`;
      if (D < 0) return toolOk(`Δ &lt; 0，无实数根`, [basis, '因为判别式小于 0，方程在实数范围内无解。']);
      const sq = Math.sqrt(D);
      if (D === 0) {
        const x = -v.b / (2 * v.a);
        return toolOk(`x₁ = x₂ = <b>${fmt(x)}</b>`, [basis, `Δ = 0，有两个相等的实数根：x = −b / (2a) = ${fmt(-v.b)} / ${fmt(2 * v.a)} = ${fmt(x)}`]);
      }
      const x1 = (-v.b + sq) / (2 * v.a), x2 = (-v.b - sq) / (2 * v.a);
      const lo = Math.min(x1, x2), hi = Math.max(x1, x2);
      return toolOk(`x₁ = <b>${fmt(hi)}</b>，x₂ = <b>${fmt(lo)}</b>`, [
        basis, `Δ > 0，有两个不相等的实数根`,
        `x = ( −b ± √Δ ) / (2a) = ( ${fmt(-v.b)} ± ${fmt(sq)} ) / ${fmt(2 * v.a)}`,
        `x₁ = ${fmt(hi)}，x₂ = ${fmt(lo)}`
      ]);
    },
    speed(v) {
      if (!(v.t > 0)) return toolErr('时间 t 必须大于 0。');
      const vel = v.s / v.t;
      return toolOk(`v = <b>${fmt(vel)} m/s</b> ≈ ${fmt(vel * 3.6)} km/h`, [
        `速度公式：v = s / t`,
        `v = ${fmt(v.s)} m ÷ ${fmt(v.t)} s = ${fmt(vel)} m/s`,
        `换算：1 m/s = 3.6 km/h，所以 v ≈ ${fmt(vel * 3.6)} km/h`
      ]);
    },
    density(v) {
      if (!(v.V > 0)) return toolErr('体积 V 必须大于 0。');
      if (!(v.m >= 0)) return toolErr('质量 m 不能为负数。');
      const rho = v.m / v.V;
      return toolOk(`ρ = <b>${fmt(rho)} g/cm³</b> = ${fmt(rho * 1000)} kg/m³`, [
        `密度公式：ρ = m / V`,
        `ρ = ${fmt(v.m)} g ÷ ${fmt(v.V)} cm³ = ${fmt(rho)} g/cm³`,
        `单位换算：1 g/cm³ = 1×10³ kg/m³，所以 ρ = ${fmt(rho * 1000)} kg/m³`
      ]);
    },
    ohm(v) {
      if (!(v.R > 0)) return toolErr('电阻 R 必须大于 0，否则欧姆定律 I = U/R 无意义。');
      const I = v.U / v.R;
      return toolOk(`I = <b>${fmt(I)} A</b> = ${fmt(I * 1000)} mA`, [
        `欧姆定律：I = U / R`,
        `I = ${fmt(v.U)} V ÷ ${fmt(v.R)} Ω = ${fmt(I)} A`,
        `换算：1 A = 1000 mA，所以 I = ${fmt(I * 1000)} mA`
      ]);
    },
    power(v) {
      if (!(v.t > 0)) return toolErr('通电时间 t 必须大于 0。');
      const P = v.U * v.I, W = P * v.t;
      return toolOk(`P = <b>${fmt(P)} W</b>，W = <b>${fmt(W)} J</b>`, [
        `电功率：P = UI = ${fmt(v.U)} V × ${fmt(v.I)} A = ${fmt(P)} W`,
        `电功：W = UIt = ${fmt(v.U)} × ${fmt(v.I)} × ${fmt(v.t)} = ${fmt(W)} J`,
        `1 度电 = 1 kW·h = 3.6×10⁶ J，合 ${fmt(W / 3.6e6)} kW·h`
      ]);
    },
    massFraction(v) {
      if (!(v.ms >= 0)) return toolErr('溶质质量不能为负数。');
      if (!(v.mw > 0)) return toolErr('溶剂质量必须大于 0。');
      const total = v.ms + v.mw;
      const w = v.ms / total * 100;
      return toolOk(`溶质质量分数 = <b>${fmt(w, 2)}%</b>`, [
        `溶液质量 = 溶质质量 + 溶剂质量 = ${fmt(v.ms)} g + ${fmt(v.mw)} g = ${fmt(total)} g`,
        `溶质质量分数 = 溶质质量 / 溶液质量 × 100% = ${fmt(v.ms)} / ${fmt(total)} × 100% ≈ ${fmt(w, 2)}%`
      ]);
    }
  };

  function runTool(card, id) {
    const fn = TOOLS[id];
    if (!fn) return;
    const out = card.querySelector('.tool-result');
    const vals = {};
    card.querySelectorAll('.tool-input').forEach(inp => { vals[inp.dataset.key] = inp.value.trim() === '' ? NaN : Number(inp.value); });
    if (Object.values(vals).some(x => !isFinite(x))) {
      out.className = 'tool-result err';
      out.innerHTML = '请输入有效的数字后再计算。';
      return;
    }
    const res = fn(vals);
    out.className = 'tool-result ' + (res.ok ? 'ok' : 'err');
    out.innerHTML = res.html;
  }

  /* ---------------- 错题本 ---------------- */
  function renderWrongbook() {
    currentSubject = null;
    app.className = '';
    app.style.removeProperty('--sc');
    document.title = '错题本 | 全科期末复习站';
    const items = getWrongItems();
    let body;
    if (!items.length) {
      body = `<div class="empty"><span class="emoji">🎉</span><h3>错题本目前是空的</h3><p>做完学科专项练习后，答错的题会自动收进这里，方便考前集中重看。</p><a class="btn btn-primary" href="#/" style="--sc:#2563eb">返回全科目录</a></div>`;
    } else {
      const groups = {};
      items.forEach(it => { (groups[it.sub.id] = groups[it.sub.id] || []).push(it); });
      let html = '';
      Object.keys(groups).forEach(sid => {
        const arr = groups[sid]; const sub = arr[0].sub;
        html += `<div class="wrong-group" style="--sc:${sub.color}">
          <h2 class="wrong-group-head"><span class="dot"></span>${sub.icon} ${gradeLabel(sub.grade)} · ${sub.subject}<span class="count">${arr.length} 道错题</span></h2>
          ${arr.map(it => {
            const q = it.q, pick = it.rec.pick;
            return `<div class="wq">
              <div class="wq-q">${it.i + 1}. ${q.q}</div>
              <div class="wq-row"><span class="wq-your">你的答案：${q.o ? `${LETTERS[pick]}. ${sanitizeHtml(q.o[pick])}` : pick || '（未填写）'}</span><span class="wq-right">正确答案：${q.o ? `${LETTERS[q.a]}. ${sanitizeHtml(q.o[q.a])}` : sanitizeHtml(q.a)}</span></div>
              <div class="wq-exp">解析：${sanitizeHtml(q.e)}</div>
              <button type="button" class="wq-link" data-wrong-go="${sub.id}">回到《${gradeLabel(sub.grade)} ${sub.subject}》查看对应考点与练习 →</button>
            </div>`;
          }).join('')}
        </div>`;
      });
      body = html;
    }
    app.innerHTML = `<section class="wrong-hero">
        <a class="crumb" href="#/" style="color:var(--muted)">← 返回全科目录</a>
        <h1>📕 错题本</h1>
        <p>这里自动汇总你在全站做错的选择题（共 <b>${items.length}</b> 题）。对照“你的答案 / 正确答案 / 解析”逐题订正，再回到对应学科复习。</p>
        ${items.length ? '<div style="margin-top:12px"><button type="button" class="btn btn-ghost" data-clear-wrong>清空错题记录（题目将恢复为未作答）</button></div>' : ''}
      </section>${body}`;
    if (pendingTarget) {
      const target = pendingTarget; pendingTarget = null;
      requestAnimationFrame(() => {
        const el = document.getElementById(target);
        if (el) { el.scrollIntoView({ behavior: 'smooth', block: 'start' }); if (el.classList.contains('unit')) { el.classList.add('flash'); setTimeout(() => el.classList.remove('flash'), 1800); } }
      });
    } else window.scrollTo(0, 0);
  }

  function goSubject(id, target) {
    const sub = subjectById(id);
    if (!sub) return;
    state.grade = sub.grade; saveState();
    pendingTarget = target || null;
    const wanted = '#/subject/' + id;
    hideSearch();
    if (location.hash === wanted) renderSubject(id);
    else location.hash = wanted;
  }

  /* ---------------- 搜索 ---------------- */
  function buildIndex() {
    searchIndex = [];
    DATA.forEach(sub => {
      sub.units.forEach((u, ui) => {
        u.k.forEach(p => searchIndex.push({ sub, cat: '考点', title: stripHtml(p[0]), text: stripHtml(p[1]), target: `${sub.id}-u${ui}` }));
      });
      (sub.sheets || []).forEach(sh => {
        const st = sh.type || 'list';
        if (st === 'table') {
          sh.rows.forEach(r => searchIndex.push({ sub, cat: '必背', title: stripHtml(sh.title), text: stripHtml(r.join(' · ')), target: 'sec-sheets' }));
        } else if (st === 'timeline') {
          sh.items.forEach(it => searchIndex.push({ sub, cat: '必背', title: stripHtml(it[1]), text: stripHtml(it[0] + ' ' + it[2]), target: 'sec-sheets' }));
        } else if (st === 'formula') {
          sh.items.forEach(it => searchIndex.push({ sub, cat: '必背', title: stripHtml(it[0]), text: stripHtml(it[1] + ' ' + (it[2] || '')), target: 'sec-sheets' }));
        } else {
          (sh.items || []).forEach(it => searchIndex.push({ sub, cat: '必背', title: stripHtml(sh.title), text: stripHtml(it), target: 'sec-sheets' }));
        }
      });
      (sub.cards || []).forEach(c => searchIndex.push({ sub, cat: '卡片', title: stripHtml(c[0]), text: stripHtml(c[1]), target: 'sec-cards' }));
    });
  }
  function hideSearch() { searchResults.classList.remove('open'); searchResults.innerHTML = ''; searchInput.setAttribute('aria-expanded', 'false'); }
  function onSearch() {
    const q = searchInput.value.trim().toLowerCase();
    if (!q) { hideSearch(); return; }
    const terms = q.split(/\s+/).filter(Boolean);
    lastHits = searchIndex.filter(it => { const hay = (it.title + ' ' + it.text).toLowerCase(); return terms.every(t => hay.includes(t)); });
    const hits = lastHits.slice(0, 16);
    if (!hits.length) {
      searchResults.innerHTML = '<div class="sr-empty">没有找到相关知识点，试试更简短的关键词。</div>';
    } else {
      searchResults.innerHTML = hits.map((it, i) => {
        const idx = lastHits.indexOf(it);
        return `<button type="button" class="sr-item" data-hit="${idx}" style="--sc:${it.sub.color}">
          <div class="sr-meta"><span class="sr-tag">${gradeLabel(it.sub.grade)} ${it.sub.subject}</span><span class="sr-cat">${it.cat}</span><span class="sr-title">${esc(it.title)}</span></div>
          <div class="sr-text">${esc(it.text.slice(0, 86))}${it.text.length > 86 ? '…' : ''}</div>
        </button>`;
      }).join('') + (lastHits.length > hits.length ? `<div class="sr-empty" style="padding:8px">还有 ${lastHits.length - hits.length} 条结果，请输入更具体的关键词</div>` : '');
    }
    searchResults.classList.add('open'); searchInput.setAttribute('aria-expanded', 'true');
  }

  /* ---------------- 事件 ---------------- */
  app.addEventListener('click', function (e) {
    const gradeBtn = e.target.closest('[data-grade]');
    if (gradeBtn) { state.grade = Number(gradeBtn.dataset.grade); saveState(); renderDashboard(); return; }
    const go = e.target.closest('[data-go]');
    if (go) { location.hash = '#/subject/' + go.dataset.go; return; }
    const cardLink = e.target.closest('.card-link');
    if (cardLink) {
      const unitIdx = Number(cardLink.dataset.cardUnit);
      const target = currentSubject && currentSubject.units[unitIdx] ? `${currentSubject.id}-u${unitIdx}` : 'sec-knowledge';
      pendingTarget = target;
      const el = document.getElementById(target);
      if (el) { el.scrollIntoView({ behavior: 'smooth', block: 'start' }); el.classList.add('flash'); setTimeout(() => el.classList.remove('flash'), 1800); }
      return;
    }
    const flip = e.target.closest('.flip');
    if (flip) { flip.classList.toggle('on'); return; }
    const scrollBtn = e.target.closest('[data-scroll]');
    if (scrollBtn) {
      const el = document.getElementById(scrollBtn.dataset.scroll);
      if (el) el.scrollIntoView({ behavior: 'smooth', block: 'start' });
      return;
    }
    const flipAll = e.target.closest('[data-flip-all]');
    if (flipAll) {
      const cards = Array.from(document.querySelectorAll('.cardzone .flip'));
      const toBack = cards.some(c => !c.classList.contains('on'));
      cards.forEach(c => c.classList.toggle('on', toBack));
      flipAll.textContent = toBack ? '全部翻回正面' : '全部翻到背面';
      return;
    }
    const opt = e.target.closest('.qcard .opt');
    if (opt) {
      if (opt.disabled) return;
      const card = opt.closest('.qcard'); const sub = subjectById(card.dataset.sid); const qi = Number(card.dataset.qi);
      if (!sub) return;
      const key = answerKey(sub.id, qi);
      if (state.answers[key]) return;
      const pick = Number(opt.dataset.i); const q = sub.quiz[qi]; const ok = pick === q.a;
      state.answers[key] = { pick, ok }; saveState();
      markQuestion(card, q, pick); updateQuizTop(sub); updateWrongCount();
      return;
    }
    const fillBtn = e.target.closest('[data-fill-check]');
    if (fillBtn) {
      const card = fillBtn.closest('.qcard'); const sub = subjectById(card.dataset.sid); const qi = Number(card.dataset.qi);
      if (!sub) return;
      const key = answerKey(sub.id, qi);
      if (state.answers[key]) return;
      const input = card.querySelector('.fill-input');
      const q = sub.quiz[qi];
      const ok = normText(input.value) === normText(q.a);
      state.answers[key] = { pick: input.value, ok }; saveState();
      markFill(card, q, input.value); updateQuizTop(sub); updateWrongCount();
      return;
    }
    const answerBtn = e.target.closest('[data-answer-show]');
    if (answerBtn) {
      const card = answerBtn.closest('.qcard'); const sub = subjectById(card.dataset.sid); const qi = Number(card.dataset.qi);
      if (!sub) return;
      const key = answerKey(sub.id, qi);
      if (state.answers[key]) return;
      state.answers[key] = { pick: 'viewed', ok: false }; saveState();
      markAnswer(card, sub.quiz[qi]); updateQuizTop(sub); updateWrongCount();
      return;
    }
    const randomBtn = e.target.closest('[data-random-quiz]');
    if (randomBtn) {
      if (!currentSubject) return;
      const sel = document.getElementById('quizCount');
      const n = Number(sel ? sel.value : 10);
      const total = currentSubject.quiz.length;
      const count = n === 0 ? total : Math.min(n, total);
      const pool = currentSubject.quiz.map((_, i) => i);
      while (pool.length > count) pool.splice(Math.floor(Math.random() * pool.length), 1);
      state.quizFilter[currentSubject.id] = pool;
      saveState();
      renderSubject(currentSubject.id);
      return;
    }
    const allBtn = e.target.closest('[data-quiz-all]');
    if (allBtn) {
      if (!currentSubject) return;
      delete state.quizFilter[currentSubject.id];
      saveState();
      renderSubject(currentSubject.id);
      return;
    }
    const resetBtn = e.target.closest('[data-reset-quiz]');
    if (resetBtn) { resetCurrentQuiz(); return; }
    const runBtn = e.target.closest('[data-tool-run]');
    if (runBtn) { const card = runBtn.closest('.tool-card'); runTool(card, runBtn.dataset.toolRun); return; }
    const wgo = e.target.closest('[data-wrong-go]');
    if (wgo) { goSubject(wgo.dataset.wrongGo, 'sec-quiz'); return; }
    const clear = e.target.closest('[data-clear-wrong]');
    if (clear) {
      Object.keys(state.answers).forEach(k => { if (state.answers[k] && !state.answers[k].ok) delete state.answers[k]; });
      saveState(); updateWrongCount(); renderWrongbook();
      return;
    }
  });
  app.addEventListener('keydown', function (e) {
    if ((e.key === 'Enter' || e.key === ' ') && e.target.classList && e.target.classList.contains('flip')) {
      e.preventDefault(); e.target.classList.toggle('on');
    }
  });
  searchInput.addEventListener('input', onSearch);
  searchInput.addEventListener('focus', function () { if (searchInput.value.trim()) onSearch(); });
  searchInput.addEventListener('keydown', function (e) { if (e.key === 'Escape') { searchInput.value = ''; hideSearch(); searchInput.blur(); } });
  searchResults.addEventListener('click', function (e) {
    const btn = e.target.closest('[data-hit]'); if (!btn) return;
    const hit = lastHits[Number(btn.dataset.hit)]; if (!hit) return;
    searchInput.value = '';
    goSubject(hit.sub.id, hit.target);
  });
  document.addEventListener('click', function (e) { if (!e.target.closest('#searchbox')) hideSearch(); });

  /* ---------------- 路由与启动 ---------------- */
  function route() {
    if (activeObserver) { try { activeObserver.disconnect(); } catch (e) { /* ignore */ } activeObserver = null; }
    const hash = location.hash || '#/';
    if (hash.indexOf('#/subject/') === 0) {
      renderSubject(decodeURIComponent(hash.slice('#/subject/'.length)));
    } else if (hash.indexOf('#/wrong') === 0) {
      renderWrongbook();
    } else {
      renderDashboard(); window.scrollTo(0, 0);
    }
    updateWrongCount();
  }
  buildIndex();
  window.addEventListener('hashchange', route);
  route();
})();

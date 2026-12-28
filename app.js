(()=>{'use strict';
const B=window.BANK, $=s=>document.querySelector(s), E=s=>String(s??'').replace(/[&<>"']/g,x=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[x]));
const offlineMessages = {
  preparing: '正在下载离线题库…',
  ready: '题库已下载，可离线练习',
  failed: '离线题库下载失败，请联网后刷新重试',
  unavailable: '当前打开方式不支持下载离线题库'
};
let offlineStatus = 'preparing';

function setOfflineStatus(status) {
  offlineStatus = status;
  document.querySelectorAll('[data-offline-status]').forEach(element => {
    element.textContent = offlineMessages[status];
  });
}

async function prepareOffline() {
  if (location.protocol === 'file:' || !navigator.serviceWorker) {
    setOfflineStatus('unavailable');
    return;
  }

  try {
    const revision = $('meta[name="study-room-shell"]').content;
    const workerUrl = new URL('./sw.js?v=' + revision, document.baseURI);
    const registration = await navigator.serviceWorker.register(workerUrl, {
      updateViaCache: 'none'
    });
    const markReady = async () => {
      const worker = navigator.serviceWorker.controller;
      if (worker?.scriptURL !== workerUrl.href) return;
      if (worker.state !== 'activated') {
        worker.addEventListener('statechange', checkReady, { once: true });
        return;
      }
      const cachedPage = await caches.match(registration.scope, {
        cacheName: 'seven-course-study-room-' + revision
      });
      if (cachedPage) setOfflineStatus('ready');
    };
    const checkReady = () => markReady().catch(() => setOfflineStatus('failed'));
    const watchInstall = () => {
      const installing = registration.installing;
      installing?.addEventListener('statechange', () => {
        if (installing.state === 'redundant') setOfflineStatus('failed');
      });
    };
    watchInstall();
    registration.addEventListener('updatefound', watchInstall);
    navigator.serviceWorker.addEventListener('controllerchange', checkReady);
    await navigator.serviceWorker.ready;
    await markReady();
  } catch {
    setOfflineStatus('failed');
  }
}

const storageKey='study-room-v1',courseGlyphs={psych:'心',lang:'字',theory:'论',modern:'今',edu:'教',ancient:'古',foreign:'外'};
let saved={};try{saved=JSON.parse(localStorage.getItem(storageKey)||'{}')}catch{}
let records=saved.records&&typeof saved.records==='object'?saved.records:{},last=saved.last||{},view='home',subject=B.courses.some(c=>c.id===last.subject)?last.subject:'psych',stage=[1,2,3,4].includes(last.stage)?last.stage:1,module='全部专题',filter='all',queue=[],pos=0,answer='',result=null,showRef=false,selected='',session=0,sessionRight=0;
const full=B.questions, long=B.longQuestions, all=[...full,...long], IDs=new Set(all.map(q=>q.id));
const desc=['','第一遍知识输入','带提示回忆','无提示主动提取','完整组织答案'];
const getCourse=id=>B.courses.find(c=>c.id===id),qid=(q,s=stage)=>q.id+':'+s;
const save=()=>{last={subject,stage,module,id:queue[pos]?.id||last.id};try{localStorage.setItem(storageKey,JSON.stringify({records,last}))}catch{toast('本机存储不可用，请导出备份')}};
function toast(s){$('#toast').textContent=s;$('#toast').classList.add('visible');clearTimeout(toast.timer);toast.timer=setTimeout(()=>$('#toast').classList.remove('visible'),1800)}
function questions(c=subject,st=stage){return(st===4?long:full).filter(q=>q.subject===c)}
function progress(c,st){let qs=questions(c,st),master=qs.filter(q=>records[qid(q,st)]?.ok).length,tried=qs.filter(q=>records[qid(q,st)]).length;return{master,tried,total:qs.length,percent:qs.length?Math.round(master/qs.length*100):0}}
function mistakes(){return Object.entries(records).filter(([k,r])=>!r.ok&&IDs.has(k.split(':')[0])).map(([k,r])=>({q:all.find(x=>x.id===k.split(':')[0]),stage:Number(k.split(':')[1]),r,key:k})).sort((a,b)=>b.r.at-a.r.at)}
function pastToday(){let start=new Date();start.setHours(0,0,0,0);return Object.values(records).filter(r=>r.at>=start.getTime()).length}
function renderNav(){const wrong=mistakes().length;$('#nav').innerHTML='<button data-view="home" class="'+(view==='home'?'active':'')+'"><span class="nav-icon">⌂</span> 学习首页</button><button data-view="wrong" class="'+(view==='wrong'?'active':'')+'"><span class="nav-icon">◎</span> 错题本 <span class="nav-count numbers">'+wrong+'</span></button><div class="nav-title">我的课程</div>'+B.courses.map(c=>'<button class="'+(view==='practice'&&subject===c.id?'active':'')+'" data-course="'+c.id+'"><span class="nav-icon">'+courseGlyphs[c.id]+'</span>'+E(c.name)+'</button>').join('');document.querySelectorAll('.mobile-nav button').forEach(b=>b.classList.toggle('active',b.dataset.view===view))}
const numberSpan = value => '<span class="numbers">' + E(value) + '</span>';

function renderHome() {
  const course = getCourse(subject);
  const current = progress(subject, stage);
  const mastered = Object.values(records).filter(record => record.ok).length;
  const stats = [['今日练过', pastToday()], ['已通过题次', mastered], ['待复习错题', mistakes().length]];

  $('#main').innerHTML = `
    <h1>七科练习室</h1>
    <p class="intro" data-offline-status role="status">${offlineMessages[offlineStatus]}</p>
    <section class="hero" aria-label="继续学习">
      <div>
        <h2>${E(course.name)} · ${numberSpan('L' + stage)}</h2>
        <p>${E(desc[stage])} · 已通过 ${numberSpan(current.master)} / ${numberSpan(current.total)}</p>
      </div>
      <button class="primary" data-action="continue">开始练习</button>
    </section>
    <div class="stats">${stats.map(([label, value]) => `<div class="stat">
      <span>${label}</span><strong class="numbers">${value}</strong>
    </div>`).join('')}</div>
    <div class="section-head">
      <h2>全部课程</h2>
      <p class="muted">${numberSpan(full.length)} 个小考点 · ${numberSpan(long.length)} 道大题</p>
    </div>
    <div class="courses">${B.courses.map(course => {
      const first = progress(course.id, 1);
      const lastStage = progress(course.id, 4);
      return `<button class="course-card" data-course="${course.id}">
        <span class="course-title">${E(course.name)}</span>
        <span class="muted">${numberSpan(first.total)} 小考点 · ${numberSpan(lastStage.total)} 大题</span>
        <span class="progress" aria-hidden="true"><i style="width:${first.percent}%"></i></span>
        <span class="course-foot">首轮掌握 ${numberSpan(first.master)} / ${numberSpan(first.total)}</span>
        <span class="mini-grid">${[1, 2, 3, 4].map(level =>
          `<span class="numbers">L${level} ${progress(course.id, level).percent}%</span>`).join('')}</span>
      </button>`;
    }).join('')}</div>`;
}
function resetQ() {
  answer = '';
  selected = '';
  result = null;
  showRef = false;
  for (const id of ['practice-panels', 'practice-question', 'practice-question-scroll', 'practice-feedback']) {
    const panel = document.getElementById(id);
    if (panel) panel.scrollTop = 0;
  }
}
function makeQueue(resumeId){let qs=questions();if(module!=='全部专题')qs=qs.filter(q=>q.module===module);if(filter==='unseen')qs=qs.filter(q=>!records[qid(q)]);if(filter==='wrong')qs=qs.filter(q=>records[qid(q)]&&!records[qid(q)].ok);if(filter==='unmastered')qs=qs.filter(q=>!records[qid(q)]?.ok);queue=qs;pos=Math.max(0,queue.findIndex(q=>q.id===resumeId));resetQ();session=0;sessionRight=0}
function start(c=subject,st=stage,focusId=null,mode='all'){subject=c;stage=st;filter=mode;module='全部专题';view='practice';makeQueue(focusId);save();render()}
function hash(s){let n=0;for(let c of s)n=(n*31+c.charCodeAt(0))|0;return n>>>0}
function choices(q){return [q.answer,...q.options].sort((a,b)=>hash(q.id+a+stage)-hash(q.id+b+stage))}
function mountPractice(main) {
  main.innerHTML = `
    <div class="practice-layout">
      <header class="practice-top">
        <div>
          <h1 id="practice-title"></h1>
          <p class="muted" id="practice-mastered"></p>
        </div>
        <details class="practice-settings">
          <summary>筛选练习</summary>
          <div class="practice-filters">
            <label>课程<select id="subject"></select></label>
            <label>专题<select id="module"></select></label>
            <label>练习范围<select id="filter"></select></label>
          </div>
        </details>
      </header>
      <div class="practice-stages" role="group" aria-label="练习阶段">
        ${['选择', '词库', '填空', '大题'].map((label, index) => `
          <button data-stage="${index + 1}" aria-pressed="false">
            <small class="numbers">L${index + 1}</small> ${label}
          </button>`).join('')}
      </div>
      <div class="practice-meta" id="practice-meta">
        <span id="practice-position" role="status"></span>
        <div class="practice-meter" aria-hidden="true"><i></i></div>
        <span id="practice-score"></span>
      </div>
      <div class="practice-workspace" id="practice-workspace">
        <div class="practice-panels" id="practice-panels">
          <section class="practice-panel" id="practice-question" aria-label="题目" tabindex="0">
            <div id="practice-question-scroll">
              <h2 class="practice-panel-title">题目</h2>
              <article id="practice-question-content"></article>
            </div>
          </section>
          <section class="practice-panel" id="practice-feedback" aria-label="答案与解析" tabindex="0">
            <h2 class="practice-panel-title">答案与解析</h2>
            <div id="practice-feedback-content"></div>
          </section>
        </div>
        <div class="practice-answer-slot" id="practice-answer-slot" hidden>
          <div class="practice-answer-entry" id="practice-answer-entry"></div>
        </div>
      </div>
      <span class="visually-hidden" id="practice-feedback-status" role="status"></span>
      <div class="empty practice-empty" id="practice-empty" hidden>
        <h2>这个范围没有待练题目</h2>
        <p>可以切换专题或练习范围。</p>
        <button class="primary" data-action="all">查看全部题目</button>
      </div>
      <footer class="practice-footer" id="practice-footer">
        <button class="secondary" data-action="prev">上一题</button>
        <button class="secondary" data-action="retry">重做</button>
        <span class="kbd" id="practice-shortcuts"></span>
        <button class="primary" data-action="next">下一题</button>
      </footer>
    </div>`;
}

function updateSelect(id, options, value) {
  const select = document.getElementById(id);
  if (select.options.length !== options.length ||
      options.some(([key], index) => select.options[index].value !== key)) {
    select.replaceChildren(...options.map(([key, label]) => new Option(label, key)));
  }
  select.value = value;
}

function stemHTML(q) {
  return E(q.stem).replaceAll('□', '<span class="blank">____</span>');
}

function renderQuestion(q) {
  const question = `
    <h3 class="stem">${stage === 4 ? E(q.prompt) : stemHTML(q)}</h3>
    <div class="q-meta"><span class="tag">${E(q.module)}</span><span class="source" title="${E(q.source)}">${E(q.source)}</span></div>`;

  if (stage === 1) {
    return question + '<div class="options">' + choices(q).map((option, index) => {
      const state = !result ? '' : option === q.answer ? 'correct' : option === selected ? 'wrong' : '';
      const mark = state === 'correct' ? '✓' : state === 'wrong' ? '×' : '';
      const label = state === 'correct' ? '正确答案' : '你的选项，答错了';
      return `<button class="option ${state}" data-option="${E(option)}" ${result ? 'disabled' : ''}>
        <span class="letter">${'ABCD'[index]}</span><span class="option-text">${E(option)}</span>
        ${mark ? `<span class="choice-mark" aria-hidden="true">${mark}</span><span class="visually-hidden">${label}</span>` : ''}
      </button>`;
    }).join('') + '</div>';
  }

  if (stage === 4) return question;

  const words = stage === 2 ? '<div class="wordbank">' + choices(q).map(option =>
    `<button class="word" data-word="${E(option)}" ${result ? 'disabled' : ''}>${E(option)}</button>`
  ).join('') + '</div>' : '';
  const reveal = result ? '' : '<button class="secondary" data-action="reveal">想不起来</button>';
  return question + words + reveal;
}

function renderAnswerEntry() {
  if (stage === 4) {
    return `
      <textarea id="answer" rows="5" aria-label="作答" placeholder="用自己的语言分点作答。">${E(answer)}</textarea>
      <div class="actions">
        <button class="secondary" data-action="reference">${showRef ? '收起参考' : '查看参考答案'}</button>
        <button class="${showRef ? 'secondary' : 'primary'}" data-action="grade">核对关键词</button>
      </div>`;
  }
  return `
    <input class="answer-input" id="answer" aria-label="作答" placeholder="输入关键词" enterkeyhint="done"
      value="${E(answer)}" autocomplete="off" ${result ? 'disabled' : ''}>
    ${result ? '' : '<button class="primary" data-action="check">检查答案</button>'}`;
}

function renderFeedback(q) {
  if (!(stage === 4 ? showRef : result)) {
    return '<p class="practice-placeholder">作答后在这里查看答案和解析。</p>';
  }

  if (stage !== 4) {
    const good = result.ok;
    return `<div class="feedback ${good ? 'good' : 'bad'}">
      <strong>${good ? '答对了' : result.reveal ? '已显示答案' : '再复习一下'}</strong>
      <p><b>答案</b>　${E(q.answer)}</p>
    </div>
    <div class="practice-explanation">${E(q.explanation)}</div>
    ${stage !== 1 && !good && !result.reveal ?
      '<button class="secondary" data-action="self-correct">表达不同，意思正确</button>' : ''}`;
  }

  const keys = q.keywords || [];
  const normalizedAnswer = norm(answer);
  const hits = keys.filter(key => normalizedAnswer.includes(norm(key)));
  return `
    <div class="reference">${E(q.reference)}</div>
    ${keys.length ? `<p class="practice-keywords">匹配到 ${numberSpan(hits.length)} / ${numberSpan(keys.length)} 个关键词</p>
      <div class="wordbank">${keys.map(key => `<span class="practice-keyword ${hits.includes(key) ? 'hit' : 'miss'}">${E(key)}</span>`).join('')}</div>` : ''}
    <p class="muted">对照参考答案，自评掌握情况。</p>
    <div class="actions">
      <button class="secondary" data-action="long-wrong">还需复习</button>
      <button class="secondary" data-action="long-ok">已掌握</button>
    </div>
    ${result ? `<p class="practice-recorded" role="status">已记录：${result.ok ? '通过' : '待复习'}</p>` : ''}`;
}

function renderPractice() {
  const main = $('#main');
  if (!main.querySelector('.practice-layout')) mountPractice(main);

  const course = getCourse(subject);
  const current = progress(subject, stage);
  const topics = [...new Set(questions().map(question => question.module))];
  const q = queue[pos];
  $('#practice-title').textContent = course.name;
  $('#practice-mastered').innerHTML = `已掌握 ${numberSpan(current.master)} / ${numberSpan(current.total)}`;
  document.querySelectorAll('.practice-stages button').forEach(button => {
    button.setAttribute('aria-pressed', String(Number(button.dataset.stage) === stage));
  });
  updateSelect('subject', B.courses.map(c => [c.id, c.name]), subject);
  updateSelect('module', ['全部专题', ...topics].map(topic => [topic, topic]), module);
  updateSelect('filter', [
    ['all', '全部题目'], ['unseen', '未练过'], ['unmastered', '未通过'], ['wrong', '仅错题']
  ], filter);
  $('.practice-settings').classList.toggle('is-filtered', module !== '全部专题' || filter !== 'all');

  $('#practice-empty').hidden = Boolean(q);
  for (const id of ['practice-meta', 'practice-workspace', 'practice-footer']) {
    document.getElementById(id).hidden = !q;
  }
  if (!q) return;

  $('#practice-position').innerHTML = `第 ${numberSpan(pos + 1)} / ${numberSpan(queue.length)} 题`;
  $('#practice-score').innerHTML = `本轮 ${numberSpan(sessionRight)} / ${numberSpan(session)} 通过`;
  $('.practice-meter i').style.transform = `scaleX(${(pos + Number(Boolean(result || showRef))) / queue.length})`;

  const hasAnswerEntry = stage !== 1;
  $('#practice-workspace').classList.toggle('has-answer', hasAnswerEntry);
  placePracticeAnswer();
  const slot = $('#practice-answer-slot');
  slot.hidden = !hasAnswerEntry;
  slot.classList.toggle('practice-long-slot', stage === 4);
  const entry = $('#practice-answer-entry');
  entry.classList.toggle('practice-long-entry', stage === 4);
  entry.innerHTML = hasAnswerEntry ? renderAnswerEntry() : '';
  $('#practice-question-content').innerHTML = renderQuestion(q);
  $('#practice-feedback-content').innerHTML = renderFeedback(q);
  $('#practice-panels').classList.toggle('has-feedback', Boolean(stage === 4 ? showRef : result));
  let announcement = '';
  if (stage === 4 && showRef) announcement = '已显示参考答案';
  if (stage !== 4 && result) {
    announcement = result.ok ? '答对了，已显示解析' : '答错了，已显示解析';
    if (result.reveal) announcement = '已显示答案';
  }
  const status = $('#practice-feedback-status');
  if (status.textContent !== announcement) status.textContent = announcement;
  $('[data-action="prev"]').disabled = pos === 0;
  const next = $('[data-action="next"]');
  const keyboardActionPrimary = stage === 4 ? !showRef : stage !== 1 && !result;
  next.classList.toggle('primary', !keyboardActionPrimary);
  next.classList.toggle('secondary', keyboardActionPrimary);
  next.textContent = pos === queue.length - 1 ? '完成本轮' : '下一题';
  $('#practice-shortcuts').textContent = stage === 1 ? 'A–D 选择　Enter 继续' : stage < 4 ? 'Enter 检查 / 继续' : '';
}

const compactPractice = window.matchMedia('(max-width: 880px), (pointer: coarse)');
const isIOS = /iPad|iPhone|iPod/.test(navigator.userAgent) ||
  (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1);
let practiceWidth = 0;
let restingViewportHeight = 0;
let answerDockFrame = 0;
let keyboardOpen = false;
let pendingFocus = null;
let answerTouch = null;

function placePracticeAnswer() {
  const slot = $('#practice-answer-slot');
  const host = compactPractice.matches ? $('#practice-workspace') : $('#practice-question');
  if (slot.parentElement !== host) host.append(slot);
}

function sizePracticeFrame() {
  const style = document.body.style;
  if (view !== 'practice' || !compactPractice.matches) {
    practiceWidth = 0;
    style.removeProperty('--practice-frame-height');
    return;
  }

  const width = document.documentElement.clientWidth;
  if (width === practiceWidth) return;
  practiceWidth = width;
  style.removeProperty('--practice-frame-height');
  const frameHeight = document.body.clientHeight;
  style.setProperty('--practice-frame-height', `${frameHeight}px`);
  restingViewportHeight = Math.max(frameHeight, window.visualViewport?.height ?? 0);
}

function releasePendingFocus() {
  if (!pendingFocus) return;
  const { field, timeout } = pendingFocus;
  clearTimeout(timeout);
  field.style.removeProperty('--focus-offset');
  field.classList.remove('answer-focus-pending');
  pendingFocus = null;
}

function queueAnswerDock() {
  if (!answerDockFrame) answerDockFrame = requestAnimationFrame(syncAnswerDock);
}

function syncAnswerDock() {
  answerDockFrame = 0;
  const slot = $('#practice-answer-slot');
  const viewport = window.visualViewport;
  const answerFocused = document.activeElement?.id === 'answer';
  const canDock = view === 'practice' && compactPractice.matches && viewport?.scale === 1;
  const visibleHeight = viewport?.height ?? window.innerHeight;
  const wasOpen = keyboardOpen;
  keyboardOpen = canDock && (answerFocused || keyboardOpen) && restingViewportHeight - visibleHeight > 8;
  if (canDock && !answerFocused && !keyboardOpen) restingViewportHeight = visibleHeight;
  if (isIOS && canDock && wasOpen && !keyboardOpen && answerFocused) {
    // Some WebViews leave the field focused after dismissal. Give the next
    // tap the same protected focus path instead of letting it reopen natively.
    document.activeElement.blur();
  }

  $('#mobileNav')?.classList.toggle('hidden-by-keyboard', keyboardOpen);
  $('#practice-footer')?.classList.toggle('hidden-by-keyboard', keyboardOpen);
  if (!slot) {
    releasePendingFocus();
    return;
  }

  const dock = keyboardOpen && !slot.hidden && !$('#practice-workspace').hidden;
  slot.classList.toggle('keyboard-open', dock);
  const bottom = viewport ? viewport.offsetTop + visibleHeight : visibleHeight;
  const slotBottom = slot.getBoundingClientRect().bottom;
  const lift = dock ? Math.max(0, slotBottom - bottom + 8) : 0;
  slot.style.setProperty('--answer-lift', `${lift}px`);

  if (dock && stage === 4) {
    const questionTop = $('#practice-panels').getBoundingClientRect().top;
    const room = bottom - questionTop;
    slot.classList.toggle('practice-short-editor', room < 224);
    slot.style.setProperty('--answer-input-limit', `${Math.max(48, room - 112)}px`);
  } else {
    slot.classList.remove('practice-short-editor');
    slot.style.removeProperty('--answer-input-limit');
  }

  if (dock || !answerFocused) releasePendingFocus();
}

if (isIOS) {
  document.addEventListener('touchstart', event => {
    const field = event.target.closest('#practice-answer-entry #answer');
    const touch = event.touches[0];
    answerTouch = field && !field.disabled && document.activeElement !== field && event.touches.length === 1
      ? { field, x: touch.clientX, y: touch.clientY }
      : null;
  }, { passive: true });
  document.addEventListener('touchmove', event => {
    const touch = event.touches[0];
    if (answerTouch && (event.touches.length !== 1 ||
        Math.hypot(touch.clientX - answerTouch.x, touch.clientY - answerTouch.y) > 8)) answerTouch = null;
  }, { passive: true });
  document.addEventListener('touchend', event => {
    const start = answerTouch;
    answerTouch = null;
    const touch = event.changedTouches[0];
    if (!start || !touch || !event.cancelable || Math.hypot(touch.clientX - start.x, touch.clientY - start.y) > 8 ||
        document.elementFromPoint(touch.clientX, touch.clientY) !== start.field) return;

    // Ask WebKit to focus the real field while it is already in the safe area.
    // Only the field moves temporarily; the reading surface stays in normal flow.
    event.preventDefault();
    releasePendingFocus();
    const { field } = start;
    const top = window.visualViewport?.offsetTop ?? 0;
    field.style.setProperty('--focus-offset', `${Math.min(0, top + 48 - field.getBoundingClientRect().top)}px`);
    field.classList.add('answer-focus-pending');
    pendingFocus = { field, timeout: setTimeout(releasePendingFocus, 360) };
    field.focus({ preventScroll: true });
    queueAnswerDock();
  }, { passive: false });
  document.addEventListener('touchcancel', () => { answerTouch = null; }, { passive: true });
}

function renderWrong(){let w=mistakes();$('#main').innerHTML='<h1>错题本</h1><p class="muted">'+numberSpan(w.length)+' 项</p><p class="intro">只看还没有通过的题目，重新做对后自动移除。</p>'+(w.length?'<div class="list">'+w.map(x=>'<button class="list-item" data-revisit="'+x.q.id+'" data-s="'+x.stage+'" data-c="'+x.q.subject+'"><div><small>'+E(getCourse(x.q.subject).name)+' · L'+x.stage+' · '+E(x.q.module)+'</small><p>'+E((x.q.prompt||x.q.stem).slice(0,120))+'</p></div><span class="pill">待复习</span></button>').join('')+'</div>':'<div class="empty"><h2>还没有错题</h2><p>去做几道题吧，答错的自动记在这里。</p><button class="primary" data-view="practice">开始练习</button></div>')}
function renderSettings(){$('#main').innerHTML='<h1>数据与设置</h1><div class="settings-card"><h2>本地进度</h2><p>练习记录存放在当前浏览器，关闭页面不会主动清除，但更换设备、浏览器或清除网站数据后需要导入备份。</p><div class="actions"><button class="primary" data-action="export">导出进度</button><button class="secondary" data-action="import">导入进度</button><input hidden type="file" id="importfile" accept="application/json,.json"></div></div><div class="settings-card"><h2>离线练习</h2><p data-offline-status role="status">'+offlineMessages[offlineStatus]+'</p><p>在 iPhone 或 iPad 的 Safari 中，使用「分享」里的「添加到主屏幕」。首次从主屏幕打开时保持联网，等题库下载完即可断网练习。</p></div><div class="settings-card"><h2>题库来源</h2><p>教育心理学、古代汉语、文学理论、教育学、中国当代文学采用获取到的个人复习资料。中国古代文学使用复习重点和23级回忆卷，外国文学依回忆卷及基础知识补充。小题为资料考点改编；大题参考答案不等于官方评分细则。题库还可以继续扩充。</p><div class="muted">'+numberSpan(full.length)+' 小考点 · '+numberSpan(long.length)+' 大题</div></div><div class="settings-card"><h2>清除进度</h2><p>清除本机全部刷题记录，无法撤销。建议先导出备份。</p><button class="danger" data-action="reset">清除本机记录</button></div>'}
function render() {
  document.body.dataset.screen = view;
  document.documentElement.classList.toggle('practice-screen', view === 'practice');
  renderNav();
  if (view === 'home') renderHome();
  else if (view === 'practice') renderPractice();
  else if (view === 'wrong') renderWrong();
  else if (view === 'settings') renderSettings();
  sizePracticeFrame();
  queueAnswerDock();
}
const norm=s=>String(s??'').normalize('NFKC').toLowerCase().replace(/[\s，、。；：！？、“”‘’（）《》,.;:!?"'()\/—\-]/g,'');
function record(ok, reveal = false) {
  const q = queue[pos];
  if (!q) return;
  const previous = records[qid(q)] || {};
  if (!result) {
    session++;
    if (ok) sessionRight++;
  } else if (ok && !result.ok) {
    sessionRight++;
  } else if (!ok && result.ok) {
    sessionRight--;
  }
  records[qid(q)] = {
    ok, attempts: (previous.attempts || 0) + 1, at: Date.now(), answer: answer || selected, reveal
  };
  result = { ok, reveal };
  save();
  render();
}
function check(){if(!answer.trim()){toast('先填一个答案');return}let q=queue[pos];record([q.answer,...q.aliases].some(a=>norm(a)===norm(answer)))}
function move(direction) {
  if (direction > 0 && pos === queue.length - 1) {
    view = 'home';
    save();
    render();
    toast('本轮完成：' + sessionRight + '/' + session + ' 通过');
    return;
  }

  pos = Math.max(0, Math.min(queue.length - 1, pos + direction));
  resetQ();
  save();
  render();
  $('#practice-question').focus({ preventScroll: true });
}
function openView(v){if(v==='practice'){start(subject,stage,last.id);return}view=v;render();window.scrollTo(0,0)}
document.addEventListener('mousedown', event => {
  if ($('#practice-answer-slot')?.classList.contains('keyboard-open') && event.target.closest('#practice-answer-entry button')) {
    event.preventDefault();
  }
});
document.addEventListener('click', ev => {
  const settings = $('.practice-settings[open]');
  if (settings && !settings.contains(ev.target)) settings.open = false;
  const b = ev.target.closest('button');
  if (!b || b.disabled) return;
  if(b.dataset.course){start(b.dataset.course,1);return}if(b.dataset.view){openView(b.dataset.view);return}if(b.dataset.stage){stage=Number(b.dataset.stage);module='全部专题';makeQueue();save();render();return}if(b.dataset.option!==undefined&&!result){selected=b.dataset.option;record(selected===queue[pos].answer);return}if(b.dataset.word!==undefined){answer=b.dataset.word;$('#answer').value=answer;return}if(b.dataset.revisit){start(b.dataset.c,Number(b.dataset.s),b.dataset.revisit,'wrong');return}let a=b.dataset.action;if(!a)return;switch(a){case'continue':start(subject,stage,last.subject===subject&&last.stage===stage?last.id:null);break;case'check':check();break;case'reveal':record(false,true);break;case'self-correct':record(true);break;case'next':move(1);break;case'prev':move(-1);break;case'retry':resetQ();render();$('#practice-question').focus({ preventScroll: true });break;case'all':filter='all';module='全部专题';makeQueue();save();render();$('#practice-question').focus({ preventScroll: true });break;case 'reference':
    showRef = !showRef;
    render();
    $('[data-action="reference"]').focus({ preventScroll: true });
    break;
  case 'grade':
    if (!answer.trim()) { toast('先试着写一点答案'); return; }
    showRef = true;
    render();
    $('[data-action="grade"]').focus({ preventScroll: true });
    break;
  case'long-ok':record(true);break;case'long-wrong':record(false);break;case'export':{let blob=new Blob([JSON.stringify({version:1,records,last:{subject,stage,module,id:queue[pos]?.id}},null,2)],{type:'application/json'}),url=URL.createObjectURL(blob);let a=document.createElement('a');a.href=url;a.download='七科练习室-学习进度.json';a.click();setTimeout(()=>URL.revokeObjectURL(url),1000);break}case'import':$('#importfile').click();break;case'reset':if(confirm('确定清除全部本机进度吗？')){records={};save();render();toast('已清除进度')}break}});
document.addEventListener('input',e=>{if(e.target.id==='answer')answer=e.target.value});
document.addEventListener('change',async e=>{let id=e.target.id;if(id==='subject'){start(e.target.value,stage)}else if(id==='module'){module=e.target.value;makeQueue();render();save()}else if(id==='filter'){filter=e.target.value;makeQueue();render();save()}else if(id==='importfile'&&e.target.files[0]){try{let d=JSON.parse(await e.target.files[0].text());if(d.version!==1||!d.records||typeof d.records!=='object')throw Error();let verified={};for(let [k,r] of Object.entries(d.records)){if(IDs.has(k.split(':')[0])&&[1,2,3,4].includes(Number(k.split(':')[1]))&&typeof r.ok==='boolean'&&Number.isFinite(r.at))verified[k]=r}records={...records,...verified};save();render();toast('进度已合并')}catch{toast('备份文件格式不正确')}}});
window.addEventListener('resize', () => {
  sizePracticeFrame();
  queueAnswerDock();
});
window.visualViewport?.addEventListener('resize', queueAnswerDock);
window.visualViewport?.addEventListener('scroll', queueAnswerDock);
document.addEventListener('focusin', queueAnswerDock);
document.addEventListener('focusout', queueAnswerDock);
compactPractice.addEventListener('change', () => {
  if (view === 'practice') placePracticeAnswer();
  sizePracticeFrame();
  queueAnswerDock();
});
document.addEventListener('keydown',e=>{
  if (view !== 'practice' || e.isComposing) return;
  const settings = $('.practice-settings[open]');
  if (settings && e.key === 'Escape') {
    settings.open = false;
    settings.querySelector('summary').focus({ preventScroll: true });
    return;
  }
  if (!queue[pos]) return;
  if(e.target.tagName==='TEXTAREA'||e.target.tagName==='SELECT')return;if(e.key==='Enter'&&e.target.tagName==='INPUT'&&!result){e.preventDefault();check();return}if(e.target.tagName==='INPUT'||e.target.tagName==='BUTTON')return;if(stage===1&&!result&&/^[abcd]$/i.test(e.key)){let a=choices(queue[pos])['abcd'.indexOf(e.key.toLowerCase())];if(a){selected=a;record(a===queue[pos].answer)}}else if(e.key==='Enter'&&result)move(1)});
render();
prepareOffline();
})();

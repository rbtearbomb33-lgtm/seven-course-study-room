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
    const registration = await navigator.serviceWorker.register('./sw.js', {
      updateViaCache: 'none'
    });
    const installing = registration.installing;
    installing?.addEventListener('statechange', () => {
      if (installing.state === 'redundant' && !registration.active) {
        setOfflineStatus('failed');
      }
    });
    if (!installing && !registration.waiting && !registration.active) {
      setOfflineStatus('failed');
    }
    await navigator.serviceWorker.ready;
    setOfflineStatus('ready');
  } catch {
    setOfflineStatus('failed');
  }
}

const storageKey='study-room-v1',meta={psych:['心','#e9f1eb','#4d785d'],lang:['字','#eee8f7','#715a97'],theory:['论','#eceafa','#655e9b'],modern:['今','#f7ece5','#986a4b'],edu:['教','#e8eff5','#53738b'],ancient:['古','#f3eee0','#8c773d'],foreign:['外','#e7edf8','#526a9a']};
let saved={};try{saved=JSON.parse(localStorage.getItem(storageKey)||'{}')}catch{}
let records=saved.records&&typeof saved.records==='object'?saved.records:{},last=saved.last||{},view='home',subject=B.courses.some(c=>c.id===last.subject)?last.subject:'psych',stage=[1,2,3,4].includes(last.stage)?last.stage:1,module='全部专题',filter='all',queue=[],pos=0,answer='',result=null,showRef=false,selected='',session=0,sessionRight=0;
const full=B.questions, long=B.longQuestions, all=[...full,...long], IDs=new Set(all.map(q=>q.id));
const labels=['','选择题','词库填空','独立填空','简答 / 论述'];
const desc=['','第一遍知识输入','带提示回忆','无提示主动提取','完整组织答案'];
const getCourse=id=>B.courses.find(c=>c.id===id),qid=(q,s=stage)=>q.id+':'+s;
const save=()=>{last={subject,stage,module,id:queue[pos]?.id||last.id};try{localStorage.setItem(storageKey,JSON.stringify({records,last}))}catch{toast('本机存储不可用，请导出备份')}};
function toast(s){$('#toast').textContent=s;$('#toast').classList.add('visible');clearTimeout(toast.timer);toast.timer=setTimeout(()=>$('#toast').classList.remove('visible'),1800)}
function questions(c=subject,st=stage){return(st===4?long:full).filter(q=>q.subject===c)}
function progress(c,st){let qs=questions(c,st),master=qs.filter(q=>records[qid(q,st)]?.ok).length,tried=qs.filter(q=>records[qid(q,st)]).length;return{master,tried,total:qs.length,percent:qs.length?Math.round(master/qs.length*100):0}}
function mistakes(){return Object.entries(records).filter(([k,r])=>!r.ok&&IDs.has(k.split(':')[0])).map(([k,r])=>({q:all.find(x=>x.id===k.split(':')[0]),stage:Number(k.split(':')[1]),r,key:k})).sort((a,b)=>b.r.at-a.r.at)}
function pastToday(){let start=new Date();start.setHours(0,0,0,0);return Object.values(records).filter(r=>r.at>=start.getTime()).length}
function renderNav(){const wrong=mistakes().length;$('#nav').innerHTML='<button data-view="home" class="'+(view==='home'?'active':'')+'"><span class="nav-icon">⌂</span> 学习首页</button><button data-view="wrong" class="'+(view==='wrong'?'active':'')+'"><span class="nav-icon">◎</span> 错题本 <span class="nav-count">'+wrong+'</span></button><div class="nav-title">我的课程</div>'+B.courses.map(c=>'<button class="'+(view==='practice'&&subject===c.id?'active':'')+'" data-course="'+c.id+'"><span class="nav-icon">'+meta[c.id][0]+'</span>'+E(c.name)+'</button>').join('');document.querySelectorAll('.mobile-nav button').forEach(b=>b.classList.toggle('active',b.dataset.view===view))}
function renderHome(){let total=full.length, tried=Object.entries(records).filter(([k,v])=>IDs.has(k.split(':')[0])).length, mastered=Object.values(records).filter(r=>r.ok).length;let c=getCourse(subject);$('#main').innerHTML='<div class="topline"><span>期末复习 · 七门课程</span><span>'+new Date().toLocaleDateString('zh-CN',{month:'long',day:'numeric',weekday:'short'})+'</span></div><h1>今天先做一道题。</h1><p class="intro" data-offline-status role="status">'+offlineMessages[offlineStatus]+'</p><div class="hero"><div><div class="eyebrow">继续学习</div><h2>'+E(c.name)+' · L'+stage+'</h2><p>'+E(desc[stage])+'　'+progress(subject,stage).master+' / '+progress(subject,stage).total+' 已通过</p></div><button class="primary" data-action="continue">开始练习</button></div><div class="stats"><div class="stat"><span>今日练过</span><strong>'+pastToday()+'</strong></div><div class="stat"><span>已通过题次</span><strong>'+mastered+'</strong></div><div class="stat"><span>待复习错题</span><strong>'+mistakes().length+'</strong></div></div><div class="section-head"><h2>全部课程</h2><span class="muted">'+total+' 个小考点 · '+long.length+' 道大题</span></div><div class="courses">'+B.courses.map(c=>{let p=progress(c.id,1), l=progress(c.id,4);return '<button class="course-card" data-course="'+c.id+'"><div class="course-row"><span class="course-glyph" style="--tint:'+meta[c.id][1]+';--accent2:'+meta[c.id][2]+'">'+meta[c.id][0]+'</span><div><div class="course-title">'+E(c.name)+'</div><div class="muted">'+p.total+' 小考点 · '+l.total+' 大题</div></div></div><div class="progress"><i style="width:'+p.percent+'%"></i></div><div class="course-foot"><span>首轮掌握 '+p.master+'/'+p.total+'</span><span>'+p.percent+'%</span></div><div class="mini-grid">'+[1,2,3,4].map(st=>'<span>L'+st+'<b>'+progress(c.id,st).percent+'%</b></span>').join('')+'</div></button>'}).join('')+'</div><p class="muted" style="margin-top:24px">按已获取资料整理与补充，非完整官方题库。每题标注来源类型。</p>'}
function resetQ(){answer='';selected='';result=null;showRef=false}
function makeQueue(resumeId){let qs=questions();if(module!=='全部专题')qs=qs.filter(q=>q.module===module);if(filter==='unseen')qs=qs.filter(q=>!records[qid(q)]);if(filter==='wrong')qs=qs.filter(q=>records[qid(q)]&&!records[qid(q)].ok);if(filter==='unmastered')qs=qs.filter(q=>!records[qid(q)]?.ok);queue=qs;pos=Math.max(0,queue.findIndex(q=>q.id===resumeId));resetQ();session=0;sessionRight=0}
function start(c=subject,st=stage,focusId=null,mode='all'){subject=c;stage=st;filter=mode;module='全部专题';view='practice';makeQueue(focusId);save();render()}
function hash(s){let n=0;for(let c of s)n=(n*31+c.charCodeAt(0))|0;return n>>>0}
function choices(q){return [q.answer,...q.options].sort((a,b)=>hash(q.id+a+stage)-hash(q.id+b+stage))}
function selectHTML(id,vals,current){return '<select id="'+id+'">'+vals.map(([v,l])=>'<option value="'+E(v)+'" '+(String(v)===String(current)?'selected':'')+'>'+E(l)+'</option>').join('')+'</select>'}
function stemHTML(q){return E(q.stem).replaceAll('□','<span class="blank">____</span>')}
function currentFeedback(q){if(!result)return '';let good=result.ok;return '<div class="feedback '+(good?'good':'bad')+'" role="status"><strong>'+(good?'✓ 答对啦！':result.reveal?'这次先记住它':'再记一下这个知识点')+'</strong><p><b>答案：</b>'+E(q.answer)+'</p><p>'+E(q.explanation)+'</p>'+(stage!==1&&!good&&!result.reveal?'<button class="secondary" data-action="self-correct">表达不同，意思正确</button>':'')+'</div>'}
function renderPractice(){let c=getCourse(subject),p=progress(subject,stage),q=queue[pos],mods=[...new Set(questions().map(x=>x.module))];let top='<div class="topline"><button data-view="home">学习首页</button><span>本轮 '+sessionRight+' / '+session+' 通过</span></div><div class="practice-head"><div><h1>'+E(c.name)+'</h1><p class="muted">'+desc[stage]+'</p></div><div class="muted">通过 '+p.master+'/'+p.total+'</div></div><div class="stages">'+[1,2,3,4].map(s=>'<button class="stage '+(stage===s?'active':'')+'" data-stage="'+s+'">L'+s+' · '+['','选择','词库','填空','大题'][s]+'<small>'+progress(subject,s).percent+'%</small></button>').join('')+'</div><div class="filters"><div><label for="subject">课程</label>'+selectHTML('subject',B.courses.map(c=>[c.id,c.name]),subject)+'</div><div><label for="module">专题</label>'+selectHTML('module',[['全部专题','全部专题'],...mods.map(x=>[x,x])],module)+'</div><div><label for="filter">练习范围</label>'+selectHTML('filter',[['all','全部题目'],['unseen','未练过'],['unmastered','未通过'],['wrong','仅错题']],filter)+'</div></div>';
if(!q){$('#main').innerHTML=top+'<div class="empty"><h2>这个范围没有待练题目</h2><p>切换专题或练习范围，继续下一组。</p><button class="primary" data-action="all">查看全部题目</button></div>';return}
let pct=Math.round((pos+(result||showRef?1:0))/queue.length*100),body='<div class="quiz-bar"><span>第 '+(pos+1)+' / '+queue.length+' 题</span><div class="progress"><i style="width:'+pct+'%"></i></div><span>'+pct+'%</span></div><article class="question-card"><div class="q-meta"><span class="tag">'+E(q.module)+'</span><span class="source">'+E(q.source)+'</span></div><div class="stem">'+(stage===4?E(q.prompt):stemHTML(q))+'</div>';
if(stage===1){body+='<div class="options">'+choices(q).map((a,i)=>'<button class="option '+(result&&a===q.answer?'correct':result&&a===selected?'wrong':'')+'" data-option="'+E(a)+'" '+(result?'disabled':'')+'><span class="letter">'+('ABCD'[i])+'</span><span>'+E(a)+'</span></button>').join('')+'</div>'+currentFeedback(q)}
else if(stage===2||stage===3){if(stage===2)body+='<div class="wordbank">'+choices(q).map(a=>'<button class="word" data-word="'+E(a)+'" '+(result?'disabled':'')+'>'+E(a)+'</button>').join('')+'</div>';body+='<input class="answer-input" id="answer" placeholder="输入关键词" enterkeyhint="done" value="'+E(answer)+'" autocomplete="off" '+(result?'disabled':'')+'><div class="actions">'+(!result?'<button class="secondary" data-action="reveal">想不起来</button><button class="primary" data-action="check">检查答案</button>':'')+'</div>'+currentFeedback(q)}
else{body+='<textarea id="answer" rows="6" placeholder="用自己的语言分点作答。">'+E(answer)+'</textarea><div class="actions"><button class="secondary" data-action="reference">'+(showRef?'收起参考':'查看参考答案')+'</button><button class="primary" data-action="grade">核对关键词</button></div>';if(showRef){let keys=q.keywords||[];let hits=keys.filter(k=>norm(answer).includes(norm(k)));body+='<div class="feedback"><strong>参考答案</strong><div class="reference">'+E(q.reference)+'</div>'+(keys.length?'<p style="margin-top:12px">关键词初步匹配 '+hits.length+' / '+keys.length+'（不等于实际得分）</p><div class="wordbank">'+keys.map(k=>'<span class="'+(hits.includes(k)?'hit':'miss')+'">'+E(k)+'</span>').join(' · ')+'</div>':'')+'<p class="muted">请对照参考答案和材料，记录这道题的掌握情况。</p><div class="actions"><button class="secondary" data-action="long-wrong">还需复习</button><button class="primary" data-action="long-ok">已掌握</button></div>'+(result?'<p>已记录：'+(result.ok?'通过':'待复习')+'</p>':'')+'</div>'}}
body+='</article><div class="footer-actions"><button class="secondary" data-action="prev" '+(!pos?'disabled':'')+'>上一题</button><button class="secondary" data-action="retry">重做</button><button class="primary" data-action="next">'+(pos===queue.length-1?'完成本轮':'下一题')+'</button></div><p class="kbd" style="margin-top:12px">快捷键：选择题 A–D · Enter 检查 / 下一题</p>';$('#main').innerHTML=top+body}
function renderWrong(){let w=mistakes();$('#main').innerHTML='<div class="topline"><span>复习记录</span><span>'+w.length+' 项</span></div><h1>错题本</h1><p class="intro">只看还没有通过的题目，重新做对后自动移除。</p>'+(w.length?'<div class="list">'+w.map(x=>'<button class="list-item" data-revisit="'+x.q.id+'" data-s="'+x.stage+'" data-c="'+x.q.subject+'"><div><small>'+E(getCourse(x.q.subject).name)+' · L'+x.stage+' · '+E(x.q.module)+'</small><p>'+E((x.q.prompt||x.q.stem).slice(0,120))+'</p></div><span class="pill">待复习</span></button>').join('')+'</div>':'<div class="empty"><h2>还没有错题</h2><p>去做几道题吧，答错的自动记在这里。</p><button class="primary" data-view="practice">开始练习</button></div>')}
function renderSettings(){$('#main').innerHTML='<div class="topline"><span>学习数据</span></div><h1>数据与设置</h1><div class="settings-card"><h2>本地进度</h2><p>练习记录存放在当前浏览器，关闭页面不会主动清除，但更换设备、浏览器或清除网站数据后需要导入备份。</p><div class="actions"><button class="primary" data-action="export">导出进度</button><button class="secondary" data-action="import">导入进度</button><input hidden type="file" id="importfile" accept="application/json,.json"></div></div><div class="settings-card"><h2>离线练习</h2><p data-offline-status role="status">'+offlineMessages[offlineStatus]+'</p><p>在 iPhone 或 iPad 的 Safari 中，使用「分享」里的「添加到主屏幕」。在 Android 的 Chrome 中，从菜单选择「安装应用」或「添加到主屏幕」。首次从主屏幕打开时保持联网，等题库下载完即可断网练习。</p></div><div class="settings-card"><h2>题库来源</h2><p>教育心理学、古代汉语、文学理论、教育学、中国当代文学采用获取到的个人复习资料。中国古代文学使用复习重点和23级回忆卷，外国文学依回忆卷及基础知识补充。小题为资料考点改编；大题参考答案不等于官方评分细则。题库还可以继续扩充。</p><div class="muted">'+full.length+' 小考点 · '+long.length+' 大题</div></div><div class="settings-card"><h2>清除进度</h2><p>清除本机全部刷题记录，无法撤销。建议先导出备份。</p><button class="danger" data-action="reset">清除本机记录</button></div>'}
function render(){renderNav();if(view==='home')renderHome();else if(view==='practice')renderPractice();else if(view==='wrong')renderWrong();else if(view==='settings')renderSettings()}
const norm=s=>String(s??'').normalize('NFKC').toLowerCase().replace(/[\s，、。；：！？、“”‘’（）《》,.;:!?"'()\/—\-]/g,'');
function record(ok,reveal=false){let q=queue[pos];if(!q)return;let old=records[qid(q)]||{};if(!result){session++;if(ok)sessionRight++}else if(ok&&!result.ok)sessionRight++;records[qid(q)]={ok,attempts:(old.attempts||0)+1,at:Date.now(),answer:answer||selected,reveal};result={ok,reveal};save();render()}
function check(){if(!answer.trim()){toast('先填一个答案');return}let q=queue[pos];record([q.answer,...q.aliases].some(a=>norm(a)===norm(answer)))}
function move(d){if(d>0&&pos===queue.length-1){let n=session,r=sessionRight;view='home';save();render();toast('本轮完成：'+r+'/'+n+' 通过');return}pos=Math.max(0,Math.min(queue.length-1,pos+d));resetQ();save();render();window.scrollTo({top:0,behavior:'smooth'})}
function openView(v){if(v==='practice'){start(subject,stage,last.id);return}view=v;render();window.scrollTo(0,0)}
document.addEventListener('click',async ev=>{let b=ev.target.closest('button');if(!b||b.disabled)return;if(b.dataset.course){start(b.dataset.course,1);return}if(b.dataset.view){openView(b.dataset.view);return}if(b.dataset.stage){stage=Number(b.dataset.stage);module='全部专题';makeQueue();save();render();return}if(b.dataset.option!==undefined&&!result){selected=b.dataset.option;record(selected===queue[pos].answer);return}if(b.dataset.word!==undefined){answer=b.dataset.word;$('#answer').value=answer;return}if(b.dataset.revisit){start(b.dataset.c,Number(b.dataset.s),b.dataset.revisit,'wrong');return}let a=b.dataset.action;if(!a)return;switch(a){case'continue':start(subject,stage,last.subject===subject&&last.stage===stage?last.id:null);break;case'check':check();break;case'reveal':record(false,true);break;case'self-correct':record(true);break;case'next':move(1);break;case'prev':move(-1);break;case'retry':resetQ();render();break;case'all':filter='all';module='全部专题';makeQueue();render();break;case'reference':showRef=!showRef;render();break;case'grade':if(!answer.trim()){toast('先试着写一点答案');return}showRef=true;render();break;case'long-ok':record(true);break;case'long-wrong':record(false);break;case'export':{let blob=new Blob([JSON.stringify({version:1,records,last:{subject,stage,module,id:queue[pos]?.id}},null,2)],{type:'application/json'}),url=URL.createObjectURL(blob);let a=document.createElement('a');a.href=url;a.download='七科练习室-学习进度.json';a.click();setTimeout(()=>URL.revokeObjectURL(url),1000);break}case'import':$('#importfile').click();break;case'reset':if(confirm('确定清除全部本机进度吗？')){records={};save();render();toast('已清除进度')}break}});
document.addEventListener('input',e=>{if(e.target.id==='answer')answer=e.target.value});
document.addEventListener('change',async e=>{let id=e.target.id;if(id==='subject'){start(e.target.value,stage)}else if(id==='module'){module=e.target.value;makeQueue();render();save()}else if(id==='filter'){filter=e.target.value;makeQueue();render();save()}else if(id==='importfile'&&e.target.files[0]){try{let d=JSON.parse(await e.target.files[0].text());if(d.version!==1||!d.records||typeof d.records!=='object')throw Error();let verified={};for(let [k,r] of Object.entries(d.records)){if(IDs.has(k.split(':')[0])&&[1,2,3,4].includes(Number(k.split(':')[1]))&&typeof r.ok==='boolean'&&Number.isFinite(r.at))verified[k]=r}records={...records,...verified};save();render();toast('进度已合并')}catch{toast('备份文件格式不正确')}}});
document.addEventListener('keydown',e=>{if(view!=='practice'||!queue[pos])return;if(e.target.tagName==='TEXTAREA'||e.target.tagName==='SELECT')return;if(e.key==='Enter'&&e.target.tagName==='INPUT'&&!result){e.preventDefault();check();return}if(e.target.tagName==='INPUT'||e.target.tagName==='BUTTON')return;if(stage===1&&!result&&/^[abcd]$/i.test(e.key)){let a=choices(queue[pos])['abcd'.indexOf(e.key.toLowerCase())];if(a){selected=a;record(a===queue[pos].answer)}}else if(e.key==='Enter'&&result)move(1)});
render();
prepareOffline();
})();

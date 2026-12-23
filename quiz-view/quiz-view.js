/* QuizView：單題作答畫面
   引導模式 renderGuide：問題固定在最上面，一次只出現一個步驟（①看問題 → ②找線索 → ③想一想 → ④作答），可以語音讀題。
   段考模式 renderExam：沒有引導步驟，也沒有語音。
   用法：QuizView.renderQuestion(el, q, {onAnswer(qid, ok, errType, chosen), openText(path, kw), openEvent(id), eventLabel(id)})
   樣式用網站變數 --surface/--sunk/--ink/--muted/--line，class 前綴 qv-。題目文字一律當純文字處理，只認 **粗體**。 */
(function(){
const esc=s=>String(s==null?'':s).replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const fmt=s=>esc(s).replace(/\*\*(.+?)\*\*/g,'<b>$1</b>');
const L='ABCD';
const ERR={'時期錯置':'把事件放錯時期。先把年份放進課本的時期刻度。','人物政策配錯':'人物、機構或政策配錯了。用「誰 → 做什麼」兩欄對一次。','關鍵字誘答':'被熟悉的字帶走了。看到熟字先停一下：題目限定的是哪個時期、哪一方？','題目方向看反':'題目方向看反了。先圈方向字：要選對的還是錯的？問原因還是結果？','相近名詞混淆':'很像的名詞搞混了。去看本章的「易混淆」。','課本沒寫／太絕對':'選到課本沒寫、或說得太絕對的選項。每個選項都問：課本哪一句這樣說？','因果搞錯':'原因和結果搞反，或接錯事件。','推論':'推論步驟跳太快。照 A → B → C 一步一步走。','讀表讀圖':'圖表看錯。先看標題和單位。'};
const ST=new Map();
let mode='guide'; try{ mode=localStorage.getItem('qv-mode')||'guide'; }catch(_){}
function st(q){ if(!ST.has(q.id)) ST.set(q.id,{dir:false,found:new Set(),seen:new Set(),skip:false,asked:false,peek:'',chk:null,picked:[],done:false,missed:false}); return ST.get(q.id); }
function keyIdx(q){ return (q.keySpans||[]).map((k,i)=>k.role==='線索'?i:-1).filter(i=>i>=0); }
// guided：找到的線索要標色；active：正在找線索，還沒點的字畫虛線、可以點
function material(q,s,guided,active){
  const t=q.material||''; const spans=(q.keySpans||[]).map((k,i)=>({...k,i})).filter(k=>k.role!=='方向');
  let out='',pos=0; const used=[];
  spans.forEach(k=>{ const at=t.indexOf(k.text,pos); if(at<0) return; used.push([at,k]); pos=at+k.text.length; });
  pos=0;
  used.forEach(([at,k])=>{ out+=esc(t.slice(pos,at));
    const cls = s.done||!guided ? (s.done?{線索:'key',誘答:'trap',背景:'bg'}[k.role]:'') : (s.seen.has(k.i)?{線索:'key',誘答:'trap',背景:'bg'}[k.role]:active?'maybe':'');
    const can = active && !s.seen.has(k.i);
    out+= cls? `<span class="qv-sp qv-${cls}" ${can?`role="button" tabindex="0" data-sp="${k.i}"`:''} title="${esc(k.tip||'')}">${esc(k.text)}</span>` : esc(k.text);
    pos=at+k.text.length; });
  return out+esc(t.slice(pos));
}
function stemHTML(q,s){ const d=q.dir||''; const b=`<button class="qv-dir ${s.dir?'ok':''}" data-dir>${esc(d)}</button>`;
  return q.stem.includes(d)&&d? esc(q.stem).replace(esc(d),b) : esc(q.stem)+' '+b; }
// 這題特別要注意的事；沒有特別的就回傳空字串
function askTip(q){ if(q.dirTip) return fmt(q.dirTip); const d=q.dir||'';
  if(/錯誤|不正確|不屬於|不是/.test(d)) return '這題要選「**錯**」的那一個，說對的選項都不是答案。'.replace(/\*\*(.+?)\*\*/,'<b>$1</b>');
  if(/先後|順序/.test(d)) return '排<b>先後</b>：先把每件事放進時期，再排。';
  if(/原因|為什麼/.test(d)) return '問<b>原因</b>：找事情發生「之前」的背景。';
  if(/影響|結果|成果/.test(d)) return '問<b>結果</b>：找事情發生「之後」的變化。';
  if(/最/.test(d)) return `「${esc(d)}」：可能不只一個沾到邊，選<b>最貼切</b>的。`;
  return ''; }
function dirTip(q){ return askTip(q)||`看清楚題目問的是「<b>${esc(q.dir||'')}</b>」。`; }
function chainBox(q,s){
  const A=[...s.found].map(i=>`「${esc(q.keySpans[i].text)}」`).join(' ');
  const B=fmt(q.clues&&q.clues[1]||''), C=fmt(q.clues&&q.clues[2]||''), D=`(${L[q.answer]}) ${esc(q.options[q.answer])}`;
  const cell=(n,lbl,v)=>`<div class="qv-ck on"><span class="qv-ckn">${n}</span><small>${lbl}</small><div>${v}</div></div>`;
  return `<div class="qv-chain" aria-label="線索鏈">${cell('A','找到的線索',A)}<span class="qv-ar">→</span>${cell('B','推論',B)}<span class="qv-ar">→</span>${cell('C','對到課本',C)}<span class="qv-ar">→</span>${cell('✓','答案',D)}</div>`;
}
function modeHTML(){ return `<span class="qv-mode" role="group" aria-label="作答模式"><button data-mode="guide" class="${mode==='guide'?'on':''}">引導模式</button><button data-mode="exam" class="${mode==='guide'?'':'on'}">段考模式</button></span>`; }

/* ---------- 引導模式 ---------- */
// 1 看問題（點方向字） → 2 找線索 → 3 想一想（二選一） → 4 作答
function guideStep(q,s){ if(!s.dir) return 1; if(s.skip) return 4;
  if(!keyIdx(q).every(i=>s.found.has(i))) return 2; return q.clueCheck&&s.chk===null?3:4; }
function renderGuide(el,q,cb){
  const s=st(q), keys=keyIdx(q), step=guideStep(q,s), c=q.clueCheck, tip=s.dir||s.done?askTip(q):'';
  // 目前要做的事：永遠只有一句
  const task=(txt,btns='')=>`<div class="qg-task"><span class="qg-no">第 ${step} 步／共 4 步</span><b>${txt}</b>${btns?`<span class="qg-btns">${btns}</span>`:''}</div>`;
  const skip='<button class="qv-ghost" data-skip>我會了，直接作答</button>';
  let h=`<div class="qv qg">
    <div class="qv-meta"><span class="qv-type">${esc(q.type)}</span>${q.groupTitle?`<span class="qv-grp">題組：${esc(q.groupTitle)}${q.groupN?`（第 ${q.groupN}／${q.groupOf} 題）`:''}</span>`:''}${modeHTML()}</div>
    ${SAY.controls()}
    <div class="qg-ask ${s.done?'':'stick'}" data-say="stem"><div class="qg-top"><span class="qg-lbl">這題在問</span>
      ${SAY.ok?`<button class="qg-say" data-read aria-pressed="false">🔊 聽題目</button>`:''}</div>
      <p class="qv-stem">${stemHTML(q,s)}</p>${tip?`<p class="qg-tip">${tip}</p>`:''}</div>
    <p class="qg-saymsg" role="status" hidden></p>`;
  if(!s.done&&step===1) h+=task('點一下上面紅框的字','');
  if(!s.done&&step===2) h+=task(`在下面的文字裡點出線索（還差 ${keys.filter(i=>!s.found.has(i)).length} 個）`,'<button class="qv-ghost" data-peek>給我提示</button>'+skip);
  h+=`<div class="qg-mat ${q.img?'pic':''}">${q.img?`<figure class="qv-fig"><img src="${esc(q.img)}" alt="" loading="lazy"></figure>`:''}${q.material?`<div class="qv-mat" data-say="mat">${material(q,s,true,step===2&&!s.done)}</div>`:''}</div>`;
  if(s.peek&&!s.done) h+=`<div class="qv-peek">${s.peek}</div>`;
  if(!s.done&&step===3) h+=task('想一想，二選一',skip)+`<div data-say="chk"><p class="qg-q">${esc(c.q)}</p><div class="qv-c2">${c.options.map((o,i)=>`<button class="qv-opt" data-ck="${i}">${esc(o)}</button>`).join('')}</div></div>`;
  if(step===4||s.done){
    if(!s.done){ if(c&&s.chk!==null&&!s.picked.length) h+=`<div class="qv-note ${s.chk===c.answer?'ok':''}">${s.chk===c.answer?'✔ 對！':'✘ 正確是「'+esc(c.options[c.answer])+'」。'}${esc(c.why)}</div>`;
      h+=task('選出答案'); }
    h+=optsHTML(q,s);
    const last=s.picked[s.picked.length-1];
    if(!s.done&&last!=null&&last!==q.answer){ const et=(q.optionErr||[])[last];
      h+=`<div class="qv-hint">${et?`<span class="qv-etag">${esc(et)}</span>`:''}${esc((q.optionWhy||[])[last]||'再想想。')}<div class="qv-links">${s.skip&&!keys.every(i=>s.found.has(i))?'<button class="qv-ghost" data-back>🔍 回去找線索</button>':''}<button class="qv-ghost" data-text>📖 回課文找答案</button></div></div>`; }
    if(s.done) h+=`<div class="qv-exp"><div class="qv-lbl ok">${s.missed?'為什麼是這個答案':'答對了！'}</div><ul>${String(q.explain||'').split('\n').filter(Boolean).map(x=>`<li>${fmt(x)}</li>`).join('')}</ul>
      ${q.tip?`<div class="qv-tip">💡 ${fmt(q.tip)}</div>`:''}
      <details class="qg-more"><summary>解題步驟：線索 → 推論 → 課本</summary>${chainBox(q,s)}</details>
      <details class="qg-more"><summary>其他選項錯在哪</summary>${wrongHTML(q)}</details>
      ${linksHTML(q,cb)}${q.source?`<div class="qv-small">出處：${esc(q.source)}</div>`:''}</div>`;
  }
  el.innerHTML=h+'</div>';
  wire(el,q,cb,s);
  SAY.bind(el,q,s,step);
}
function optsHTML(q,s,lock){ return `<div class="qv-opts" data-say="opts">${q.options.map((o,i)=>{ const p=s.picked.includes(i); const cls=p?(i===q.answer?'right':'wrong'):(s.done&&i===q.answer?'right':'');
  return `<button class="qv-opt ${cls}" data-i="${i}" ${p||s.done||lock?'disabled':''}><span class="qv-k">${L[i]}</span><span>${esc(o)}</span></button>`; }).join('')}</div>`; }
function wrongHTML(q){ return `<ul class="qv-wrong">${q.options.map((o,i)=>i===q.answer?'':`<li><b>(${L[i]})</b> ${esc(o)}：${esc((q.optionWhy||[])[i]||'')}${(q.optionErr||[])[i]?` <span class="qv-etag sm">${esc(q.optionErr[i])}</span>`:''}</li>`).join('')}</ul>`; }
function linksHTML(q,cb){ return `<div class="qv-links">${q.path?`<button class="qv-ghost" data-text>📖 看課文：${fmt(q.clues&&q.clues[2]||'')}</button>`:''}${(q.events||[]).map(id=>`<button class="qv-ghost" data-ev="${esc(id)}">🕒 時間軸：${esc(cb.eventLabel?cb.eventLabel(id):id)}</button>`).join('')}</div>`; }

/* ---------- 語音讀題 ----------
   每題每一段先錄好（曉臻，台灣口音）：audio/quiz/<clipName>.mp3，由 tools/quiz_audio.py 依 lines() 產生。
   還沒錄的題目改用裝置內建的 zh-TW 語音；兩種都沒有就說明，不改用其他口音。 */
const plain=h=>String(h).replace(/<[^>]*>/g,'').replace(/\*\*/g,'').replace(/&lt;/g,'<').replace(/&gt;/g,'>').replace(/&quot;/g,'"').replace(/&#39;/g,"'").replace(/&amp;/g,'&');
const LINES={
  stem:q=>q.stem+'\n'+plain(askTip(q)),
  mat:q=>plain(q.material||''),
  chk:q=>q.clueCheck?q.clueCheck.q+'\n'+q.clueCheck.options.join('？\n還是，')+'？':'',
  opts:q=>q.options.map((o,i)=>L[i]+'，'+o).join('。\n')+'。'};
const lines=q=>Object.fromEntries(Object.entries(LINES).map(([k,f])=>[k,f(q).replace(/\s*→\s*/g,'，').replace(/[／/]/g,'、').trim()])   // 符號不要唸出來
  .filter(([,v])=>v));
const clipName=(id,part)=>id.replace('上','a').replace('下','b')+'-'+part;            // 1上-L04-q01 → 1a-L04-q01-stem
const RATES=[[.8,'慢'],[.9,'稍慢'],[1,'標準'],[1.15,'稍快'],[1.3,'快']];
const SAY=(()=>{
  const syn=window.speechSynthesis, tts=!!(syn&&window.SpeechSynthesisUtterance), ok=!!window.Audio;
  let auto=false, rate=1; try{ auto=localStorage.getItem('qv-autoread')==='1'; const r=+localStorage.getItem('qv-rate'); if(RATES.some(x=>x[0]===r)) rate=r; }catch(_){}
  const au=ok?new Audio():null;                                 // 共用同一個播放器：手機點過一次之後才能接著自動播放
  let run=0, part='', host=null, live=null, end=null;           // run：每次開始或停止就 +1，舊的朗讀會自己結束
  if(tts) syn.getVoices();
  const voice=()=>{ const v=syn.getVoices().filter(x=>/^(zh|cmn)([-_]Hant)?[-_]TW/i.test(x.lang));
    return v.find(x=>/HsiaoChen|曉臻/i.test(x.name))||v.find(x=>/natural|online/i.test(x.name))||v.find(x=>/google/i.test(x.name))||v[0]||null; };
  const cut=t=>t.split(/(?<=[。！？；\n])/).map(x=>x.trim()).filter(x=>/[\p{L}\p{N}]/u.test(x)); // 長句會被 Chrome 截斷，逐句唸
  function paint(){ if(!host||!host.isConnected) return;
    host.querySelectorAll('[data-say]').forEach(e=>e.classList.toggle('saying',!!part&&e.dataset.say===part));
    const b=host.querySelector('[data-read]'); if(b){ b.textContent=part?'⏹ 停止':'🔊 聽題目'; b.setAttribute('aria-pressed',String(!!part)); } }
  function stop(){ run++; part=''; live=null; if(au) au.pause(); if(end) end('stop'); if(tts) syn.cancel(); paint(); }
  function msg(t){ const m=host&&host.querySelector('.qg-saymsg'); if(m){ m.textContent=t; m.hidden=!t; } }
  // 播放錄好的一段：'end' 播完、'none' 沒有這個檔案、'stop' 停止或瀏覽器不准自動播放
  function clip(name){ return new Promise(done=>{ end=r=>{ end=au.onended=au.onerror=null; done(r); };
    au.onended=()=>end&&end('end'); au.onerror=()=>end&&end('none');
    au.src='audio/quiz/'+name+'.mp3'; au.defaultPlaybackRate=au.playbackRate=rate; au.preservesPitch=true;
    au.play().catch(e=>{ if(end) end(e&&e.name==='NotSupportedError'?'none':'stop'); }); }); }
  async function device(text,me){ if(!tts) return false;
    for(let i=0;i<10&&!syn.getVoices().length;i++){ await new Promise(r=>setTimeout(r,100)); if(me!==run) return false; }
    const v=voice(); if(!v) return false;
    for(const line of cut(text)){ if(me!==run) return true;
      const good=await new Promise(d=>{ const u=live=new SpeechSynthesisUtterance(line); u.voice=v; u.lang=v.lang; u.rate=rate; u.onend=()=>d(true); u.onerror=()=>d(false); syn.speak(u); });
      if(!good) return true; }
    return true; }
  async function speak(q,parts){ stop(); const me=run, text=lines(q); msg('');
    for(const name of parts){ if(!text[name]) continue;
      if(me!==run) return; if(!host.isConnected){ stop(); return; }
      part=name; paint();
      const r=await clip(clipName(q.id,name)); if(me!==run) return;
      if(r==='stop'){ stop(); return; }
      if(r==='none'){ const said=await device(text[name],me); if(me!==run) return;
        if(!said){ stop(); msg('這題還沒有錄音，這台裝置也沒有台灣口音的中文語音，所以沒辦法讀題。'); return; } }
    }
    if(me===run){ part=''; paint(); } }
  const parts=(s,step)=>['stem','mat',...(!s.done&&step===3?['chk']:[]),...(step===4||s.done?['opts']:[])];
  function setRate(r){ rate=r; if(au) au.playbackRate=r; try{ localStorage.setItem('qv-rate',String(r)); }catch(_){} }
  let lastQ=null;
  function bind(el,q,s,step){ if(!ok) return;
    const fresh=lastQ!==q.id||!host||!host.isConnected; if(lastQ!==q.id||s.done) stop(); lastQ=q.id; host=el; paint();
    el.querySelector('[data-read]').onclick=()=>{ if(part) stop(); else speak(q,parts(s,step)); };
    el.querySelector('[data-rate]').onchange=e=>setRate(+e.target.value);
    el.querySelector('[data-auto]').onchange=e=>{ auto=e.target.checked; try{ localStorage.setItem('qv-autoread',auto?'1':'0'); }catch(_){} if(auto) speak(q,parts(s,step)); else stop(); };
    if(!auto||s.done) return;
    if(fresh&&!s.picked.length&&step===1) speak(q,parts(s,step));             // 開新的一題：讀問題和資料
    else if(step===4&&!s.asked) speak(q,['stem']);                            // 要選答案之前：再提醒一次問題
    if(step===4) s.asked=true; }
  const controls=()=>ok?`<div class="qg-set"><label>語速 <select data-rate>${RATES.map(([r,n])=>`<option value="${r}" ${r===rate?'selected':''}>${n}</option>`).join('')}</select></label><label><input type="checkbox" data-auto ${auto?'checked':''}>自動讀題</label></div>`:'';
  return {ok,stop,bind,controls};
})();

/* ---------- 共用 ---------- */
function wire(el,q,cb,s){
  const re=()=>renderQuestion(el,q,cb), keys=keyIdx(q);
  const on=(sel,fn)=>{ const b=el.querySelector(sel); if(b) b.onclick=fn; };
  on('[data-skip]',()=>{ s.skip=true; s.peek=''; re(); });
  on('[data-back]',()=>{ s.skip=false; re(); });
  el.querySelectorAll('[data-mode]').forEach(b=>b.onclick=()=>{ mode=b.dataset.mode; try{localStorage.setItem('qv-mode',mode);}catch(_){} if(mode==='exam') SAY.stop(); re(); });
  const db=el.querySelector('[data-dir]'); if(db) db.onclick=()=>{ if(!s.dir){ s.dir=true; re(); } };
  el.querySelectorAll('[data-sp]').forEach(sp=>{ const go=()=>{ const i=+sp.dataset.sp, k=q.keySpans[i]; s.seen.add(i);
      if(k.role==='線索'){ s.found.add(i); s.peek=`<span class="qv-sp qv-key">${esc(k.text)}</span> 是線索：${esc(k.tip||'')}`; }
      else if(k.role==='誘答') s.peek=`<span class="qv-sp qv-trap">${esc(k.text)}</span> 是<b>誘答字</b>：${esc(k.tip||'')}`;
      else s.peek=`<span class="qv-sp qv-bg">${esc(k.text)}</span> 是<b>背景</b>：${esc(k.tip||'不影響答案')}`;
      re(); };
    sp.onclick=go; sp.onkeydown=e=>{ if(e.key==='Enter'||e.key===' '){ e.preventDefault(); go(); } }; });
  const pk=el.querySelector('[data-peek]'); if(pk) pk.onclick=()=>{ const left=keys.find(i=>!s.found.has(i)); if(left!=null){ s.seen.add(left); s.found.add(left); s.peek=`提示：<span class="qv-sp qv-key">${esc(q.keySpans[left].text)}</span> 是線索。${esc(q.keySpans[left].tip||'')}`; } re(); };
  el.querySelectorAll('[data-ck]').forEach(b=>b.onclick=()=>{ s.chk=+b.dataset.ck; s.peek=''; re(); });
  el.querySelectorAll('[data-i]').forEach(b=>b.onclick=()=>{ const i=+b.dataset.i; s.picked.push(i); s.peek='';
    if(i===q.answer){ s.done=true; keys.forEach(k=>{s.found.add(k);s.seen.add(k);}); cb.onAnswer&&cb.onAnswer(q.id,!s.missed,null,i); }
    else { if(!s.missed){ s.missed=true; cb.onAnswer&&cb.onAnswer(q.id,false,(q.optionErr||[])[i]||q.errorType||null,i); } }
    re(); });
  el.querySelectorAll('[data-text]').forEach(b=>b.onclick=()=>cb.openText&&cb.openText(q.path,q.kw||[]));
  el.querySelectorAll('[data-ev]').forEach(b=>b.onclick=()=>cb.openEvent&&cb.openEvent(b.dataset.ev));
}

/* ---------- 段考模式 ---------- */
function renderExam(el,q,cb){
  const s=st(q); const keys=keyIdx(q);
  let h=`<div class="qv">`;
  h+=`<div class="qv-meta"><span class="qv-type">${esc(q.type)}</span>${q.groupTitle?`<span class="qv-grp">題組：${esc(q.groupTitle)}${q.groupN?`（第 ${q.groupN}／${q.groupOf} 題）`:''}</span>`:''}${q.source?`<span class="qv-src">${esc(q.source)}</span>`:''}
    ${modeHTML()}</div>`;
  if(q.img) h+=`<figure class="qv-fig"><img src="${esc(q.img)}" alt="" loading="lazy"></figure>`;
  if(q.material) h+=`<div class="qv-mat">${material(q,s,false)}</div>`;
  h+=`<p class="qv-stem">${stemHTML(q,s)}</p>`;
  if(!s.dir){ h+=`<p class="qv-ask">👆 先點題目裡<b>紅框的字</b>：這題到底在問什麼？</p>`; }
  else{
    h+=`<div class="qv-dirtip">${dirTip(q)}</div>`;
    if(s.done) h+=chainBox(q,s);
    const c=q.clueCheck;
    const askChk = c && s.missed&&s.chk===null&&!s.done;
    if(askChk) h+=`<div class="qv-cbox"><div class="qv-lbl">線索題（二選一）</div><p>${esc(c.q)}</p><div class="qv-c2">${c.options.map((o,i)=>`<button class="qv-opt" data-ck="${i}">${esc(o)}</button>`).join('')}</div></div>`;
    if(c&&s.chk!==null&&!s.done) h+=`<div class="qv-note ${s.chk===c.answer?'ok':''}">${s.chk===c.answer?'✔ 對！':'✘ 正確是「'+esc(c.options[c.answer])+'」。'}${esc(c.why)}</div>`;
    const lock = askChk;
    h+=optsHTML(q,s,lock);
    const last=s.picked[s.picked.length-1];
    if(!s.done&&last!=null&&last!==q.answer){ const et=(q.optionErr||[])[last];
      h+=`<div class="qv-hint">${et?`<span class="qv-etag">${esc(et)}</span>`:''}${esc((q.optionWhy||[])[last]||'再想想。')}${et&&ERR[et]?`<div class="qv-small">${esc(ERR[et])}</div>`:''}<div class="qv-links"><button class="qv-ghost" data-text>📖 回課文找答案</button></div></div>`; }
    if(s.done){
      h+=`<div class="qv-exp"><div class="qv-lbl ok">${s.missed?'詳解':'答對了！詳解'}</div><ul>${String(q.explain||'').split('\n').filter(Boolean).map(x=>`<li>${fmt(x)}</li>`).join('')}</ul>
        <div class="qv-lbl">其他選項錯在哪</div>${wrongHTML(q)}
        ${q.tip?`<div class="qv-tip">💡 ${fmt(q.tip)}</div>`:''}
        ${linksHTML(q,cb)}</div>`;
    }
  }
  h+='</div>'; el.innerHTML=h;
  wire(el,q,cb,s);
}
function renderQuestion(el,q,cb){ cb=cb||{}; (mode==='guide'?renderGuide:renderExam)(el,q,cb); }
function reset(id){ ST.delete(id); }
window.QuizView={renderQuestion,reset,stop:SAY.stop,lines,clipName,ERR};
})();

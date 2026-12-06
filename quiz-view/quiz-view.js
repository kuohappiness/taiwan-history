/* QuizView：單題作答畫面（引導模式：①圈方向字 → ②找線索 A → ③推論 B → ④對課本 C → ⑤作答；段考模式：直接作答）
   用法：QuizView.renderQuestion(el, q, {onAnswer(qid, ok, errType, chosen), openText(path, kw), openEvent(id), eventLabel(id)})
   樣式用網站變數 --surface/--sunk/--ink/--muted/--line，class 前綴 qv-。題目文字一律當純文字處理，只認 **粗體**。 */
(function(){
const esc=s=>String(s==null?'':s).replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const fmt=s=>esc(s).replace(/\*\*(.+?)\*\*/g,'<b>$1</b>');
const L='ABCD';
const ERR={'時期錯置':'把事件放錯時期。先把年份放進課本的時期刻度。','人物政策配錯':'人物、機構或政策配錯了。用「誰 → 做什麼」兩欄對一次。','關鍵字誘答':'被熟悉的字帶走了。看到熟字先停一下：題目限定的是哪個時期、哪一方？','題目方向看反':'題目方向看反了。先圈方向字：要選對的還是錯的？問原因還是結果？','相近名詞混淆':'很像的名詞搞混了。去看本章的「易混淆」。','課本沒寫／太絕對':'選到課本沒寫、或說得太絕對的選項。每個選項都問：課本哪一句這樣說？','因果搞錯':'原因和結果搞反，或接錯事件。','推論':'推論步驟跳太快。照 A → B → C 一步一步走。','讀表讀圖':'圖表看錯。先看標題和單位。'};
const ST=new Map();
let mode='guide'; try{ mode=localStorage.getItem('qv-mode')||'guide'; }catch(_){}
function st(q){ if(!ST.has(q.id)) ST.set(q.id,{dir:false,found:new Set(),seen:new Set(),peek:'',chk:null,picked:[],done:false,missed:false}); return ST.get(q.id); }
function keyIdx(q){ return (q.keySpans||[]).map((k,i)=>k.role==='線索'?i:-1).filter(i=>i>=0); }
function material(q,s,guided){
  const t=q.material||''; const spans=(q.keySpans||[]).map((k,i)=>({...k,i})).filter(k=>k.role!=='方向');
  let out='',pos=0; const used=[];
  spans.forEach(k=>{ const at=t.indexOf(k.text,pos); if(at<0) return; used.push([at,k]); pos=at+k.text.length; });
  pos=0;
  used.forEach(([at,k])=>{ out+=esc(t.slice(pos,at));
    const cls = s.done||!guided ? (s.done?{線索:'key',誘答:'trap',背景:'bg'}[k.role]:'') : (s.seen.has(k.i)?{線索:'key',誘答:'trap',背景:'bg'}[k.role]:'maybe');
    const can = guided && s.dir && !s.done && !s.seen.has(k.i);
    out+= cls? `<span class="qv-sp qv-${cls}" ${can?`role="button" tabindex="0" data-sp="${k.i}"`:''} title="${esc(k.tip||'')}">${esc(k.text)}</span>` : esc(k.text);
    pos=at+k.text.length; });
  return out+esc(t.slice(pos));
}
function stemHTML(q,s){ const d=q.dir||''; const b=`<button class="qv-dir ${s.dir?'ok':''}" data-dir>${esc(d)}</button>`;
  return q.stem.includes(d)&&d? esc(q.stem).replace(esc(d),b) : esc(q.stem)+' '+b; }
function dirTip(q){ if(q.dirTip) return fmt(q.dirTip); const d=q.dir||'';
  if(/錯誤|不正確|不屬於|不是/.test(d)) return '這題要選「**錯**」的那一個，說對的選項都不是答案。'.replace(/\*\*(.+?)\*\*/,'<b>$1</b>');
  if(/先後|順序/.test(d)) return '排<b>先後</b>：先把每件事放進時期，再排。';
  if(/原因|為什麼/.test(d)) return '問<b>原因</b>：找事情發生「之前」的背景。';
  if(/影響|結果|成果/.test(d)) return '問<b>結果</b>：找事情發生「之後」的變化。';
  if(/最/.test(d)) return `「${esc(d)}」：可能不只一個沾到邊，選<b>最貼切</b>的。`;
  return `看清楚題目問的是「<b>${esc(d)}</b>」。`; }
function chainBox(q,s,guided){
  const keys=keyIdx(q); const foundAll=keys.every(i=>s.found.has(i));
  const A = s.found.size ? [...s.found].map(i=>`「${esc(q.keySpans[i].text)}」`).join(' ') : '<i>在文中點出線索</i>';
  const showB = s.done || (guided&&s.chk!==null);
  const B = showB ? fmt(q.clues&&q.clues[1]||'') : '<i>？</i>';
  const showC = s.done || (guided&&s.chk!==null);
  const C = showC ? fmt(q.clues&&q.clues[2]||'') : '<i>？</i>';
  const D = s.done ? `(${L[q.answer]}) ${esc(q.options[q.answer])}` : '<i>？</i>';
  const cell=(n,lbl,v,on)=>`<div class="qv-ck ${on?'on':''}"><span class="qv-ckn">${n}</span><small>${lbl}</small><div>${v}</div></div>`;
  return `<div class="qv-chain" aria-label="線索鏈">${cell('A','找到的線索',A,s.found.size>0)}<span class="qv-ar">→</span>${cell('B','推論',B,showB)}<span class="qv-ar">→</span>${cell('C','對到課本',C,showC)}<span class="qv-ar">→</span>${cell('✓','答案',D,s.done)}</div>`;
}
function renderQuestion(el,q,cb){
  cb=cb||{}; const s=st(q); const guided=mode==='guide';
  const keys=keyIdx(q); const foundAll=keys.every(i=>s.found.has(i));
  const step = !s.dir?1 : !guided?5 : !foundAll?2 : s.chk===null?3 : 5;
  let h=`<div class="qv">`;
  h+=`<div class="qv-meta"><span class="qv-type">${esc(q.type)}</span>${q.groupTitle?`<span class="qv-grp">題組：${esc(q.groupTitle)}${q.groupN?`（第 ${q.groupN}／${q.groupOf} 題）`:''}</span>`:''}${q.source?`<span class="qv-src">${esc(q.source)}</span>`:''}
    <span class="qv-mode" role="group" aria-label="作答模式"><button data-mode="guide" class="${guided?'on':''}">引導模式</button><button data-mode="exam" class="${guided?'':'on'}">段考模式</button></span></div>`;
  if(guided) h+=`<ol class="qv-steps">${['圈方向字','找線索','推論','對課本','作答'].map((t,i)=>`<li class="${i+1<step||s.done?'ok':i+1===step?'on':''}">${t}</li>`).join('')}</ol>`;
  if(q.img) h+=`<figure class="qv-fig"><img src="${esc(q.img)}" alt="" loading="lazy"></figure>`;
  if(q.material) h+=`<div class="qv-mat">${material(q,s,guided)}</div>`;
  if(guided&&s.dir&&!s.done&&step===2) h+=`<p class="qv-ask">👆 文中<span class="qv-sp qv-maybe">虛線底</span>的字，哪些是<b>線索</b>？一個一個點。找到全部線索才能往下（還差 ${keys.length-[...s.found].length} 個）。 <button class="qv-ghost" data-peek>給我提示</button></p>`;
  if(s.peek) h+=`<div class="qv-peek">${s.peek}</div>`;
  h+=`<p class="qv-stem">${stemHTML(q,s)}</p>`;
  if(!s.dir){ h+=`<p class="qv-ask">👆 先點題目裡<b>紅框的字</b>：這題到底在問什麼？</p>`; }
  else{
    h+=`<div class="qv-dirtip">${dirTip(q)}</div>`;
    if(guided||s.done) h+=chainBox(q,s,guided);
    const c=q.clueCheck;
    const askChk = c && ((guided&&foundAll&&s.chk===null&&!s.done) || (!guided&&s.missed&&s.chk===null&&!s.done));
    if(askChk) h+=`<div class="qv-cbox"><div class="qv-lbl">${guided?'B 推論（二選一）':'線索題（二選一）'}</div><p>${esc(c.q)}</p><div class="qv-c2">${c.options.map((o,i)=>`<button class="qv-opt" data-ck="${i}">${esc(o)}</button>`).join('')}</div></div>`;
    if(c&&s.chk!==null&&!s.done) h+=`<div class="qv-note ${s.chk===c.answer?'ok':''}">${s.chk===c.answer?'✔ 對！':'✘ 正確是「'+esc(c.options[c.answer])+'」。'}${esc(c.why)}</div>`;
    if(step>=5||s.done){
      if(guided&&!s.done&&q.path) h+=`<div class="qv-where">📍 C 課本位置：${fmt(q.clues&&q.clues[2]||'')}　<button class="qv-ghost" data-text>📖 看課文</button></div>`;
      const lock = askChk;
      h+=`<div class="qv-opts">${q.options.map((o,i)=>{ const p=s.picked.includes(i); const cls=p?(i===q.answer?'right':'wrong'):(s.done&&i===q.answer?'right':'');
        return `<button class="qv-opt ${cls}" data-i="${i}" ${p||s.done||lock?'disabled':''}><span class="qv-k">${L[i]}</span><span>${esc(o)}</span></button>`; }).join('')}</div>`;
      const last=s.picked[s.picked.length-1];
      if(!s.done&&last!=null&&last!==q.answer){ const et=(q.optionErr||[])[last];
        h+=`<div class="qv-hint">${et?`<span class="qv-etag">${esc(et)}</span>`:''}${esc((q.optionWhy||[])[last]||'再想想。')}${et&&ERR[et]?`<div class="qv-small">${esc(ERR[et])}</div>`:''}<div class="qv-links"><button class="qv-ghost" data-text>📖 回課文找答案</button></div></div>`; }
      if(s.done){
        h+=`<div class="qv-exp"><div class="qv-lbl ok">${s.missed?'詳解':'答對了！詳解'}</div><ul>${String(q.explain||'').split('\n').filter(Boolean).map(x=>`<li>${fmt(x)}</li>`).join('')}</ul>
          <div class="qv-lbl">其他選項錯在哪</div><ul class="qv-wrong">${q.options.map((o,i)=>i===q.answer?'':`<li><b>(${L[i]})</b> ${esc(o)}：${esc((q.optionWhy||[])[i]||'')}${(q.optionErr||[])[i]?` <span class="qv-etag sm">${esc(q.optionErr[i])}</span>`:''}</li>`).join('')}</ul>
          ${q.tip?`<div class="qv-tip">💡 ${fmt(q.tip)}</div>`:''}
          <div class="qv-links">${q.path?`<button class="qv-ghost" data-text>📖 看課文：${fmt(q.clues&&q.clues[2]||'')}</button>`:''}${(q.events||[]).map(id=>`<button class="qv-ghost" data-ev="${esc(id)}">🕒 時間軸：${esc(cb.eventLabel?cb.eventLabel(id):id)}</button>`).join('')}</div></div>`;
      }
    }
  }
  h+='</div>'; el.innerHTML=h;
  const re=()=>renderQuestion(el,q,cb);
  el.querySelectorAll('[data-mode]').forEach(b=>b.onclick=()=>{ mode=b.dataset.mode; try{localStorage.setItem('qv-mode',mode);}catch(_){} re(); });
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
function reset(id){ ST.delete(id); }
window.QuizView={renderQuestion,reset,ERR};
})();

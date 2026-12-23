// 照 lesson.json 的 steps 操作真的網站，把每一步的畫面和游標位置存到 tour/build/shots/
// 用法：先在專案根目錄跑 python3 build.py，再 node tour/capture.js
const {chromium}=require('playwright'),http=require('http'),fs=require('fs'),path=require('path');
const W=1240,H=600,DIR=__dirname+'/build/shots',SITE=path.join(__dirname,'../../site'),FPS=15;
const steps=JSON.parse(fs.readFileSync(__dirname+'/lesson.json')).steps;
const mime={html:'text/html',js:'text/javascript',json:'application/json',jpg:'image/jpeg',png:'image/png',mp4:'video/mp4',mp3:'audio/mpeg'};
const srv=http.createServer((q,r)=>{let f=decodeURIComponent(q.url.split('?')[0]);if(f==='/')f='/index.html';fs.readFile(path.join(SITE,f),(e,b)=>{r.writeHead(e?404:200,{'content-type':mime[f.split('.').pop()]||'application/octet-stream'});r.end(b)})});
// 登入服務的替身：回報「還沒登入」，畫面就和學生第一次打開時一樣
const FB=`export const initializeApp=()=>({}),getAuth=()=>({}),getFirestore=()=>({}),onAuthStateChanged=(a,f)=>setTimeout(()=>f(null)),signOut=()=>{},signInWithCredential=()=>{},GoogleAuthProvider={credential(){}};`;
(async()=>{
  fs.rmSync(DIR,{recursive:true,force:true});fs.mkdirSync(DIR,{recursive:true});
  await new Promise(s=>srv.listen(0,s));
  const b=await chromium.launch(),p=await b.newPage({viewport:{width:W,height:H},deviceScaleFactor:2,reducedMotion:'reduce'});
  p.on('pageerror',e=>console.error('頁面錯誤',e.message));
  await p.route('**/firebasejs/**',r=>r.fulfill({contentType:'text/javascript',headers:{'access-control-allow-origin':'*'},body:FB}));
  let k=0;const out=[];
  const snap=async()=>{const f=String(k++).padStart(4,'0')+'.jpg';await p.screenshot({path:DIR+'/'+f,type:'jpeg',quality:88,caret:'initial'});return f};
  const rect=async s=>{const r=await p.locator(s).first().boundingBox();if(!r)throw new Error('找不到 '+s);return[r.x,r.y,r.width,r.height].map(v=>Math.round(v*10)/10)};
  p.setDefaultTimeout(3000);
  const mid=r=>[r[0]+r[2]/2,r[1]+r[3]/2];
  const glide=async(a,z,dur,set)=>{const n=Math.max(2,Math.round(dur*FPS)),fr=[];for(let i=1;i<=n;i++){const u=i/n;await p.evaluate(set,a+(z-a)*(u*u*(3-2*u)));fr.push(await snap())}return fr};
  for(const s of steps){
    const o={at:s.at,dur:s.dur||0,cut:s.cut,unzoom:s.unzoom};
    try{
      if(s.do==='load'){await p.goto(`http://127.0.0.1:${srv.address().port}/`);await p.waitForSelector('#gateSignIn:enabled');await p.evaluate(()=>document.fonts.ready);await p.waitForTimeout(1500);o.f=[await snap()]}
      if(s.do==='click'){const r=await rect(s.sel);const[x,y]=mid(r);
        if(y<0||y>H)throw new Error('按鈕不在畫面內 y='+y);
        const hit=await p.evaluate(([x,y,q])=>{const e=document.elementFromPoint(x,y);return !!(e&&e.closest(q))},[x,y,s.sel]);if(!hit)throw new Error('按鈕被蓋住');
        o.cur=[x,y];await p.mouse.click(x,y);await p.waitForTimeout(350);await p.mouse.move(2,2);await p.waitForTimeout(60);o.f=[await snap()]}
      if(s.do==='scroll'){const a=await p.evaluate(()=>scrollY),z=await p.evaluate(([y,o])=>{const m=document.documentElement.scrollHeight-innerHeight;return Math.max(0,Math.min(m,typeof y==='number'?y:document.querySelector(y).getBoundingClientRect().top+scrollY-14+o))},[s.y,s.off||0]);
        o.f=Math.abs(a-z)<2?[await snap()]:await glide(a,z,s.dur,v=>scrollTo(0,v))}
      if(s.do==='inner'){const[a,z]=await p.evaluate(q=>{const d=document.querySelector('#drawer .d-body'),e=d.querySelector(q),t=d.scrollTop+e.getBoundingClientRect().top-d.getBoundingClientRect().top-16;return[d.scrollTop,Math.max(0,Math.min(d.scrollHeight-d.clientHeight,t))]},s.sel);
        o.f=Math.abs(a-z)<2?[await snap()]:await glide(a,z,s.dur,v=>{document.querySelector('#drawer .d-body').scrollTop=v})}
      if(s.do==='drag'){const q=await p.evaluate(([sel,t])=>{const el=document.querySelector('#drawer '+sel),w=document.createTreeWalker(el,4);let n;while(n=w.nextNode()){const i=n.data.indexOf(t);if(i<0)continue;const r=document.createRange(),R=[];for(let j=i;j<i+t.length;j++){r.setStart(n,j);r.setEnd(n,j+1);const c=r.getBoundingClientRect();R.push([c.left,c.top+c.height/2,c.right])}return R}},[s.sel,s.text]);
        if(!q)throw new Error('找不到文字 '+s.text);
        o.path=[[q[0][0]+1,q[0][1]]];await p.mouse.move(...o.path[0]);await p.mouse.down();o.f=[await snap()];
        for(const c of q){const e=[c[2]-.5,c[1]];await p.mouse.move(...e);o.path.push(e);o.f.push(await snap())}
        await p.mouse.up();await p.waitForTimeout(400);o.f.push(await snap());o.path.push(o.path.at(-1))}
      if(s.do==='type'){o.f=[];for(let i=1;i<=s.text.length;i++){await p.fill(s.sel,s.text.slice(0,i));o.f.push(await snap())}await p.waitForTimeout(250);o.f.push(await snap())}
      if(s.do==='video')o.video=await rect(s.sel);
      if(s.mark)o.mark=await rect(s.mark);
      if(s.zoom){const r=await rect(s.zoom),d=s.pad??16;o.zoom=[r[0]-d,r[1]-d,r[2]+2*d,r[3]+2*d];o.fit=s.fit}
    }catch(e){console.error('✗',s.at,s.do||'mark',s.sel||s.mark||s.y||'',e.message.split('\n')[0]);await p.screenshot({path:DIR+`/err-${s.at}.jpg`,type:'jpeg'});process.exitCode=1}
    out.push(o);
  }
  fs.writeFileSync(DIR+'/shots.json',JSON.stringify({W,H,steps:out}));
  await b.close();srv.close();console.log(k,'張畫面');
})();

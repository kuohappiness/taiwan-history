// 用法：node render.js lessons/1下-L01            輸出影片 build/<課次>.mp4（含配音、配樂）
//      node render.js lessons/1下-L01 --at 5,30.5  只抽幾格到 build/f-<秒>.jpg
const {chromium}=require('playwright'),{spawn}=require('child_process'),http=require('http'),fs=require('fs'),path=require('path');
const dir=process.argv[2].replace(/\/$/,''),i=process.argv.indexOf('--at'),FPS=30,N=4,root=__dirname;
const mime={html:'text/html',css:'text/css',json:'application/json',jpg:'image/jpeg',png:'image/png',woff2:'font/woff2',woff:'font/woff'};
const srv=http.createServer((q,r)=>{const f=path.join(root,decodeURIComponent(q.url.split('?')[0]));fs.readFile(f,(e,b)=>{r.writeHead(e?404:200,{'content-type':mime[f.split('.').pop()]||'application/octet-stream'});r.end(b)})});
const run=(c,a,o)=>{const p=spawn(c,a,{stdio:['pipe','inherit','inherit'],...o});p.done=new Promise((s,j)=>p.on('close',x=>x?j(new Error(c+' '+x)):s()));return p};
(async()=>{
  await new Promise(s=>srv.listen(0,s));const url=`http://127.0.0.1:${srv.address().port}/${JSON.parse(fs.readFileSync(dir+'/lesson.json')).player||'player.html'}?l=${encodeURIComponent(path.relative(root,path.resolve(dir)))}`;
  const open=async()=>{const b=await chromium.launch(),p=await b.newPage({viewport:{width:1920,height:1080}});p.on('pageerror',e=>console.error(e));await p.goto(url);await p.waitForSelector('body[data-ready]');return[b,p]};
  // seek() 可以回傳代表這一格內容的字串；和上一格相同就直接沿用，不重新截圖
  const shot=async(p,t,q)=>{const k=await p.evaluate(t=>seek(t),t);if(k&&p.lastKey===k)return p.lastShot;p.lastKey=k;return p.lastShot=await p.screenshot({type:'jpeg',quality:q})};
  if(i>0){const[b,p]=await open();for(const t of process.argv[i+1].split(','))fs.writeFileSync(`${dir}/build/f-${(+t).toFixed(1).padStart(5,'0')}.jpg`,await shot(p,+t,85));await b.close();srv.close();return}
  const tot=JSON.parse(fs.readFileSync(dir+'/build/timing.json')).total,F=Math.ceil(tot*FPS),part=k=>`${dir}/build/part${k}.mp4`;
  await Promise.all([...Array(N).keys()].map(async k=>{const[b,p]=await open(),a=Math.round(F*k/N),z=Math.round(F*(k+1)/N);
    const ff=run('ffmpeg',['-y','-v','error','-f','image2pipe','-c:v','mjpeg','-r',FPS,'-i','-','-c:v','libx264','-preset','veryfast','-crf','19','-pix_fmt','yuv420p','-threads','1',part(k)]);
    for(let f=a;f<z;f++){const j=await shot(p,f/FPS,92);if(!ff.stdin.write(j))await new Promise(s=>ff.stdin.once('drain',s))}
    ff.stdin.end();await ff.done;await b.close()}));
  fs.writeFileSync(dir+'/build/parts.txt',[...Array(N).keys()].map(k=>`file part${k}.mp4`).join('\n'));
  const out=`${dir}/build/${path.basename(dir)}.mp4`;
  await run('ffmpeg',['-y','-v','error','-f','concat','-i',dir+'/build/parts.txt','-i',dir+'/build/mix.wav','-map','0:v','-map','1:a','-c:v','copy','-c:a','aac','-b:a','160k','-movflags','+faststart','-t',tot,out]).done;
  for(let k=0;k<N;k++)fs.unlinkSync(part(k));srv.close();console.log(out);
})().catch(e=>{console.error(e);process.exit(1)});

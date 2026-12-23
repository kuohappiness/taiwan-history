"""把 lesson.json 的旁白做成語音，並算出每句、每段字幕的時間。
用法：python3 voice.py lessons/1下-L01
放 voice/<編號>.wav（或 .m4a/.mp3）就會改用真人錄音，其餘用電腦語音。
預設是臺灣口音（微軟 zh-TW 語音，需要能連到 speech.platform.bing.com）；VOICE=melo 改用離線的 MeloTTS。"""
import json,re,sys,os,hashlib,subprocess
from concurrent.futures import ProcessPoolExecutor
import numpy as np, soundfile as sf
D=sys.argv[1].rstrip('/'); L=json.load(open(D+'/lesson.json',encoding='utf-8'))
MODEL=os.environ.get('MELO',os.path.expanduser('~/melo'))+'/'; CACHE=os.path.expanduser('~/.cache/lesson-voice/'); os.makedirs(CACHE,exist_ok=True)
SR=44100; VOICE=os.environ.get('VOICE','zh-TW-HsiaoChenNeural'); SPEED=float(os.environ.get('SPEED',L.get('speed',1.12)))
CA=os.path.expanduser('~/.ccr/ca-bundle.crt')
# 臺灣讀音：用同音字代替，只影響語音，不影響字幕
READ=[('第一期','第一其'),('第二期','第二其'),('第三期','第三其'),('知识分子','知式份子')]
_t=None
def tts(text):
    global _t
    if VOICE!='melo': return edge(text)
    f=CACHE+hashlib.md5(f'{text}|{SPEED}'.encode()).hexdigest()+'.wav'
    if not os.path.exists(f):
        import sherpa_onnx as so
        if _t is None: _t=so.OfflineTts(so.OfflineTtsConfig(model=so.OfflineTtsModelConfig(vits=so.OfflineTtsVitsModelConfig(model=MODEL+'model.onnx',lexicon=MODEL+'lexicon.txt',tokens=MODEL+'tokens.txt'),num_threads=1)))
        a=_t.generate(text,speed=SPEED); sf.write(f,np.array(a.samples),a.sample_rate)
    return f
def edge(text):
    import asyncio,ssl,edge_tts
    from edge_tts import communicate as c
    f=CACHE+hashlib.md5(f'{text}|{VOICE}|{SPEED}'.encode()).hexdigest()+'.wav'
    if not os.path.exists(f):
        if os.path.exists(CA): c.SSL_CTX=ssl.create_default_context(cafile=CA)
        m=f+'.mp3'; asyncio.run(edge_tts.Communicate(text,VOICE,rate='%+d%%'%round((SPEED-1)*100),proxy=os.environ.get('HTTPS_PROXY')).save(m))
        subprocess.run(['ffmpeg','-y','-v','error','-i',m,'-ac','1','-ar',str(SR),f],check=True); os.remove(m)
    return f
def spoken(s):
    s=re.sub(r'\{[^|]*\|([^}]*)\}',r'\1',s).replace('*','').replace('「','').replace('」','')
    if VOICE!='melo': return s
    from opencc import OpenCC
    s=OpenCC('t2s').convert(s)
    for a,b in READ: s=s.replace(a,b)
    return s
def shown(s): return re.sub(r'\{([^|]*)\|[^}]*\}',r'\1',s)
def chunks(s):
    """字幕：依標點分段，太短的併在一起（每段最多約 22 字）"""
    out=[]
    for p in re.findall(r'[^，。？：；]+[，。？：；]*',s):
        n=lambda x:len(re.sub(r'[*{}]|\|[^}]*','',x))
        if out and n(out[-1])+n(p)<=22 and not re.search(r'[。？]$',out[-1]): out[-1]+=p
        else: out.append(p)
    for i in range(len(out)-1):  # 關鍵詞跨段時，兩段各自標色
        if out[i].count('*')%2: out[i]+='*'; out[i+1]='*'+out[i+1]
    return out
def trim(x):
    i=np.where(np.abs(x)>0.012)[0]
    return x[max(0,i[0]-600):i[-1]+2600] if len(i) else x
def split_times(x,parts):
    """用停頓位置對齊字幕分段；找不到停頓就按字數比例"""
    w=np.array([len(spoken(p)) for p in parts],float); exp=np.cumsum(w)[:-1]/w.sum()*len(x)
    h=441; e=np.array([np.abs(x[i:i+h]).max() for i in range(0,len(x)-h,h)]); q=e<0.02
    sil=[];i=0
    while i<len(q):
        if q[i]:
            j=i
            while j<len(q) and q[j]: j+=1
            if j-i>=6: sil.append(((i+j)/2*h,j-i))
            i=j
        else: i+=1
    r=[]
    for t in exp:
        c=[(abs(s-t)-d*h*1.5,s) for s,d in sil if abs(s-t)<SR*1.3 and (not r or s>r[-1])]
        r.append(min(c)[1] if c else t)
    return [0]+[v/SR for v in r]
if __name__=='__main__':
    lines=L['lines']; rec={}
    for l in lines:
        for ext in('wav','m4a','mp3'):
            p=f"{D}/voice/{l['n']}.{ext}"
            if os.path.exists(p): rec[l['n']]=p;break
    todo=[spoken(l['s']) for l in lines if l['n'] not in rec]
    with ProcessPoolExecutor(4) as ex: files=dict(zip(todo,ex.map(tts,todo)))
    t=0.5; seq=[]; tm=[]; subs=[]
    for l in lines:
        if l['n'] in rec:
            subprocess.run(['ffmpeg','-y','-v','error','-i',rec[l['n']],'-ac','1','-ar',str(SR),'/tmp/r.wav'],check=True); x,_=sf.read('/tmp/r.wav')
        else: x,_=sf.read(files[spoken(l['s'])])
        x=trim(x); d=len(x)/SR; ps=chunks(l['s']); st=split_times(x,ps)
        tm.append({'n':l['n'],'t':round(t,3),'d':round(d,3)})
        for i,p in enumerate(ps): subs.append({'t':round(t+st[i],3),'e':round(t+(st[i+1] if i+1<len(ps) else d),3),'s':shown(p)})
        seq.append((t,x)); t+=d+l.get('gap',0.28)
    y=np.zeros(int(t*SR)+SR//2,np.float32)
    for s,x in seq: i=int(s*SR); y[i:i+len(x)]+=x
    os.makedirs(D+'/build',exist_ok=True); sf.write(D+'/build/voice.wav',y,SR)
    json.dump({'total':round(t,3),'lines':tm,'subs':subs},open(D+'/build/timing.json','w',encoding='utf-8'),ensure_ascii=False,indent=0)
    print('總長 %d:%04.1f'%(t//60,t%60),'字數',sum(len(spoken(l['s'])) for l in lines))
    for s in subs: print('%6.2f'%s['t'],s['s'])

"""合成原創配樂（撥弦＋長音，五聲音階），在旁白時壓低，輸出 build/mix.wav。用法：python3 music.py lessons/1下-L01"""
import sys,json,subprocess,numpy as np,soundfile as sf
D=sys.argv[1].rstrip('/');SR=44100;v,_=sf.read(D+'/build/voice.wav',dtype='float32');T=json.load(open(D+'/build/timing.json'));n=int(T['total']*SR)
v=np.pad(v,(0,max(0,n-len(v))))[:n];rng=np.random.default_rng(5);m=np.zeros(n+SR*6,np.float32)
hz=lambda k:440*2**((k-69)/12)
def pluck(f,d=3.2,a=1.):
    t=np.arange(int(d*SR))/SR;return (a*sum(np.sin(2*np.pi*f*h*t+h)*np.exp(-t*(1.3+.9*h))/h**1.3 for h in range(1,7))*np.minimum(1,t/.004)).astype(np.float32)
def pad(fs,d):
    t=np.arange(int(d*SR))/SR;e=np.minimum(1,np.minimum(t/1.6,(d-t)/1.6));return (sum(np.sin(2*np.pi*f*t)+.4*np.sin(2*np.pi*f*1.003*t)+.2*np.sin(4*np.pi*f*t) for f in fs)*e).astype(np.float32)
chords=[(45,52,60),(41,48,57),(48,55,64),(43,50,59)];scale=[57,60,62,64,67,69,72,74,76];bar=4.8;j=4;t=0;b=0
def add(x,s): i=int(s*SR);k=min(len(x),len(m)-i);k>0 and m.__setitem__(slice(i,i+k),m[i:i+k]+x[:k])
while t<T['total']:
    add(pad([hz(k) for k in chords[b%4]],bar+1.6)*.10,t)
    for s in (0,1.2,1.8,3.0,3.6):
        if rng.random()<.72: j=int(np.clip(j+rng.integers(-2,3),0,8));add(pluck(hz(scale[j]),a=.28),t+s)
    t+=bar;b+=1
m=m[:n];m/=np.abs(m).max();f=np.ones(n,np.float32);k=int(2.5*SR);f[-k:]=np.linspace(1,0,k)
w=4410;env=np.repeat([np.abs(v[i:i+w]).max()>.02 for i in range(0,n,w)],w)[:n].astype(np.float32)
c=np.cumsum(np.pad(env,(SR//2,SR//2)));duck=(c[SR:]-c[:-SR])/SR;duck=np.pad(duck,(0,n-len(duck)),mode='edge') if len(duck)<n else duck[:n]
rms=np.sqrt((v[np.abs(v)>.02]**2).mean());v*=.13/rms
sf.write(D+'/build/raw.wav',v+m*f*(.13-.075*duck),SR)
subprocess.run(['ffmpeg','-y','-v','error','-i',D+'/build/raw.wav','-af','loudnorm=I=-16:TP=-1.5:LRA=9','-ar','44100',D+'/build/mix.wav'],check=True)

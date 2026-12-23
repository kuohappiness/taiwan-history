"""Record the 語音讀題 clips: audio/quiz/<clip>.mp3 (Microsoft zh-TW-HsiaoChenNeural through edge-tts).
Only new or changed text is recorded; audio/quiz/manifest.json keeps a hash of what each clip says.
Usage: pip install edge-tts; python3 tools/quiz_audio.py [1上-L04 ...]   (needs ffmpeg and node)"""
import asyncio, hashlib, json, os, pathlib, ssl, subprocess, sys
import edge_tts
from edge_tts import communicate

VOICE = 'zh-TW-HsiaoChenNeural'
root = pathlib.Path(__file__).parent.parent
out = root/'audio'/'quiz'; out.mkdir(parents=True, exist_ok=True)
mf = out/'manifest.json'
done = json.loads(mf.read_text()) if mf.exists() else {}
lines = json.loads(subprocess.check_output(['node', str(root/'tools'/'quiz_lines.js'), *sys.argv[1:]]))
digest = lambda t: hashlib.sha1((VOICE + '|' + t).encode()).hexdigest()[:12]
todo = {k: t for k, t in lines.items() if done.get(k) != digest(t) or not (out/f'{k}.mp3').exists()}
if os.environ.get('SSL_CERT_FILE'):
    communicate.SSL_CTX = ssl.create_default_context(cafile=os.environ['SSL_CERT_FILE'])

async def one(k, text, gate):
    async with gate:
        raw = out/f'{k}.raw.mp3'
        for wait in (2, 5, 15, None):
            try:
                await edge_tts.Communicate(text, VOICE, proxy=os.environ.get('HTTPS_PROXY')).save(str(raw)); break
            except Exception as e:
                if wait is None: print('FAILED', k, e); raw.unlink(missing_ok=True); return
                await asyncio.sleep(wait)
        # trim the silence at both ends, keep a short gap, make it small
        subprocess.run(['ffmpeg', '-y', '-loglevel', 'error', '-i', str(raw), '-af',
                        'silenceremove=start_periods=1:start_threshold=-50dB,areverse,silenceremove=start_periods=1:start_threshold=-50dB,areverse,apad=pad_dur=0.35',
                        '-ac', '1', '-ar', '24000', '-b:a', '32k', str(out/f'{k}.mp3')], check=True)
        raw.unlink(); done[k] = digest(text)

async def main():
    gate = asyncio.Semaphore(6)
    await asyncio.gather(*(one(k, t, gate) for k, t in todo.items()))
asyncio.run(main())
mf.write_text(json.dumps(dict(sorted(done.items())), indent=0))
print(len(todo), 'to record,', sum(done.get(k) == digest(t) for k, t in lines.items()), 'of', len(lines), 'ready')

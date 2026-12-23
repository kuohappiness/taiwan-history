"""Make the web copy of finished lesson videos: python3 video/publish.py lessons/1下-L01 [...]

Writes intro/<id>.mp4 (720p), intro/<id>.jpg (cover) and the entry in intro/intro.json. --keep-video reuses an existing mp4.
"""
import json, pathlib, subprocess, sys

HERE = pathlib.Path(__file__).parent
OUT = HERE.parent / 'intro'
LIST = OUT / 'intro.json'


def ffmpeg(*args):
    subprocess.run(['ffmpeg', '-v', 'error', '-y', *map(str, args)], check=True)


def main():
    keep = '--keep-video' in sys.argv
    OUT.mkdir(exist_ok=True)
    listing = json.loads(LIST.read_text(encoding='utf-8')) if LIST.exists() else {}
    for arg in [a for a in sys.argv[1:] if not a.startswith('--')]:
        key = pathlib.Path(arg).name
        name = key.replace('上', 'a').replace('下', 'b')
        build = HERE / 'lessons' / key / 'build'
        source, video = build / f'{key}.mp4', OUT / f'{name}.mp4'
        if not (keep and video.exists()):
            ffmpeg('-i', source, '-vf', 'scale=1280:-2:flags=lanczos', '-c:v', 'libx264', '-preset', 'medium', '-crf', 28,
                   '-pix_fmt', 'yuv420p', '-g', 120, '-c:a', 'aac', '-b:a', '80k', '-ac', 1, '-movflags', '+faststart', video)
        # Cover: the title screen, once all of its question cards are showing (end of line 3).
        line = json.loads((build / 'timing.json').read_text(encoding='utf-8'))['lines'][2]
        ffmpeg('-ss', round(line['t'] + line['d'] * .97, 2), '-i', source, '-frames:v', 1, '-vf', 'crop=1920:950:0:0,scale=960:-2,pad=960:540:0:(oh-ih)/2:color=0xF4EFE6', '-q:v', 4, OUT / f'{name}.jpg')
        seconds = float(subprocess.run(['ffprobe', '-v', 'error', '-show_entries', 'format=duration', '-of', 'csv=p=0', str(video)],
                                       check=True, capture_output=True, text=True).stdout)
        listing[key] = {'src': f'intro/{name}.mp4', 'poster': f'intro/{name}.jpg', 'sec': round(seconds)}
    LIST.write_text(json.dumps(dict(sorted(listing.items())), ensure_ascii=False, indent=1) + '\n', encoding='utf-8')


main()

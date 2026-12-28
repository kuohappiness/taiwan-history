import json, pathlib
root = pathlib.Path(__file__).parent
ORDER = ['taiwan-early', 'qing-taiwan', 'japan-taiwan', 'postwar-taiwan', 'china-ancient', 'ming-qing', 'late-qing', 'roc-mainland', 'prc-eastasia', 'world-ancient', 'world-modern', 'world-20c']
charts = [json.loads((root/'data'/f'{n}.json').read_text()) for n in ORDER]
shared = {k: charts[1].pop(k) for k in ('levels', 'categories')}
for c in charts:
    c.pop('levels', None); c.pop('categories', None)
    c['id'] = c['meta']['id']
data = {**shared, 'charts': charts}
ids = {}
for c in charts:
    for e in c['events']:
        assert e['id'] not in ids, e['id']; ids[e['id']] = c['id']
for c in charts:
    for e in c['events']:
        for n in e.get('next', []):
            assert n['id'] in ids, (e['id'], n['id'])
        for im in e.get('images', []):
            assert (root/im['src']).exists(), im['src']

# 題庫: data/quiz/<冊>-L<nn>.json, one file per lesson (課). Lessons come from each chart's outline.
import re
BOOKS = ['1上', '1下', '2上', '2下', '3上', '3下']
lessons = {}
for c in charts:
    blk = c['outline'][0]; book = blk['num'].split(' ')[0]
    for ch in blk.get('children', []):
        m = re.match(r'第(\d+)章$', ch.get('num', ''))
        if m and (book, int(m.group(1))) not in lessons:
            lessons[(book, int(m.group(1)))] = {'book': book, 'lesson': int(m.group(1)), 'title': ch['title'], 'chart': c['id'], 'node': ch['id']}
outline_ids = {}
for c in charts:
    def walk(l):
        for n in l:
            outline_ids[n['id']] = c['id']; walk(n.get('children', []))
    walk(c['outline'])
qids = set(); nq = 0
for f in sorted((root/'data'/'quiz').glob('*.json')):
    qz = json.loads(f.read_text())
    key = (qz['book'], qz['lesson']); assert key in lessons, (f.name, key)
    L = lessons[key]
    for k in ('keyPoints', 'pages', 'origin'):
        if k in qz: L[k] = qz[k]
    for q in qz['questions']:
        assert q['id'] not in qids, q['id']; qids.add(q['id'])
        assert len(q['options']) >= 2 and 0 <= q['answer'] < len(q['options']), q['id']
        assert all(e in ids for e in q.get('events', [])), (q['id'], q.get('events'))
        assert not q.get('path') or q['path'] in outline_ids, (q['id'], q['path'])
        if q.get('img'): assert (root/q['img']).exists(), q['img']
        q['book'], q['lesson'] = qz['book'], qz['lesson']
    L['questions'] = qz['questions']; nq += len(qz['questions'])
data['books'] = BOOKS
data['lessons'] = sorted(lessons.values(), key=lambda L: (BOOKS.index(L['book']), L['lesson']))
texts = {}
for f in sorted((root/'data'/'text').glob('*.json')) if (root/'data'/'text').exists() else []:
    t = json.loads(f.read_text()); texts[f.stem] = t
data['texts'] = texts

# 心智圖: 重點 rows per heading. data/mindmap.json says under which heading each 重點 row of data/text goes
# (`place`, in order; null = left out because the finer rows in `add` cover it) and adds rows for the other headings.
mind = {}
MM = json.loads((root/'data'/'mindmap.json').read_text())
for L in data['lessons']:
    key = f"{L['book']}-L{L['lesson']:02d}"
    if key not in MM or key not in texts: continue
    chart = next(c for c in charts if c['id'] == L['chart'])
    node = next(n for n in chart['outline'][0]['children'] if n['id'] == L['node'])
    heads = {}
    def collect(n):
        heads[n['id']] = n
        for x in n.get('children', []): collect(x)
    collect(node)
    rows = [r for p in texts[key]['points'] for r in p['rows']]
    place = MM[key]['place']; assert len(place) == len(rows), (key, 'place', len(place), 'rows', len(rows))
    M = {}
    for r, p in zip(rows, place):
        if p: M.setdefault(p, []).append(r)
    for p, extra in MM[key]['add'].items(): M.setdefault(p, []).extend(extra)
    assert set(M) <= set(heads), (key, set(M) - set(heads))
    used = {e['path'] for e in chart['events']}
    empty = [i for i, n in heads.items() if not n.get('children') and i not in M and i not in used and n.get('num') != '歷史探查']
    assert not empty, (key, 'headings without 重點', empty)
    mind[key] = M
data['mind'] = mind
# 導讀影片: intro/intro.json = {<冊>-L<nn>: {src, poster, sec}}, videos made with video/ (see video/README.md)
intro = json.loads((root/'intro'/'intro.json').read_text())
for k, v in intro.items():
    assert k in texts or any(k == f"{L['book']}-L{L['lesson']:02d}" for L in data['lessons']), k
    assert (root/v['src']).exists() and (root/v['poster']).exists(), k
data['intro'] = intro
# 網站導覽影片（怎麼用這個網站）: made with video/tour/
data['tour'] = json.loads((root/'intro'/'tour.json').read_text())
assert (root/data['tour']['src']).exists() and (root/data['tour']['poster']).exists()
print('intro videos', len(intro))
print('mind maps', len(mind), 'lessons,', sum(len(v) for M in mind.values() for v in M.values()), '重點')
print('quiz', nq, 'questions in', sum(1 for L in data['lessons'] if L.get('questions')), 'lessons')

# 會考考古題: rows come from the CSV block of docs/歷史_會考題_111-115.md (考點摘要、解題關鍵、答案、通過率).
# data/cap.json adds, per question: path = 課文 section to read, like = a similar question of our own bank.
# data/capq.json is the original question: stem, opts, note, img, oimg (a picture per option), mat + grp (題組 passage and its question range).
import csv
capmd = (root/'docs'/'歷史_會考題_111-115.md').read_text()
CAPX = json.loads((root/'data'/'cap.json').read_text())
CAPQ = json.loads((root/'data'/'capq.json').read_text())
TERM = {'七上': '1上', '七下': '1下', '八上': '2上', '八下': '2下', '九上': '3上', '九下': '3下'}
cap = []
for r in csv.DictReader(re.search(r'```csv\n(.*?)```', capmd, re.S).group(1).splitlines()):
    key = re.sub(r'^data/quiz/|\.json$', '', r['app_lesson']); x = CAPX.pop(r['id'])
    assert r['answer'] in 'ABCD' and None not in r, r['id']
    assert not key or (key.split('-')[0] == TERM[r['grade_term']] and key in texts), (r['id'], key)
    assert not x.get('path') or x['path'] in outline_ids, (r['id'], x)
    assert not x.get('like') or x['like'] in qids, (r['id'], x)
    o = CAPQ.pop(r['id'])
    assert len(o['opts']) == 4 and all((root/i).exists() for i in [o.get('img')] + o.get('oimg', []) if i), r['id']
    cap.append({'id': r['id'], 'y': int(r['year']), 'n': int(r['q_no']), 'k': key, 'topic': r['topic_summary'], 'key': r['key_point'],
                'a': 'ABCD'.index(r['answer']), 'p': float(r['pass_rate']), 't': int(r['difficulty_tier'][1]), 'type': r['question_type'], **x, **o})
assert not CAPX and not CAPQ, list(CAPX) + list(CAPQ)
trap = {m.group(2): m.group(1).strip() for m in re.finditer(r'^\| \d[上下] 第\d+章 \|[^|]*\|[^|]*\|([^|]*)\|[^|]*\|[^|]*\| `data/quiz/([^`]+)\.json` \|', capmd, re.M)}
assert len(trap) == len(data['lessons']), len(trap)
data['cap'] = {'q': cap, 'trap': trap}
print('會考題', len(cap))

blob = json.dumps(data, ensure_ascii=False).replace('</', '<\\/')
# per-question practice view (quiz-view/quiz-view.js + .css), inlined so the page stays one file
qv = root/'quiz-view'
qvjs = (qv/'quiz-view.js').read_text().replace('</script', '<\\/script') if (qv/'quiz-view.js').exists() else ''
qvcss = (qv/'quiz-view.css').read_text().replace('</style', '') if (qv/'quiz-view.css').exists() else ''
html = (root/'template.html').read_text().replace('/*__DATA__*/', blob).replace('/*__QUIZVIEW__*/', qvjs).replace('/*__QUIZCSS__*/', qvcss)
(root/'history-timeline.html').write_text(html)
print('ok', {c['id']: len(c['events']) for c in charts})

# GitHub Pages build (Google sign-in for 我的筆記): site/index.html + config.js + img/
import shutil
site = root/'site'
if site.exists(): shutil.rmtree(site)
(site).mkdir()
page = ('<!doctype html><html lang="zh-Hant"><head><meta charset="utf-8">'
        '<meta name="viewport" content="width=device-width,initial-scale=1,viewport-fit=cover">'
        # LINE opens links in its own browser, where Google sign-in fails; this parameter makes LINE use Safari/Chrome
        '<script>if(/\\bLine\\//.test(navigator.userAgent)&&!/[?&]openExternalBrowser=1/.test(location.search))'
        'location.replace(location.pathname+"?openExternalBrowser=1"+location.hash)</script>'
        '<link rel="icon" href="icon/favicon-32.png" sizes="32x32" type="image/png">'
        '<link rel="icon" href="icon/favicon.svg" sizes="any" type="image/svg+xml">'
        '<link rel="apple-touch-icon" href="icon/apple-touch-icon.png">'
        '<script src="config.js"></script></head><body>' + html + '</body></html>')
(site/'index.html').write_text(page)
shutil.copy(root/'firebase-config.js', site/'config.js')
shutil.copytree(root/'img', site/'img')
shutil.copytree(root/'icon', site/'icon')  # browser tab / home screen icon
if (root/'audio').exists(): shutil.copytree(root/'audio', site/'audio')  # 語音讀題 (tools/quiz_audio.py)
shutil.copytree(root/'intro', site/'intro', ignore=shutil.ignore_patterns('*.json'))
(site/'.nojekyll').write_text('')
print('site ok')

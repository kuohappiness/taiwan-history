import json, pathlib
root = pathlib.Path(__file__).parent
ORDER = ['taiwan-early', 'qing-taiwan', 'japan-taiwan', 'postwar-taiwan', 'china-ancient', 'ming-qing', 'late-qing', 'roc-mainland', 'prc-eastasia', 'world-ancient', 'world-modern']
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
blob = json.dumps(data, ensure_ascii=False).replace('</', '<\\/')
html = (root/'template.html').read_text().replace('/*__DATA__*/', blob)
(root/'history-timeline.html').write_text(html)
print('ok', {c['id']: len(c['events']) for c in charts})

# GitHub Pages build (Google sign-in for 我的筆記): site/index.html + config.js + img/
import shutil
site = root/'site'
if site.exists(): shutil.rmtree(site)
(site).mkdir()
page = ('<!doctype html><html lang="zh-Hant"><head><meta charset="utf-8">'
        '<meta name="viewport" content="width=device-width,initial-scale=1,viewport-fit=cover">'
        '<script src="config.js"></script></head><body>' + html + '</body></html>')
(site/'index.html').write_text(page)
shutil.copy(root/'firebase-config.js', site/'config.js')
shutil.copytree(root/'img', site/'img')
(site/'.nojekyll').write_text('')
print('site ok')

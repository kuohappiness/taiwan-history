import json, pathlib
root = pathlib.Path(__file__).parent
ORDER = ['taiwan-early', 'qing-taiwan', 'china-ancient', 'world-ancient']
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

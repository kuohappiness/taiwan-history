import json, pathlib
root = pathlib.Path(__file__).parent
data = json.loads((root/'data'/'qing-taiwan.json').read_text())
blob = json.dumps(data, ensure_ascii=False).replace('</', '<\\/')
html = (root/'template.html').read_text().replace('/*__DATA__*/', blob)
(root/'qing-taiwan-timeline.html').write_text(html)
print('built', len(html))

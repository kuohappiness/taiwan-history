#!/bin/sh
# 下載思源宋體／黑體（Noto TC）到 fonts/，不進版本庫
cd "$(dirname "$0")/fonts" && for f in serif sans; do npm pack -s @fontsource/noto-$f-tc@5.3.2; mkdir -p $f && tar xzf fontsource-noto-$f-tc-5.3.2.tgz -C $f --strip 1 && rm fontsource-noto-$f-tc-5.3.2.tgz; done
: > fonts.css
for w in serif/900 sans/500 sans/700 sans/400; do sed "s#\./files/#${w%/*}/files/#g" $w.css >> fonts.css; done

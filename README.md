# 清代臺灣互動時間軸

給國中生使用的歷史學習 App 原型：把清帝國時期臺灣的政治、農業、商業、社會文化事件放在同一條時間軸上，點選事件可以看前因、經過、結果、對後來的影響、課本圖片，以及它在課本中的位置（篇 › 章 › 大標題 › 中標題 › 小標題）。

內容只取自 115 國中社會歷史課本（1上 L04–L06、2上 L04–L06、3上 L04–L06），每個事件都標註課本頁碼。

## 檔案

| 路徑 | 用途 |
| --- | --- |
| `data/qing-taiwan.json` | 所有事件、課本架構、分類、年號、圖片與關鍵字（唯一的資料來源） |
| `template.html` | 頁面版型與互動程式 |
| `build.py` | 把 JSON 放進版型，產生 `qing-taiwan-timeline.html` |
| `img/` | 課本圖片（從 Word 檔取原圖，或從 PDF 頁面裁切） |

## 修改後重新產生頁面

```bash
python3 build.py
```

然後用瀏覽器打開 `qing-taiwan-timeline.html`。

## 新增一個事件

在 `data/qing-taiwan.json` 的 `events` 加一筆：

- `id`：英文代號，例如 `e1721-zhu`（臺灣事件用 `e` 開頭，世界史用 `w` 開頭）
- `year`、`yearLabel`、`reignLabel`（課本有寫年號才填）
- `cat`：`政`、`農`、`商`、`文` 或 `世`
- `path`：課本架構 `outline` 裡最底層的標題 id
- `summary`、`causes`、`process`、`results`、`influence`
- `next`：影響了哪些後來的事件，`[{ "id": "...", "why": "..." }]`（「前因事件」會自動反向產生）
- `images`：`[{ "src": "img/xxx.jpg", "caption": "...", "page": "1上 p.130" }]`
- `keywords`：其他事件的文字提到這些詞時，會自動連結到這個事件

## 延伸到其他時期

`eras` 裡標記為 `planned` 的時期（大航海時代、日治時期）會以斜線區塊顯示。之後只要加入那個時期的課本架構與事件即可。

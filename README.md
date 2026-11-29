# 歷史互動時間軸

給國中生使用的歷史學習 App 原型。目前有四張時間軸，可在頁面上方切換：

| 時間軸 | 課本範圍 | 資料檔 |
| --- | --- | --- |
| 臺灣：史前到大航海時代 | 1上 第1–3章 | `data/taiwan-early.json` |
| 臺灣：清帝國時期 | 1上 第4–6章（加上 2上、3上 第4–6章的同時期世界事件） | `data/qing-taiwan.json` |
| 中國：商周到宋元 | 2上 第1–3章 | `data/china-ancient.json` |
| 世界：古文明到普世宗教 | 3上 第1–3章 | `data/world-ancient.json` |

每個事件依類別（政／農／商／文／世）放在不同的列，點選後可以看前因、經過、結果、對後來的影響、課本圖片，以及它在課本中的位置（篇 › 章 › 大標題 › 中標題 › 小標題）。事件之間的影響可以跨時間軸（例如 1683 施琅攻臺 → 1684 臺灣納入清帝國版圖；宋代指南針 → 歐洲人東來），跨圖的事件會標 ↗。

內容只取自 115 國中社會歷史課本，每個事件都標註課本頁碼。

## 檔案

| 路徑 | 用途 |
| --- | --- |
| `data/*.json` | 每張時間軸一個檔：事件、課本架構、時期色帶、年代軸、圖片與關鍵字 |
| `template.html` | 頁面版型與互動程式 |
| `build.py` | 檢查所有連結與圖片，把四個 JSON 放進版型，產生 `history-timeline.html` |
| `img/` | 課本圖片（從 PDF 頁面裁切，或從 Word 檔取原圖） |

## 修改後重新產生頁面

```bash
python3 build.py
```

然後用瀏覽器打開 `history-timeline.html`。

## 新增一個事件

在對應的 `data/*.json` 的 `events` 加一筆：

- `id`：全部時間軸內不可重複的英文代號
- `year`（排位置用，西元前用負數）、`yearLabel`（顯示的文字，照課本寫法）、`short`（時間軸按鈕上較短的年代，可省略）
- `undated: true`：課本沒有寫年代的主題，會放在時間軸下方的「課文主題」列
- `cat`：`政`、`農`、`商`、`文` 或 `世`
- `path`：課本架構 `outline` 裡最底層的標題 id；`alsoIn` 可列出其他也出現的位置
- `summary`、`causes`、`process`、`results`、`influence`
- `next`：影響了哪些後來的事件，`[{ "id": "...", "why": "..." }]`，可以指向其他時間軸的事件（「前因事件」會自動反向產生）
- `images`：`[{ "src": "img/xxx.jpg", "caption": "...", "page": "1上 p.130" }]`
- `keywords`：其他事件的文字提到這些詞時，會自動連結到這個事件；卡片中的關鍵字、「引號詞」與年代會以粗體與顏色標示

## 年代軸

`meta.scale` 把時間分成幾段，每段用 `w` 決定佔的寬度比例（`hl: true` 的段落會加淺色底，表示放大顯示），`meta.ticks` 是軸上的刻度。史前時代這類很長的時期可以壓縮，事件密集的時期可以放大。

## 加入新的時間軸

新增一個 `data/xxx.json`，並把名稱加到 `build.py` 的 `ORDER`。`eras` 中的時期若加上 `"status": "link", "chart": "另一張時間軸的 id"`，點它就會切換過去。


## 我的筆記／口訣

- 每張事件卡片最下面有「＋ 新增口訣／筆記」，存成便利貼樣式，顯示在摘要下方；一則口訣可以連到好幾個事件（可跨時間軸）。
- 有筆記的事件在時間軸上有 ✎ 標記；篩選列有「只看我的筆記」；分頁「我的筆記」列出全部。
- `history-timeline.html`（Artifact 版）：筆記存在這台裝置的瀏覽器（localStorage `hist-notes`）。
- `site/`（`python3 build.py` 產生，給 GitHub Pages）：多了 `config.js`（`firebase-config.js`，和番茄園讀書社同一個 Firebase 專案），可用 Google 帳號登入，筆記存在 Firestore `historyNotes/{uid}/notes`。第一次登入時會把裝置上的筆記搬進帳號。
- Firestore 需要加上 `firebase-firestore.rules` 裡「歷史時間軸」那一段規則（只有本人能讀寫）。

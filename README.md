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
| `docs/歷史_會考題_111-115.md` | 會考歷史題資料庫：題號、考點、通過率，並對到每一課（不會放進網站） |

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


## 搜尋

頁面最上方的搜尋框會同時找「事件／課文／題目」，結果分三個分頁。資料直接取自事件、`data/text/`、`data/quiz/`，新增內容後不用另外設定。

- 空格隔開多個詞＝每個詞都要出現；「台」和「臺」視為相同。
- 題目只比對題幹、資料和選項，不比對詳解和關鍵詞，搜尋結果才不會洩漏答案。
- 練習到一半打開搜尋到的題目，可以按「回剛才的練習」回去。

## 題庫練習／錯題本

- 題目按「冊／課」存在 `data/quiz/<冊>-L<課>.json`（例如 `1下-L01.json`），`build.py` 會檢查並放進頁面。課的清單來自各時間軸的課本架構，沒題目的課顯示「題目準備中」。
- 題目欄位：`id`（永久不變，作答紀錄靠它對應；不要把舊 id 改給另一題）、`type`、`group`／`material`（題組）、`stem`、`options`、`answer`（0 起算）、`clue`（題意辨識）、`clues`（A→B→C）、`keySpans`、`optionWhy`、`optionErr`、`errorType`、`explain`、`tip`、`path`（課本架構標題 id）、`events`（時間軸事件 id）、`kw`、`img`。
- 課文段落可放 `data/text/<冊>-L<課>.json`（`sections:[{path,title,page,paras,helpers,events}]`），「看課本」會打開那一段；沒有的話跳到「課本架構」的標題。
- 每題的作答畫面可由 `quiz-view/quiz-view.js` + `.css`（`window.QuizView.renderQuestion(el, q, ctx)`）提供，用在有 `keySpans` 的題目；其他題目用內建的簡易版。
- 作答紀錄：沒登入存在瀏覽器（localStorage `hist-quiz`），登入後存在 Google 帳號，和筆記同一個 Firestore 位置 `historyNotes/{uid}/notes/r:<題目id>`（kind `作答`），不用改 Firebase 規則。
- 錯題本：答錯就放進來；複習答對後隔 1、3、7 天再出現，連續答對 3 次移到「已學會」。
- 課文面板（題目的「看課文」、課本架構的「📖 看課文」）可以選字畫螢光筆、加筆記：螢光筆存成 kind `螢光`（多一個欄位 `t` = 課文段落的標題 id，events 為空），筆記存成 kind `課文筆記`（text = JSON {t, k, x}），都和我的筆記一起同步，列在「我的筆記」。

## 心智圖

- 分頁「心智圖」每課一張，層次就是課本架構（章 › 大標題 › 中標題 › 小標題），最後一層是重點（A → B → C），再加一支「容易搞混」。
- 重點取自 `data/text/<冊>-L<課>.json` 的 `points`，`data/mindmap.json` 決定位置：
  - `place`：依序列出每一列重點要放在哪個標題 id 下；`null` 表示不放（已由 `add` 的細項取代）。
  - `add`：補充其他標題的重點，格式 `[名稱, 時間, "A → B → C"]`。只能取自課本。
- `points` 增減列數時要同步改 `place`；`build.py` 會檢查列數、標題 id，以及有沒有標題漏了重點。
- 「容易搞混」取自同一個課文檔的 `confuse`。

## 導讀影片

- 分頁「導讀影片」依冊、章排列三分鐘導讀影片；「課本架構」的章標題旁和「心智圖」有「▶ 看導讀影片」。還沒有影片的章顯示「製作中」。
- 影片放在 `intro/`（720p，檔名 `1b-L01.mp4` = 1下 第1章，a = 上、b = 下），清單是 `intro/intro.json`；`build.py` 會檢查檔案並複製到 `site/intro/`。
- 影片的製作工具在 `video/`。做好新的一章後執行 `python3 video/publish.py lessons/<冊>-L<課>`，會壓成網頁大小、擷取封面、更新清單。

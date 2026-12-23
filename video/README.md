# 章節導讀影片

每課一個資料夾：`lessons/<課次>/lesson.json`（旁白、時間軸、畫面）＋ `img/`（課本圖片）。內容只用課本，不加外部資料。

```sh
sh setup_fonts.sh                          # 第一次：下載 Noto TC 字型
python3 voice.py  lessons/1下-L01          # 旁白語音＋字幕時間
python3 music.py  lessons/1下-L01          # 合成配樂並混音
node render.js    lessons/1下-L01 --at 5,30 # 抽格檢查
node render.js    lessons/1下-L01          # 輸出 build/<課次>.mp4（1920×1080）
```

- 需要：python3（numpy、soundfile、edge-tts）、ffmpeg、node＋playwright。
- 電腦語音預設是微軟臺灣中文 `zh-TW-HsiaoChenNeural`（套件 edge-tts，需連到 speech.platform.bing.com）；`VOICE=zh-TW-YunJheNeural` 是男聲。
- `VOICE=melo` 改用離線的 MeloTTS（大陸口音，另需 sherpa-onnx、opencc）：模型放 `~/melo/`（model.onnx、lexicon.txt、tokens.txt），或用環境變數 `MELO` 指定；`SPEED` 調語速（預設 1.12，也可在 lesson.json 寫 `speed`）。
  模型可由 npm 套件 `@3sln/donki-lle-voice-zh` 取得，`c/000`～`005.js` 依序解 base64 後接成 model.onnx，`006` 是 lexicon.txt，`007` 是 tokens.txt。
- 真人配音：把錄音存成 `lessons/<課次>/voice/<句子編號>.m4a`（或 wav、mp3），重跑三步就會換掉那一句，畫面時間自動跟著走。

## lesson.json

- `lines`：一句一筆。`*關鍵詞*` 會在字幕變色；`{1894|一八九四}` 左邊是字幕、右邊是唸法；`gap` 是句後停頓秒數。
- 所有時間用「句子編號.進度」表示：`"14.28"` 是第 14 句唸到 28% 時出現（`in`）或消失（`out`）。
- `timeline`：上方時間軸的事件、分期色帶、目前位置（`marker`）。事件等距排列，不按年代比例。
- `scenes`：`from` 是開始的句子；`crumb` 顯示課本標題層級；`items` 的 `k` 有 pic、chip、card、card3、row、arrow、down、note、ask、period、map、bars、title、src。
- 顏色：紅＝武官，藍＝文官，綠＝山區，金＝情勢與背景。

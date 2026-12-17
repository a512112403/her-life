# 她的一生｜0 到 100 歲

繁體中文女性議題網站。沿著女性從 0 到 100 歲的七個年齡段，整理每個階段的身體、教育、工作、錢與照顧，並收錄女性榜樣、Podcast 推薦、給男性讀者的話與求助資源。每段內容都附上原始來源。

## 網站

- 用 GitHub Pages 發布，網址：https://a512112403.github.io/her-life/
- 整個網站是一個 `index.html`，照片是同一層的 `.jpg` 檔，不需要建置步驟。

## 更新內容

直接修改 `index.html` 後推上 `main` 分支，GitHub Pages 會在一兩分鐘內更新。

## 照片與授權

各張照片的作者、出處與授權寫在網頁上每張照片的說明文字裡，使用時請依各自的授權條件。

塔羅牌面圖片是 Pamela Colman Smith 繪製的 Rider–Waite–Smith 塔羅（1909 年，公有領域），網頁直接從 Wikimedia Commons 載入，不存在這個儲存庫裡。

資料查詢於 2026 年 12 月。健康與法律資訊不能取代專業意見。

## AI 問答（Gemini）

GitHub Pages 只能放靜態網頁，所以網站的「問 AI」和塔羅 AI 解讀透過 `worker/worker.js` 這個 Cloudflare Worker 呼叫 Google Gemini。

- Gemini 金鑰只存在 Cloudflare 的 Secret（名稱 `GEMINI_API_KEY`），不要寫進這個儲存庫。
- Worker 只接受來自 https://a512112403.github.io 的請求，每位訪客每分鐘最多 6 題、每天最多 40 題。
- 模型預設 `gemini-3.5-flash-lite`，可在 Cloudflare 加上變數 `GEMINI_MODEL` 換掉。
- `index.html` 裡的 `AI_URL` 填上 Worker 網址後，AI 功能才會在網站上出現。

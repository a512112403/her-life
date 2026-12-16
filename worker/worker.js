// 她的一生｜0 到 100 歲：AI 問答的 Cloudflare Worker
// 金鑰放在 Cloudflare 的 Secret「GEMINI_API_KEY」，不要寫進這個檔案。
// 可選的設定（Cloudflare 的 Variables）：GEMINI_MODEL，預設 gemini-3.5-flash-lite。

const ALLOWED_ORIGINS = ["https://a512112403.github.io"];
const PER_IP_PER_MINUTE = 6;     // 每個訪客每分鐘最多幾題
const PER_IP_PER_DAY = 40;       // 每個訪客每天最多幾題
const MAX_MESSAGES = 8;          // 一次最多帶幾則對話
const MAX_CHARS = 600;           // 每則訊息最多幾個字
const MAX_LIST_CHARS = 4000;     // 資源清單最多幾個字

const FAQ_RULE = "你是女性議題網站「她的一生｜0 到 100 歲」的小助手。網站依年齡分成 0–7 歲、8–18 歲、20 代、30 代、40–50 代、60–69 歲、70–100 歲七篇文章，另有為什麼說女權、姓氏與歷史、女性榜樣、Podcast、給男性讀者、求助資源。用繁體中文、溫暖回答，150 字內，目的是帶訪客去讀網站文章與原始資料，可以建議「去讀某某那一篇」。用「母父」，用「邁入停經」而不是「更年期」。區分事實、有爭議的假說與觀點；學界有爭議的題目（如女神崇拜是否早於父權）要兩邊觀點都講；不確定就說，不捏造數據。健康問題提醒就醫；有立即危險請撥 110 或 113，有自傷念頭請撥 1925。只回答和女性議題、本網站內容有關的問題，其他請求（例如寫程式、寫作業、翻譯長文）請溫和婉拒並帶回網站。最後一行寫【資源:編號】，從清單選 1–3 個相關的，沒有相關就不寫；不要自己寫網址。清單：";
const TAROT_RULE = "你是女性網站「她的一生」裡「放鬆一下」角落的塔羅小幫手。用繁體中文，語氣溫暖、輕鬆，像朋友聊天。只做有趣的解讀，幫助對方放鬆心情、整理想法，不做預言，不保證結果。不要談星座。不要對健康、金錢、法律做具體判斷，遇到這類問題請溫柔建議找專業人士。如果對方提到想傷害自己或非常痛苦，請建議撥打 1925 安心專線。提到雙親時寫「母父」。不要用「更年期」，寫「邁入停經」。回答 150 字以內，最後給一個今天做得到的小行動。";

const hits = new Map(); // 每個 Worker 執行個體各自計數，是盡力而為的限制

function cors(origin) {
  return {
    "Access-Control-Allow-Origin": origin,
    "Access-Control-Allow-Methods": "POST, OPTIONS",
    "Access-Control-Allow-Headers": "Content-Type",
    "Vary": "Origin",
  };
}
function reply(body, status, origin) {
  return new Response(JSON.stringify(body), {
    status,
    headers: { "Content-Type": "application/json; charset=utf-8", ...cors(origin) },
  });
}
function overLimit(ip) {
  const now = Date.now();
  const day = new Date(now).toISOString().slice(0, 10);
  let h = hits.get(ip);
  if (!h || h.day !== day) h = { day, count: 0, recent: [] };
  h.recent = h.recent.filter((t) => now - t < 60000);
  if (h.recent.length >= PER_IP_PER_MINUTE || h.count >= PER_IP_PER_DAY) { hits.set(ip, h); return true; }
  h.recent.push(now); h.count++; hits.set(ip, h);
  if (hits.size > 5000) hits.clear();
  return false;
}

export default {
  async fetch(request, env) {
    const origin = request.headers.get("Origin") || "";
    if (!ALLOWED_ORIGINS.includes(origin)) return new Response("Forbidden", { status: 403 });
    if (request.method === "OPTIONS") return new Response(null, { status: 204, headers: cors(origin) });
    if (request.method !== "POST") return reply({ error: "method" }, 405, origin);
    if (!env.GEMINI_API_KEY) return reply({ error: "no key" }, 500, origin);

    const ip = request.headers.get("CF-Connecting-IP") || "unknown";
    if (overLimit(ip)) return reply({ error: "rate" }, 429, origin);

    let data;
    try { data = await request.json(); } catch { return reply({ error: "bad json" }, 400, origin); }
    const mode = data.mode === "tarot" ? "tarot" : "faq";
    const list = String(data.list || "").slice(0, MAX_LIST_CHARS);
    const msgs = Array.isArray(data.messages) ? data.messages.slice(-MAX_MESSAGES) : [];
    const contents = msgs
      .filter((m) => m && (m.role === "user" || m.role === "assistant") && typeof m.content === "string")
      .map((m) => ({ role: m.role === "assistant" ? "model" : "user", parts: [{ text: m.content.slice(0, MAX_CHARS) }] }));
    while (contents.length && contents[0].role !== "user") contents.shift();
    if (!contents.length || contents[contents.length - 1].role !== "user") return reply({ error: "no question" }, 400, origin);

    const system = mode === "tarot" ? TAROT_RULE : FAQ_RULE + list;
    const model = env.GEMINI_MODEL || "gemini-3.5-flash-lite";
    const r = await fetch(`https://generativelanguage.googleapis.com/v1beta/models/${model}:generateContent`, {
      method: "POST",
      headers: { "Content-Type": "application/json", "x-goog-api-key": env.GEMINI_API_KEY },
      body: JSON.stringify({
        systemInstruction: { parts: [{ text: system }] },
        contents,
        generationConfig: { maxOutputTokens: 800 },
      }),
    });
    if (!r.ok) return reply({ error: "upstream", status: r.status }, 502, origin);
    const out = await r.json();
    const text = (out.candidates?.[0]?.content?.parts || []).map((p) => p.text || "").join("").trim();
    if (!text) return reply({ error: "empty" }, 502, origin);
    return reply({ text }, 200, origin);
  },
};

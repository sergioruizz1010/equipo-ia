const http = require("http");
const fs = require("fs");
const path = require("path");
try { process.loadEnvFile(); } catch {}

// Todos estos proveedores hablan el mismo formato (compatible con OpenAI).
const PRESETS = {
  openai:     { base: "https://api.openai.com/v1", key: "OPENAI_API_KEY", model: "gpt-4o-mini" },
  gemini:     { base: "https://generativelanguage.googleapis.com/v1beta/openai", key: "GEMINI_API_KEY", model: "gemini-2.0-flash" },
  groq:       { base: "https://api.groq.com/openai/v1", key: "GROQ_API_KEY", model: "llama-3.3-70b-versatile" },
  openrouter: { base: "https://openrouter.ai/api/v1", key: "OPENROUTER_API_KEY", model: "meta-llama/llama-3.3-70b-instruct" },
  mistral:    { base: "https://api.mistral.ai/v1", key: "MISTRAL_API_KEY", model: "mistral-small-latest" },
  deepseek:   { base: "https://api.deepseek.com/v1", key: "DEEPSEEK_API_KEY", model: "deepseek-chat" },
  ollama:     { base: "http://localhost:11434/v1", key: null, model: "llama3.2" },
};

const PROVIDER = (process.env.PROVIDER || "groq").toLowerCase();
const P = PRESETS[PROVIDER];
if (!P) { console.error("PROVIDER no válido. Opciones: " + Object.keys(PRESETS).join(", ")); process.exit(1); }
const BASE = process.env.BASE_URL || P.base;
const MODEL = process.env.MODEL || P.model;
const KEY = P.key ? process.env[P.key] : "";
if (P.key && !KEY) { console.error("Falta " + P.key + " en el archivo .env"); process.exit(1); }
const SEARCH = !!process.env.TAVILY_API_KEY;

const hits = new Map();
function limited(ip) {
  const now = Date.now();
  const list = (hits.get(ip) || []).filter(t => now - t < 60000);
  list.push(now); hits.set(ip, list);
  return list.length > (+process.env.RATE_PER_MIN || 15);
}

async function webSearch(q) {
  const r = await fetch("https://api.tavily.com/search", {
    method: "POST",
    headers: { "Content-Type": "application/json", Authorization: "Bearer " + process.env.TAVILY_API_KEY },
    body: JSON.stringify({ query: q.slice(0, 300), max_results: 5 }),
  });
  const d = await r.json();
  return (d.results || []).map(x => ({ title: x.title, url: x.url, content: (x.content || "").slice(0, 500) }));
}

async function chat(b) {
  const msgs = (b.messages || []).slice(-14).map(m => ({
    role: m.role === "assistant" ? "assistant" : "user",
    content: String(m.content || "").slice(0, 4000),
  }));
  if (!msgs.length || msgs[msgs.length - 1].role !== "user") throw new Error("Mensaje vacío");
  let system = "Eres " + String(b.name || "un agente").slice(0, 60) + ". " + String(b.instructions || "").slice(0, 1500) +
    "\nResponde en el idioma del usuario y haz lo que te pida.";
  let sources = [];
  if (b.search && SEARCH) {
    sources = await webSearch(msgs[msgs.length - 1].content);
    if (sources.length) system += "\n\nResultados de búsqueda web (cita la URL cuando los uses):\n" +
      sources.map((s, i) => `[${i + 1}] ${s.title} (${s.url}): ${s.content}`).join("\n");
  }
  const r = await fetch(BASE + "/chat/completions", {
    method: "POST",
    headers: { "Content-Type": "application/json", ...(KEY && { Authorization: "Bearer " + KEY }) },
    body: JSON.stringify({ model: MODEL, max_tokens: +process.env.MAX_TOKENS || 1000, messages: [{ role: "system", content: system }, ...msgs] }),
  });
  const d = await r.json();
  if (!r.ok) throw new Error((d.error && d.error.message) || "Error del proveedor (" + r.status + ")");
  return {
    text: d.choices[0].message.content,
    tokens: (d.usage && d.usage.total_tokens) || 0,
    sources: sources.map(({ title, url }) => ({ title, url })),
  };
}

http.createServer(async (req, res) => {
  const json = (code, obj) => { res.writeHead(code, { "Content-Type": "application/json" }); res.end(JSON.stringify(obj)); };
  try {
    const url = req.url.split("?")[0];
    if (url === "/api/config") return json(200, { provider: PROVIDER, model: MODEL, search: SEARCH });
    if (url === "/api/chat" && req.method === "POST") {
      const ip = (req.headers["x-forwarded-for"] || "").split(",")[0].trim() || req.socket.remoteAddress;
      if (limited(ip)) return json(429, { error: "Demasiados mensajes. Espera un minuto." });
      let raw = "";
      for await (const c of req) { raw += c; if (raw.length > 60000) return json(413, { error: "Mensaje demasiado grande" }); }
      return json(200, await chat(JSON.parse(raw)));
    }
    if (url === "/") {
      res.writeHead(200, { "Content-Type": "text/html; charset=utf-8" });
      return fs.createReadStream(path.join(__dirname, "public", "index.html")).pipe(res);
    }
    res.writeHead(404); res.end("No encontrado");
  } catch (e) { json(500, { error: e.message }); }
}).listen(process.env.PORT || 3000, () => console.log(`Equipo IA en http://localhost:${process.env.PORT || 3000} · ${PROVIDER} · ${MODEL}`));

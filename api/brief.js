export default async function handler(req, res) {
  const required = ["LLM_API_KEY", "LLM_BASE_URL", "LLM_MODEL"];
  const missing = required.filter((name) => !process.env[name]);

  const json = (status, payload) => {
    res.writeHead(status, { "Content-Type": "application/json" });
    res.end(JSON.stringify(payload));
  };

  if (missing.length > 0) {
    json(500, { ok: false, error: `Missing env vars: ${missing.join(", ")}` });
    return;
  }

  const apiKey = process.env.LLM_API_KEY;
  const baseUrl = process.env.LLM_BASE_URL;
  const model = process.env.LLM_MODEL;

  const controller = new AbortController();
  const timeout = setTimeout(() => controller.abort(), 20000);

  try {
    const response = await fetch(`${baseUrl}/chat/completions`, {
      method: "POST",
      headers: {
        Authorization: `Bearer ${apiKey}`,
        "Content-Type": "application/json",
      },
      body: JSON.stringify({
        model,
        messages: [{ role: "user", content: "Reply with the single word: ok" }],
        max_tokens: 20,
      }),
      signal: controller.signal,
    });

    clearTimeout(timeout);

    if (!response.ok) {
      json(502, { ok: false, error: `Upstream responded ${response.status}` });
      return;
    }

    const data = await response.json();
    const reply = data.choices?.[0]?.message?.content ?? "";
    json(200, { ok: true, reply });
  } catch (err) {
    clearTimeout(timeout);
    json(502, { ok: false, error: err.message || "Request failed" });
  }
}

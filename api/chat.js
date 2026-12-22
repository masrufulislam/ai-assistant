const { Readable } = require("node:stream");
const { pipeline } = require("node:stream/promises");
const buckets = new Map();
function limited(ip) {
  // Best effort per warm instance. Shared quota is enforced by OpenRouter.
  const now = Date.now();
  if (buckets.size > 4096) buckets.clear();
  let b = buckets.get(ip);
  if (!b || b.until <= now) {
    b = { until: now + 60000, count: 0 };
    buckets.set(ip, b);
  }
  return ++b.count > 10;
}
module.exports = async function handler(req, res) {
  res.setHeader("Cache-Control", "private, no-store, no-transform");
  const fail = (status) => {
    res.statusCode = status;
    res.end();
  };
  if (req.method !== "POST") return fail(405);
  if (
    !req.headers["content-type"]?.startsWith("application/json") ||
    req.headers["sec-fetch-site"] === "cross-site"
  )
    return fail(403);
  const key = process.env.OPENROUTER_API_KEY?.trim();
  if (!key) return fail(503);
  const input = req.body?.messages;
  if (
    !Array.isArray(input) ||
    !input.length ||
    input.length > 15 ||
    input.length % 2 === 0 ||
    input.some(
      (m, i) =>
        m?.role !== (i % 2 ? "assistant" : "user") ||
        typeof m.content !== "string" ||
        !m.content.trim(),
    ) ||
    JSON.stringify(input).length > 96000
  )
    return fail(400);
  if (limited(req.headers["x-real-ip"] || req.socket?.remoteAddress))
    return fail(429);
  const messages = [
    {
      role: "system",
      content:
        "You are Akhi, a helpful general-purpose AI assistant. Give a concise direct answer first. Use recent messages for context. Respond in the user's language. Include details and code when requested. Say when unsure.",
    },
    ...input.map(({ role, content }) => ({ role, content })),
  ];
  const cancel = new AbortController();
  res.on("close", () => cancel.abort());
  const timeout = AbortSignal.timeout(55000);
  try {
    const r = await fetch("https://openrouter.ai/api/v1/chat/completions", {
      method: "POST",
      headers: {
        Authorization: "Bearer " + key,
        "Content-Type": "application/json",
        Accept: "text/event-stream",
      },
      body: JSON.stringify({
        model: "openrouter/free",
        provider: { sort: "latency" },
        messages,
        stream: true,
        max_tokens: 2048,
      }),
      signal: AbortSignal.any([cancel.signal, timeout]),
    });
    if (!r.ok || !r.body)
      return fail([401, 429].includes(r.status) ? r.status : 502);
    res.setHeader("Content-Type", "text/event-stream; charset=utf-8");
    res.flushHeaders?.();
    await pipeline(Readable.fromWeb(r.body), res);
  } catch {
    if (!res.headersSent && !res.destroyed) fail(timeout.aborted ? 504 : 502);
    else res.destroy();
  }
};

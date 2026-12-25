export const diagnostics = {};
export async function ai(env, prompt) {
  for (let [key, url, model] of [
    [
      env.GROQ_API_KEY,
      "https://api.groq.com/openai/v1/chat/completions",
      "llama-3.1-8b-instant",
    ],
    [
      env.GEMINI_API_KEY,
      "https://generativelanguage.googleapis.com/v1beta/openai/chat/completions",
      "gemini-2.5-flash",
    ],
  ]) {
    if (!key) {
      diagnostics[model] = "Unconfigured";
      continue;
    }
    try {
      let r = await fetch(url, {
        method: "POST",
        signal: AbortSignal.timeout(3500),
        headers: {
          Authorization: "Bearer " + key,
          "Content-Type": "application/json",
        },
        body: JSON.stringify({
          model,
          messages: [{ role: "user", content: prompt }],
          max_tokens: model.startsWith("gemini") ? 512 : 100,
          temperature: 0,
        }),
      });
      diagnostics[model] = "HTTP " + r.status;
      if (r.ok) {
        const out = (await r.json()).choices[0].message.content.trim();
        if (out) return out;
      }
    } catch {
      diagnostics[model] = "Unavailable";
    }
  }
  return "";
}

export const diagnostics = {};
export async function ai(env, prompt) {
  const providers = [
    {
      key: env.GEMINI_API_KEY,
      name: "gemini-3.5-flash-lite",
      url: (key) =>
        "https://generativelanguage.googleapis.com/v1beta/models/gemini-3.5-flash-lite:generateContent?key=" +
        encodeURIComponent(key),
      run: () => ({
        headers: { "Content-Type": "application/json" },
        body: {
          contents: [{ parts: [{ text: prompt }] }],
          generationConfig: { maxOutputTokens: 220, temperature: 0 },
        },
      }),
      read: (data) =>
        data.candidates?.[0]?.content?.parts
          ?.map((part) => part.text || "")
          .join(""),
    },
    {
      key: env.GROQ_API_KEY,
      name: "groq-openai-gpt-oss-20b",
      url: "https://api.groq.com/openai/v1/chat/completions",
      run: (key) => ({
        headers: {
          Authorization: "Bearer " + key,
          "Content-Type": "application/json",
        },
        body: {
          model: "openai/gpt-oss-20b",
          messages: [{ role: "user", content: prompt }],
          max_tokens: 180,
          temperature: 0,
        },
      }),
      read: (data) => data.choices?.[0]?.message?.content,
    },
  ];
  for (const provider of providers) {
    if (!provider.key) {
      diagnostics[provider.name] = "Unconfigured";
      continue;
    }
    try {
      const request = provider.run(provider.key);
      const url =
        typeof provider.url === "function"
          ? provider.url(provider.key)
          : provider.url;
      const response = await fetch(url, {
        method: "POST",
        signal: AbortSignal.timeout(8000),
        headers: request.headers,
        body: JSON.stringify(request.body),
      });
      const payload = await response.json().catch(() => ({}));
      if (!response.ok) {
        const message = String(payload.error?.message || "")
          .replace(/[\r\n]+/g, " ")
          .slice(0, 110);
        diagnostics[provider.name] =
          "HTTP " + response.status + (message ? " · " + message : "");
        continue;
      }
      const answer = String(provider.read(payload) || "").trim();
      if (answer) {
        diagnostics[provider.name] = "Ready";
        return answer;
      }
      diagnostics[provider.name] = "Empty response";
    } catch {
      diagnostics[provider.name] = "Unavailable";
    }
  }
  return "";
}

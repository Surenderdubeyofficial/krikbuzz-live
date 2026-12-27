export const diagnostics = {};
export async function ai(env, prompt) {
  const providers = [
    {
      key: env.GROQ_API_KEY,
      name: "groq-llama-3.3-70b-versatile",
      url: "https://api.groq.com/openai/v1/chat/completions",
      run: (key) => ({
        headers: {
          Authorization: "Bearer " + key,
          "Content-Type": "application/json",
        },
        body: {
          model: "llama-3.3-70b-versatile",
          messages: [{ role: "user", content: prompt }],
          max_tokens: 180,
          temperature: 0,
        },
      }),
      read: (d) => d.choices?.[0]?.message?.content,
    },
    {
      key: env.GEMINI_API_KEY,
      name: "gemini-2.5-flash",
      url: (key) =>
        "https://generativelanguage.googleapis.com/v1beta/models/gemini-2.5-flash:generateContent?key=" +
        encodeURIComponent(key),
      run: () => ({
        headers: { "Content-Type": "application/json" },
        body: {
          contents: [{ parts: [{ text: prompt }] }],
          generationConfig: { maxOutputTokens: 220, temperature: 0 },
        },
      }),
      read: (d) =>
        d.candidates?.[0]?.content?.parts?.map((p) => p.text || "").join(""),
    },
  ];
  for (const provider of providers) {
    if (!provider.key) {
      diagnostics[provider.name] = "Unconfigured";
      continue;
    }
    try {
      const request = provider.run(provider.key),
        url =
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

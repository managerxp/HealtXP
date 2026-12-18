// Talks to any OpenAI-style chat server: a local llama.cpp, a hospital GPU server or Google Model Garden.
// Off until AI_BASE_URL and AI_MODEL are set. Output is a draft for staff to check, never saved by itself.
export const AI_DRAFT_LABEL = "AI draft. Check before use.";

export const aiReady = () => Boolean(process.env.AI_BASE_URL && process.env.AI_MODEL);

// images: data URLs ("data:image/png;base64,...") or https links
export const askAI = async ({ system, prompt, images = [], maxTokens = 600 }) => {
  if (!aiReady()) throw new Error("AI is not set up");
  const content = [...images.map((url) => ({ type: "image_url", image_url: { url } })), { type: "text", text: prompt }];
  const res = await fetch(`${process.env.AI_BASE_URL.replace(/\/$/, "")}/chat/completions`, {
    method: "POST",
    headers: { "Content-Type": "application/json", ...(process.env.AI_API_KEY && { Authorization: `Bearer ${process.env.AI_API_KEY}` }) },
    body: JSON.stringify({
      model: process.env.AI_MODEL,
      max_tokens: maxTokens,
      temperature: 0.2,
      messages: [...(system ? [{ role: "system", content: system }] : []), { role: "user", content }],
    }),
    signal: AbortSignal.timeout(Number(process.env.AI_TIMEOUT_MS) || 120000), // a CPU-only model is slow
  });
  if (!res.ok) throw new Error(`AI server answered ${res.status}`);
  const text = (await res.json()).choices?.[0]?.message?.content?.trim();
  if (!text) throw new Error("AI server sent an empty answer");
  return { text, label: AI_DRAFT_LABEL };
};

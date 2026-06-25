// ─── Follow-up question generator ───────────────────────────────────────────

const SERVER_URL = "";

export async function generateFollowUpQuestions(answerText, question, customer) {
  const alloc = customer.allocation
    .map((a) => `${a.class}: ${a.pct}%`)
    .join(", ");
  const ctx = `Investor: ${customer.name}, ${customer.age}y, ${customer.risk} risk, ${customer.horizon}Y horizon, goal: ${customer.goal}, location: ${customer.location}. Portfolio: ${alloc}.`;

  const prompt = `${ctx}

The investor just asked: "${question}"
The AI advisor responded: "${answerText.slice(0, 600)}"

Generate exactly 3 short follow-up questions (max 9 words each) that this specific investor would naturally want to ask next, based on the answer given. Make them concrete and actionable for this investor's profile.

Respond ONLY with a valid JSON array of exactly 3 strings. No preamble, no markdown, no explanation. Example: ["How does this affect my SIP?", "What are the tax implications?", "Which funds should I switch first?"]`;

  const res = await fetch(`${SERVER_URL}/api/claude`, {
    method: "POST",
    headers: { "content-type": "application/json" },
    body: JSON.stringify({ prompt, maxTokens: 200 }),
  });

  const body = await res.json();
  if (!body?.text) throw new Error("No text from server");

  const clean = body.text.replace(/```json|```/g, "").trim();
  const parsed = JSON.parse(clean);
  if (!Array.isArray(parsed) || parsed.length === 0)
    throw new Error("Invalid JSON array");
  return parsed.slice(0, 3);
}
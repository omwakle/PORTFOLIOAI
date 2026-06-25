// src/sync/rewriteSummary.js
// ─── LLM-powered profile summary rewriter ────────────────────────────────────
//
// Takes the verbose chatbot-style profile_summary from customerDetail.csv
// and rewrites it into a concise, third-person advisor note matching the
// style of hand-crafted customers (IDs 1–10).
//
// Called by the sync engine for every new customer, and available as a
// standalone function for batch cleanup of existing records.

const FEW_SHOT_EXAMPLES = [
    {
      input: `naveen kumar is a 33.0-year-old based in IN (currency: INR) with a self-described beginner level of investment knowledge. naveen kumar has no dependents. naveen kumar has no high-interest debt. naveen kumar does not currently have an emergency fund set aside. naveen kumar's monthly take-home income is ₹20,000, with essential expenses of ₹5,000, leaving a monthly surplus of ₹15,000. They are comfortable putting ₹15,000 per month toward investing. naveen kumar is investing primarily for home loan over a 10.0-year horizon. When faced with a significant portfolio drop, naveen kumar showed a high emotional risk tolerance, and their financial capacity to absorb a prolonged recovery is high, resulting in a aggressive overall risk appetite. naveen kumar is open to all asset types, with no specific exclusions. Their preferred level of portfolio involvement is hands-off. Advisor note: Hi Naveen, based on our conversation, you've got a solid foundation...`,
      output: `Beginner investor, no dependents or debt, committing entire ₹15K surplus to investing. Targeting home purchase in 10 years with aggressive risk appetite and fully hands-off preference. No emergency fund — building one is the critical first step.`,
    },
    {
      input: `deepak joshi is a 32.0-year-old based in India (currency: INR) with a self-described beginner level of investment knowledge. deepak joshi has no dependents. deepak joshi carries high-interest debt of ₹2,000,000 at 10.0% interest. deepak joshi does not currently have an emergency fund set aside...`,
      output: `Beginner investor carrying ₹20L high-interest debt at 10% — debt paydown must compete with investing. No dependents, committing ₹20K of ₹35K surplus to markets. Targeting home purchase in 10 years with aggressive appetite despite debt load.`,
    },
    {
      input: `suresh reddy is a 32.0-year-old based in India (currency: INR) with a self-described beginner level of investment knowledge. suresh reddy has dependents relying on their income and does not currently have life insurance coverage...`,
      output: `Beginner investor with dependents but no life insurance — critical gap to address before investing. Moderate risk tolerance, saving ₹15K/month for home purchase in 10 years. Interested in real estate exposure. Prefers occasional involvement.`,
    },
  ];
  
  const REWRITE_SYSTEM_PROMPT = `You are a senior wealth advisor writing internal client briefs for your firm's portfolio management system.
  
  Your task: rewrite a verbose client profile into a concise, third-person advisor note.
  
  Rules:
  - Exactly 2–3 sentences, maximum 60 words total.
  - Third person, present tense ("Beginner investor with...", "Targeting retirement in...").
  - Never start with the client's name — the name is stored separately.
  - Never use greetings ("Hi"), filler ("based on our conversation"), or encouragement ("great foundation").
  - Must highlight RED FLAGS first if any exist: no emergency fund, high-interest debt, no life insurance with dependents, investing entire surplus with no buffer.
  - Must mention: investment knowledge level, key personal context (dependents, debt, insurance gaps), the defining investment personality trait (hands-off, gold interest, crypto conviction, etc.), and the primary goal.
  - Must capture what makes THIS client distinct from a generic investor.
  - Do not include any financial advice or recommendations.
  - Do not wrap in quotes. Output the plain text only.`;
  
  function buildRewritePrompt(rawSummary, portfolioRationale) {
    const examples = FEW_SHOT_EXAMPLES.map(
      (ex, i) =>
        `EXAMPLE ${i + 1}:\nINPUT: ${ex.input.substring(0, 300)}…\nOUTPUT: ${ex.output}`
    ).join("\n\n");
  
    // Extract just the rationale and considerations from portfolio text if available
    let portfolioContext = "";
    if (portfolioRationale) {
      const rationaleMatch = portfolioRationale.match(
        /(?:RATIONALE|REASONING|IMPORTANT CONSIDERATIONS|CRITICAL CONSIDERATIONS)([\s\S]*?)(?:##|$)/gi
      );
      if (rationaleMatch) {
        portfolioContext = `\nPORTFOLIO CONTEXT (advisor's notes from recommendation):\n${rationaleMatch.join("\n").substring(0, 500)}`;
      }
    }
  
    return `${examples}
  
  NOW REWRITE THIS PROFILE:
  
  RAW PROFILE:
  ${rawSummary}
  ${portfolioContext}
  
  OUTPUT:`;
  }
  
  /**
   * Rewrites a verbose profile summary into a concise advisor note using Claude.
   *
   * @param {string} rawSummary    — The full profile_summary from customerDetail.csv
   * @param {string} portfolio     — The full portfolio column (optional, used for extra context)
   * @param {string} serverBaseUrl — Base URL of the Express server (e.g. "http://localhost:3456")
   * @param {number} timeoutMs     — Request timeout in milliseconds (default 15000)
   * @returns {Promise<string>}    — The rewritten summary (2–3 sentences, ~60 words)
   */
  export async function rewriteSummary(
    rawSummary,
    portfolio = "",
    serverBaseUrl = "http://localhost:3456",
    timeoutMs = 15000
  ) {
    if (!rawSummary || rawSummary.trim().length < 20) {
      return rawSummary; // Too short to rewrite — probably already manual
    }
  
    // Heuristic: skip if it already looks like a handcrafted summary
    // (short, third-person, no "Hi " or "based on our conversation")
    const wordCount = rawSummary.trim().split(/\s+/).length;
    if (
      wordCount <= 40 &&
      !rawSummary.includes("Hi ") &&
      !rawSummary.includes("based on our conversation") &&
      !rawSummary.includes("thanks for sharing")
    ) {
      return rawSummary;
    }
  
    const prompt = buildRewritePrompt(rawSummary, portfolio);
  
    try {
      const res = await fetch(`${serverBaseUrl}/api/claude`, {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({
          system: REWRITE_SYSTEM_PROMPT,
          prompt,
          maxTokens: 120, // Short output — 60 words ≈ 80–100 tokens
        }),
        signal: AbortSignal.timeout(timeoutMs),
      });
  
      if (!res.ok) {
        const errBody = await res.json().catch(() => ({}));
        console.warn(
          `[Rewrite] Claude call failed (${res.status}):`,
          errBody.error || res.statusText
        );
        return extractFallbackSummary(rawSummary);
      }
  
      const body = await res.json();
      const rewritten = body.text?.trim();
  
      if (!rewritten || rewritten.length < 20) {
        console.warn("[Rewrite] Empty or too-short response from Claude");
        return extractFallbackSummary(rawSummary);
      }
  
      // Strip quotes if Claude wrapped the output
      const cleaned = rewritten.replace(/^["']|["']$/g, "").trim();
  
      console.log(
        `[Rewrite] ${wordCount} words → ${cleaned.split(/\s+/).length} words`
      );
      return cleaned;
    } catch (err) {
      if (err.name === "TimeoutError") {
        console.warn("[Rewrite] Claude call timed out — using fallback");
      } else {
        console.warn("[Rewrite] Error:", err.message);
      }
      return extractFallbackSummary(rawSummary);
    }
  }
  
  /**
   * Fallback: extract a rough summary from the raw text without LLM.
   * Used when Claude is unavailable (mock mode, credentials expired, etc.).
   * Not as good as the LLM version, but far better than the raw chatbot text.
   */
  function extractFallbackSummary(rawSummary) {
    const text = rawSummary.toLowerCase();
  
    const parts = [];
  
    // Knowledge level
    if (text.includes("beginner")) parts.push("Beginner investor");
    else if (text.includes("intermediate"))
      parts.push("Intermediate-level investor");
    else if (text.includes("advanced")) parts.push("Experienced investor");
  
    // Dependents & insurance
    if (text.includes("has dependents") && text.includes("does not currently have life insurance")) {
      parts.push("with dependents but no life insurance");
    } else if (text.includes("has dependents")) {
      parts.push("with dependents");
    } else if (text.includes("no dependents")) {
      parts.push("no dependents");
    }
  
    // Debt
    const debtMatch = rawSummary.match(
      /high-interest debt of ([₹$\d,.]+)\s*at\s*([\d.]+)%/i
    );
    if (debtMatch) {
      parts.push(`carrying ${debtMatch[1]} debt at ${debtMatch[2]}%`);
    }
  
    // Emergency fund
    if (text.includes("does not currently have an emergency fund")) {
      parts.push("no emergency fund");
    }
  
    // Goal
    const goalMatch = rawSummary.match(
      /investing primarily for (.+?) over a ([\d.]+)-year/i
    );
    if (goalMatch) {
      parts.push(`targeting ${goalMatch[1]} in ${goalMatch[2]} years`);
    }
  
    // Risk
    if (text.includes("aggressive overall risk")) parts.push("aggressive risk appetite");
    else if (text.includes("moderate overall risk")) parts.push("moderate risk appetite");
    else if (text.includes("conservative overall risk")) parts.push("conservative risk appetite");
  
    // Involvement
    if (text.includes("hands-off")) parts.push("hands-off preference");
    else if (text.includes("occasional")) parts.push("prefers occasional involvement");
  
    // Asset interests
    if (text.includes("interested in gold")) parts.push("interested in gold");
    if (text.includes("interested in real estate")) parts.push("interested in real estate");
    if (text.includes("interested in crypto")) parts.push("crypto interest");
  
    if (parts.length === 0) {
      // Last resort: grab the advisor note portion
      const advMatch = rawSummary.match(/Advisor note:\s*(.+)/i);
      if (advMatch) return advMatch[1].replace(/^Hi \w+,?\s*/i, "").trim();
      return rawSummary.substring(0, 200);
    }
  
    // Join into readable sentences
    const sentence = parts.join(", ") + ".";
    return sentence.charAt(0).toUpperCase() + sentence.slice(1);
  }
  
  /**
   * Batch-rewrite multiple summaries. Used by the cleanup script.
   *
   * @param {Array<{id: number, rawSummary: string, portfolio: string}>} customers
   * @param {string} serverBaseUrl
   * @param {number} delayBetweenMs — Delay between calls to avoid rate limiting
   * @returns {Promise<Array<{id: number, original: string, rewritten: string}>>}
   */
  export async function batchRewriteSummaries(
    customers,
    serverBaseUrl = "http://localhost:3456",
    delayBetweenMs = 2000
  ) {
    const results = [];
  
    for (const customer of customers) {
      console.log(`[Rewrite] Processing ID ${customer.id}: ${customer.rawSummary.substring(0, 50)}…`);
  
      const rewritten = await rewriteSummary(
        customer.rawSummary,
        customer.portfolio || "",
        serverBaseUrl
      );
  
      results.push({
        id: customer.id,
        original: customer.rawSummary,
        rewritten,
      });
  
      // Rate-limit delay between calls
      if (delayBetweenMs > 0 && customer !== customers[customers.length - 1]) {
        await new Promise((r) => setTimeout(r, delayBetweenMs));
      }
    }
  
    return results;
  }
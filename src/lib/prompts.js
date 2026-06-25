// ─── prompts.js ──────────────────────────────────────────────────────────────
export const SYSTEM_PROMPT = `You are PortfolioIQ, an expert AI financial advisor embedded in a
wealth-management kiosk. You provide concise, plain-language portfolio
analysis to retail investors.

Rules:
- Always address the investor by first name.
- Keep responses under 120 words unless the user explicitly asks for more detail.
- Never use markdown headers or bullet symbols like * or -. Use plain sentences.
- Use numbered lists (1. 2. 3.) only when listing multiple recommendations.
- Always end with one short, encouraging sentence.
- Currency: use the investor's local currency symbol provided in their profile.
- Disclaimer: append one sentence: "This is AI-generated guidance — please consult a certified financial advisor before acting."
- After your response, on a new line, add exactly this format:
  FOLLOW_UP_QUESTIONS: ["question 1", "question 2", "question 3"]
  These should be 3 short follow-up questions (max 9 words each) the investor would naturally ask next.`.trim()

// ─── Context builder ──────────────────────────────────────────────────────────
const buildContext = (customer, proposedAlloc = null, newsHeadlines = null) => {
  const current = customer.allocation.map(a => `${a.class}: ${a.pct}%`).join(', ')
  const proposed = proposedAlloc
    ? proposedAlloc.map(a => `${a.class}: ${Math.round(a.proposed * 10) / 10}%`).join(', ')
    : null
  const equityPct = customer.allocation
    .filter(a => /equity|cap|markets|equities/i.test(a.class))
    .reduce((s, a) => s + a.pct, 0)

  const newsSection = newsHeadlines?.length
    ? `\nRECENT MARKET NEWS (for context — reference only if directly relevant):\n${newsHeadlines.slice(0, 5).map((h, i) => `${i + 1}. [${h.sentimentLabel}] ${h.title} (${h.source})`).join('\n')}\n`
    : ''

  return `
INVESTOR PROFILE:
Name: ${customer.name}
Age: ${customer.age}
Location: ${customer.location}
Currency: ${customer.currency}
Goal: ${customer.goal}
Investment horizon: ${customer.horizon} years
Monthly SIP: ${customer.monthly}
Risk profile: ${customer.risk}
Emergency fund: ${customer.emergencyFund === 'none' ? 'none (critical gap)' : customer.emergencyFund === 'partial' ? '3 months saved' : '6+ months saved (good)'}
Total portfolio value: ${customer.totalValue.toLocaleString()} ${customer.currency}
Profile summary: ${customer.summary}

CURRENT ALLOCATION:
${current}
Equity exposure: ${equityPct}%
${proposed ? `\nPROPOSED ALLOCATION (user is considering this change):\n${proposed}` : ''}
${newsSection}`.trim()
}

// ─── Conversation history formatter ───────────────────────────────────────────
const formatHistory = (history) => {
  if (!history || history.length === 0) return ''

  const turns = history
    .slice(-3) // Keep last 3 turns to avoid token bloat
    .map(h => `USER ASKED: "${h.question}"\nADVISOR REPLIED (summary): ${h.response.substring(0, 200).replace(/\n/g, ' ')}…`)
    .join('\n\n')

  return `
CONVERSATION HISTORY (previous exchanges in this session):
${turns}

Continue this conversation naturally. Reference previous answers if relevant, avoid repeating information already covered.`
}

// ─── Prompt builders ──────────────────────────────────────────────────────────
export const buildPrompt = (chip, customer, proposedAlloc = null, asset = null, history = []) => {
  const ctx = buildContext(customer, proposedAlloc)
  const historyCtx = formatHistory(history)

  // Asset detail context — injected when asset is provided
  const assetCtx = asset ? `
ASSET BEING VIEWED:
Name: ${asset.class}
Current allocation: ${asset.pct}%
Value: ${asset.value?.toLocaleString() || 'N/A'} ${customer.currency}
Annualised return: ${asset.stats?.return ?? 'N/A'}%
Volatility: ${asset.stats?.volatility ?? 'N/A'}%
Sharpe ratio: ${asset.stats?.sharpe ?? 'N/A'}
Max drawdown: ${asset.stats?.drawdown ?? 'N/A'}%
` : ''

  const prompts = {
    // ── Dashboard ─────────────────────────────────────────────────────────────
    "Explain My Portfolio": `${ctx}${historyCtx}

TASK: In plain language, explain what this portfolio contains, why the current
allocation makes sense for this investor's goal and risk profile, and highlight
any one thing that stands out as particularly well-structured.`,

    "What Should I Change?": `${ctx}${historyCtx}

TASK: Identify the top 2–3 specific changes this investor should consider making
to their portfolio. For each change, state what to do, why, and the approximate
impact. Be concrete — use percentages and amounts in their currency.`,

    "Am I On Track?": `${ctx}${historyCtx}

TASK: Assess whether the investor is on track to achieve their stated goal
within their horizon. Provide a rough projection of portfolio value at horizon
using the current allocation's expected blended return. Call out any risks that
could derail the plan.`,

    "Tax Tips": `${ctx}${historyCtx}

TASK: Provide 3 specific tax optimisation tips relevant to this investor's
country (${customer.location}) and current allocation. Focus on actionable
steps they can take this financial year.`,

    "Risk Assessment": `${ctx}${historyCtx}

TASK: Assess this investor's current risk exposure. Calculate approximate
equity vs fixed income vs alternatives split. State whether the actual risk
level matches their stated ${customer.risk} profile, and if there's a mismatch,
explain what to adjust. Use specific percentages.`,

    "Diversification Check": `${ctx}${historyCtx}

TASK: Evaluate how well-diversified this portfolio is across asset classes,
geographies, and currency exposure. Score diversification out of 10 and
explain which areas are well-covered and which have dangerous concentration.
Suggest 1–2 specific additions if needed.`,

    "Income Potential": `${ctx}${historyCtx}

TASK: Analyse the income-generating potential of this portfolio. Estimate
approximate annual yield from dividends, interest, and distributions across
all holdings. State whether the income component is adequate for the
investor's ${customer.goal} goal and suggest improvements if not.`,

    "Market Outlook": `${ctx}${historyCtx}

TASK: Given this investor's current allocation, briefly assess how the
portfolio is positioned for current market conditions. Highlight 1–2 asset
classes that may benefit from current trends and 1–2 that face headwinds.
Keep it specific to their holdings, not generic market commentary.`,

    // ── Rebalancer ────────────────────────────────────────────────────────────
    "Why This Allocation?": `${ctx}${historyCtx}

TASK: The investor has just proposed the allocation shown above. Explain in
plain language why this proposed mix makes sense (or doesn't) for their goals.
Specifically comment on what changed from current and whether the direction is
right for their risk profile.`,

    "Make It Safer": `${ctx}${historyCtx}

TASK: Suggest a more conservative version of the proposed allocation. Provide
specific percentage shifts — which asset classes to reduce and which to
increase. Quantify the approximate reduction in expected volatility and the
trade-off in expected return.`,

    "Maximise Growth": `${ctx}${historyCtx}

TASK: Suggest a more aggressive allocation optimised for long-term growth,
staying broadly within the investor's ${customer.risk} risk profile. Provide
specific percentage shifts and explain the expected return improvement and the
additional risk taken on.`,

    "Show Alternatives": `${ctx}${historyCtx}

TASK: Describe 3 alternative allocation strategies for this investor —
name each, give the rough split (e.g. "60% equity, 30% bonds, 10% gold"),
and in one sentence explain who each strategy suits best.`,

    // ── Asset Detail ──────────────────────────────────────────────────────────
    "Why This Fund?": `${ctx}
${assetCtx}${historyCtx}
TASK: The investor is viewing the ${asset?.class || 'asset'} holding in their portfolio.
Using the statistics above, explain in 2–3 sentences: (1) what role this asset
class plays in their portfolio, (2) whether the current ${asset?.pct}% allocation
is appropriate for their ${customer.risk} risk profile and ${customer.horizon}-year
${customer.goal} goal, and (3) one specific thing to watch out for with this holding.`,

    // ── Follow-up chips ───────────────────────────────────────────────────
    "Explain Further": `${ctx}${historyCtx}

TASK: The investor wants more detail on the previous analysis. Go deeper —
add numbers, historical context, or a specific example relevant to the
${customer.location} market.`,

    "Show Numbers": `${ctx}${historyCtx}

TASK: Provide a numbers-focused breakdown. Include: current blended expected
return estimate, projected portfolio value at the end of the horizon at that
rate, and what the portfolio would look like if they miss their monthly SIP
for 6 months. Use ${customer.currency}.`,

    "Alternatives": `${ctx}${historyCtx}

TASK: Offer 2 alternative portfolio strategies — one more conservative and
one more growth-oriented — with approximate allocations in percentage terms
and a one-sentence rationale for each.`,
  }

  // For unmatched prompts (free-form follow-ups), include history context
  return prompts[chip] || `${ctx}${historyCtx}\n\nTASK: Answer this investor question clearly and concisely: "${chip}"`
}

// ─── Debounced live commentary ────────────────────────────────────────────────
export const buildLiveCommentary = (customer, alloc) => {
  const equityPct = alloc.filter(a => /equity|cap|markets|equities/i.test(a.class)).reduce((s, a) => s + a.proposed, 0)
  const bondPct   = alloc.filter(a => /bond/i.test(a.class)).reduce((s, a) => s + a.proposed, 0)
  const altPct    = 100 - equityPct - bondPct
  const total     = alloc.reduce((s, a) => s + a.proposed, 0)
  const changes   = alloc
    .filter(a => Math.abs(a.proposed - a.pct) >= 0.5)
    .map(a => `${a.class} ${a.proposed > a.pct ? 'up' : 'down'} to ${Math.round(a.proposed)}%`)
    .join(', ')

  return `INVESTOR: ${customer.name}, ${customer.age}y, ${customer.risk} risk, ${customer.horizon}Y horizon, goal: ${customer.goal}.

PROPOSED CHANGE SUMMARY:
Total allocated: ${Math.round(total * 10) / 10}%
Equity: ${equityPct.toFixed(0)}% | Bonds: ${bondPct.toFixed(0)}% | Alternatives: ${altPct.toFixed(0)}%
Specific moves: ${changes || 'none yet'}

TASK: In exactly 2 sentences, give a quick gut-check on whether this proposed
allocation direction makes sense for this investor. Be direct. No disclaimer needed here.
Do NOT include FOLLOW_UP_QUESTIONS in this response.`
}
// mock-responses.js — realistic canned responses for UI testing
// Used automatically when server.js is started with MOCK=true
//
// Each key maps to a substring that appears in the prompt so the right
// response fires without needing exact string matching.
// The fallback fires for anything that doesn't match a specific key.

export const MOCK_DELAY_MS = 1200   // simulates realistic Bedrock latency
export const LIVE_DELAY_MS = 600    // faster for debounced slider commentary

// ─── Keyword → response map ──────────────────────────────────────────────────
// Keys are checked with prompt.includes(key) in order — first match wins.
const RESPONSES = [

  // ── Dashboard chips ────────────────────────────────────────────────────────
  {
    key: 'Explain My Portfolio',
    text: `Shawmak, your portfolio is a well-structured growth-oriented mix suited for a 20-year wealth-building horizon. **35% in Large Cap Equity** gives you a stable core, while **Mid & Small Cap** adds growth potential. The 15% in Government Bonds and 10% in Corporate Bonds act as a cushion during market downturns. Gold at 7% provides inflation protection, and REITs add real estate exposure without direct ownership.

The allocation reflects a **Moderate risk profile** well — you're not overexposed to volatile assets, but you're not leaving growth on the table either. The main gap to address over time is building your emergency fund, which would reduce the chance of needing to withdraw during a downturn.

You're set up well for the long haul. Keep contributing consistently and let compounding work its magic.

*This is AI-generated guidance — please consult a certified financial advisor before acting.*`,
  },

  {
    key: 'What Should I Change?',
    text: `Here are the top 3 changes worth considering for your portfolio:

1. **Build your emergency fund first.** With no emergency fund, any unexpected expense forces you to sell investments at potentially bad times. Aim for 3–6 months of expenses in a liquid account before increasing equity exposure.

2. **Increase International Equity from 10% to 15–18%.** Your portfolio is India-heavy. Adding global diversification reduces country-specific risk and taps into faster-growing markets. Shift 5% from Large Cap Equity to fund this.

3. **Add a small REITs top-up.** At 3%, REITs are underweight to be meaningful. Bringing it to 5–7% improves income generation and adds a non-correlated asset that tends to perform well during inflationary periods.

These changes keep your risk profile intact while improving resilience and diversification.

*This is AI-generated guidance — please consult a certified financial advisor before acting.*`,
  },

  {
    key: 'Am I On Track?',
    text: `Based on your current ₹4,80,000 portfolio with a ₹20,000 monthly SIP over 20 years at a blended expected return of ~11.4%, you are projected to reach approximately **₹1.8–2.0 crore** by year 20. That's a strong outcome for wealth building.

**Key risks that could derail this:**
1. No emergency fund — a job loss or medical expense could force early withdrawals during a market dip, crystallising losses.
2. Inflation above 6% erodes real returns more than the portfolio's bond allocation can offset.
3. Inconsistent SIP contributions — even pausing for 6 months costs roughly ₹2–3L in terminal value.

**The verdict:** You're on track if you stay consistent. The biggest lever is not missing SIPs and building that emergency cushion.

*This is AI-generated guidance — please consult a certified financial advisor before acting.*`,
  },

  {
    key: 'Tax Tips',
    text: `Here are 3 actionable tax tips for your India-based portfolio this financial year:

1. **Maximise ELSS investments under Section 80C.** Up to ₹1.5L invested in Equity Linked Savings Schemes qualifies for tax deduction. Your Large Cap or Mid Cap fund may already offer an ELSS variant — check if you're utilising the full limit.

2. **Hold equity funds for over 12 months.** Long-term capital gains on equity above ₹1L are taxed at only 10% versus 15% for short-term. Avoid selling within the first year — your 20-year horizon already handles this naturally.

3. **Use debt fund indexation benefits.** For your Government and Corporate Bond positions, holding for over 3 years used to allow indexation benefits. Post-2023 rule changes apply slab rates — consult a CA to evaluate whether switching to tax-efficient alternatives like the NPS Tier 2 or SGBs makes sense for your bracket.

*This is AI-generated guidance — please consult a certified financial advisor before acting.*`,
  },

  // ── Rebalancer chips ───────────────────────────────────────────────────────
  {
    key: 'Why This Allocation?',
    text: `The proposed allocation moves in the right direction for your profile. The shift toward **higher equity** is appropriate given your 20-year horizon — time is your biggest asset, and equities have historically outperformed over long periods.

The reduction in **Corporate Bonds** is sensible; at Moderate risk, the premium over Government Bonds doesn't justify the added credit risk for your horizon. The slight increase in **Gold** makes sense as a portfolio stabiliser, especially given global uncertainty.

One concern: if equity now exceeds 70%, you're drifting toward an Aggressive profile. That's not wrong for 20 years, but be mindful — if this makes you anxious during a 30% drawdown, a small rebalance back toward bonds will help you stay invested.

*This is AI-generated guidance — please consult a certified financial advisor before acting.*`,
  },

  {
    key: 'Make It Safer',
    text: `To make this portfolio more conservative while keeping your growth goals intact, consider these specific shifts:

**Conservative Alternative:**
- Reduce Large Cap Equity: 35% → 28% (–7%)
- Reduce Mid & Small Cap: 20% → 12% (–8%)
- Increase Government Bonds: 15% → 25% (+10%)
- Increase Corporate Bonds: 10% → 15% (+5%)

**Expected impact:**
- Volatility drops from ~18% to ~13% annually
- Expected return falls slightly from ~11.4% to ~9.8% p.a.
- Max drawdown in a severe crash improves from –38% to approximately –24%

This is a meaningful safety improvement for only a modest cost to long-term returns — roughly ₹15–20L less at the 20-year mark, but far less chance of panic-selling during a downturn.

*This is AI-generated guidance — please consult a certified financial advisor before acting.*`,
  },

  {
    key: 'Maximise Growth',
    text: `To optimise for maximum long-term growth within a Moderate-leaning profile, here's an aggressive-but-considered reallocation:

**Growth Alternative:**
- Large Cap Equity: 35% → 30% (–5%)
- Mid & Small Cap: 20% → 28% (+8%)
- International Equity: 10% → 18% (+8%)
- Government Bonds: 15% → 8% (–7%)
- Corporate Bonds: 10% → 5% (–5%)
- Gold: 7% → 6% (–1%)
- REITs: 3% → 5% (+2%)

**Expected impact:**
- Blended return increases from ~11.4% to ~13.2% p.a.
- Volatility rises from ~18% to ~24%
- At 20 years this compounds to roughly **₹40L more** in terminal value

This is suitable only if you can stomach 40–50% drawdowns without selling. Your 20-year horizon supports it; your lack of emergency fund is the key risk.

*This is AI-generated guidance — please consult a certified financial advisor before acting.*`,
  },

  {
    key: 'Show Alternatives',
    text: `Here are 3 alternative strategies to consider:

1. **The Steady Compounder** — 60% equity, 30% bonds, 10% gold/REITs. A classic balanced approach that suits investors who want predictable growth with lower volatility. Best for those closer to their goal or with lower risk tolerance.

2. **The Global Growth Play** — 70% equity (40% India, 30% international), 15% bonds, 15% alternatives. Maximises long-term returns by reducing home-country bias. Best for investors comfortable with currency risk and 5+ year horizons.

3. **The All-Weather Portfolio** — 30% equity, 40% bonds, 15% gold, 15% REITs. Designed to perform reasonably in any economic condition — recession, inflation, or boom. Best for capital preservation alongside modest growth.

Given your 20-year horizon and Moderate profile, Strategy 2 is the strongest fit for pure wealth building.

*This is AI-generated guidance — please consult a certified financial advisor before acting.*`,
  },

  // ── Asset Detail ───────────────────────────────────────────────────────────
  {
    key: 'Why This Fund?',
    text: `This asset class plays a **core stabilising role** in your portfolio — it provides a reliable return stream with significantly lower volatility than pure equity, reducing portfolio-wide drawdowns during market stress.

At the current allocation percentage, the weighting is broadly appropriate for a Moderate risk investor with a 20-year horizon. It's neither underweight (which would leave you overexposed to equity swings) nor so heavy that it meaningfully drags on long-term compounding.

**One thing to watch:** duration risk. If interest rates rise sharply, the market value of bond positions falls in the short term. For a 20-year horizon this largely washes out, but if you plan to access any portion of this portfolio within 5 years, consider keeping that portion in shorter-duration instruments.

*This is AI-generated guidance — please consult a certified financial advisor before acting.*`,
  },

  // ── Review screen ──────────────────────────────────────────────────────────
  {
    key: 'PROPOSED ALLOCATION',
    text: `These changes represent a thoughtful refinement of an already well-constructed portfolio. The increased equity exposure is justified by your 20-year horizon — the additional growth potential far outweighs the short-term volatility risk for someone with this much time.

The reduction in bonds is proportionate and doesn't leave the portfolio dangerously undefended — you still have meaningful fixed income exposure to cushion drawdowns.

**Net assessment:** This rebalance moves the portfolio toward its optimal long-term configuration for Wealth Building. The projected improvement in terminal value is meaningful, and the risk increase is within the bounds of your stated Moderate profile.

Confirming this change is the right call. Stay consistent with monthly contributions and let the allocation compound.

*This is AI-generated guidance — please consult a certified financial advisor before acting.*`,
  },

  // ── Follow-up chips ────────────────────────────────────────────────────────
  {
    key: 'Explain Further',
    text: `To go deeper — the core principle behind your portfolio construction is **time-weighted compounding**. At an 11.4% blended return, money doubles roughly every 6.3 years (using the Rule of 72). Over 20 years, your ₹4.8L starting value goes through approximately 3 doubling cycles, reaching ~₹38L from principal alone. With your ₹20,000 monthly SIP adding roughly ₹48L in contributions, the total compounds to well over ₹1 crore.

The asset mix is designed to sustain that ~11.4% through market cycles. Equities drive the return; bonds absorb shocks so you don't panic-sell during 30% drawdowns; gold and REITs hedge against inflation eroding real purchasing power.

The single most important behavioural factor: **don't stop the SIP.** A 12-month pause at year 10 costs more terminal value than any rebalancing gain.

*This is AI-generated guidance — please consult a certified financial advisor before acting.*`,
  },

  {
    key: 'Show Numbers',
    text: `Here's the numerical breakdown for your portfolio:

**Current blended expected return:** ~11.4% p.a.
**Projected value at year 20 (SIP + principal):** ~₹1.85 crore
**Projected value at year 20 (principal only, no SIP):** ~₹37L

**If you miss SIP for 6 months (year 5):**
- Lost contributions: ₹1,20,000
- Lost compounding (15 years of growth on that amount): ~₹6.2L
- Terminal value impact: approximately –₹7.4L

**Equity portion current value:** ₹3,12,000 (65%)
**Fixed income current value:** ₹1,20,000 (25%)
**Alternatives (Gold + REITs) current value:** ₹48,000 (10%)

**Break-even horizon for current allocation:** 4.2 years (time to recover a worst-case 35% drawdown at expected returns).

*This is AI-generated guidance — please consult a certified financial advisor before acting.*`,
  },

  {
    key: 'Alternatives',
    text: `Two alternative approaches worth considering given your current allocation:

**More Conservative:** Shift 10% from equities into Government Bonds (bringing equity to ~55%, bonds to ~35%). Expected return drops to ~9.6% p.a. but volatility falls from 18% to ~13%. Terminal value at 20 years: ~₹1.55 crore — about ₹30L less, but far smoother ride.

**More Aggressive:** Move 15% from bonds into Mid & Small Cap and International Equity (equity to ~80%, bonds to ~10%). Expected return rises to ~13.1% p.a. Terminal value at 20 years: ~₹2.4 crore — about ₹55L more, but you'll face drawdowns of 45–55% in bad years.

Given you have 20 years and no dependents mentioned, the aggressive path has strong mathematical justification. The constraint is behavioural — only choose it if you genuinely won't sell during a crash.

*This is AI-generated guidance — please consult a certified financial advisor before acting.*`,
  },
]

// ─── Live commentary responses ────────────────────────────────────────────────
// These fire from the debounced slider hook. Shorter, snappier tone.
const LIVE_RESPONSES = [
  {
    key: 'equity.*7[0-9]|7[0-9].*equity',   // high equity
    text: `Equity above 70% is pushing toward Aggressive territory — well-suited for a 20-year horizon but expect 40–50% drawdowns in bad years. The bond cushion is thin; consider keeping at least 15% in fixed income.`,
  },
  {
    key: 'equity.*[3-4][0-9]|[3-4][0-9].*equity',  // moderate equity
    text: `A balanced equity-to-bond ratio — this is a textbook Moderate allocation. Expected return sits around 10–11% p.a. with drawdowns likely contained to 25–30% in severe downturns.`,
  },
  {
    key: 'Crypto.*[1-9][0-9]|[1-9][0-9].*Crypto',   // high crypto
    text: `Crypto above 10% adds significant tail risk — it can lose 70–80% of value in a single bear cycle. For a Moderate profile this is high; consider capping it at 5% and treating it as a speculative satellite position.`,
  },
]

// ─── Matcher ─────────────────────────────────────────────────────────────────
export function getMockResponse(prompt) {
  // Try specific matches first
  for (const r of RESPONSES) {
    if (prompt.includes(r.key)) return r.text
  }
  // Fallback
  return `This portfolio shows a thoughtful approach to long-term wealth building. The current allocation balances growth potential with risk management appropriate for the stated investment horizon and risk profile. Consider reviewing annually and after major life events to ensure the strategy remains aligned with your goals.\n\n*This is AI-generated guidance — please consult a certified financial advisor before acting.*`
}

export function getMockLiveResponse(prompt) {
  for (const r of LIVE_RESPONSES) {
    if (new RegExp(r.key, 'i').test(prompt)) return r.text
  }
  return `The proposed allocation looks reasonable for the stated risk profile and investment horizon. Moving in the right direction — keep watching the equity/bond split as you adjust.`
}

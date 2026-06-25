// src/sync/customerSync.js
// ─── Phase 1: Configuration & Parsing Infrastructure ─────────────────────────
//
// Self-contained module that:
//   1. Reads customerDetail.csv rows
//   2. Extracts structured fields via regex from the profile narrative
//   3. Calls LLM to parse portfolio markdown → allocation string
//   4. Fills gaps/ambiguities with LLM-projected data
//   5. Assigns colors, IDs, computes total_value
//   6. Outputs rows compatible with customers.csv schema
//
// Testable independently via: node src/sync/test-sync.js

import fs from 'fs'
import path from 'path'
import { fileURLToPath } from 'url'
import { rewriteSummary } from './rewriteSummary.js'

// ─── Color palette for asset classes ──────────────────────────────────────────
// Each class gets a visually distinct color. No two classes that commonly
// appear together in a single portfolio should share a color.

const ASSET_CLASS_COLORS = {
    // Equity family — greens/teals/blues
    'Large Cap Equity':       '#0D9488',   // teal
    'Mid & Small Cap':        '#0EA5E9',   // sky blue
    'International Equity':   '#8B5CF6',   // purple
    'US Equities':            '#0D9488',   // teal
    'US Large Cap':           '#0D9488',   // teal
    'US Mid/Small Cap':       '#0EA5E9',   // sky blue
    'International':          '#8B5CF6',   // purple
    'Emerging Markets':       '#6366F1',   // indigo
    'GCC Regional':           '#7C3AED',   // violet
  
    // Bond family — ambers/oranges
    'Bonds':                  '#D97706',   // amber-dark
    'Government Bonds':       '#D97706',   // amber-dark
    'Corporate Bonds':        '#EA580C',   // orange-dark
  
    // Alternatives — distinct warm/neutral tones
    'Gold':                   '#CA8A04',   // yellow-dark (gold-like)
    'Gold (USD)':             '#CA8A04',   // yellow-dark
    'Commodities':            '#65A30D',   // lime
    'Real Estate':            '#DC2626',   // red
    'REITs':                  '#E11D48',   // rose
    'Crypto':                 '#F97316',   // orange-bright
  }
  
  const FALLBACK_COLORS = [
    '#0D9488', '#0EA5E9', '#8B5CF6', '#F59E0B', '#F97316', '#EAB308',
    '#EC4899', '#10B981', '#6366F1', '#14B8A6', '#D946EF', '#84CC16',
  ]
  
  export function getColorForAssetClass(className, index = 0) {
    if (ASSET_CLASS_COLORS[className]) return ASSET_CLASS_COLORS[className]
    // Deterministic fallback based on class name hash
    let hash = 0
    for (let i = 0; i < className.length; i++) {
      hash = ((hash << 5) - hash) + className.charCodeAt(i)
      hash |= 0
    }
    return FALLBACK_COLORS[Math.abs(hash) % FALLBACK_COLORS.length]
}

// ─── Name formatting ──────────────────────────────────────────────────────────

export function toTitleCase(name) {
    if (!name) return ''
    return name
      .toLowerCase()
      .split(' ')
      .map(word => word.charAt(0).toUpperCase() + word.slice(1))
      .join(' ')
  }

// ─── Known granular asset classes in App B ─────────────────────────────────────
// These are the classes that exist in asset_returns.csv, catalogue.js, etc.
// If a parsed allocation uses a name NOT in this set, it's "generic" and needs
// LLM breakdown.

const KNOWN_GRANULAR_CLASSES = new Set([
  'Large Cap Equity', 'Mid & Small Cap', 'International Equity',
  'US Equities', 'US Large Cap', 'US Mid/Small Cap', 'International',
  'Emerging Markets', 'GCC Regional',
  'Government Bonds', 'Corporate Bonds', 'Bonds',
  'Gold', 'Gold (USD)',
  'REITs', 'Real Estate',
  'Commodities', 'Crypto',
])

// Generic/umbrella class names that MUST be broken down into sub-classes
const GENERIC_CLASSES = new Set([
  'Equities', 'Equity', 'Stocks', 'Fixed Income',
])

// ─── Check if allocation needs LLM breakdown ─────────────────────────────────
// Returns true if ANY class in the allocation is generic (not in App B's system)

export function allocationNeedsBreakdown(allocation) {
  if (!allocation || allocation.length === 0) return true
  return allocation.some(a => {
    const normalized = normalizeAssetClassName(a.class)
    // null from normalizer means it's a known-generic like "Equities"
    if (normalized === null) return true
    // Also flag if it's in our explicit generic set
    if (GENERIC_CLASSES.has(a.class)) return true
    return false
  })
}

// ─── CSV Parser for customerDetail.csv ────────────────────────────────────────

export function parseCustomerDetailCSV(content) {
  const lines = content.trim().split('\n')
  if (lines.length < 2) return []

  const parseRow = (line) => {
    const fields = []
    let current = ''
    let inQuotes = false
    for (let i = 0; i < line.length; i++) {
      const ch = line[i]
      if (ch === '"') {
        if (inQuotes && line[i + 1] === '"') {
          current += '"'
          i++
        } else {
          inQuotes = !inQuotes
        }
      } else if (ch === ',' && !inQuotes) {
        fields.push(current)
        current = ''
      } else {
        current += ch
      }
    }
    fields.push(current)
    return fields
  }

  const logicalRows = []
  let currentLogical = ''
  let quoteCount = 0

  for (let i = 0; i < lines.length; i++) {
    if (currentLogical) {
      currentLogical += '\n' + lines[i]
    } else {
      currentLogical = lines[i]
    }
    const lineQuotes = (lines[i].match(/"/g) || []).length
    quoteCount += lineQuotes
    if (quoteCount % 2 === 0) {
      logicalRows.push(currentLogical)
      currentLogical = ''
      quoteCount = 0
    }
  }
  if (currentLogical) logicalRows.push(currentLogical)

  if (logicalRows.length < 2) return []

  const headers = parseRow(logicalRows[0])
  return logicalRows.slice(1).map(line => {
    const values = parseRow(line)
    const obj = {}
    headers.forEach((h, i) => { obj[h.trim()] = (values[i] || '').trim() })
    return obj
  })
}

// ─── Regex-based Profile Narrative Parser ─────────────────────────────────────

export function parseProfileNarrative(narrative) {
  const result = {
    full_name: null,
    age: null,
    location: null,
    currency: null,
    goal: null,
    horizon: null,
    monthly_income: null,
    monthly_expenses: null,
    monthly_surplus: null,
    monthly_investment: null,
    risk: null,
    emergency_fund: null,
    has_dependents: null,
    has_life_insurance: null,
    has_high_interest_debt: null,
    debt_balance: null,
    debt_rate: null,
    knowledge_level: null,
    asset_interests: [],
    avoid_assets: [],
    involvement_level: null,
    advisor_note: null,
  }

  if (!narrative) return result

  const nameAge = narrative.match(/^(.+?)\s+is\s+a\s+(\d+(?:\.\d+)?)-year-old/i)
  if (nameAge) {
    result.full_name = nameAge[1].trim()
    result.age = parseInt(nameAge[2])
  }

  const locCur = narrative.match(/based\s+in\s+(.+?)\s*\(currency:\s*(\w+)\)/i)
  if (locCur) {
    result.location = locCur[1].trim()
    result.currency = locCur[2].trim()
  }

  const knowledge = narrative.match(/self-described\s+(\w+)\s+level\s+of\s+investment/i)
  if (knowledge) {
    result.knowledge_level = knowledge[1].toLowerCase()
  }

  if (/has\s+no\s+dependents/i.test(narrative)) {
    result.has_dependents = false
  } else if (/has\s+dependents/i.test(narrative)) {
    result.has_dependents = true
  }

  if (/does\s+have\s+life\s+insurance/i.test(narrative)) {
    result.has_life_insurance = true
  } else if (/does\s+not\s+currently\s+have\s+life\s+insurance/i.test(narrative)) {
    result.has_life_insurance = false
  }

  if (/has\s+no\s+high-interest\s+debt/i.test(narrative)) {
    result.has_high_interest_debt = false
    result.debt_balance = 0
    result.debt_rate = 0
  } else {
    const debtMatch = narrative.match(
      /carries\s+high-interest\s+debt\s+of\s*[^\d]*([\d,]+(?:\.\d+)?)\s*at\s*([\d.]+)%/i
    )
    if (debtMatch) {
      result.has_high_interest_debt = true
      result.debt_balance = parseFloat(debtMatch[1].replace(/,/g, ''))
      result.debt_rate = parseFloat(debtMatch[2])
    } else if (/carries\s+high-interest\s+debt/i.test(narrative)) {
      result.has_high_interest_debt = true
    }
  }

  if (/does\s+not\s+currently\s+have\s+an\s+emergency\s+fund/i.test(narrative)) {
    result.emergency_fund = 'none'
  } else {
    const efMatch = narrative.match(
      /has\s+an\s+emergency\s+fund\s+covering\s+(\d+(?:\.\d+)?)\s+month/i
    )
    if (efMatch) {
      const months = parseFloat(efMatch[1])
      result.emergency_fund = months >= 6 ? 'full' : 'partial'
    }
  }

  const incomeMatch = narrative.match(
    /monthly\s+take-home\s+(?:income|pay)\s+is\s*[^\d]*([\d,]+(?:\.\d+)?)/i
  )
  if (incomeMatch) {
    result.monthly_income = parseFloat(incomeMatch[1].replace(/,/g, ''))
  }

  const expenseMatch = narrative.match(
    /essential\s+expenses\s+of\s*[^\d]*([\d,]+(?:\.\d+)?)/i
  )
  if (expenseMatch) {
    result.monthly_expenses = parseFloat(expenseMatch[1].replace(/,/g, ''))
  }

  const surplusMatch = narrative.match(
    /monthly\s+surplus\s+of\s*[^\d]*([\d,]+(?:\.\d+)?)/i
  )
  if (surplusMatch) {
    result.monthly_surplus = parseFloat(surplusMatch[1].replace(/,/g, ''))
  }

  const investMatch = narrative.match(
    /comfortable\s+putting\s*[^\d]*([\d,]+(?:\.\d+)?)\s*per\s+month/i
  )
  if (investMatch) {
    result.monthly_investment = parseFloat(investMatch[1].replace(/,/g, ''))
  }

  const goalMatch = narrative.match(
    /investing\s+primarily\s+for\s+(.+?)\s+over\s+a\s+([\d.]+)-year\s+horizon/i
  )
  if (goalMatch) {
    result.goal = goalMatch[1].trim()
    result.horizon = parseInt(goalMatch[2])
  }

  const riskMatch = narrative.match(
    /resulting\s+in\s+a\s+(\w+)\s+overall\s+risk\s+appetite/i
  )
  if (riskMatch) {
    const r = riskMatch[1].toLowerCase()
    result.risk = r.charAt(0).toUpperCase() + r.slice(1)
  }

  const interestMatch = narrative.match(/(?:is\s+)?interested\s+in\s+([^,]+(?:,\s*[^,]+)*?)(?:,\s*with|\.|$)/i)
  if (interestMatch) {
    result.asset_interests = interestMatch[1].split(',').map(s => s.trim()).filter(Boolean)
  }

  const avoidMatch = narrative.match(/avoiding\s+([^.]+)/i)
  if (avoidMatch) {
    result.avoid_assets = avoidMatch[1].split(',').map(s => s.trim()).filter(Boolean)
  }

  const involveMatch = narrative.match(
    /portfolio\s+involvement\s+is\s+(\S+)/i
  )
  if (involveMatch) {
    result.involvement_level = involveMatch[1].replace(/\.$/, '').toLowerCase()
  }

  const noteMatch = narrative.match(/Advisor\s+note:\s*([\s\S]+)$/i)
  if (noteMatch) {
    result.advisor_note = noteMatch[1].trim()
  }

  return result
}

// ─── Portfolio Markdown Parser (regex pre-pass) ───────────────────────────────

export function parsePortfolioSummary(portfolioText) {
  if (!portfolioText || !portfolioText.trim()) return null

  const allocations = []
  const linePattern = /[-*•]?\s*([A-Za-z][A-Za-z &/()]+?):\s*(\d+(?:\.\d+)?)\s*%/g
  let match

  const summarySection = portfolioText.match(
    /(?:ASSET\s+ALLOCATION\s+SUMMARY|ALLOCATION\s+SUMMARY)([\s\S]*?)(?:\n\s*\n|\n\s*#{1,3}\s|\n\s*---)/i
  )

  const searchText = summarySection ? summarySection[1] : portfolioText

  while ((match = linePattern.exec(searchText)) !== null) {
    const className = match[1].trim()
    const pct = parseFloat(match[2])
    if (pct > 0 && pct <= 100) {
      if (!allocations.find(a => a.class === className)) {
        allocations.push({ class: className, pct })
      }
    }
    if (allocations.length >= 8) break
  }

  if (allocations.length >= 3) {
    const total = allocations.reduce((s, a) => s + a.pct, 0)
    if (total >= 95 && total <= 105) {
      return allocations
    }
  }

  return null
}

// ─── Goal Normalizer ──────────────────────────────────────────────────────────

const GOAL_MAP = [
  { patterns: [/retirement/i, /retire/i, /FIRE/i], label: 'Retirement' },
  { patterns: [/wealth\s*build/i, /build\s*wealth/i, /grow/i], label: 'Wealth Building' },
  { patterns: [/education/i, /child/i, /college/i, /university/i], label: 'Education Fund' },
  { patterns: [/home/i, /house/i, /property/i, /flat/i, /apartment/i], label: 'Wealth Building' },
  { patterns: [/income/i, /dividend/i, /passive/i], label: 'Income Generation' },
  { patterns: [/preserv/i, /protect/i, /safe/i, /capital/i], label: 'Capital Preservation' },
  { patterns: [/early\s*retire/i, /FIRE/i], label: 'Early Retirement' },
]

export function normalizeGoal(rawGoal) {
  if (!rawGoal) return 'Wealth Building'
  for (const { patterns, label } of GOAL_MAP) {
    for (const p of patterns) {
      if (p.test(rawGoal)) return label
    }
  }
  return 'Wealth Building'
}

// ─── Currency symbol helper ───────────────────────────────────────────────────

export function getCurrencySymbol(code) {
  const map = {
    INR: '₹', USD: '$', AED: 'د.إ', EUR: '€', GBP: '£',
    AUD: 'A$', CAD: 'C$', SGD: 'S$', JPY: '¥', CNY: '¥',
  }
  return map[code] || '$'
}

// ─── Format monthly display string ───────────────────────────────────────────

export function formatMonthly(amount, currencyCode) {
  const sym = getCurrencySymbol(currencyCode)
  if (amount >= 100000) {
    return `${sym}${Math.round(amount / 1000)}k`
  }
  return `${sym}${Math.round(amount).toLocaleString()}`
}

// ─── Asset class name normalizer ──────────────────────────────────────────────
// Returns null for known-generic classes that need sub-breakdown (like "Equities")

const CLASS_NAME_MAP = {
  'equities':             null,  // generic — needs sub-breakdown
  'equity':               null,  // generic
  'stocks':               null,  // generic
  'fixed income':         null,  // generic
  'bonds':                'Bonds',
  'bond':                 'Bonds',
  'real estate':          'Real Estate',
  'reits':                'REITs',
  'commodities':          'Commodities',
  'commodity':            'Commodities',
  'crypto':               'Crypto',
  'cryptocurrency':       'Crypto',
  'gold':                 'Gold',
  'large cap equity':     'Large Cap Equity',
  'large cap':            'Large Cap Equity',
  'mid & small cap':      'Mid & Small Cap',
  'mid and small cap':    'Mid & Small Cap',
  'small cap':            'Mid & Small Cap',
  'international equity': 'International Equity',
  'international':        'International',
  'us equities':          'US Equities',
  'us equity':            'US Equities',
  'us large cap':         'US Large Cap',
  'us mid/small cap':     'US Mid/Small Cap',
  'emerging markets':     'Emerging Markets',
  'gcc regional':         'GCC Regional',
  'government bonds':     'Government Bonds',
  'government securities':'Government Bonds',
  'corporate bonds':      'Corporate Bonds',
  'gold (usd)':           'Gold (USD)',
}

export function normalizeAssetClassName(raw) {
  const lower = raw.toLowerCase().trim()
  if (CLASS_NAME_MAP.hasOwnProperty(lower)) {
    return CLASS_NAME_MAP[lower]  // may be null for generics
  }
  return raw.trim().replace(/\b\w/g, c => c.toUpperCase())
}

// ─── LLM prompt for allocation breakdown ──────────────────────────────────────
// Focused prompt specifically for breaking down generic classes into granular ones
// using the detailed portfolio text.

export function buildAllocationBreakdownPrompt(portfolioText, profileNarrative) {
  return `You are a data extraction assistant for a portfolio management app.

TASK: Extract the GRANULAR asset allocation from the portfolio recommendation below.
The portfolio contains a top-level summary AND detailed sub-breakdowns. You must use 
the detailed sub-breakdowns to produce granular asset classes.

PORTFOLIO RECOMMENDATION:
${portfolioText}

INVESTOR PROFILE (for context):
${profileNarrative}

RULES:
1. Do NOT return umbrella classes like "Equities" or "Fixed Income". Break them down.
2. Use these EXACT class names where they fit:
   - For equity sub-classes: "Large Cap Equity", "Mid & Small Cap", "International Equity"
   - For US equities: "US Equities" or "US Large Cap", "US Mid/Small Cap", "International"
   - For bonds: "Government Bonds", "Corporate Bonds", or just "Bonds" (if not sub-divided)
   - For alternatives: "Gold", "Gold (USD)", "REITs", "Real Estate", "Commodities", "Crypto"
   - For regional: "Emerging Markets", "GCC Regional"

3. How to determine percentages for sub-classes:
   - Look for lines like "Large Cap Equity (35%)" or "Large Cap Indian Equities (25%)" in the detailed breakdown
   - Those sub-percentages are of the TOTAL portfolio, not of the parent class
   - If sub-breakdowns show "Large Cap (35%)" under "Equities (70%)", the Large Cap is 35% of total
   - If sub-percentages don't sum to the parent, distribute the remainder proportionally

4. ALL percentages MUST sum to exactly 100.
5. Return 5-8 asset classes (not fewer, not more than 8).

Return ONLY valid JSON — no markdown fences, no explanation:
{
  "allocation": [
    { "class": "Large Cap Equity", "pct": 35 },
    { "class": "Mid & Small Cap", "pct": 25 },
    { "class": "International Equity", "pct": 10 },
    { "class": "Bonds", "pct": 15 },
    { "class": "Real Estate", "pct": 10 },
    { "class": "Commodities", "pct": 3 },
    { "class": "Crypto", "pct": 2 }
  ]
}`
}

// ─── LLM prompt for gap-filling only ──────────────────────────────────────────
// Used when profile fields are missing but allocation is already resolved.

export function buildGapFillingPrompt(profileNarrative, regexParsed) {
  const gaps = []
  if (!regexParsed.age) gaps.push('age (number)')
  if (!regexParsed.location) gaps.push('location (country name)')
  if (!regexParsed.currency) gaps.push('currency (3-letter code like INR, USD, AED)')
  if (!regexParsed.goal) gaps.push('goal (raw goal description)')
  if (!regexParsed.horizon) gaps.push('horizon (investment period in years, number)')
  if (!regexParsed.monthly_investment) gaps.push('monthly_investment (number)')
  if (!regexParsed.risk) gaps.push('risk (Conservative, Moderate, or Aggressive)')
  if (regexParsed.emergency_fund === null) gaps.push('emergency_fund (none, partial, or full)')

  if (gaps.length === 0) return null  // no gaps to fill

  return `You are a data extraction assistant. Extract the following missing fields from the investor profile below.

PROFILE:
${profileNarrative}

MISSING FIELDS TO EXTRACT OR INFER:
${gaps.map(g => `- ${g}`).join('\n')}

RULES:
- Extract from the text if present. If truly absent, infer the most reasonable value.
- For location: if it says "IN", return "India". If "US" or "United States", return "United States".
- For currency: match to location (India→INR, US→USD, UAE→AED, etc.)
- For risk: look for "conservative", "moderate", or "aggressive" in the text.
- For emergency_fund: "none" if they don't have one, "partial" if < 6 months, "full" if >= 6 months.

Return ONLY valid JSON — no markdown, no explanation:
{
  "age": 32,
  "location": "India",
  "currency": "INR",
  "goal": "buying a home",
  "horizon": 10,
  "monthly_investment": 15000,
  "risk": "Aggressive",
  "emergency_fund": "none"
}
Include ONLY the fields that were listed as missing. Do not include fields that are already known.`
}

// ─── LLM prompt for full fallback ─────────────────────────────────────────────
// Used when BOTH allocation and profile have major gaps.

export function buildFullFallbackPrompt(profileNarrative, portfolioText, regexParsed) {
  const gaps = []
  if (!regexParsed.age) gaps.push('age')
  if (!regexParsed.location) gaps.push('location')
  if (!regexParsed.currency) gaps.push('currency')
  if (!regexParsed.goal) gaps.push('goal')
  if (!regexParsed.horizon) gaps.push('horizon (investment period in years)')
  if (!regexParsed.monthly_investment) gaps.push('monthly investment amount')
  if (!regexParsed.risk) gaps.push('risk profile (Conservative/Moderate/Aggressive)')
  if (regexParsed.emergency_fund === null) gaps.push('emergency_fund (none/partial/full)')

  const gapSection = gaps.length > 0
    ? `\nThe following fields could NOT be extracted and need your best inference:\n${gaps.map(g => `- ${g}`).join('\n')}\n`
    : ''

  return `You are a data extraction assistant for a portfolio management app.

TASK: Parse the following customer data and return structured JSON.

PROFILE NARRATIVE:
${profileNarrative}

PORTFOLIO RECOMMENDATION:
${portfolioText || '(not yet available)'}
${gapSection}
INSTRUCTIONS:
1. Extract the portfolio allocation as GRANULAR asset classes (NOT umbrella classes like "Equities").
   Use these EXACT class names: Large Cap Equity, Mid & Small Cap, International Equity, 
   Government Bonds, Corporate Bonds, Gold, REITs, Crypto, US Equities, US Large Cap, 
   US Mid/Small Cap, International, Emerging Markets, Bonds, Real Estate, Commodities, 
   GCC Regional, Gold (USD)
   
2. Break down umbrella classes using the detailed sub-breakdowns in the portfolio text.
   All percentages MUST sum to exactly 100. Return 5-8 classes.

3. For any missing profile fields, infer the most reasonable value from context.

4. Build a short profile_summary (1-2 sentences) for an advisor dashboard.

Return ONLY valid JSON:
{
  "allocation": [
    { "class": "Large Cap Equity", "pct": 35 },
    { "class": "Mid & Small Cap", "pct": 25 }
  ],
  "filled_gaps": {
    "age": 32,
    "location": "India",
    "currency": "INR"
  },
  "profile_summary": "Young aggressive investor saving for a home, no emergency fund."
}`
}

// ─── LLM caller with retry ───────────────────────────────────────────────────

async function callLLMOnce(prompt, serverBaseUrl) {
    const url = `${serverBaseUrl}/api/claude`
  
    let response
    try {
      response = await fetch(url, {
        method: 'POST',
        headers: { 'content-type': 'application/json' },
        body: JSON.stringify({
          prompt,
          maxTokens: 1024,
          system: 'You are a precise data extraction assistant. Return ONLY valid JSON. No markdown fences, no explanation, no extra text.',
        }),
      })
    } catch (networkErr) {
      throw new Error(
        `Cannot reach server at ${url} — is "node server.js" running?\n` +
        `  Network error: ${networkErr.message}`
      )
    }
  
    if (!response.ok) {
      const err = await response.text().catch(() => 'Unknown error')
      throw new Error(`LLM call failed (${response.status}): ${err}`)
    }
  
    const body = await response.json()
    const text = body.text || ''
  
    const jsonMatch = text.match(/\{[\s\S]*\}/)
    if (!jsonMatch) {
      throw new Error(`LLM returned no JSON: ${text.substring(0, 200)}`)
    }
  
    try {
      return JSON.parse(jsonMatch[0])
    } catch (parseErr) {
      throw new Error(`LLM returned invalid JSON: ${jsonMatch[0].substring(0, 300)}`)
    }
  }
  
  export async function callLLMForParsing(prompt, serverBaseUrl = 'http://localhost:3456') {
    // Attempt 1
    try {
      return await callLLMOnce(prompt, serverBaseUrl)
    } catch (firstErr) {
      console.warn(`[Sync] LLM first attempt failed: ${firstErr.message} — retrying in 3s`)
    }
  
    // Wait 3 seconds before retry
    await new Promise(r => setTimeout(r, 3000))
  
    // Attempt 2 — let it throw on failure
    return await callLLMOnce(prompt, serverBaseUrl)
  }

// ─── Full transformation pipeline ─────────────────────────────────────────────

export async function transformCustomerRow(row, nextId, serverBaseUrl = 'http://localhost:3456') {
  const { timestamp, full_name, profile_summary: narrative, portfolio: portfolioText } = row

  // Skip rows where portfolio hasn't been generated yet
  if (!portfolioText || !portfolioText.trim()) {
    return { skipped: true, reason: 'portfolio column empty (Sonnet still generating)', full_name }
  }

  // ── Step 1: Regex extraction from narrative ──
  const parsed = parseProfileNarrative(narrative)

  // ── Step 2: Try regex parsing of portfolio summary ──
  const regexAllocation = parsePortfolioSummary(portfolioText)

  // ── Step 3: Determine what LLM calls we need ──
  const hasProfileGaps = (
    !parsed.age || !parsed.location || !parsed.currency ||
    !parsed.goal || !parsed.horizon || !parsed.risk ||
    !parsed.monthly_investment || parsed.emergency_fund === null
  )

  const needsAllocationBreakdown = !regexAllocation || allocationNeedsBreakdown(regexAllocation)

  let finalAllocation = null
  let filledGaps = {}
  let llmSummary = null

  // ── Step 4: Make targeted LLM calls ──

  if (needsAllocationBreakdown && hasProfileGaps) {
    // Both allocation AND profile need help → single combined call
    console.log(`[Sync] LLM full fallback for ${full_name} — allocation + profile gaps`)
    try {
      const prompt = buildFullFallbackPrompt(narrative, portfolioText, parsed)
      const result = await callLLMForParsing(prompt, serverBaseUrl)
      finalAllocation = result.allocation || null
      filledGaps = result.filled_gaps || {}
      llmSummary = result.profile_summary || null
    } catch (err) {
      console.error(`[Sync] LLM full fallback failed for ${full_name}:`, err.message)
      return { skipped: true, reason: `LLM failed: ${err.message}`, full_name }
    }

  } else if (needsAllocationBreakdown) {
    // Only allocation needs breakdown — profile is complete from regex
    console.log(`[Sync] LLM allocation breakdown for ${full_name} — generic classes detected`)
    try {
      const prompt = buildAllocationBreakdownPrompt(portfolioText, narrative)
      const result = await callLLMForParsing(prompt, serverBaseUrl)
      finalAllocation = result.allocation || null
    } catch (err) {
      console.error(`[Sync] LLM allocation breakdown failed for ${full_name}:`, err.message)
      return { skipped: true, reason: `LLM failed: ${err.message}`, full_name }
    }

  } else if (hasProfileGaps) {
    // Allocation is fine (already granular) — only profile gaps need filling
    console.log(`[Sync] LLM gap-filling for ${full_name} — profile fields missing`)
    finalAllocation = regexAllocation
    const gapPrompt = buildGapFillingPrompt(narrative, parsed)
    if (gapPrompt) {
      try {
        filledGaps = await callLLMForParsing(gapPrompt, serverBaseUrl)
      } catch (err) {
        console.warn(`[Sync] LLM gap-filling failed for ${full_name}:`, err.message, '— using defaults')
      }
    }

  } else {
    // Everything parsed cleanly — no LLM needed at all
    console.log(`[Sync] No LLM needed for ${full_name} — all fields parsed via regex`)
    finalAllocation = regexAllocation
  }

  // ── Step 5: Merge regex + LLM results ──
  const age = parsed.age || filledGaps.age || 30
  const location = parsed.location || filledGaps.location || 'Unknown'
  const currency = parsed.currency || filledGaps.currency || 'USD'
  const rawGoal = parsed.goal || filledGaps.goal || 'Wealth Building'
  const goal = normalizeGoal(rawGoal)
  const horizon = parsed.horizon || filledGaps.horizon || 10
  const monthlyInvestment = parsed.monthly_investment || filledGaps.monthly_investment || 10000
  const risk = parsed.risk || filledGaps.risk || 'Moderate'
  const emergencyFund = parsed.emergency_fund ?? filledGaps.emergency_fund ?? 'none'

  // ── Step 6: Validate allocation ──
  if (!finalAllocation || finalAllocation.length === 0) {
    return { skipped: true, reason: 'Could not parse allocation', full_name }
  }

  // Verify no generic classes snuck through
  const stillGeneric = finalAllocation.filter(a => {
    const n = normalizeAssetClassName(a.class)
    return n === null || GENERIC_CLASSES.has(a.class)
  })
  if (stillGeneric.length > 0) {
    console.warn(`[Sync] Warning: generic classes remain for ${full_name}:`,
      stillGeneric.map(a => a.class).join(', '))
  }

  // Normalize class names and assign colors
  const normalizedAllocation = finalAllocation
    .filter(a => {
      const n = normalizeAssetClassName(a.class)
      return n !== null  // filter out any remaining generics
    })
    .map((a, i) => {
      const normalizedClass = normalizeAssetClassName(a.class) || a.class
      return {
        class: normalizedClass,
        pct: a.pct,
        color: getColorForAssetClass(normalizedClass, i),
      }
    })

  if (normalizedAllocation.length === 0) {
    return { skipped: true, reason: 'All classes were generic — could not resolve', full_name }
  }

  // Ensure percentages sum to 100 after filtering
  const currentTotal = normalizedAllocation.reduce((s, a) => s + a.pct, 0)
  if (Math.abs(currentTotal - 100) > 1) {
    // Proportionally scale to 100
    const scale = 100 / currentTotal
    let runningTotal = 0
    normalizedAllocation.forEach((a, i) => {
      if (i === normalizedAllocation.length - 1) {
        a.pct = Math.round((100 - runningTotal) * 10) / 10
      } else {
        a.pct = Math.round(a.pct * scale * 10) / 10
        runningTotal += a.pct
      }
    })
  }

  // ── Step 7: Compute total_value ──
  const totalValue = Math.round(monthlyInvestment * 12)

  const allocationWithValues = normalizedAllocation.map(a => ({
    ...a,
    value: Math.round(totalValue * (a.pct / 100)),
  }))

  // ── Step 8: Build allocation string ──
  const allocationString = allocationWithValues
    .map(a => `${a.class}:${a.pct}:${a.value}:${a.color}`)
    .join('|')

  // ── Step 9: Profile summary ──
  // Use the raw advisor note / LLM summary as the input for rewriting.
  // rewriteSummary() will skip the call if the text is already short and
  // hand-crafted (≤ 40 words, no "Hi " / chatbot markers).
  const rawSummary = llmSummary ||
    parsed.advisor_note ||
    `${age}-year-old ${risk.toLowerCase()} investor in ${location}, targeting ${goal.toLowerCase()} over ${horizon} years.`

  const profileSummary = await rewriteSummary(rawSummary, portfolioText, serverBaseUrl)

  // ── Step 10: Format monthly display ──
  const monthlyDisplay = formatMonthly(monthlyInvestment, currency)

  // ── Step 11: Compose final row ──
  return {
    skipped: false,
    customer: {
      id: nextId,
      full_name: toTitleCase(full_name),
      age,
      location,
      currency,
      goal,
      horizon,
      monthly: monthlyDisplay,
      risk,
      emergency_fund: emergencyFund,
      total_value: totalValue,
      last_rebalanced: timestamp.split(' ')[0] || new Date().toISOString().split('T')[0],
      profile_summary: profileSummary,
      allocation: allocationString,
    },
  }
}

// ─── Deduplication ────────────────────────────────────────────────────────────

export function deduplicateByName(rows) {
  const map = new Map()
  for (const row of rows) {
    const name = (row.full_name || '').toLowerCase().trim()
    if (!name) continue
    const existing = map.get(name)
    if (!existing || row.timestamp > existing.timestamp) {
      map.set(name, row)
    }
  }
  return [...map.values()]
}

// ─── Read existing customers.csv to find max ID ──────────────────────────────

export function getMaxCustomerId(customersCSVPath) {
  if (!fs.existsSync(customersCSVPath)) return 0
  const content = fs.readFileSync(customersCSVPath, 'utf8')
  const lines = content.trim().split('\n')
  if (lines.length < 2) return 0

  let maxId = 0
  for (let i = 1; i < lines.length; i++) {
    const firstComma = lines[i].indexOf(',')
    if (firstComma > 0) {
      const id = parseInt(lines[i].substring(0, firstComma))
      if (!isNaN(id) && id > maxId) maxId = id
    }
  }
  return maxId
}

// ─── Get existing customer names from customers.csv ──────────────────────────

export function getExistingCustomerNames(customersCSVPath) {
  if (!fs.existsSync(customersCSVPath)) return new Set()
  const content = fs.readFileSync(customersCSVPath, 'utf8')
  const lines = content.trim().split('\n')
  if (lines.length < 2) return new Set()

  const names = new Set()
  const headers = lines[0].split(',').map(h => h.trim())
  const nameIdx = headers.indexOf('full_name')
  if (nameIdx === -1) return names

  for (let i = 1; i < lines.length; i++) {
    const fields = lines[i].split(',')
    if (fields[nameIdx]) {
      names.add(fields[nameIdx].trim().toLowerCase())
    }
  }
  return names
}
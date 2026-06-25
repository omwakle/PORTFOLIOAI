// server.js  — local Express server that proxies AI calls to AWS Bedrock
// Run with:  node server.js              → real Bedrock (saml2aws or env credentials)
//            MOCK=true node server.js    → instant mock responses, no AWS needed
//
// All config is read from .env file (via dotenv) or environment variables.

import 'dotenv/config'
import express from 'express'
import cors from 'cors'
import fs from 'fs'
import path from 'path'
import { fileURLToPath } from 'url'
import {
  BedrockRuntimeClient,
  InvokeModelCommand,
} from '@aws-sdk/client-bedrock-runtime'
import { getMockResponse, getMockLiveResponse, MOCK_DELAY_MS, LIVE_DELAY_MS } from './mock-responses.js'
import {
  startSyncEngine,
  stopSyncEngine,
  getSyncStatus,
  triggerSync,
} from './src/sync/syncEngine.js'

const __dirname = path.dirname(fileURLToPath(import.meta.url))

// ─── File paths ────────────────────────────────────────────────────────────────
const CSV_PATH               = path.join(__dirname, 'portfolio_state.csv')
const CUSTOMERS_CSV_PATH     = path.join(__dirname, 'customers.csv')
const ASSET_RETURNS_PATH     = path.join(__dirname, 'asset_returns.csv')
const ASSET_COMPOSITION_PATH = path.join(__dirname, 'asset_composition.csv')

// ─── Generic CSV parser ───────────────────────────────────────────────────────
function parseCSV(content) {
  const lines = content.trim().split('\n').filter(Boolean)
  if (lines.length < 2) return []

  const parseRow = (line) => {
    const fields = []
    let current = ''
    let inQuotes = false
    for (let i = 0; i < line.length; i++) {
      const ch = line[i]
      if (ch === '"') {
        inQuotes = !inQuotes
      } else if (ch === ',' && !inQuotes) {
        fields.push(current.trim())
        current = ''
      } else {
        current += ch
      }
    }
    fields.push(current.trim())
    return fields
  }

  const headers = parseRow(lines[0])
  return lines.slice(1).map(line => {
    const values = parseRow(line)
    const obj = {}
    headers.forEach((h, i) => { obj[h] = values[i] ?? '' })
    return obj
  })
}

// ─── portfolio_state.csv helpers ─────────────────────────────────────────────
function readAllStates() {
  if (!fs.existsSync(CSV_PATH)) return {}
  const lines = fs.readFileSync(CSV_PATH, 'utf8').split('\n').filter(Boolean)
  const map = {}
  for (const line of lines) {
    try { const obj = JSON.parse(line); map[String(obj.customerId)] = obj } catch {}
  }
  return map
}

function writeAllStates(map) {
  const content = Object.values(map).map(o => JSON.stringify(o)).join('\n') + '\n'
  fs.writeFileSync(CSV_PATH, content, 'utf8')
}

// ─── customers.csv parser ────────────────────────────────────────────────────
function parseAllocationString(allocationStr) {
  if (!allocationStr) return []
  return allocationStr.split('|').map(part => {
    const [cls, pct, value, color] = part.split(':')
    return {
      class: cls,
      pct: parseFloat(pct),
      value: parseFloat(value),
      color: color || '#0D9488',
    }
  })
}

function loadCustomers() {
  if (!fs.existsSync(CUSTOMERS_CSV_PATH)) {
    console.warn('[CSV] customers.csv not found — returning empty list')
    return []
  }
  const content = fs.readFileSync(CUSTOMERS_CSV_PATH, 'utf8')
  const rows = parseCSV(content)
  return rows.map(r => ({
    id: parseInt(r.id),
    name: r.full_name,
    age: parseInt(r.age),
    location: r.location,
    currency: r.currency,
    goal: r.goal,
    horizon: parseInt(r.horizon),
    monthly: r.monthly,
    risk: r.risk,
    emergencyFund: r.emergency_fund,
    totalValue: parseFloat(r.total_value),
    lastRebalanced: r.last_rebalanced,
    summary: r.profile_summary,
    allocation: parseAllocationString(r.allocation),
  }))
}

// ─── asset_returns.csv parser ────────────────────────────────────────────────
function loadAssetReturns() {
  if (!fs.existsSync(ASSET_RETURNS_PATH)) {
    console.warn('[CSV] asset_returns.csv not found')
    return { assetStats: {}, historicalData: {} }
  }
  const content = fs.readFileSync(ASSET_RETURNS_PATH, 'utf8')
  const rows = parseCSV(content)

  const assetStats = {}
  const historicalData = {}

  for (const row of rows) {
    const cls    = row.asset_class
    const period = row.period

    if (!historicalData[cls]) historicalData[cls] = {}

    const dataPoints = (row.data_points || '').split('|').map(pt => {
      const [month, val] = pt.split(':')
      return { month: month?.trim(), value: parseFloat(val) || 0 }
    })
    historicalData[cls][period] = dataPoints

    if (period === '3Y') {
      assetStats[cls] = {
        return:     parseFloat(row.annualised_return_pct),
        volatility: parseFloat(row.std_dev_pct),
        sharpe:     parseFloat(row.sharpe_ratio),
        drawdown:   parseFloat(row.max_drawdown_pct),
      }
    }
  }

  return { assetStats, historicalData }
}

// ─── asset_composition.csv parser ───────────────────────────────────────────
function loadAssetComposition() {
  if (!fs.existsSync(ASSET_COMPOSITION_PATH)) {
    console.warn('[CSV] asset_composition.csv not found')
    return {}
  }
  const content = fs.readFileSync(ASSET_COMPOSITION_PATH, 'utf8')
  const rows = parseCSV(content)

  const composition = {}
  for (const row of rows) {
    const cls = row.asset_class
    if (!composition[cls]) composition[cls] = []
    composition[cls].push({
      name:         row.fund_name,
      type:         row.fund_type,
      pct:          parseFloat(row.suggested_pct),
      expenseRatio: parseFloat(row.expense_ratio),
      aumCr:        parseFloat(row.aum_cr),
      reasoning:    row.reasoning,
    })
  }
  return composition
}

// ─── Config (reads from .env or environment) ─────────────────────────────────
const PORT       = parseInt(process.env.PORT) || 3456
const REGION     = process.env.AWS_REGION || 'us-west-2'
const MODEL_ID   = process.env.BEDROCK_MODEL_ID || 'us.anthropic.claude-opus-4-6-v1'
const MAX_TOKENS = 1024
const MOCK       = process.env.MOCK === 'true'

// ─── Auth mode detection ─────────────────────────────────────────────────────
const BEARER_TOKEN = process.env.AWS_BEARER_TOKEN_BEDROCK || null
const USE_BEARER   = !MOCK && !!BEARER_TOKEN

// Bedrock REST endpoint for bearer token calls
const BEDROCK_INVOKE_URL = `https://bedrock-runtime.${REGION}.amazonaws.com/model/${encodeURIComponent(MODEL_ID)}/invoke`

// ─── MarketAux News API ──────────────────────────────────────────────────────
const MARKETAUX_TOKEN = process.env.MARKETAUX_API_TOKEN || ''

const ASSET_TICKER_MAP = {
  'Large Cap Equity':     'RELIANCE.NS,TCS.NS,HDFCBANK.NS,INFY.NS',
  'Mid & Small Cap':      'TITAN.NS,PIDILITIND.NS',
  'International Equity': 'QQQ,AAPL,MSFT',
  'US Equities':          'VOO,SPY,QQQ,AAPL,MSFT,NVDA,AMZN,GOOGL,TSLA',
  'US Large Cap':         'VOO,SPY,AAPL,MSFT',
  'US Mid/Small Cap':     'IJH,IWM',
  'International':        'VXUS,EFA',
  'Emerging Markets':     'EEM,VWO',
  'Government Bonds':     'TLT,SHY',
  'Corporate Bonds':      'LQD,HYG',
  'Bonds':                'BND,AGG,TLT',
  'Gold':                 'GLD,IAU',
  'Gold (USD)':           'GLD,IAU',
  'REITs':                'VNQ',
  'Real Estate':          'VNQ,XLRE,O',
  'Commodities':          'DBC,GLD,USO',
  'Crypto':               'BTCUSD,ETHUSD',
  'GCC Regional':         'KSA',
}

const app = express()
app.use(cors())
app.use(express.json())

// ─── Bedrock client (only created if not using bearer token) ──────────────────
const bedrock = (MOCK || USE_BEARER) ? null : new BedrockRuntimeClient({ region: REGION })

// ─── Startup banner ───────────────────────────────────────────────────────────
console.log(`\n  PortfolioIQ Bedrock server`)
console.log(`  Listening on http://localhost:${PORT}`)

if (MOCK) {
  console.log(`  ⚡ MOCK MODE — no AWS calls, instant canned responses`)
  console.log(`  To use real Bedrock: remove MOCK=true from .env\n`)
} else if (USE_BEARER) {
  console.log(`  🔑 BEARER TOKEN MODE — direct REST calls to Bedrock`)
  console.log(`  Model:  ${MODEL_ID}`)
  console.log(`  Region: ${REGION}`)
  console.log(`  Token:  ${BEARER_TOKEN.substring(0, 20)}…${BEARER_TOKEN.substring(BEARER_TOKEN.length - 8)}`)
  console.log(`  ⚠  Token expires after the time window set during generation`)
  console.log(`  To switch to SDK: remove AWS_BEARER_TOKEN_BEDROCK from .env\n`)
} else {
  console.log(`  Model:  ${MODEL_ID}`)
  console.log(`  Region: ${REGION}`)
  console.log(`  AWS credentials: SDK default chain (env vars / ~/.aws/credentials / saml2aws)\n`)
}

// ─── Start sync engine ────────────────────────────────────────────────────────

const CUSTOMER_DETAIL_PATH = process.env.CUSTOMER_DETAIL_CSV_PATH || ''
const SYNC_POLL_INTERVAL = parseInt(process.env.SYNC_POLL_INTERVAL_MS) || 30000

if (CUSTOMER_DETAIL_PATH) {
  startSyncEngine({
    customerDetailPath: CUSTOMER_DETAIL_PATH,
    customersCSVPath: CUSTOMERS_CSV_PATH,
    serverBaseUrl: `http://localhost:${PORT}`,
    pollIntervalMs: SYNC_POLL_INTERVAL,
  })
} else {
  console.log(`  ✗ Customer sync: disabled (CUSTOMER_DETAIL_CSV_PATH not set in .env)`)
  console.log(`    To enable: add CUSTOMER_DETAIL_CSV_PATH=/path/to/customerDetail.csv to .env\n`)
}

// MarketAux status
if (MARKETAUX_TOKEN) {
  console.log(`  ✓ MarketAux API: configured (token: ${MARKETAUX_TOKEN.substring(0, 8)}…)`)
} else {
  console.warn(`  ✗ MarketAux API: not configured — news features disabled`)
  console.warn(`    Add MARKETAUX_API_TOKEN=your_token to .env`)
}

// Verify CSV files on startup
;[
  ['customers.csv', CUSTOMERS_CSV_PATH],
  ['asset_returns.csv', ASSET_RETURNS_PATH],
  ['asset_composition.csv', ASSET_COMPOSITION_PATH],
].forEach(([name, p]) => {
  if (fs.existsSync(p)) console.log(`  ✓ ${name} found`)
  else console.warn(`  ✗ ${name} NOT FOUND at ${p}`)
})
console.log('')

// ─── Health check (updated with sync status) ──────────────────────────────────
app.get('/health', (_req, res) => {
  const sync = getSyncStatus()
  res.json({
    status: 'ok',
    model: MOCK ? 'mock' : MODEL_ID,
    region: REGION,
    mock: MOCK,
    authMode: MOCK ? 'mock' : USE_BEARER ? 'bearer-token' : 'aws-sdk',
    newsEnabled: !!MARKETAUX_TOKEN,
    sync: {
      enabled: !!CUSTOMER_DETAIL_PATH,
      running: sync.isRunning,
      lastSync: sync.lastSyncAt,
      totalSynced: sync.totalSynced,
      lastError: sync.lastError,
    },
  })
})

// ─── GET /api/customers ───────────────────────────────────────────────────────
app.get('/api/customers', (req, res) => {
  try {
    const customers = loadCustomers()
    const savedStates = readAllStates()

    const merged = customers.map(c => {
      const saved = savedStates[String(c.id)]
      if (saved?.currentAllocation) {
        return {
          ...c,
          allocation: saved.currentAllocation,
          previousAllocation: saved.previousAllocation || null,
          lastRebalanced: saved.lastRebalanced || c.lastRebalanced,
        }
      }
      return c
    })

    console.log(`[CSV] Loaded ${merged.length} customers`)
    res.json({ customers: merged })
  } catch (err) {
    console.error('[CSV] Error loading customers:', err.message)
    res.status(500).json({ error: 'Failed to load customers: ' + err.message })
  }
})

// ─── GET /api/asset-data ──────────────────────────────────────────────────────
app.get('/api/asset-data', (req, res) => {
  try {
    const { assetStats, historicalData } = loadAssetReturns()
    const composition = loadAssetComposition()

    const assetClassCount = Object.keys(assetStats).length
    const compClassCount  = Object.keys(composition).length
    console.log(`[CSV] Asset data: ${assetClassCount} asset classes (returns), ${compClassCount} (composition)`)

    res.json({ assetStats, historicalData, composition })
  } catch (err) {
    console.error('[CSV] Error loading asset data:', err.message)
    res.status(500).json({ error: 'Failed to load asset data: ' + err.message })
  }
})

// ─── Portfolio state — GET ────────────────────────────────────────────────────
app.get('/api/portfolio-state/:customerId', (req, res) => {
  const map   = readAllStates()
  const state = map[req.params.customerId]
  if (!state) return res.status(404).json({ error: 'No saved state for this customer' })
  console.log(`[CSV] Loaded state for customer ${req.params.customerId} (${state.customerName})`)
  return res.json(state)
})

// ─── Portfolio state — POST ───────────────────────────────────────────────────
app.post('/api/portfolio-state', (req, res) => {
  const { customerId, customerName, currentAllocation, previousAllocation, lastRebalanced } = req.body
  if (!customerId || !currentAllocation) {
    return res.status(400).json({ error: 'customerId and currentAllocation are required' })
  }
  const map = readAllStates()
  const existing = map[String(customerId)] || {}
  map[String(customerId)] = {
    customerId,
    customerName,
    currentAllocation,
    previousAllocation: previousAllocation || existing.previousAllocation || null,
    lastRebalanced,
    savedAt: new Date().toISOString(),
  }
  writeAllStates(map)
  console.log(`[CSV] Saved state for ${customerName}`)
  return res.json({ ok: true })
})

// ─── Bearer token invoke helper ───────────────────────────────────────────────
async function invokeBedrockWithBearer(bedrockBody) {
  const response = await fetch(BEDROCK_INVOKE_URL, {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      'Authorization': `Bearer ${BEARER_TOKEN}`,
    },
    body: JSON.stringify(bedrockBody),
  })

  if (!response.ok) {
    const errorText = await response.text().catch(() => 'Unknown error reading response body')
    const status = response.status

    if (status === 403 || status === 401) {
      throw { name: 'CredentialsError', message: 'Bearer token expired or invalid — generate a new one and update .env' }
    }
    if (status === 429) {
      throw { name: 'ThrottlingException', message: 'Bedrock rate limit hit — wait a moment and try again' }
    }

    let detailedError = errorText.substring(0, 300)
    try {
      const errJson = JSON.parse(errorText)
      if (errJson.message) detailedError = errJson.message
    } catch (e) { /* not a json error, use text */ }

    throw { name: 'BedrockError', message: `Bedrock API returned HTTP ${status}: ${detailedError}` }
  }

  return response.json()
}

// ─── AWS SDK invoke helper ────────────────────────────────────────────────────
async function invokeBedrockWithSDK(bedrockBody) {
  const command = new InvokeModelCommand({
    modelId: MODEL_ID,
    contentType: 'application/json',
    accept: 'application/json',
    body: JSON.stringify(bedrockBody),
  })

  const response = await bedrock.send(command)
  return JSON.parse(new TextDecoder().decode(response.body))
}

// ─── Main inference endpoint ──────────────────────────────────────────────────
app.post('/api/claude', async (req, res) => {
  const { prompt, maxTokens } = req.body

  if (!prompt) {
    return res.status(400).json({ error: 'prompt is required' })
  }

  // ── Input validation ────────────────────────────────────────────────────────
  if (typeof prompt !== 'string') {
    return res.status(400).json({ error: 'prompt must be a string' })
  }

  if (prompt.length > 15000) {
    return res.status(400).json({ error: `prompt too long (${prompt.length} chars, max 15000)` })
  }

  if (maxTokens !== undefined) {
    const mt = parseInt(maxTokens)
    if (isNaN(mt) || mt < 1 || mt > 4096) {
      return res.status(400).json({ error: 'maxTokens must be between 1 and 4096' })
    }
  }

  if (req.body.system !== undefined && typeof req.body.system !== 'string') {
    return res.status(400).json({ error: 'system must be a string' })
  }

  if (req.body.system && req.body.system.length > 5000) {
    return res.status(400).json({ error: 'system prompt too long (max 5000 chars)' })
  }

  // ── Mock mode ───────────────────────────────────────────────────────────────
  if (MOCK) {
    const isLive = (maxTokens || MAX_TOKENS) <= 200
    const delay  = isLive ? LIVE_DELAY_MS : MOCK_DELAY_MS
    const text   = isLive ? getMockLiveResponse(prompt) : getMockResponse(prompt)
    console.log(`[MOCK] ${delay}ms | ${prompt.slice(0, 60).replace(/\n/g, ' ')}…`)
    await new Promise(r => setTimeout(r, delay))
    return res.json({ text })
  }

  // ── Build request body (same for both bearer and SDK) ───────────────────────
  const { system } = req.body
  const bedrockBody = {
    anthropic_version: 'bedrock-2023-05-31',
    max_tokens: maxTokens || MAX_TOKENS,
    temperature: 0.3,
    messages: [{ role: 'user', content: prompt }],
  }
  if (system) bedrockBody.system = system

  const start = Date.now()
  const authLabel = USE_BEARER ? 'Bearer' : 'SDK'

  try {
    const responseBody = USE_BEARER
      ? await invokeBedrockWithBearer(bedrockBody)
      : await invokeBedrockWithSDK(bedrockBody)

    const text = responseBody?.content
      ?.filter(b => b.type === 'text')
      ?.map(b => b.text)
      ?.join('\n')
      ?.trim()

    if (!text) return res.status(500).json({ error: 'Empty response from Bedrock' })

    const elapsed      = ((Date.now() - start) / 1000).toFixed(2)
    const inputTokens  = responseBody?.usage?.input_tokens  || 0
    const outputTokens = responseBody?.usage?.output_tokens || 0
    console.log(`[Bedrock:${authLabel}] ${elapsed}s | in:${inputTokens} out:${outputTokens} | ${prompt.slice(0, 60).replace(/\n/g, ' ')}…`)

    return res.json({ text })

  } catch (err) {
    const isCredErr  = err.name === 'CredentialsError' || err.name === 'CredentialsProviderError' || err.message?.includes('credentials') || err.message?.includes('ExpiredToken')
    const isThrottle = err.name === 'ThrottlingException' || err.name === 'TooManyRequestsException'

    let message = err.message || 'Bedrock call failed'

    // Check for the specific fetch failed error to provide better network-related diagnostics
    if (err instanceof TypeError && err.message === 'fetch failed') {
      const cause = err.cause ? `(cause: ${err.cause?.code})` : ''
      message = `Network error: fetch failed ${cause}. This may be a DNS, firewall, proxy, or SSL issue. Please check your network connection and configuration.`
      console.error(`[Bedrock:${authLabel} FETCH FAILED] Underlying cause:`, err.cause || 'Not specified')
    } else if (isCredErr && USE_BEARER) {
      message = 'Bearer token expired or invalid — update AWS_BEARER_TOKEN_BEDROCK in .env and restart'
    } else if (isCredErr) {
      message = 'AWS credentials expired or missing — run: saml2aws login'
    } else if (isThrottle) {
      message = 'Bedrock rate limit hit — wait a moment and try again'
    }

    console.error(`[Bedrock:${authLabel} ERROR] ${err.name || 'Error'}: ${message}`)
    return res.status(500).json({ error: message })
  }
})

// ─── MarketAux: News by symbols ───────────────────────────────────────────────
app.get('/api/news', async (req, res) => {
  if (!MARKETAUX_TOKEN) {
    return res.status(503).json({ error: 'MarketAux API token not configured — add MARKETAUX_API_TOKEN to .env' })
  }
  try {
    const symbols   = req.query.symbols || 'SPY'
    const limit     = Math.min(parseInt(req.query.limit) || 5, 20)
    const sentiment = req.query.sentiment || ''

    let url = `https://api.marketaux.com/v1/news/all?symbols=${encodeURIComponent(symbols)}&filter_entities=true&language=en&limit=${limit}&api_token=${MARKETAUX_TOKEN}`

    if (sentiment === 'positive') url += '&sentiment_gte=0.1'
    else if (sentiment === 'negative') url += '&sentiment_lte=-0.1'
    else if (sentiment === 'neutral') url += '&sentiment_gte=0&sentiment_lte=0'

    const response = await fetch(url, { signal: AbortSignal.timeout(8000) })
    const data = await response.json()

    if (!response.ok) {
      console.error(`[MarketAux] Error ${response.status}:`, data)
      return res.status(response.status).json({ error: data?.error?.message || 'MarketAux API error' })
    }

    const articles = (data.data || []).map(article => ({
      uuid: article.uuid,
      title: article.title,
      description: article.description,
      url: article.url,
      source: article.source,
      publishedAt: article.published_at,
      imageUrl: article.image_url,
      sentiment: article.entities?.[0]?.sentiment_score ?? null,
      sentimentLabel: (() => {
        const s = article.entities?.[0]?.sentiment_score
        if (s == null) return 'neutral'
        return s > 0.1 ? 'positive' : s < -0.1 ? 'negative' : 'neutral'
      })(),
      relevantSymbols: (article.entities || []).map(e => ({
        symbol: e.symbol,
        name: e.name,
        sentiment: e.sentiment_score,
      })),
    }))

    console.log(`[MarketAux] ${articles.length} articles for ${symbols}`)
    res.json({ articles, meta: data.meta })
  } catch (err) {
    console.error('[MarketAux] Fetch error:', err.message)
    res.status(500).json({ error: 'Failed to fetch news: ' + err.message })
  }
})

// ─── MarketAux: Sentiment stats ───────────────────────────────────────────────
app.get('/api/news/sentiment', async (req, res) => {
  if (!MARKETAUX_TOKEN) {
    return res.status(503).json({ error: 'MarketAux API token not configured' })
  }
  try {
    const today   = new Date().toISOString().split('T')[0]
    const symbols = req.query.symbols || ''

    let url = `https://api.marketaux.com/v1/entity/stats/intraday?group_by=symbol&sort=sentiment_avg&sort_order=desc&published_on=${today}&api_token=${MARKETAUX_TOKEN}`
    if (symbols) url += `&symbols=${encodeURIComponent(symbols)}`

    const response = await fetch(url, { signal: AbortSignal.timeout(8000) })
    const data = await response.json()

    if (!response.ok) {
      return res.status(response.status).json({ error: data?.error?.message || 'MarketAux API error' })
    }

    const stats = (data.data || []).map(entity => ({
      symbol: entity.key,
      sentimentAvg: entity.sentiment_avg,
      sentimentLabel: entity.sentiment_avg > 0.1 ? 'positive' : entity.sentiment_avg < -0.1 ? 'negative' : 'neutral',
      mentions: entity.total,
    }))

    console.log(`[MarketAux] Sentiment stats for ${stats.length} entities`)
    res.json({ stats })
  } catch (err) {
    console.error('[MarketAux] Sentiment error:', err.message)
    res.status(500).json({ error: 'Failed to fetch sentiment: ' + err.message })
  }
})

// ─── MarketAux: Portfolio-wide news ───────────────────────────────────────────
app.get('/api/news/portfolio', async (req, res) => {
  if (!MARKETAUX_TOKEN) {
    return res.status(503).json({ error: 'MarketAux API token not configured' })
  }
  try {
    const assetClasses = (req.query.assets || '').split(',').map(s => s.trim()).filter(Boolean)

    const allTickers = new Set()
    for (const cls of assetClasses) {
      const tickers = ASSET_TICKER_MAP[cls]
      if (tickers) tickers.split(',').forEach(t => allTickers.add(t))
    }

    if (allTickers.size === 0) {
      return res.json({ articles: [] })
    }

    const tickerStr = [...allTickers].slice(0, 10).join(',')
    const url = `https://api.marketaux.com/v1/news/all?symbols=${encodeURIComponent(tickerStr)}&filter_entities=true&language=en&limit=10&api_token=${MARKETAUX_TOKEN}`

    const response = await fetch(url, { signal: AbortSignal.timeout(8000) })
    const data = await response.json()

    if (!response.ok) {
      return res.status(response.status).json({ error: data?.error?.message || 'API error' })
    }

    const articles = (data.data || []).map(article => ({
      uuid: article.uuid,
      title: article.title,
      description: article.description,
      url: article.url,
      source: article.source,
      publishedAt: article.published_at,
      imageUrl: article.image_url,
      sentiment: article.entities?.[0]?.sentiment_score ?? null,
      sentimentLabel: (() => {
        const s = article.entities?.[0]?.sentiment_score
        if (s == null) return 'neutral'
        return s > 0.1 ? 'positive' : s < -0.1 ? 'negative' : 'neutral'
      })(),
      relevantSymbols: (article.entities || []).map(e => ({
        symbol: e.symbol,
        name: e.name,
        sentiment: e.sentiment_score,
      })),
    }))

    console.log(`[MarketAux] Portfolio news: ${articles.length} articles for [${tickerStr}]`)
    res.json({ articles })
  } catch (err) {
    console.error('[MarketAux] Portfolio news error:', err.message)
    res.status(500).json({ error: err.message })
  }
})

// ─── Yahoo Finance proxy (fixes CORS for client-side price fetching) ──────────
app.get('/api/quote/:ticker', async (req, res) => {
  const ticker = req.params.ticker
  if (!ticker || ticker.length > 30) {
    return res.status(400).json({ error: 'Invalid ticker' })
  }

  try {
    const url = `https://query1.finance.yahoo.com/v8/finance/chart/${encodeURIComponent(ticker)}?interval=1d&range=2d`
    const response = await fetch(url, {
      signal: AbortSignal.timeout(6000),
      headers: { 'User-Agent': 'PortfolioIQ/1.0' },
    })

    if (!response.ok) {
      return res.status(response.status).json({ error: `Yahoo returned ${response.status}` })
    }

    const data = await response.json()
    const meta = data?.chart?.result?.[0]?.meta

    if (!meta?.regularMarketPrice) {
      return res.status(404).json({ error: 'No price data found' })
    }

    const prev = meta.chartPreviousClose || meta.regularMarketPreviousClose
    const curr = meta.regularMarketPrice
    const change1d = prev ? (((curr - prev) / prev) * 100).toFixed(2) : null

    res.json({
      price: curr,
      change1d,
      currency: meta.currency,
      exchange: meta.exchangeName,
      marketState: meta.marketState,
    })
  } catch (err) {
    if (err.name === 'TimeoutError') {
      return res.status(504).json({ error: 'Yahoo Finance timeout' })
    }
    res.status(500).json({ error: err.message })
  }
})

// ─── CoinGecko proxy (fixes CORS for crypto prices) ──────────────────────────
app.get('/api/crypto-price/:id', async (req, res) => {
  const id = req.params.id?.toLowerCase()
  const validIds = ['bitcoin', 'ethereum', 'solana', 'ripple', 'polkadot', 'matic-network']

  if (!validIds.includes(id)) {
    return res.status(400).json({ error: `Invalid crypto id. Valid: ${validIds.join(', ')}` })
  }

  try {
    const url = `https://api.coingecko.com/api/v3/simple/price?ids=${id}&vs_currencies=usd&include_24hr_change=true`
    const response = await fetch(url, { signal: AbortSignal.timeout(5000) })
    const data = await response.json()
    const entry = data[id]

    if (!entry) {
      return res.status(404).json({ error: 'No price data' })
    }

    res.json({
      price: entry.usd,
      change1d: entry.usd_24h_change?.toFixed(2),
      currency: 'USD',
    })
  } catch (err) {
    res.status(500).json({ error: err.message })
  }
})

// ─── Sync API endpoints ───────────────────────────────────────────────────────

// GET /api/sync/status — returns current sync engine status
app.get('/api/sync/status', (_req, res) => {
  res.json(getSyncStatus())
})

// POST /api/sync/trigger — forces an immediate sync cycle
app.post('/api/sync/trigger', async (_req, res) => {
  try {
    const status = await triggerSync()
    res.json(status)
  } catch (err) {
    res.status(500).json({ error: err.message })
  }
})

// GET /api/customers/hash — lightweight endpoint for frontend polling
// Returns a hash of customer count + names so frontend can detect changes
// without fetching full customer data
app.get('/api/customers/hash', (_req, res) => {
  try {
    const customers = loadCustomers()
    const savedStates = readAllStates()

    const merged = customers.map(c => {
      const saved = savedStates[String(c.id)]
      if (saved?.currentAllocation) {
        return { ...c, allocation: saved.currentAllocation }
      }
      return c
    })

    // Simple hash: count + sorted names
    const hash = merged.length + ':' + merged.map(c => c.name).sort().join(',')
    // Use a quick numeric hash
    let h = 0
    for (let i = 0; i < hash.length; i++) {
      h = ((h << 5) - h) + hash.charCodeAt(i)
      h |= 0
    }

    res.json({
      count: merged.length,
      hash: Math.abs(h).toString(36),
      lastSync: getSyncStatus().lastSyncAt,
    })
  } catch (err) {
    res.status(500).json({ error: err.message })
  }
})

// ─── Graceful shutdown ────────────────────────────────────────────────────────

function gracefulShutdown(signal) {
  console.log(`\n[Server] ${signal} received — shutting down gracefully...`)
  stopSyncEngine()
  process.exit(0)
}

process.on('SIGINT', () => gracefulShutdown('SIGINT'))
process.on('SIGTERM', () => gracefulShutdown('SIGTERM'))

app.listen(PORT)
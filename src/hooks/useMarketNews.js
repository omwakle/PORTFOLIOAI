import { useState, useEffect, useRef } from 'react'

const ASSET_TICKER_MAP = {
  'Large Cap Equity':     'RELIANCE.NS,TCS.NS,HDFCBANK.NS',
  'Mid & Small Cap':      'TITAN.NS',
  'International Equity': 'QQQ,AAPL,MSFT',
  'US Equities':          'VOO,AAPL,MSFT,NVDA',
  'US Large Cap':         'VOO,SPY',
  'US Mid/Small Cap':     'IJH,IWM',
  'International':        'VXUS,EFA',
  'Emerging Markets':     'EEM,VWO',
  'Government Bonds':     'TLT',
  'Corporate Bonds':      'LQD',
  'Bonds':                'BND,AGG',
  'Gold':                 'GLD',
  'Gold (USD)':           'GLD',
  'REITs':                'VNQ',
  'Real Estate':          'VNQ',
  'Commodities':          'DBC,GLD',
  'Crypto':               'BTCUSD,ETHUSD',
  'GCC Regional':         'KSA',
}

export function getTickersForAsset(assetClass) {
  return ASSET_TICKER_MAP[assetClass] || ''
}

export function getTickersForPortfolio(allocation) {
  const tickers = new Set()
  for (const a of allocation) {
    const t = ASSET_TICKER_MAP[a.class]
    if (t) t.split(',').forEach(s => tickers.add(s))
  }
  return [...tickers].slice(0, 10).join(',')
}

// Hook: fetch news for given symbols
export function useMarketNews(symbols, limit = 5) {
  const [articles, setArticles] = useState([])
  const [loading, setLoading]   = useState(false)
  const [error, setError]       = useState(null)
  const abortRef = useRef(null)

  useEffect(() => {
    if (!symbols) return

    abortRef.current?.abort()
    const controller = new AbortController()
    abortRef.current = controller

    setLoading(true)
    setError(null)

    fetch(`/api/news?symbols=${encodeURIComponent(symbols)}&limit=${limit}`, {
      signal: controller.signal,
    })
      .then(r => r.json())
      .then(data => {
        if (data.error) throw new Error(data.error)
        setArticles(data.articles || [])
      })
      .catch(err => {
        if (err.name !== 'AbortError') {
          setError(err.message)
          setArticles([])
        }
      })
      .finally(() => setLoading(false))

    return () => controller.abort()
  }, [symbols, limit])

  return { articles, loading, error }
}

// Hook: fetch portfolio-wide news
export function usePortfolioNews(allocation) {
  const assets = allocation?.map(a => a.class).join(',') || ''
  const [articles, setArticles] = useState([])
  const [loading, setLoading]   = useState(false)
  const abortRef = useRef(null)

  useEffect(() => {
    if (!assets) return

    abortRef.current?.abort()
    const controller = new AbortController()
    abortRef.current = controller

    setLoading(true)

    fetch(`/api/news/portfolio?assets=${encodeURIComponent(assets)}`, {
      signal: controller.signal,
    })
      .then(r => r.json())
      .then(data => setArticles(data.articles || []))
      .catch(err => {
        if (err.name !== 'AbortError') setArticles([])
      })
      .finally(() => setLoading(false))

    return () => controller.abort()
  }, [assets])

  return { articles, loading }
}
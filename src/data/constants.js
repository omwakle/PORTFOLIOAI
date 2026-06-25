// ─── Shared constants ────────────────────────────────────────────────────────

export const PROMPT_CHIPS_DASHBOARD  = [
    "Explain My Portfolio",
    "What Should I Change?",
    "Am I On Track?",
    "Tax Tips",
  ];
  
  export const PROMPT_CHIPS_REBALANCER = [
    "Why This Allocation?",
    "Make It Safer",
    "Maximise Growth",
    "Show Alternatives",
  ];
  
  export const RISK_COLORS = {
    Conservative: "#22C55E",
    Moderate: "#F59E0B",
    Aggressive: "#EF4444",
  };
  
  export const EF_COLORS = {
    none: "#EF4444",
    partial: "#F59E0B",
    full: "#22C55E",
  };
  
  export const EF_LABELS = {
    none: "No Emergency Fund",
    partial: "3 Months Saved",
    full: "6+ Months Saved",
  };
  
  export const GOAL_ICONS = {
    "Wealth Building": "📈",
    "Retirement": "🌅",
    "Education Fund": "🎓",
    "Capital Preservation": "🛡️",
    "Early Retirement": "🏖️",
    "Income Generation": "💰",
  };
  
  export const CHIP_ICONS = {
    "Explain My Portfolio": "📊",
    "What Should I Change?": "🔄",
    "Am I On Track?": "🎯",
    "Tax Tips": "💡",
  };
  
  export const FALLBACK_STATS = {
    return: 10.2,
    volatility: 14.8,
    sharpe: 0.69,
    drawdown: -28.4,
  };
  
  export const FALLBACK_HISTORY = {
    "1Y": [
      { month: "Mar", value: 8 }, { month: "Jun", value: 10 },
      { month: "Sep", value: 12 }, { month: "Dec", value: 11 },
      { month: "Mar", value: 10 },
    ],
    "3Y": [
      { month: "Q1 '22", value: 4 }, { month: "Q2 '22", value: 3 },
      { month: "Q3 '22", value: -2 }, { month: "Q4 '22", value: 5 },
      { month: "Q1 '23", value: 8 }, { month: "Q2 '23", value: 10 },
    ],
    "5Y": [
      { month: "2020", value: 10 }, { month: "2021", value: 18 },
      { month: "2022", value: -3 }, { month: "2023", value: 14 },
      { month: "2024", value: 16 },
    ],
    "10Y": [
      { month: "2015", value: 4 }, { month: "2016", value: 7 },
      { month: "2017", value: 14 }, { month: "2018", value: -5 },
      { month: "2019", value: 12 }, { month: "2020", value: 10 },
      { month: "2021", value: 18 }, { month: "2022", value: -3 },
      { month: "2023", value: 14 }, { month: "2024", value: 16 },
    ],
  };
  
  export const HC_TYPE_COLORS = {
    "ETF": "#0EA5E9",
    "Index MF": "#0D9488",
    "Active MF": "#8B5CF6",
    "Gilt MF": "#10B981",
    "FOF MF": "#F59E0B",
    "Flexi Cap MF": "#8B5CF6",
    "Listed REIT": "#EC4899",
    "Stock": "#EF4444",
    "Crypto": "#F97316",
    "Index Crypto": "#F97316",
    "Sovereign Bond": "#10B981",
    "AAA Corp MF": "#06B6D4",
    "Banking PSU MF": "#06B6D4",
    "Medium Duration": "#F59E0B",
    "ETN": "#F59E0B",
    "Factor ETF": "#0EA5E9",
    "Sector ETF": "#0EA5E9",
    "ELSS MF": "#8B5CF6",
  };
  
  export const hcTypeColor = (type) => HC_TYPE_COLORS[type] || "#64748B";
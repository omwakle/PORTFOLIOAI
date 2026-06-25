// ─── Portfolio impact & instrument scoring ───────────────────────────────────

export const computeImpact = (customer, alloc) => {
    const equityNow = alloc
      .filter((a) => /equity|cap|markets|equities/i.test(a.class))
      .reduce((s, a) => s + a.proposed, 0);
    const bondNow = alloc
      .filter((a) => /bond/i.test(a.class))
      .reduce((s, a) => s + a.proposed, 0);
    const equityOld = customer.allocation
      .filter((a) => /equity|cap|markets|equities/i.test(a.class))
      .reduce((s, a) => s + a.pct, 0);
    const bondOld = customer.allocation
      .filter((a) => /bond/i.test(a.class))
      .reduce((s, a) => s + a.pct, 0);
  
    const riskScore = equityNow * 0.7 + (100 - bondNow) * 0.3;
    const riskOld = equityOld * 0.7 + (100 - bondOld) * 0.3;
    const riskDelta = riskScore - riskOld;
  
    const expectedReturn = 4.5 + equityNow * 0.095 + bondNow * 0.02;
    const oldReturn = 4.5 + equityOld * 0.095 + bondOld * 0.02;
    const returnDelta = expectedReturn - oldReturn;
  
    const activeClasses = alloc.filter((a) => a.proposed > 1).length;
    const divScore = Math.min(
      10,
      activeClasses * 1.4 + (bondNow > 10 ? 1 : 0) + (equityNow < 80 ? 1 : 0)
    );
    const oldActive = customer.allocation.filter((a) => a.pct > 1).length;
    const oldDiv = Math.min(10, oldActive * 1.4);
  
    return {
      risk: {
        delta: riskDelta,
        label: riskDelta > 2 ? "Riskier" : riskDelta < -2 ? "Safer" : "Unchanged",
      },
      return: { val: expectedReturn.toFixed(1), delta: returnDelta },
      div: { val: divScore.toFixed(1), delta: divScore - oldDiv },
    };
  };
  
  export function scoreInstruments(instruments, customer) {
    if (!instruments || instruments.length === 0) return [];
  
    return instruments
      .map((inst) => {
        let score = 50;
  
        if (inst.riskFit?.includes(customer.risk)) score += 25;
        else score -= 10;
  
        if (inst.goalFit?.includes(customer.goal)) score += 20;
  
        const erBonus = Math.max(0, 15 - inst.expenseRatio * 12);
        score += erBonus;
  
        if (customer.risk === "Conservative") {
          if (
            inst.type.includes("Index") ||
            inst.type === "ETF" ||
            inst.tags?.includes("passive")
          )
            score += 10;
          if (inst.type === "Stock" || inst.type === "Crypto") score -= 15;
        }
  
        if (customer.risk === "Aggressive") {
          if (
            inst.tags?.includes("high-risk") ||
            inst.tags?.includes("growth") ||
            inst.tags?.includes("alpha")
          )
            score += 8;
        }
  
        if (inst.tags?.includes("core")) score += 5;
        if (inst.tags?.includes("lowest-cost")) score += 5;
        if (
          inst.tags?.includes("tax-efficient") ||
          inst.tags?.includes("tax-saver")
        ) {
          if (customer.location === "India") score += 8;
        }
  
        if (inst.currency === customer.currency) score += 5;
        else if (customer.currency === "AED" && inst.currency === "USD")
          score += 3;
  
        if (customer.horizon <= 5 && inst.tags?.includes("high-risk"))
          score -= 10;
        if (customer.horizon >= 15 && inst.tags?.includes("growth")) score += 5;
  
        if (
          (customer.goal === "Income Generation" ||
            customer.goal === "Retirement") &&
          (inst.tags?.includes("dividend") || inst.tags?.includes("income"))
        )
          score += 10;
  
        return { ...inst, score: Math.max(0, Math.min(100, Math.round(score))) };
      })
      .sort((a, b) => b.score - a.score);
  }
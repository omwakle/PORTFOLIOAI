// ─── Formatting utilities ────────────────────────────────────────────────────

export const formatValue = (val, currency) => {
    if (currency === "INR")
      return `₹${val >= 100000 ? (val / 100000).toFixed(1) + "L" : val.toLocaleString("en-IN")}`;
    if (currency === "USD") return `$${val.toLocaleString()}`;
    if (currency === "AED") return `AED ${val.toLocaleString()}`;
    if (currency === "EUR") return `€${val.toLocaleString()}`;
    return val;
  };
  
  export const formatDate = (dateStr) => {
    if (!dateStr) return "Never";
    return new Date(dateStr).toLocaleDateString("en-US", {
      day: "numeric",
      month: "short",
      year: "numeric",
    });
  };
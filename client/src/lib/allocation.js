export const getAllocation = (funds = []) => {
   const amounts = new Map();
   for (const fund of funds) {
      const category = String(fund.category || "Uncategorised").trim() || "Uncategorised";
      const value = Number(fund.currentAmount);
      amounts.set(category, (amounts.get(category) || 0) + (Number.isFinite(value) ? Math.max(0, value) : 0));
   }
   const total = [...amounts.values()].reduce((sum, value) => sum + value, 0);
   return [...amounts].sort((a, b) => b[1] - a[1]).map(([name, value]) => ({
      name, value, share: total > 0 ? value / total * 100 : 0,
   }));
};

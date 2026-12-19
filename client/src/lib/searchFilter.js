export const searchFilter = (funds = [], query = "") => {
   const words = query.trim().toLowerCase().split(/\s+/).filter(Boolean);
   if (!words.length) return funds;

   return funds.filter((fund) => {
      const haystack = Object.prototype.hasOwnProperty.call(fund, "label")
         ? String(fund.label || "").toLowerCase()
         : `${fund.schemeName || ""} ${fund.folioNumber || ""}`.toLowerCase();

      return words.every((word) => haystack.includes(word));
   });
};

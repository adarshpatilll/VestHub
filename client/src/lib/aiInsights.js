import { getPeriodReturn } from "./periodReturns";

const AI_TIMEOUT_MS = 35000;
const CLIENT_CACHE_TTL_MS = 15 * 60 * 1000; // 15 minutes

const insightCache = new Map();

/**
 * Resolves the MyNAV `/api/ai` endpoint from `VITE_AI_API` or auto-derives it
 * from `VITE_NAV_DATA_API` (same pattern as `/api/history`).
 */
export const getAiEndpoint = () => {
   const explicit = import.meta.env.VITE_AI_API;
   if (explicit && String(explicit).trim()) {
      return String(explicit).trim();
   }

   const listApi = import.meta.env.VITE_NAV_DATA_API;
   if (!listApi) return null;

   try {
      const url = new URL(String(listApi).trim());
      if (/\/getList\/?$/i.test(url.pathname)) {
         url.pathname = url.pathname.replace(/\/getList\/?$/i, "/ai");
      } else {
         url.pathname = "/api/ai";
      }
      url.search = "";
      return url.toString();
   } catch {
      return null;
   }
};

const roundOrNull = (val, decimals = 2) => {
   const num = Number(val);
   return Number.isFinite(num) ? Number(num.toFixed(decimals)) : null;
};

const callAiEndpoint = async (payload, cacheKey, { force = false } = {}) => {
   if (!force) {
      const cached = insightCache.get(cacheKey);
      if (cached && cached.expiresAt > Date.now()) {
         return { ...cached.value, fromClientCache: true };
      }
   }

   const endpoint = getAiEndpoint();
   if (!endpoint) {
      throw new Error("AI endpoint is not configured.");
   }

   const controller = new AbortController();
   const timer = setTimeout(() => controller.abort(), AI_TIMEOUT_MS);

   try {
      const response = await fetch(endpoint, {
         method: "POST",
         headers: { "Content-Type": "application/json" },
         body: JSON.stringify(payload),
         signal: controller.signal,
      });

      const json = await response.json().catch(() => ({}));
      if (!response.ok || !json?.data) {
         throw new Error(
            json?.error ||
            "AI insights are temporarily unavailable — please try again in a moment.",
         );
      }

      const value = { data: json.data, meta: json.meta || {} };
      insightCache.set(cacheKey, {
         value,
         expiresAt: Date.now() + CLIENT_CACHE_TTL_MS,
      });
      return { ...value, fromClientCache: false };
   } catch (err) {
      if (err?.name === "AbortError") {
         throw new Error(
            "AI request timed out — please try again in a moment.",
         );
      }
      throw err;
   } finally {
      clearTimeout(timer);
   }
};

/**
 * Sends strictly anonymized fund metrics (never folioNumber, user name, email, or UID)
 * to MyNAV `/api/ai` for Level 1 Portfolio Health Check.
 */
export const fetchPortfolioHealthInsight = async (
   funds = [],
   totals = {},
   options = {},
) => {
   const sanitizedFunds = funds.slice(0, 50).map((fund) => {
      const invested = Number(fund?.investedAmount) || 0;
      const currentValue =
         (Number(fund?.units) || 0) * (Number(fund?.nav) || 0);
      const gainLossPct =
         invested > 0 ? ((currentValue - invested) / invested) * 100 : null;

      return {
         schemeName: String(fund?.schemeName || "").trim(),
         category: String(fund?.category || "Uncategorized").trim(),
         invested: roundOrNull(invested, 2),
         currentValue: roundOrNull(currentValue, 2),
         gainLossPct: roundOrNull(gainLossPct, 2),
         return1d: roundOrNull(getPeriodReturn(fund, "1D")?.percent, 2),
         return1w: roundOrNull(getPeriodReturn(fund, "1W")?.percent, 2),
         return1m: roundOrNull(getPeriodReturn(fund, "1M")?.percent, 2),
      };
   });

   const totalInvested = Number(totals?.invested) || 0;
   const totalCurrent = Number(totals?.current) || 0;
   const totalGainPct =
      totalInvested > 0
         ? ((totalCurrent - totalInvested) / totalInvested) * 100
         : null;

   const language = options?.language === "hinglish" ? "hinglish" : "en";
   const payload = {
      mode: "portfolio_health",
      language,
      summary: {
         totalInvested: roundOrNull(totalInvested, 2),
         totalCurrent: roundOrNull(totalCurrent, 2),
         totalGainPct: roundOrNull(totalGainPct, 2),
      },
      funds: sanitizedFunds,
   };

   const cacheKey = `portfolio:${language}:${sanitizedFunds.length}:${roundOrNull(totalCurrent, 0)}:${sanitizedFunds.map((f) => f.schemeName.slice(0, 12)).join("|")}`;
   return callAiEndpoint(payload, cacheKey, options);
};

/**
 * Sends strictly anonymized chart stats & sampled NAV points for a single fund
 * to MyNAV `/api/ai` for Level 1 Chart Trend Explanation.
 */
export const fetchFundTrendInsight = async (
   {
      schemeName,
      category,
      timeframe,
      latestNav,
      periodReturnPct,
      lowNav,
      highNav,
      points = [],
   },
   options = {},
) => {
   const language = options?.language === "hinglish" ? "hinglish" : "en";
   const payload = {
      mode: "fund_trend",
      language,
      schemeName: String(schemeName || "").trim(),
      category: String(category || "Mutual Fund").trim(),
      timeframe: String(timeframe || "1M").trim(),
      latestNav: roundOrNull(latestNav, 4),
      periodReturnPct: roundOrNull(periodReturnPct, 2),
      lowNav: roundOrNull(lowNav, 4),
      highNav: roundOrNull(highNav, 4),
      points: points.map((p) => ({
         date: p.time || p.date,
         nav: roundOrNull(p.close ?? p.nav ?? p.value, 4),
      })),
   };

   const cacheKey = `trend:${language}:${payload.schemeName}:${payload.timeframe}:${payload.latestNav}:${points.length}`;
   return callAiEndpoint(payload, cacheKey, options);
};

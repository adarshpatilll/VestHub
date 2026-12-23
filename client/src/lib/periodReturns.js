import { toast } from "sonner";

/**
 * Configuration constants for historical NAV fetching.
 *
 * - HISTORY_DAYS: Kitne din peeche tak ka historical NAV data fetch karna hai.
 *   40 days rakha hai taaki 1M (28–31 days) + weekends/holidays ke baad bhi
 *   reference NAV mil sake. (Max 90 days allowed by MyNAV /api/history; badhane
 *   par AMFI report download slow hoga, kam karne par 1M return null ho sakta hai.)
 * - MAX_CODES_PER_REQUEST: Ek API call me max kitne AMFI scheme codes bhejne hain.
 *   MyNAV /api/history max 50 allow karta hai; isse zyada rakhne par 400 error aayega.
 * - HISTORY_TIMEOUT_MS: Har fetch attempt ka client-side abort timeout (ms).
 *   Cold AMFI fetch ~19s le sakta hai, isliye 35000ms (35s) rakha hai.
 * - HISTORY_MAX_RETRIES: AbortError ya 5xx error pe kitni baar auto-retry karna hai.
 *   1 means total 2 attempts (1 initial + 1 retry).
 */
const HISTORY_DAYS = 40;
const MAX_CODES_PER_REQUEST = 50;
const HISTORY_TIMEOUT_MS = 35000;
const HISTORY_MAX_RETRIES = 1;

/**
 * Normalizes any supported date input (Date, Firestore Timestamp, ISO string,
 * or AMFI string like "18-Dec-2026") into a UTC midnight Date object.
 *
 * Example:
 * - "18-Dec-2026" -> Date(2026-12-18T00:00:00.000Z)
 * - "2026-12-18"  -> Date(2026-12-18T00:00:00.000Z)
 * UTC midnight use karne se IST/timezone shift ki wajah se date 1 din aage-peeche nahi hoti.
 */
const parseNavDate = (value) => {
   if (value instanceof Date) {
      return Number.isNaN(value.getTime())
         ? null
         : new Date(
              Date.UTC(value.getFullYear(), value.getMonth(), value.getDate()),
           );
   }

   // Support Firestore Timestamp objects ({ toDate() })
   if (value && typeof value.toDate === "function") {
      return parseNavDate(value.toDate());
   }

   if (typeof value !== "string") return null;

   const isoMatch = /^(\d{4})-(\d{2})-(\d{2})/.exec(value);
   if (isoMatch) {
      return new Date(
         Date.UTC(
            Number(isoMatch[1]),
            Number(isoMatch[2]) - 1,
            Number(isoMatch[3]),
         ),
      );
   }

   const amfiMatch = /^(\d{1,2})[-\s]([A-Za-z]{3})[-\s](\d{4})$/.exec(
      value.trim(),
   );
   if (amfiMatch) {
      const months = [
         "Jan",
         "Feb",
         "Mar",
         "Apr",
         "May",
         "Jun",
         "Jul",
         "Aug",
         "Sep",
         "Oct",
         "Nov",
         "Dec",
      ];
      const month = months.findIndex(
         (name) => name.toLowerCase() === amfiMatch[2].toLowerCase(),
      );
      if (month < 0) return null;
      return new Date(
         Date.UTC(Number(amfiMatch[3]), month, Number(amfiMatch[1])),
      );
   }

   const parsed = new Date(value);
   return Number.isNaN(parsed.getTime())
      ? null
      : new Date(
           Date.UTC(parsed.getFullYear(), parsed.getMonth(), parsed.getDate()),
        );
};

// Converts a UTC Date into "YYYY-MM-DD" string for safe lexicographical comparison.
const toIsoDate = (date) => date.toISOString().slice(0, 10);

/**
 * Resolves the MyNAV /api/history endpoint URL.
 * Priority:
 * 1. Explicit VITE_NAV_HISTORY_API env var (if set).
 * 2. Derived from VITE_NAV_DATA_API (replacing /getList with /history).
 * Agar dono env vars missing hon toh null return hota hai aur period returns skip ho jate hain.
 */
const getHistoryEndpoint = () => {
   const explicitHistoryUrl = import.meta.env.VITE_NAV_HISTORY_API;
   if (explicitHistoryUrl) return new URL(explicitHistoryUrl);

   const latestNavUrl = import.meta.env.VITE_NAV_DATA_API;
   if (!latestNavUrl) return null;

   const url = new URL(latestNavUrl);
   const path = url.pathname.replace(/\/+$/, "");

   if (/\/api\/getList$/i.test(path) || /\/getList$/i.test(path)) {
      url.pathname = path.replace(/getList$/i, "history");
   } else if (/\/api$/i.test(path)) {
      url.pathname = `${path}/history`;
   } else {
      url.pathname = `${path}/api/history`;
   }

   url.search = "";
   return url;
};

// Splits an array into fixed-size batches (e.g. 75 codes -> [50, 25]).
const chunk = (values, size) => {
   const chunks = [];
   for (let index = 0; index < values.length; index += size) {
      chunks.push(values.slice(index, index + size));
   }
   return chunks;
};

// Only timeout (AbortError) or server errors (5xx) are retried; 4xx client errors fail immediately.
const isRetryableError = (error) =>
   error?.name === "AbortError" ||
   (typeof error?.status === "number" && error.status >= 500);

/**
 * Fetches one batch of scheme codes from MyNAV /api/history with timeout + retry.
 * Agar pehla attempt 35s pe abort ho ya 502/504 de, toh 1 retry karta hai (tab tak
 * Lambda/CDN warm ho chuka hota hai).
 */
const fetchHistoryBatch = async (url) => {
   let lastError;
   for (let attempt = 0; attempt <= HISTORY_MAX_RETRIES; attempt++) {
      const controller = new AbortController();
      const timer = setTimeout(() => controller.abort(), HISTORY_TIMEOUT_MS);
      try {
         const response = await fetch(url, { signal: controller.signal });
         if (!response.ok) {
            const error = new Error(`History API returned ${response.status}`);
            error.status = response.status;
            throw error;
         }

         const result = await response.json();
         if (!result?.data || typeof result.data !== "object") {
            throw new Error("History API returned an invalid response");
         }
         return result.data;
      } catch (error) {
         lastError = error;
         if (attempt < HISTORY_MAX_RETRIES && isRetryableError(error)) {
            continue;
         }
         throw error;
      } finally {
         clearTimeout(timer);
      }
   }
   throw lastError;
};

/**
 * Fetches last HISTORY_DAYS of NAVs for all funds and attaches `periodNavHistory`
 * in-memory (without persisting to Firestore).
 *
 * - `codes` ko `.sort()` kiya jata hai taaki same portfolio hamesha same URL banaye
 *   aur Vercel Edge CDN cache hit ho sake.
 * - Agar koi batch fail ho jaye, toh existing `fund.periodNavHistory` fallback preserve hota hai.
 */
export const attachPeriodNavHistory = async (funds = []) => {
   const preserveHistory = (list) =>
      list.map((fund) => ({
         ...fund,
         periodNavHistory: Array.isArray(fund.periodNavHistory)
            ? fund.periodNavHistory
            : [],
      }));

   const codes = [
      ...new Set(
         funds
            .map((fund) => String(fund.amfiCode ?? "").trim())
            .filter((code) => /^\d+$/.test(code)),
      ),
   ].sort();

   if (codes.length === 0) return preserveHistory(funds);

   try {
      const endpoint = getHistoryEndpoint();
      if (!endpoint) return preserveHistory(funds);

      const today = new Date();
      const toDate = new Date(
         Date.UTC(
            today.getUTCFullYear(),
            today.getUTCMonth(),
            today.getUTCDate(),
         ),
      );
      const fromDate = new Date(toDate);
      fromDate.setUTCDate(fromDate.getUTCDate() - HISTORY_DAYS);

      const settled = await Promise.allSettled(
         chunk(codes, MAX_CODES_PER_REQUEST).map(async (codeBatch) => {
            const url = new URL(endpoint);
            url.searchParams.set("codes", codeBatch.join(","));
            url.searchParams.set("from", toIsoDate(fromDate));
            url.searchParams.set("to", toIsoDate(toDate));
            return fetchHistoryBatch(url);
         }),
      );

      const historyByCode = {};
      let hasBatchFailure = false;
      for (const outcome of settled) {
         if (outcome.status === "fulfilled") {
            Object.assign(historyByCode, outcome.value);
         } else {
            hasBatchFailure = true;
            console.warn(
               "Partial failure loading historical NAVs:",
               outcome.reason,
            );
         }
      }

      if (hasBatchFailure) {
         toast.warning(
            "Period returns are temporarily unavailable — don't worry, everything will be back to normal in sometime.",
            { id: "period-history-unavailable" },
         );
      }

      return funds.map((fund) => {
         const fetched = historyByCode[String(fund.amfiCode)];
         const fallback = Array.isArray(fund.periodNavHistory)
            ? fund.periodNavHistory
            : [];
         return {
            ...fund,
            periodNavHistory:
               Array.isArray(fetched) && fetched.length > 0
                  ? fetched
                  : fallback,
         };
      });
   } catch (error) {
      console.warn("Could not load historical NAVs for period returns:", error);
      toast.warning(
         "Period returns are temporarily unavailable — don't worry, everything will be back to normal in sometime.",
         { id: "period-history-unavailable" },
      );
      return preserveHistory(funds);
   }
};

// In-memory cache for lazy-loaded extended chart histories (3M / 1Y) per scheme code.
const extendedHistoryCache = new Map();

/**
 * Lazily fetches extended NAV history (e.g. 105 days for 3M, 380 days for 1Y)
 * for a single scheme code when opened in NavTerminalModal.
 * Results are cached in memory for the session so switching timeframes is instant.
 */
export const fetchExtendedNavHistory = async (amfiCode, days = 380) => {
   const code = String(amfiCode ?? "").trim();
   if (!/^\d+$/.test(code)) return [];

   const cacheKey = `${code}:${days}`;
   if (extendedHistoryCache.has(cacheKey)) {
      return extendedHistoryCache.get(cacheKey);
   }

   // If a longer range (e.g. 1Y = 380d) is already cached for this code, reuse it.
   for (const [key, value] of extendedHistoryCache.entries()) {
      if (key.startsWith(`${code}:`) && Number(key.split(":")[1]) >= days) {
         return value;
      }
   }

   const endpoint = getHistoryEndpoint();
   if (!endpoint) return [];

   const today = new Date();
   const toDate = new Date(
      Date.UTC(
         today.getUTCFullYear(),
         today.getUTCMonth(),
         today.getUTCDate(),
      ),
   );
   const fromDate = new Date(toDate);
   fromDate.setUTCDate(fromDate.getUTCDate() - days);

   const url = new URL(endpoint);
   url.searchParams.set("codes", code);
   url.searchParams.set("from", toIsoDate(fromDate));
   url.searchParams.set("to", toIsoDate(toDate));

   const data = await fetchHistoryBatch(url);
   const history = Array.isArray(data?.[code]) ? data[code] : [];
   if (history.length > 0) {
      extendedHistoryCache.set(cacheKey, history);
   }
   return history;
};

/**
 * Computes the ideal target comparison date for "1D", "1W", or "1M".
 *
 * Complex logic example ("1M" month-end clamping):
 * Agar currentDate = "2026-03-31" hai aur 1 month peeche jayein, toh Feb me 31 din
 * nahi hote. `Math.min(31, lastDayOfTargetMonth)` use karke target "2026-02-28"
 * (leap year me "2026-02-29") pe clamp hota hai, warna JS Date overflow hoke March 3 ban jata.
 */
const getTargetDate = (currentDate, period) => {
   const target = new Date(currentDate);

   if (period === "1D") {
      target.setUTCDate(target.getUTCDate() - 1);
   } else if (period === "1W") {
      target.setUTCDate(target.getUTCDate() - 7);
   } else if (period === "1M" || period === "3M" || period === "1Y") {
      const monthsBack = period === "1M" ? 1 : period === "3M" ? 3 : 12;
      const targetMonth = target.getUTCMonth() - monthsBack;
      const targetYear = target.getUTCFullYear() + Math.floor(targetMonth / 12);
      const normalizedMonth = ((targetMonth % 12) + 12) % 12;
      const lastDayOfTargetMonth = new Date(
         Date.UTC(targetYear, normalizedMonth + 1, 0),
      ).getUTCDate();

      target.setTime(
         Date.UTC(
            targetYear,
            normalizedMonth,
            Math.min(target.getUTCDate(), lastDayOfTargetMonth),
         ),
      );
   }

   return target;
};

/**
 * Calculates period return ({ percent, amount, referenceDate, referenceNav }) for a fund.
 *
 * Holiday / Weekend Handling Example:
 * Maan lo latest `navDate` Monday "2026-12-21" hai aur period "1D" hai:
 * - `targetDate` = Sunday "2026-12-20" (market closed).
 * - Filter `entry.date <= "2026-12-20" && entry.date < "2026-12-21"` chalega.
 * - Descending sort karne ke baad `[0]` pe Friday "2026-12-18" (nearest previous trading day) milega!
 * Agar `referenceNav` nahi milta (e.g. history empty hai), toh `null` return hota hai.
 */
export const getPeriodPerformance = (fund, period) => {
   const currentNav = Number(fund?.nav);
   const currentDate = parseNavDate(fund?.navDate);
   if (!Number.isFinite(currentNav) || currentNav <= 0 || !currentDate) {
      return null;
   }

   const targetDate = toIsoDate(getTargetDate(currentDate, period));
   const referenceNav = (fund.periodNavHistory || [])
      .filter(
         (entry) =>
            entry.date <= targetDate &&
            entry.date < toIsoDate(currentDate) &&
            Number(entry.nav) > 0,
      )
      .sort((a, b) => b.date.localeCompare(a.date))[0];

   if (!referenceNav) return null;

   const referenceNavValue = Number(referenceNav.nav);
   const units = Number(fund.units);

   return {
      percent: (currentNav / referenceNavValue - 1) * 100,
      amount: Number.isFinite(units)
         ? (currentNav - referenceNavValue) * units
         : null,
      referenceDate: referenceNav.date,
      referenceNav: referenceNavValue,
   };
};

// Convenience helper when only the percentage return is needed.
export const getPeriodReturn = (fund, period) =>
   getPeriodPerformance(fund, period)?.percent ?? null;

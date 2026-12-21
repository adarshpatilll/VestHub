const HISTORY_DAYS = 40;
const MAX_CODES_PER_REQUEST = 50;
const HISTORY_TIMEOUT_MS = 35000;
const HISTORY_MAX_RETRIES = 1;

const parseNavDate = (value) => {
   if (value instanceof Date) {
      return Number.isNaN(value.getTime())
         ? null
         : new Date(
              Date.UTC(value.getFullYear(), value.getMonth(), value.getDate()),
           );
   }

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

const toIsoDate = (date) => date.toISOString().slice(0, 10);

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

const chunk = (values, size) => {
   const chunks = [];
   for (let index = 0; index < values.length; index += size) {
      chunks.push(values.slice(index, index + size));
   }
   return chunks;
};

const isRetryableError = (error) =>
   error?.name === "AbortError" ||
   (typeof error?.status === "number" && error.status >= 500);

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
      for (const outcome of settled) {
         if (outcome.status === "fulfilled") {
            Object.assign(historyByCode, outcome.value);
         } else {
            console.warn(
               "Partial failure loading historical NAVs:",
               outcome.reason,
            );
         }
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
      return preserveHistory(funds);
   }
};

const getTargetDate = (currentDate, period) => {
   const target = new Date(currentDate);

   if (period === "1D") {
      target.setUTCDate(target.getUTCDate() - 1);
   } else if (period === "1W") {
      target.setUTCDate(target.getUTCDate() - 7);
   } else if (period === "1M") {
      const targetMonth = target.getUTCMonth() - 1;
      const targetYear = target.getUTCFullYear() + Math.floor(targetMonth / 12);
      const normalizedMonth = (targetMonth + 12) % 12;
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
   };
};

export const getPeriodReturn = (fund, period) =>
   getPeriodPerformance(fund, period)?.percent ?? null;

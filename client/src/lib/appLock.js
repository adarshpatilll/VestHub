const STORAGE_PREFIX = "vh_app_lock_v1_"; // Prefix for localStorage keys to avoid collisions with other data.
const SESSION_UNLOCK_PREFIX = "vh_app_unlocked_v1_"; // Prefix for sessionStorage key so refreshes stay unlocked.
const LAST_ACTIVE_PREFIX = "vh_app_last_active_v1_"; // Prefix for localStorage timestamp to enforce 30s restart/background grace period.
const PBKDF2_ITERATIONS = 100000; // Number of iterations for PBKDF2 hashing.
const MAX_FAILED_ATTEMPTS = 5; // Maximum number of failed attempts before lockout.
const BASE_LOCKOUT_MS = 30000; // Base lockout duration in milliseconds (30 seconds).
const MAX_LOCKOUT_MS = 300000; // Maximum lockout duration in milliseconds (5 minutes).

export const PIN_LENGTH = 4; // Length of the PIN code in digits.
export const BACKGROUND_LOCK_GRACE_MS = 30000; // Default grace period in milliseconds (30 seconds).
export const APP_LOCK_TIMING_OPTIONS = [
   { value: 0, label: "Immediately" },
   { value: 10000, label: "10 seconds" },
   { value: 30000, label: "30 seconds" },
];

export function normalizeAppLockGraceMs(value) {
   const numeric = Number(value);
   return APP_LOCK_TIMING_OPTIONS.some((opt) => opt.value === numeric)
      ? numeric
      : BACKGROUND_LOCK_GRACE_MS;
}

/**
 * Detect Android or iOS (including iPadOS reporting as MacIntel with touch).
 */
export function isMobileOS() {
   if (typeof navigator === "undefined") return false;
   const ua = navigator.userAgent || "";
   const isAndroidOrIOS = /Android|iPhone|iPad|iPod/i.test(ua);
   const isIPadOS =
      navigator.platform === "MacIntel" && navigator.maxTouchPoints > 1;
   return isAndroidOrIOS || isIPadOS;
}

// Generate a unique storage key for a given user ID.
function getStorageKey(uid) {
   return `${STORAGE_PREFIX}${uid}`;
}

// Convert between byte arrays and hex strings for storage and comparison.
function bytesToHex(bytes) {
   return Array.from(bytes, (b) => b.toString(16).padStart(2, "0")).join("");
}

// Convert hex string to byte array.
function hexToBytes(hex) {
   const bytes = new Uint8Array(hex.length / 2);
   for (let i = 0; i < hex.length; i += 2) {
      bytes[i / 2] = parseInt(hex.slice(i, i + 2), 16);
   }
   return bytes;
}

// Timing-safe comparison to prevent timing attacks.
function timingSafeEqual(a, b) {
   if (
      typeof a !== "string" ||
      typeof b !== "string" ||
      a.length !== b.length
   ) {
      return false;
   }
   let diff = 0;
   for (let i = 0; i < a.length; i++) {
      diff |= a.charCodeAt(i) ^ b.charCodeAt(i);
   }
   return diff === 0;
}

// Derive a PBKDF2 hash of the PIN using the provided salt.
async function derivePinHash(pin, saltBytes) {
   const encoder = new TextEncoder(); // Convert string to Uint8Array

   // Import the PIN as a raw key for PBKDF2 derivation.
   const keyMaterial = await window.crypto.subtle.importKey(
      "raw",
      encoder.encode(pin),
      { name: "PBKDF2" },
      false,
      ["deriveBits"],
   );

   // Derive 256 bits (32 bytes) of key material using PBKDF2 with the specified salt and iterations.
   const derivedBits = await window.crypto.subtle.deriveBits(
      {
         name: "PBKDF2",
         salt: saltBytes,
         iterations: PBKDF2_ITERATIONS,
         hash: "SHA-256",
      },
      keyMaterial,
      256,
   );
   return bytesToHex(new Uint8Array(derivedBits)); // Convert the derived bits to a hex string for storage and comparison.
}

// Validate that the provided PIN is a string of exactly 4 digits.
export function isValidPinFormat(pin) {
   return typeof pin === "string" && /^\d{4}$/.test(pin);
}

//
export function readAppLockRecord(uid) {
   if (!uid) return null;
   try {
      const raw = localStorage.getItem(getStorageKey(uid));
      if (!raw) return null;
      const parsed = JSON.parse(raw);
      if (
         !parsed ||
         typeof parsed.hash !== "string" ||
         typeof parsed.salt !== "string"
      ) {
         return null;
      }
      return {
         hash: parsed.hash,
         salt: parsed.salt,
         failedAttempts: Number(parsed.failedAttempts) || 0,
         lockedUntil: Number(parsed.lockedUntil) || 0,
         graceMs: normalizeAppLockGraceMs(parsed.graceMs),
      };
   } catch {
      return null;
   }
}

// Write an app lock record to local storage.
function writeAppLockRecord(uid, record) {
   if (!uid) return;
   localStorage.setItem(getStorageKey(uid), JSON.stringify(record));
}

// Check if the app lock is enabled for a given user.
export function isAppLockEnabled(uid) {
   return Boolean(readAppLockRecord(uid));
}

export function getAppLockGraceMs(uid) {
   const record = readAppLockRecord(uid);
   return record ? record.graceMs : BACKGROUND_LOCK_GRACE_MS;
}

// Save a new PIN and auto-lock timing for the app lock.
export async function saveAppLockPin(
   uid,
   pin,
   graceMs = BACKGROUND_LOCK_GRACE_MS,
) {
   if (!uid) throw new Error("Missing user ID");
   if (!isValidPinFormat(pin)) {
      throw new Error(`PIN must be ${PIN_LENGTH} digits`);
   }
   if (!window.crypto?.subtle) {
      throw new Error("Secure crypto API is unavailable");
   }

   const saltBytes = window.crypto.getRandomValues(new Uint8Array(16));
   const hash = await derivePinHash(pin, saltBytes);

   writeAppLockRecord(uid, {
      hash,
      salt: bytesToHex(saltBytes),
      failedAttempts: 0,
      lockedUntil: 0,
      graceMs: normalizeAppLockGraceMs(graceMs),
   });
}

// Clear the app lock for a given user, removing the stored PIN and related data.
export function clearAppLock(uid) {
   if (!uid) return;
   try {
      localStorage.removeItem(getStorageKey(uid));
      localStorage.removeItem(`${LAST_ACTIVE_PREFIX}${uid}`);
      sessionStorage.removeItem(`${SESSION_UNLOCK_PREFIX}${uid}`);
   } catch {
      // Ignore storage errors
   }
}

export function isSessionUnlocked(uid) {
   if (!uid) return false;
   try {
      return sessionStorage.getItem(`${SESSION_UNLOCK_PREFIX}${uid}`) === "1";
   } catch {
      return false;
   }
}

export function markSessionUnlocked(uid) {
   if (!uid) return;
   try {
      sessionStorage.setItem(`${SESSION_UNLOCK_PREFIX}${uid}`, "1");
      localStorage.setItem(`${LAST_ACTIVE_PREFIX}${uid}`, String(Date.now()));
   } catch {
      // Ignore storage errors
   }
}

export function clearSessionUnlocked(uid) {
   if (!uid) return;
   try {
      sessionStorage.removeItem(`${SESSION_UNLOCK_PREFIX}${uid}`);
   } catch {
      // Ignore storage errors
   }
}

export function recordLastActive(uid) {
   if (!uid) return;
   try {
      localStorage.setItem(`${LAST_ACTIVE_PREFIX}${uid}`, String(Date.now()));
   } catch {
      // Ignore storage errors
   }
}

export function isWithinUnlockGrace(uid, graceMs = BACKGROUND_LOCK_GRACE_MS) {
   if (!uid || graceMs <= 0) return false;
   try {
      const raw = localStorage.getItem(`${LAST_ACTIVE_PREFIX}${uid}`);
      const lastActive = Number(raw);
      if (!Number.isFinite(lastActive) || lastActive <= 0) return false;
      return Date.now() - lastActive < graceMs;
   } catch {
      return false;
   }
}

/**
 * Verify a PIN against the stored PBKDF2 hash with brute-force backoff.
 * Returns { ok, remainingAttempts, lockedUntil }.
 */
export async function verifyAppLockPin(uid, pin) {
   const record = readAppLockRecord(uid);
   if (!record) {
      return {
         ok: true,
         remainingAttempts: MAX_FAILED_ATTEMPTS,
         lockedUntil: 0,
      };
   }

   const now = Date.now();
   if (record.lockedUntil > now) {
      return {
         ok: false,
         remainingAttempts: 0,
         lockedUntil: record.lockedUntil,
      };
   }

   if (!isValidPinFormat(pin)) {
      return {
         ok: false,
         remainingAttempts: Math.max(
            0,
            MAX_FAILED_ATTEMPTS - record.failedAttempts,
         ),
         lockedUntil: 0,
      };
   }

   const saltBytes = hexToBytes(record.salt);
   const candidateHash = await derivePinHash(pin, saltBytes);

   if (timingSafeEqual(candidateHash, record.hash)) {
      writeAppLockRecord(uid, {
         ...record,
         failedAttempts: 0,
         lockedUntil: 0,
      });
      return {
         ok: true,
         remainingAttempts: MAX_FAILED_ATTEMPTS,
         lockedUntil: 0,
      };
   }

   const nextAttempts = record.failedAttempts + 1;
   let lockedUntil = 0;

   if (nextAttempts >= MAX_FAILED_ATTEMPTS) {
      const exponent = Math.floor(
         (nextAttempts - MAX_FAILED_ATTEMPTS) / MAX_FAILED_ATTEMPTS,
      );
      const lockoutMs = Math.min(
         BASE_LOCKOUT_MS * Math.pow(2, exponent),
         MAX_LOCKOUT_MS,
      );
      lockedUntil = now + lockoutMs;
   }

   writeAppLockRecord(uid, {
      ...record,
      failedAttempts: nextAttempts,
      lockedUntil,
   });

   return {
      ok: false,
      remainingAttempts: Math.max(0, MAX_FAILED_ATTEMPTS - nextAttempts),
      lockedUntil,
   };
}

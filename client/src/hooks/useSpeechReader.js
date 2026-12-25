import { useCallback, useEffect, useRef, useState } from "react";

const prepareSpeechText = (text = "") =>
   String(text)
      .replace(/₹\s*/g, "rupees ")
      .replace(/%/g, " percent")
      .replace(/\b1D\b/g, "1 day")
      .replace(/\b1W\b/g, "1 week")
      .replace(/\b1M\b/g, "1 month")
      .replace(/\b3M\b/g, "3 months")
      .replace(/\b1Y\b/g, "1 year")
      .replace(/[•|]/g, ", ")
      .replace(/\s+/g, " ")
      .trim();

const pickVoice = (voices = [], language = "hinglish") => {
   if (!voices.length) return null;
   const byLang = (prefix) =>
      voices.find((v) =>
         String(v.lang || "")
            .toLowerCase()
            .startsWith(prefix),
      );

   if (language === "hinglish") {
      return byLang("en-in") || byLang("hi-in") || byLang("en");
   }
   return byLang("en-in") || byLang("en-gb") || byLang("en-us") || byLang("en");
};

/**
 * Browser Web Speech API hook for instant, zero-cost read-aloud of AI insights.
 * Automatically stops playback on unmount.
 */
export function useSpeechReader() {
   const isSupported =
      typeof window !== "undefined" &&
      "speechSynthesis" in window &&
      typeof SpeechSynthesisUtterance !== "undefined";

   const [isSpeaking, setIsSpeaking] = useState(false);
   const utteranceRef = useRef(null);

   const stop = useCallback(() => {
      if (!isSupported) return;
      utteranceRef.current = null;
      window.speechSynthesis.cancel();
      setIsSpeaking(false);
   }, [isSupported]);

   const speak = useCallback(
      (rawText, { language = "hinglish" } = {}) => {
         if (!isSupported) return;
         const clean = prepareSpeechText(rawText);
         if (!clean) return;

         window.speechSynthesis.cancel();

         const utterance = new SpeechSynthesisUtterance(clean);
         const voices = window.speechSynthesis.getVoices();
         const preferred = pickVoice(voices, language);
         if (preferred) {
            utterance.voice = preferred;
            utterance.lang = preferred.lang;
         } else {
            utterance.lang = language === "hinglish" ? "en-IN" : "en-US";
         }
         utterance.rate = 1;
         utterance.pitch = 1;

         utterance.onstart = () => setIsSpeaking(true);
         utterance.onend = () => {
            if (utteranceRef.current === utterance) {
               utteranceRef.current = null;
               setIsSpeaking(false);
            }
         };
         utterance.onerror = () => {
            if (utteranceRef.current === utterance) {
               utteranceRef.current = null;
               setIsSpeaking(false);
            }
         };

         utteranceRef.current = utterance;
         setIsSpeaking(true);
         window.speechSynthesis.speak(utterance);
      },
      [isSupported],
   );

   useEffect(() => {
      return () => {
         if (isSupported) {
            window.speechSynthesis.cancel();
         }
      };
   }, [isSupported]);

   return { isSupported, isSpeaking, speak, stop };
}

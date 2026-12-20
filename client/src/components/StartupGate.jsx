import { useEffect, useState } from "react";
import { motion } from "framer-motion";
import { usePrefersReducedMotion } from "../hooks/usePrefersReducedMotion";
import CircularLoader from "./CircularLoader";
import StartupBackdrop from "./StartupBackdrop";

const brandLetters = Array.from("VestHub");
const introDuration = 1800;

function BrandIntro({ reduceMotion }) {
   return (
      <div role="status" className="text-center">
         <span className="sr-only">VestHub is starting</span>
         <div
            aria-hidden="true"
            className="flex items-baseline justify-center text-[clamp(3rem,13vw,7rem)] leading-none font-semibold tracking-[-0.065em]"
         >
            {brandLetters.map((letter, index) => (
               <motion.span
                  key={letter}
                  className={index === 0 ? "text-brand" : "text-light"}
                  initial={reduceMotion ? false : { opacity: 0, y: 14 }}
                  animate={{ opacity: 1, y: 0 }}
                  transition={
                     reduceMotion
                        ? { duration: 0 }
                        : {
                             duration: 0.36,
                             delay: index === 0 ? 0 : 0.26 + (index - 1) * 0.12,
                             ease: [0.22, 1, 0.36, 1],
                          }
                  }
               >
                  {letter}
               </motion.span>
            ))}
         </div>
         <motion.div
            aria-hidden="true"
            className="bg-brand mx-auto mt-5 h-0.5 w-12 origin-center rounded-full"
            initial={reduceMotion ? false : { opacity: 0, scaleX: 0 }}
            animate={{ opacity: 1, scaleX: 1 }}
            transition={
               reduceMotion ? { duration: 0 } : { delay: 0.95, duration: 0.35 }
            }
         />
      </div>
   );
}

export default function StartupGate({ children, loading }) {
   const reduceMotion = usePrefersReducedMotion();
   const [introComplete, setIntroComplete] = useState(false);
   const starting = !introComplete || loading;

   useEffect(() => {
      const timer = window.setTimeout(
         () => setIntroComplete(true),
         reduceMotion ? 250 : introDuration,
      );
      return () => window.clearTimeout(timer);
   }, [reduceMotion]);

   return (
      <>
         {starting && (
            <section className="bg-dark fixed inset-0 z-50 isolate grid h-dvh w-full touch-none place-items-center overflow-hidden overscroll-none px-6">
               <StartupBackdrop reduceMotion={reduceMotion} />
               {!introComplete ? (
                  <BrandIntro reduceMotion={reduceMotion} />
               ) : (
                  <CircularLoader label="Checking session..." />
               )}
            </section>
         )}
         <div hidden={starting}>{children}</div>
      </>
   );
}

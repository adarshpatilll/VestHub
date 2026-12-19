import { useId } from "react";
import { motion } from "framer-motion";

const candles = [
   [50, 370, 302, 350, 319],
   [150, 392, 313, 334, 364],
   [250, 355, 265, 331, 290],
   [350, 338, 232, 312, 260],
   [450, 329, 247, 266, 306],
   [550, 301, 199, 276, 224],
   [650, 263, 157, 242, 183],
   [750, 277, 172, 196, 247],
   [850, 225, 112, 207, 143],
   [950, 180, 74, 148, 106],
];

const trend =
   "M0 383 50 345 150 365 250 305 350 268 450 294 550 239 650 190 750 229 850 159 950 116 1000 86";

export default function StartupBackdrop({ reduceMotion }) {
   const areaGradient = useId();
   return (
      <div
         aria-hidden="true"
         className="vh-startup-backdrop pointer-events-none absolute inset-0 -z-10 overflow-hidden"
      >
         <div
            className="vh-startup-grid absolute inset-0 opacity-20"
            style={{
               backgroundImage:
                  "linear-gradient(to right, var(--vh-startup-grid-line, var(--vh-line)) 1px, transparent 1px), linear-gradient(to bottom, var(--vh-startup-grid-line, var(--vh-line)) 1px, transparent 1px)",
               backgroundSize: "48px 48px",
               maskImage:
                  "radial-gradient(ellipse, transparent 12%, black 76%)",
            }}
         />
         <svg
            className="vh-startup-chart absolute inset-x-0 bottom-0 h-[74%] w-full opacity-50"
            style={{
               maskImage:
                  "linear-gradient(to bottom, transparent, black 26%, black 82%, transparent)",
            }}
            viewBox="0 0 1000 450"
            preserveAspectRatio="xMidYMid slice"
            fill="none"
         >
            <defs>
               <linearGradient id={areaGradient} x2="0" y2="1">
                  <stop stopColor="var(--vh-startup-area)" stopOpacity="0.19" />
                  <stop
                     offset="1"
                     stopColor="var(--vh-startup-area)"
                     stopOpacity="0"
                  />
               </linearGradient>
            </defs>
            <path
               d={trend + " V450 H0 Z"}
               fill={"url(#" + areaGradient + ")"}
            />
            <motion.path
               d={trend}
               stroke="var(--vh-startup-trend, var(--vh-brand))"
               strokeWidth="2"
               strokeLinecap="round"
               strokeLinejoin="round"
               vectorEffect="non-scaling-stroke"
               initial={reduceMotion ? false : { pathLength: 0, opacity: 0 }}
               animate={{ pathLength: 1, opacity: 0.55 }}
               transition={
                  reduceMotion
                     ? { duration: 0 }
                     : { duration: 1.35, ease: "easeOut" }
               }
            />
            {candles.map(([x, low, high, open, close], index) => {
               const color =
                  close < open ? "var(--vh-positive)" : "var(--vh-negative)";
               return (
                  <motion.g
                     key={x}
                     initial={false}
                     opacity={0.32}
                     animate={
                        reduceMotion
                           ? undefined
                           : { opacity: [0.22, 0.55, 0.22], y: [0, -5, 0] }
                     }
                     transition={{
                        duration: 2.8,
                        delay: index * 0.1,
                        repeat: Infinity,
                        ease: "easeInOut",
                     }}
                  >
                     <line
                        x1={x}
                        y1={high}
                        x2={x}
                        y2={low}
                        stroke={color}
                        strokeWidth="2"
                     />
                     <rect
                        x={x - 8}
                        y={Math.min(open, close)}
                        width="16"
                        height={Math.abs(close - open)}
                        rx="3"
                        fill={color}
                     />
                  </motion.g>
               );
            })}
         </svg>
         <div className="vh-startup-center bg-dark/80 absolute top-1/2 left-1/2 h-44 w-[min(84vw,34rem)] -translate-x-1/2 -translate-y-1/2 rounded-full blur-2xl" />
         <div className="vh-startup-glow bg-brand/10 absolute top-1/2 left-1/2 size-[min(68vw,25rem)] -translate-x-1/2 -translate-y-1/2 rounded-full blur-3xl" />
      </div>
   );
}

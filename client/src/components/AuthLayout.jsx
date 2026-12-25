import { useId, useState } from "react";
import { motion } from "framer-motion";
import { ArrowRight } from "lucide-react";
import { FcGoogle } from "react-icons/fc";
import { usePrefersReducedMotion } from "../hooks/usePrefersReducedMotion";
import VestHubLogo from "./VestHubLogo";
import "./auth-layout.css";

// The shell and form share variant labels so the entrance runs as one sequence.
const shellEntrance = {
   hidden: { opacity: 0, y: 14, scale: 0.985 },
   visible: {
      opacity: 1,
      y: 0,
      scale: 1,
      transition: { duration: 0.36, ease: "easeOut", delayChildren: 0.06 },
   },
};

const formEntrance = {
   visible: { transition: { staggerChildren: 0.06 } },
};

const itemEntrance = {
   hidden: { opacity: 0, y: 9 },
   visible: {
      opacity: 1,
      y: 0,
      transition: { duration: 0.3, ease: "easeOut" },
   },
};

const portfolioTrend =
   "M3 83 32 77 62 80 92 65 122 70 152 48 181 57 211 49 241 61 271 36 301 39 331 22 361 27 392 13";

function PortfolioPanel() {
   const gradientId = useId();

   return (
      <motion.div className="vh-auth-art" variants={itemEntrance}>
         {/* The illustration stays dark in both themes, so it uses the dark-surface logo. */}
         <img
            src="/logo-dark.png"
            alt="VestHub"
            className="h-11 w-auto self-start object-contain select-none"
            draggable="false"
         />

         <div>
            <p className="vh-auth-tagline">
               See the bigger <span className="text-action">picture.</span>
            </p>
            <p className="vh-auth-art-copy mt-4 max-w-xs text-sm leading-relaxed">
               Track your mutual funds and see how your portfolio changes over
               time.
            </p>
         </div>

         {/* Illustrative values are static and independent of account data. */}
         <figure className="vh-auth-example rounded-2xl border p-5">
            <figcaption className="flex flex-wrap items-end justify-between gap-2">
               <div>
                  <p className="vh-auth-art-copy text-xs">
                     Example portfolio value
                  </p>
                  <p className="mt-1 text-2xl font-semibold tracking-tight tabular-nums">
                     ₹4,82,640
                  </p>
               </div>
               <span className="vh-auth-gain rounded-md px-2 py-1 text-xs font-semibold">
                  ↗ +12.4%
               </span>
            </figcaption>

            <svg
               viewBox="0 0 394 100"
               className="text-action mt-2 h-24 w-full"
               preserveAspectRatio="none"
               fill="none"
               aria-hidden="true"
            >
               <defs>
                  <linearGradient id={gradientId} x2="0" y2="1">
                     <stop stopColor="currentColor" stopOpacity=".28" />
                     <stop
                        offset="1"
                        stopColor="currentColor"
                        stopOpacity="0"
                     />
                  </linearGradient>
               </defs>
               <path
                  d="M0 19H394 M0 45H394 M0 71H394 M0 97H394"
                  stroke="#adc9da"
                  strokeOpacity=".2"
               />
               <path
                  d={`${portfolioTrend} V100 H3 Z`}
                  fill={`url(#${gradientId})`}
               />
               <path
                  d={portfolioTrend}
                  stroke="currentColor"
                  strokeWidth="2.4"
                  strokeLinejoin="round"
                  strokeLinecap="round"
                  vectorEffect="non-scaling-stroke"
               />
               <circle cx="391" cy="13" r="3" fill="currentColor" />
            </svg>
            <div
               className="vh-auth-art-copy flex justify-between text-xs"
               aria-hidden="true"
            >
               <span>Jan</span>
               <span>Dec</span>
            </div>
         </figure>
      </motion.div>
   );
}

export default function AuthLayout({
   title,
   description,
   icon: Icon,
   footer,
   children,
}) {
   const reduceMotion = usePrefersReducedMotion();

   return (
      <main className="vh-auth">
         <motion.div
            className="vh-auth-shell vh-panel"
            variants={shellEntrance}
            initial={reduceMotion ? false : "hidden"}
            animate="visible"
         >
            <PortfolioPanel />
            <section className="vh-auth-body" aria-labelledby="auth-title">
               <motion.div
                  className="w-full max-w-[22rem] min-w-0"
                  variants={formEntrance}
               >
                  <motion.div
                     className="vh-auth-mobile-logo mb-4"
                     variants={itemEntrance}
                  >
                     <VestHubLogo compact />
                  </motion.div>
                  {Icon && (
                     <motion.div
                        className="bg-brand-soft text-brand mb-4 grid size-11 place-items-center rounded-xl"
                        variants={itemEntrance}
                     >
                        <Icon size={20} aria-hidden="true" />
                     </motion.div>
                  )}
                  <motion.div variants={itemEntrance}>
                     <h1 id="auth-title" className="vh-auth-title">
                        {title}
                     </h1>
                     <p className="text-muted mt-2 mb-5 text-sm leading-relaxed">
                        {description}
                     </p>
                  </motion.div>
                  <motion.div variants={itemEntrance}>{children}</motion.div>
                  {footer && (
                     <motion.div
                        className="text-muted mt-5 text-center text-sm"
                        variants={itemEntrance}
                     >
                        {footer}
                     </motion.div>
                  )}
               </motion.div>
            </section>
         </motion.div>
      </main>
   );
}

export function AuthField({
   label,
   name,
   type = "text",
   error,
   ...inputProps
}) {
   const id = useId();
   const [visible, setVisible] = useState(false);
   const isPassword = type === "password";

   return (
      <div className="grid gap-1">
         <label htmlFor={id} className="text-sm font-medium">
            {label}
         </label>
         <div className="relative">
            <input
               {...inputProps}
               id={id}
               name={name}
               type={isPassword && visible ? "text" : type}
               aria-invalid={error ? true : undefined}
               aria-describedby={error ? `${id}-error` : undefined}
               className="vh-input vh-auth-input"
            />
            {isPassword && (
               <button
                  type="button"
                  className="vh-auth-reveal text-muted hover:text-light absolute inset-y-0 right-0 rounded-r-[10px] px-3 text-xs font-semibold"
                  aria-label={`${visible ? "Hide" : "Show"} ${label.toLowerCase()}`}
                  onClick={() => setVisible((current) => !current)}
               >
                  {visible ? "Hide" : "Show"}
               </button>
            )}
         </div>
         {error && (
            <p
               id={`${id}-error`}
               role="alert"
               className="text-negative text-xs"
            >
               {error}
            </p>
         )}
      </div>
   );
}

export function AuthGoogle({ onClick }) {
   return (
      <div className="mb-3 grid gap-3">
         <button type="button" className="vh-auth-google" onClick={onClick}>
            <FcGoogle size={18} aria-hidden="true" />
            Continue with Google
         </button>
         <p className="vh-auth-divider text-muted text-xs">
            or continue with email
         </p>
      </div>
   );
}

export function AuthSubmit({ pending, pendingLabel, children }) {
   return (
      <button
         type="submit"
         disabled={pending}
         className="vh-button w-full text-sm"
      >
         {pending ? pendingLabel : children}
         {!pending && <ArrowRight size={16} aria-hidden="true" />}
      </button>
   );
}

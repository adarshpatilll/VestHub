import { motion } from "framer-motion";
import { usePrefersReducedMotion } from "../hooks/usePrefersReducedMotion";

const Switch = ({ checked, onToggle, labelledBy, disabled = false }) => {
   const reduceMotion = usePrefersReducedMotion();

   return (
      <button
         type="button"
         role="switch"
         aria-checked={Boolean(checked)}
         aria-labelledby={labelledBy}
         disabled={disabled}
         onClick={() => onToggle(!checked)}
         className="vh-switch focus-visible:outline-brand shrink-0 focus-visible:outline-2 focus-visible:outline-offset-2 disabled:cursor-wait"
      >
         <motion.span
            className="vh-switch-thumb"
            aria-hidden="true"
            initial={false}
            animate={{ x: checked ? "1.5rem" : "0rem" }}
            transition={
               reduceMotion
                  ? { duration: 0 }
                  : { type: "spring", stiffness: 420, damping: 30 }
            }
         />
      </button>
   );
};

export default Switch;

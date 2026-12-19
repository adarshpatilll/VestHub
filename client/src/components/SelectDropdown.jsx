import { useState, useRef, useEffect } from "react";
import { IoIosArrowDown } from "react-icons/io";
import { motion } from "framer-motion";

export default function SelectDropdown({
   label,
   ariaLabel,
   icon: Icon,
   options = [],
   value,
   defaultValue = "Select an option",
   onChange,
   forOnChangeReturnsObject = false,
}) {
   const [open, setOpen] = useState(false);
   const ref = useRef(null);

   const selectedOption = options.find(
      (opt) => opt.value === value || opt.label === value,
   );
   const displayText = selectedOption?.label || value || defaultValue;

   // Close on outside click or Escape key
   useEffect(() => {
      function handleClickOutside(e) {
         if (ref.current && !ref.current.contains(e.target)) {
            setOpen(false);
         }
      }
      function handleKeyDown(e) {
         if (e.key === "Escape") {
            setOpen(false);
         }
      }
      document.addEventListener("mousedown", handleClickOutside);
      document.addEventListener("keydown", handleKeyDown);
      return () => {
         document.removeEventListener("mousedown", handleClickOutside);
         document.removeEventListener("keydown", handleKeyDown);
      };
   }, []);

   return (
      <div ref={ref} className="relative flex w-full flex-col select-none">
         {label && <label className="vh-label mb-1">{label}</label>}

         {/* Trigger Box */}
         <button
            type="button"
            aria-label={ariaLabel || label}
            aria-haspopup="listbox"
            aria-expanded={open}
            onClick={() => setOpen((prev) => !prev)}
            className={`bg-surface-raised flex h-12 w-full cursor-pointer items-center justify-between gap-2.5 rounded-xl border px-3.5 text-left text-sm transition-colors ${
               label ? "mt-1" : ""
            } ${open ? "border-brand ring-3 ring-brand/15" : "border-line"}`}
         >
            {Icon && <Icon size={15} className="text-vh-muted shrink-0" />}
            <span
               className={`min-w-0 flex-1 truncate ${
                  selectedOption || value ? "text-light" : "text-light/50"
               }`}
            >
               {displayText}
            </span>
            <IoIosArrowDown
               className={`text-vh-muted shrink-0 transition-transform ${
                  open ? "rotate-180" : ""
               }`}
            />
         </button>

         {/* Dropdown */}
         {open && (
            <motion.div
               initial={{ opacity: 0, y: -6 }}
               animate={{ opacity: 1, y: 0 }}
               className="border-line bg-surface absolute top-full left-0 z-30 mt-1.5 w-full overflow-hidden rounded-xl border shadow-2xl"
            >
               <motion.ul
                  role="listbox"
                  initial={{ opacity: 0, height: 0 }}
                  animate={{ opacity: 1, height: "auto" }}
                  className="hide-scrollbar max-h-52 overflow-y-auto"
               >
                  {options.length > 0 ? (
                     options.map((opt, idx) => {
                        const isSelected =
                           value === opt.value || value === opt.label;
                        return (
                           <li
                              key={`${opt.value}-${idx}`}
                              role="option"
                              aria-selected={isSelected}
                              onClick={() => {
                                 onChange(
                                    forOnChangeReturnsObject ? opt : opt.value,
                                 );
                                 setOpen(false);
                              }}
                              className={`hover:bg-surface-raised cursor-pointer px-3 py-2.5 text-sm transition-colors ${
                                 isSelected
                                    ? "bg-surface-raised/60 text-brand font-medium"
                                    : "text-light"
                              }`}
                           >
                              {opt.label}
                           </li>
                        );
                     })
                  ) : (
                     <li className="text-light/50 px-3 py-3 text-sm">
                        No options available
                     </li>
                  )}
               </motion.ul>
            </motion.div>
         )}
      </div>
   );
}

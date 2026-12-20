import { useState, useRef, useEffect } from "react";
import { IoIosArrowDown } from "react-icons/io";
import { searchFilter } from "../lib/searchFilter";
import { motion } from "framer-motion";

export default function SearchSelect({
   label,
   options,
   value,
   defaultValue,
   onChange,
   allowCreate,
   autoFocus = true,
   forOnChangeReturnsObject = false,
}) {
   const [open, setOpen] = useState(false);
   const [query, setQuery] = useState("");
   const ref = useRef(null);

   // Close on outside click
   useEffect(() => {
      function handleClickOutside(e) {
         if (ref.current && !ref.current.contains(e.target)) {
            setOpen(false);
         }
      }
      document.addEventListener("mousedown", handleClickOutside);
      return () =>
         document.removeEventListener("mousedown", handleClickOutside);
   }, []);

   // Filter options based on query
   const filtered = searchFilter(options, query.trim());

   const HighlightedText = ({ text, query }) => {
      if (!query) return <>{text}</>;

      const escaped = query.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
      const regex = new RegExp(`(${escaped})`, "gi");
      const parts = text.split(regex);

      return (
         <>
            {parts.map((part, i) =>
               i % 2 === 1 ? (
                  <span key={i} className="text-brand font-semibold">
                     {part}
                  </span>
               ) : (
                  <span key={i}>{part}</span>
               ),
            )}
         </>
      );
   };

   return (
      <div ref={ref} className="relative flex w-full flex-col select-none">
         {label && <label className="vh-label mb-1">{label}</label>}

         {/* Input Box */}
         <button
            type="button"
            aria-expanded={open}
            className={`bg-surface-raised mt-1 flex w-full cursor-pointer items-center justify-between rounded-xl border p-3 text-left transition-colors focus-visible:border-brand focus-visible:ring-3 ring-brand/15 focus-visible:outline-none ${
               open
                  ? "border-brand ring-3 ring-brand/15" // active state
                  : "border-line"
            }`}
            onClick={() => {
               setOpen((prev) => !prev);
               setQuery("");
            }}
         >
            <span
               title={value || undefined}
               className={`min-w-0 flex-1 truncate ${
                  value ? "text-light" : "text-light/50"
               }`}
            >
               {value
                  ? value
                  : defaultValue
                    ? defaultValue
                    : "Select an option"}
            </span>
            <IoIosArrowDown
               className={`text-vh-muted ml-2 shrink-0 transition-transform ${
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
               {/* Search */}
               <input
                  type="text"
                  placeholder={`Search or ${allowCreate ? "type new..." : "select an option..."}`}
                  value={query}
                  autoFocus={autoFocus}
                  onChange={(e) => setQuery(e.target.value)}
                  className="border-line bg-surface-raised w-full rounded-t-lg border-b px-3 py-2 text-light focus:outline-none"
               />

               {/* Options */}
               <motion.ul
                  initial={{ opacity: 0, height: 0 }}
                  animate={{ opacity: 1, height: "auto" }}
                  className="hide-scrollbar max-h-52 overflow-y-auto wrap-anywhere"
               >
                  {filtered.map((opt, idx) => (
                     <li
                        key={opt.value + idx}
                        className="hover:bg-surface-raised cursor-pointer px-3 py-2 text-light transition-colors"
                        onClick={() => {
                           onChange(forOnChangeReturnsObject ? opt : opt.value);
                           setOpen(false);
                           setQuery("");
                        }}
                     >
                        <HighlightedText
                           text={opt.label}
                           query={query.trim()}
                        />
                     </li>
                  ))}

                  {/* Show "Add new" if input doesn't exist */}
                  {allowCreate &&
                     query &&
                     !options.some((o) => o.value === query) && (
                        <li
                           className="text-brand hover:bg-surface-raised cursor-pointer px-3 py-2 font-medium transition-colors"
                           onClick={() => {
                              onChange(query); // add the new category
                              setOpen(false);
                              setQuery("");
                           }}
                        >
                           Add &quot;{query}&quot;
                        </li>
                     )}

                  {filtered.length === 0 && (!allowCreate || !query.trim()) && (
                     <li className="text-light/50 px-3 py-3 text-sm">
                        No results found
                     </li>
                  )}
               </motion.ul>
            </motion.div>
         )}
      </div>
   );
}

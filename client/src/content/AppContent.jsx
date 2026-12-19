import { useLocation, Outlet } from "react-router-dom";
import { AnimatePresence, motion } from "framer-motion";

const AppContent = () => {
   const location = useLocation();

   return (
      <div id="appContentWrapper" className="bg-dark">
         <AnimatePresence mode="wait">
            <motion.div id="appContent" key={location.pathname}>
               <Outlet />
            </motion.div>
         </AnimatePresence>
      </div>
   );
};

export default AppContent;

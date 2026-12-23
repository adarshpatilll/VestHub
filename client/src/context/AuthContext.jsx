import { createContext, useContext, useEffect, useState } from "react";
import { onAuthStateChanged } from "firebase/auth";
import { auth } from "../firebase/firebase.config";
import {
   loginWithGoogle,
   registerUser,
   loginUser,
   logoutUser,
   resetPassword,
   getUserDetails,
   checkIsAdmin,
   subscribeMaintenanceConfig,
   subscribeBannerConfig,
   subscribeUserStatus,
   updateBannerConfig,
   addAdminLog,
} from "../firebase/data";

const AuthContext = createContext(null);

const DEFAULT_USER_STATUS = {
   status: "active",
   banReason: "",
   bannedUntil: null,
};

export const AuthProvider = ({ children }) => {
   const [user, setUser] = useState(null);
   const [isAdmin, setIsAdmin] = useState(false);
   const [loading, setLoading] = useState(true);
   const [userStatus, setUserStatus] = useState(DEFAULT_USER_STATUS);
   const [maintenance, setMaintenance] = useState({
      enabled: import.meta.env.VITE_MAINTENANCE_MODE === "true",
      title: "We'll be right back",
      message:
         "VestHub is currently undergoing scheduled maintenance. Your portfolio and funds are safe.",
      eta: "",
   });
   const [banner, setBanner] = useState({
      enabled: false,
      type: "info",
      message: "",
      expiresAt: null,
   });

   useEffect(() => {
      let active = true;
      const unsubscribe = onAuthStateChanged(auth, async (currentUser) => {
         if (!active) return;
         if (!currentUser) {
            setUser(null);
            setIsAdmin(false);
            setUserStatus(DEFAULT_USER_STATUS);
            setLoading(false);
            return;
         }

         const adminFlag = await checkIsAdmin(currentUser.uid);
         if (!active) return;
         setUser(currentUser);
         setIsAdmin(adminFlag);
         setLoading(false);
      });

      return () => {
         active = false;
         unsubscribe();
      };
   }, []);

   useEffect(() => {
      const unsubMaintenance = subscribeMaintenanceConfig(setMaintenance);
      const unsubBanner = subscribeBannerConfig(setBanner);
      return () => {
         unsubMaintenance();
         unsubBanner();
      };
   }, []);

   // Auto-disable Global Banner when its expiresAt timestamp is reached.
   useEffect(() => {
      if (!banner?.enabled || !banner?.expiresAt) return;

      const expireBanner = () => {
         setBanner((prev) =>
            prev.enabled
               ? { ...prev, enabled: false, message: "", expiresAt: null }
               : prev,
         );
         if (isAdmin) {
            updateBannerConfig({
               enabled: false,
               type: banner.type || "info",
               message: "",
               expiresAt: null,
            })
               .then(() =>
                  addAdminLog({
                     action: "BANNER_EXPIRED",
                     details: "Global banner auto-expired at scheduled time",
                  }),
               )
               .catch(() => {});
         }
      };

      const remainingMs = banner.expiresAt.getTime() - Date.now();
      if (remainingMs <= 0) {
         expireBanner();
         return;
      }

      const timerId = window.setTimeout(
         expireBanner,
         Math.min(remainingMs, 2_147_483_647),
      );
      return () => window.clearTimeout(timerId);
   }, [banner?.enabled, banner?.expiresAt, banner?.type, isAdmin]);

   useEffect(() => {
      if (!user || isAdmin) {
         setUserStatus(DEFAULT_USER_STATUS);
         return;
      }
      return subscribeUserStatus(user.uid, setUserStatus);
   }, [user, isAdmin]);

   return (
      <AuthContext.Provider
         value={{
            user,
            isAdmin,
            loading,
            userStatus,
            maintenance,
            banner,
            loginWithGoogle,
            registerUser,
            loginUser,
            logoutUser,
            resetPassword,
            getUserDetails,
         }}
      >
         {children}
      </AuthContext.Provider>
   );
};

// Custom hook for easy access
export const useAuthContext = () => useContext(AuthContext);

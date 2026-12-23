import ResponsiveToaster from "./components/ResponsiveToaster";
import StartupGate from "./components/StartupGate";
import LockScreen from "./components/LockScreen";
import MaintenanceScreen from "./components/MaintenanceScreen";
import BlockedScreen from "./components/BlockedScreen";
import { useAuthContext } from "./context/AuthContext";
import { useAppLockContext } from "./hooks/useAppLock";
import { RouterProvider } from "react-router-dom";
import { router } from "./routes/router.config";
import useAntiInspect from "./hooks/useAntiInspect";

const App = () => {
   // Anti-inspect hook to prevent inspection in production
   useAntiInspect(import.meta.env.VITE_DEV !== "true");

   const { user, isAdmin, loading, logoutUser, userStatus, maintenance } =
      useAuthContext();
   const {
      isLocked,
      unlock,
      unlockWithBiometric,
      biometricEnabled,
      disableLock,
   } = useAppLockContext();

   const handleLockSignOut = async () => {
      disableLock();
      await logoutUser();
   };

   const isTempBanned =
      userStatus?.status === "banned" &&
      (!userStatus.bannedUntil ||
         userStatus.bannedUntil.getTime() > Date.now());

   const isBlocked =
      Boolean(user) &&
      !isAdmin &&
      (userStatus?.status === "disabled" || isTempBanned);

   const isLoginPath =
      typeof window !== "undefined" &&
      window.location.pathname.replace(/\/+$/, "") === "/login";

   const showMaintenance =
      Boolean(maintenance?.enabled) && !isAdmin && !(!user && isLoginPath);

   return (
      <>
         {/* Toaster for notifications */}
         <ResponsiveToaster />

         {/* Router setup */}
         <StartupGate loading={loading}>
            {showMaintenance ? (
               <MaintenanceScreen
                  maintenance={maintenance}
                  user={user}
                  onSignOut={logoutUser}
               />
            ) : isBlocked ? (
               <BlockedScreen
                  userStatus={userStatus}
                  userEmail={user?.email}
                  onSignOut={logoutUser}
               />
            ) : user && !isAdmin && isLocked ? (
               <LockScreen
                  user={user}
                  onUnlock={unlock}
                  onSignOut={handleLockSignOut}
                  biometricEnabled={biometricEnabled}
                  onBiometricUnlock={unlockWithBiometric}
               />
            ) : (
               <RouterProvider router={router} />
            )}
         </StartupGate>
      </>
   );
};

export default App;

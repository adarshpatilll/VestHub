import ResponsiveToaster from "./components/ResponsiveToaster";
import StartupGate from "./components/StartupGate";
import LockScreen from "./components/LockScreen";
import { useAuthContext } from "./context/AuthContext";
import { useAppLockContext } from "./hooks/useAppLock";
import { RouterProvider } from "react-router-dom";
import { router } from "./routes/router.config";
import useAntiInspect from "./hooks/useAntiInspect";

const App = () => {
   // Anti-inspect hook to prevent inspection in production
   if (!import.meta.env.VITE_DEV === "true") {
      useAntiInspect();
   }

   const { user, loading, logoutUser } = useAuthContext();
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

   return (
      <>
         {/* Toaster for notifications */}
         <ResponsiveToaster />

         {/* Router setup */}
         <StartupGate loading={loading}>
            {user && isLocked ? (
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

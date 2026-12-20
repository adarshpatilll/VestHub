import { useAuthContext } from "./AuthContext";
import { AppLockContext, useAppLock } from "../hooks/useAppLock";

export const AppLockProvider = ({ children }) => {
   const { user } = useAuthContext();
   const appLock = useAppLock(user);

   return (
      <AppLockContext.Provider value={appLock}>
         {children}
      </AppLockContext.Provider>
   );
};

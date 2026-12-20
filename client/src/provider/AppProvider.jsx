import { ThemeProvider } from "../context/ThemeContext";
import { FundsProvider } from "../context/FundContext";
import { EditModeProvider } from "../context/EditModeContext";
import { AuthProvider } from "../context/AuthContext";
import { AppLockProvider } from "../context/AppLockContext";

const AppProvider = ({ children }) => {
   return (
      <ThemeProvider>
         <AuthProvider>
            <AppLockProvider>
               <FundsProvider>
                  <EditModeProvider>{children}</EditModeProvider>
               </FundsProvider>
            </AppLockProvider>
         </AuthProvider>
      </ThemeProvider>
   );
};

export default AppProvider;

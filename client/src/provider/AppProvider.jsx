import { ThemeProvider } from "../context/ThemeContext";
import { FundsProvider } from "../context/FundContext";
import { EditModeProvider } from "../context/EditModeContext";
import { AuthProvider } from "../context/AuthContext";

const AppProvider = ({ children }) => {
   return (
      <ThemeProvider>
         <AuthProvider>
            <FundsProvider>
               <EditModeProvider>{children}</EditModeProvider>
            </FundsProvider>
         </AuthProvider>
      </ThemeProvider>
   );
};

export default AppProvider;

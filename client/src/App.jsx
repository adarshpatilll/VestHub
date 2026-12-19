import ResponsiveToaster from "./components/ResponsiveToaster";
import StartupGate from "./components/StartupGate";
import { useAuthContext } from "./context/AuthContext";
import { RouterProvider } from "react-router-dom";
import { router } from "./routes/router.config";
import useAntiInspect from "./hooks/useAntiInspect";

const App = () => {
   useAntiInspect();
   const { loading } = useAuthContext();

   return (
      <>
         {/* Toaster for notifications */}
         <ResponsiveToaster />

         {/* Router setup */}
         <StartupGate loading={loading}>
            <RouterProvider router={router} />
         </StartupGate>
      </>
   );
};

export default App;

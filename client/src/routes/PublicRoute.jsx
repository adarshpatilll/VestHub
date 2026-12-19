import { Navigate, Outlet } from "react-router-dom";
import { useAuthContext } from "../context/AuthContext";
import CircularLoader from "../components/CircularLoader";

const PublicRoute = () => {
   const { user, loading } = useAuthContext();

   if (loading)
      return (
         <div className="flex min-h-screen w-full items-center justify-center bg-dark">
            <CircularLoader label="Checking session..." />
         </div>
      );

   // ✅ If logged in, don't allow login/register and reset-password page → redirect home
   if (user) {
      return <Navigate to="/" replace />;
   }

   return <Outlet />;
};

export default PublicRoute;

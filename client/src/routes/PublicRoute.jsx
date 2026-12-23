import { Navigate, Outlet } from "react-router-dom";
import { useAuthContext } from "../context/AuthContext";
import CircularLoader from "../components/CircularLoader";

const PublicRoute = () => {
   const { user, isAdmin, loading } = useAuthContext();

   if (loading)
      return (
         <div className="flex min-h-dvh w-full items-center justify-center bg-dark">
            <CircularLoader label="Checking session..." />
         </div>
      );

   // ✅ If logged in, redirect Admin to /admin and normal users to /
   if (user) {
      return <Navigate to={isAdmin ? "/admin" : "/"} replace />;
   }

   return <Outlet />;
};

export default PublicRoute;

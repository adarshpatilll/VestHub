import { Navigate, Outlet } from "react-router-dom";
import { useAuthContext } from "../context/AuthContext";
import CircularLoader from "../components/CircularLoader";

const AdminRoute = () => {
   const { user, isAdmin, loading } = useAuthContext();

   if (loading) {
      return (
         <div className="bg-dark flex min-h-dvh w-full items-center justify-center">
            <CircularLoader label="Checking admin session..." />
         </div>
      );
   }

   if (!user) {
      return <Navigate to="/login" replace />;
   }

   if (!isAdmin) {
      return <Navigate to="/" replace />;
   }

   return <Outlet />;
};

export default AdminRoute;

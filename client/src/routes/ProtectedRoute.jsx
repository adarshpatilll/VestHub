import { Navigate, Outlet } from "react-router-dom";
import { useAuthContext } from "../context/AuthContext";
import CircularLoader from "../components/CircularLoader";

const ProtectedRoute = () => {
	const { user, isAdmin, loading } = useAuthContext();

	if (loading) {
		return (
			<div className="flex min-h-dvh w-full items-center justify-center bg-dark">
				<CircularLoader label="Checking session..." />
			</div>
		);
	}

	if (!user) {
		return <Navigate to="/login" replace />;
	}

	if (isAdmin) {
		return <Navigate to="/admin" replace />;
	}

	return <Outlet />;
};

export default ProtectedRoute;

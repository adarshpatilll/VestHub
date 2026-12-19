import { Navigate, Outlet } from "react-router-dom";
import { useAuthContext } from "../context/AuthContext";
import CircularLoader from "../components/CircularLoader";

const ProtectedRoute = () => {
	const { user, loading } = useAuthContext();

	if (loading) {
		return (
			<div className="flex min-h-screen w-full items-center justify-center bg-dark">
				<CircularLoader label="Checking session..." />
			</div>
		);
	}

	if (!user) {
		return <Navigate to="/login" replace />;
	}

	return <Outlet />;
};

export default ProtectedRoute;

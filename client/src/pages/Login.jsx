import { useState } from "react";
import { Link, useNavigate } from "react-router-dom";
import { toast } from "sonner";
import { useAuthContext } from "../context/AuthContext";
import AuthLayout, {
   AuthField,
   AuthGoogle,
   AuthSubmit,
} from "../components/AuthLayout";

const Login = () => {
   const [email, setEmail] = useState("");
   const [password, setPassword] = useState("");
   const [errors, setErrors] = useState({ email: "", password: "" });

   const [isLoading, setIsLoading] = useState(false);

   const navigate = useNavigate();
   const { loginWithGoogle, loginUser } = useAuthContext();

   const validateForm = () => {
      let valid = true;
      const newErrors = { email: "", password: "" };

      if (!email.trim()) {
         newErrors.email = "Email is required";
         valid = false;
      } else if (!/\S+@\S+\.\S+/.test(email)) {
         newErrors.email = "Enter a valid email address";
         valid = false;
      }

      if (!password.trim()) {
         newErrors.password = "Password is required";
         valid = false;
      } else if (password.length < 6) {
         newErrors.password = "Password must be at least 6 characters";
         valid = false;
      }

      setErrors(newErrors);
      return valid;
   };

   const handleSubmit = async (e) => {
      e.preventDefault();
      if (!validateForm()) return;

      setIsLoading(true);
      try {
         await loginUser(email, password);
         navigate("/", { replace: true });
      } catch (error) {
         console.error("Error during login:", error);

         if (error.code === "auth/too-many-requests") {
            toast.error(
               "Too many attempts. Please reset your password or try again later.",
            );
         } else if (error.code === "auth/invalid-credential") {
            toast.error("Invalid credentials. Please try again.");
         } else {
            toast.error(error.message || "Error logging in. Please try again.");
         }
      } finally {
         setIsLoading(false);
         setEmail("");
         setPassword("");
      }
   };

   return (
      <AuthLayout
         title="Welcome back"
         description="Sign in to see your mutual fund portfolio."
         footer={
            <>
               New to VestHub?{" "}
               <Link to="/register" className="vh-auth-link">
                  Create an account
               </Link>
            </>
         }
      >
         <AuthGoogle onClick={loginWithGoogle} />
         <form onSubmit={handleSubmit} noValidate className="grid gap-3">
            <AuthField
               label="Email address"
               name="email"
               type="email"
               autoComplete="username"
               placeholder="you@example.com"
               value={email}
               onChange={(e) => setEmail(e.target.value)}
               error={errors.email}
               required
            />
            <AuthField
               label="Password"
               name="password"
               type="password"
               autoComplete="current-password"
               placeholder="Enter your password"
               value={password}
               onChange={(e) => setPassword(e.target.value)}
               error={errors.password}
               required
            />
            <Link
               to="/reset-password"
               className="vh-auth-link justify-self-end text-xs"
            >
               Forgot password?
            </Link>
            <AuthSubmit pending={isLoading} pendingLabel="Signing in…">
               Sign in
            </AuthSubmit>
         </form>
      </AuthLayout>
   );
};

export default Login;

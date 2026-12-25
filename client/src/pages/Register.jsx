import { useState } from "react";
import { Link } from "react-router-dom";
import { toast } from "sonner";
import { useAuthContext } from "../context/AuthContext";
import AuthLayout, {
   AuthField,
   AuthGoogle,
   AuthSubmit,
} from "../components/AuthLayout";

const Register = () => {
   const [name, setName] = useState("");
   const [email, setEmail] = useState("");
   const [password, setPassword] = useState("");
   const [confirmPassword, setConfirmPassword] = useState("");

   const [isLoading, setIsLoading] = useState(false);
   const [errors, setErrors] = useState({});

   const { registerUser, loginWithGoogle } = useAuthContext();

   const validateForm = () => {
      const newErrors = {};
      if (!name.trim()) newErrors.name = "Name is required";
      if (!email.trim()) {
         newErrors.email = "Email is required";
      } else if (!/\S+@\S+\.\S+/.test(email)) {
         newErrors.email = "Enter a valid email";
      }
      if (!password) {
         newErrors.password = "Password is required";
      } else if (password.length < 6) {
         newErrors.password = "Password must be at least 6 characters";
      }
      if (password !== confirmPassword) {
         newErrors.confirmPassword = "Passwords do not match";
      }
      setErrors(newErrors);
      return Object.keys(newErrors).length === 0;
   };

   const handleSubmit = async (e) => {
      e.preventDefault();
      if (!validateForm()) return;

      setIsLoading(true);
      try {
         await registerUser(email, password, name);
         toast.success("Registration successful");
         setName("");
         setEmail("");
         setPassword("");
         setConfirmPassword("");
      } catch (error) {
         if (error.code === "auth/invalid-email") {
            toast.error("Invalid email address");
         } else if (error.code === "auth/email-already-in-use") {
            toast.error("Email already in use");
         } else if (error.code === "auth/weak-password") {
            toast.error("Weak password. At least 6 characters required.");
         } else if (error.code === "auth/too-many-requests") {
            toast.error("Too many attempts. Try again later.");
         } else {
            toast.error("Error registering user");
         }
      } finally {
         setIsLoading(false);
      }
   };

   return (
      <AuthLayout
         title="Create your account"
         description="Start tracking your mutual funds with VestHub."
         footer={
            <>
               Already have an account?{" "}
               <Link to="/login" className="vh-auth-link">
                  Sign in
               </Link>
            </>
         }
      >
         <AuthGoogle onClick={loginWithGoogle} />
         <form onSubmit={handleSubmit} noValidate className="grid gap-3">
            <AuthField
               label="Full name"
               name="name"
               autoComplete="name"
               placeholder="Your name"
               value={name}
               onChange={(e) => setName(e.target.value)}
               error={errors.name}
               required
            />
            <AuthField
               label="Email address"
               name="email"
               type="email"
               autoComplete="email"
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
               autoComplete="new-password"
               placeholder="Enter your password"
               value={password}
               onChange={(e) => setPassword(e.target.value)}
               error={errors.password}
               required
            />
            <AuthField
               label="Confirm password"
               name="confirmPassword"
               type="password"
               autoComplete="new-password"
               placeholder="Re-enter your password"
               value={confirmPassword}
               onChange={(e) => setConfirmPassword(e.target.value)}
               error={errors.confirmPassword}
               required
            />
            <AuthSubmit pending={isLoading} pendingLabel="Creating account…">
               Create account
            </AuthSubmit>
         </form>
      </AuthLayout>
   );
};

export default Register;

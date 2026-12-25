import { useState } from "react";
import { Mail } from "lucide-react";
import { resetPassword } from "../firebase/data";
import AuthLayout, { AuthField, AuthSubmit } from "../components/AuthLayout";
import { toast } from "sonner";
import { Link, useNavigate } from "react-router-dom";

const ResetPassword = () => {
   const [email, setEmail] = useState("");
   const [loading, setLoading] = useState(false);
   const navigate = useNavigate();

   const handleReset = async (e) => {
      e.preventDefault();
      setLoading(true);

      try {
         const actionCodeSettings = {
            url: `${import.meta.env.VITE_DOMAIN}/new-password`,
            handleCodeInApp: true,
         };

         await resetPassword(email, actionCodeSettings);
         toast.success(
            "Password reset email sent! Check your inbox or Junk folder.",
         );
         navigate("/login", { replace: true });
      } catch (error) {
         console.error(error);
         toast.error(error.message);
      } finally {
         setLoading(false);
         setEmail("");
      }
   };

   return (
      <AuthLayout
         title="Reset your password"
         description="Enter your account email to request a password reset link."
         footer={
            <Link to="/login" className="vh-auth-link">
               ← Back to sign in
            </Link>
         }
      >
         <form onSubmit={handleReset} className="grid gap-3">
            <AuthField
               label="Email address"
               name="email"
               type="email"
               autoComplete="email"
               placeholder="you@example.com"
               value={email}
               onChange={(e) => setEmail(e.target.value)}
               required
            />
            <AuthSubmit pending={loading} pendingLabel="Sending…">
               Send reset link
            </AuthSubmit>
         </form>
      </AuthLayout>
   );
};

export default ResetPassword;

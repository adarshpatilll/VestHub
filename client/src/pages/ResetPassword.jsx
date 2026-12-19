import { useState } from "react";
import { sendPasswordResetEmail } from "firebase/auth";
import { auth } from "../firebase/firebase.config";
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

         await sendPasswordResetEmail(auth, email, actionCodeSettings);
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
      <div className="flex min-h-screen items-center justify-center bg-dark p-4">
         <div className="bg-surface max-xs:p-4 max-xs:max-w-xs w-full max-w-sm rounded-2xl border border-line p-6 shadow-xl sm:max-w-md">
            <h2 className="text-light max-xs:text-lg mb-4 text-xl font-bold">
               Reset Password
            </h2>
            <form onSubmit={handleReset} className="space-y-4">
               <input
                  type="email"
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  placeholder="Enter your email"
                  required
                  className="text-light max-xs:p-2 w-full rounded-lg border border-line bg-surface-raised p-3"
               />
               <button
                  type="submit"
                  disabled={loading}
                  className="text-on-action max-xs:p-2 w-full rounded-lg bg-action p-3 transition hover:bg-action-hover"
               >
                  {loading ? "Sending..." : "Send Reset Link"}
               </button>
            </form>
            <div className="max-xs:text-xs mt-6 text-center text-sm text-muted">
               Back to{" "}
               <Link
                  to="/login"
                  className="font-medium text-brand hover:underline"
               >
                  Login
               </Link>
            </div>
         </div>
      </div>
   );
};

export default ResetPassword;

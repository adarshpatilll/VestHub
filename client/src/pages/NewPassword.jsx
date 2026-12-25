import { useEffect, useState } from "react";
import { KeyRound } from "lucide-react";
import { Link, useSearchParams, useNavigate } from "react-router-dom";
import { toast } from "sonner";
import AuthLayout, { AuthField, AuthSubmit } from "../components/AuthLayout";
import { verifyResetCode, updateResetPassword } from "../firebase/data";

const NewPassword = () => {
   const [searchParams] = useSearchParams();
   const navigate = useNavigate();
   const oobCode = searchParams.get("oobCode");

   const [verification, setVerification] = useState(null);
   const [newPassword, setNewPassword] = useState("");
   const [confirmPassword, setConfirmPassword] = useState("");
   const [passwordError, setPasswordError] = useState("");
   const [loading, setLoading] = useState(false);

   useEffect(() => {
      if (!oobCode) {
         navigate("/login", { replace: true });
         return;
      }

      // Ignore stale verification results if the user opens another reset link.
      let active = true;
      verifyResetCode(oobCode)
         .then((email) => {
            if (active) setVerification({ code: oobCode, email });
         })
         .catch(() => {
            if (active) setVerification({ code: oobCode, email: null });
         });

      return () => {
         active = false;
      };
   }, [oobCode, navigate]);

   if (!oobCode) return null;

   const verified = verification?.code === oobCode;
   const email = verified ? verification.email : null;

   const handleNewPassword = async (e) => {
      e.preventDefault();
      if (!email || loading) return;

      if (newPassword !== confirmPassword) {
         setPasswordError("Passwords do not match.");
         return;
      }

      setPasswordError("");
      setLoading(true);
      try {
         await updateResetPassword(oobCode, newPassword);
         toast.success("Password reset successful");
         navigate("/login", { replace: true });
      } catch (error) {
         console.error(error);
         toast.error(error.message);
      } finally {
         setLoading(false);
      }
   };

   return (
      <AuthLayout
         title="Set a new password"
         description="Choose a new password for your VestHub account."
         icon={KeyRound}
         footer={
            <Link to="/login" className="vh-auth-link">
               ← Back to sign in
            </Link>
         }
      >
         {!verified && (
            <p role="status" className="text-muted text-sm">
               Checking your reset link…
            </p>
         )}

         {verified && !email && (
            <div className="grid gap-3 text-sm">
               <p role="alert" className="text-negative">
                  This reset link is invalid or has expired.
               </p>
               <Link
                  to="/reset-password"
                  className="vh-auth-link justify-self-start"
               >
                  Request a new reset link
               </Link>
            </div>
         )}

         {email && (
            <form onSubmit={handleNewPassword} className="grid gap-3">
               <p className="text-muted text-sm wrap-anywhere">
                  Resetting password for {email}
               </p>
               <AuthField
                  label="New password"
                  name="newPassword"
                  type="password"
                  autoComplete="new-password"
                  placeholder="Enter a new password"
                  value={newPassword}
                  onChange={(e) => {
                     setNewPassword(e.target.value);
                     setPasswordError("");
                  }}
                  required
               />
               <AuthField
                  label="Confirm new password"
                  name="confirmPassword"
                  type="password"
                  autoComplete="new-password"
                  placeholder="Re-enter your new password"
                  value={confirmPassword}
                  onChange={(e) => {
                     setConfirmPassword(e.target.value);
                     setPasswordError("");
                  }}
                  error={passwordError}
                  required
               />
               <AuthSubmit pending={loading} pendingLabel="Updating…">
                  Update password
               </AuthSubmit>
            </form>
         )}
      </AuthLayout>
   );
};

export default NewPassword;

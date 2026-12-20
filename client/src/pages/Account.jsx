import { useEffect, useState } from "react";
import { useAuthContext } from "../context/AuthContext";
import {
   getAllUsers,
   getRecipientsSharedByMe,
   getUserDetails,
   shareAllFunds,
   unshareFunds,
   updateSharedFunds,
   updateUserSharePermission,
} from "../firebase/data"; // fetch all users
import { Loader2, LogOut, User, Share2 } from "lucide-react";
import { Link } from "react-router-dom";
import Divider from "../components/Divider";
import Switch from "../components/Switch";
import { useTheme } from "../context/useTheme";
import { AnimatePresence, motion } from "framer-motion";
import { usePrefersReducedMotion } from "../hooks/usePrefersReducedMotion";
import SearchSelect from "../components/SearchSelect";
import ShareModal from "./../components/ShareModal";
import { toast } from "sonner";
import { useEditMode } from "../context/EditModeContext";
import { useAppLockContext } from "../hooks/useAppLock";
import { APP_LOCK_TIMING_OPTIONS, verifyAppLockPin } from "../lib/appLock";
import AppLockModal from "../components/AppLockModal";
import UnshareModal from "../components/UnshareModal";
import CircularLoader from "../components/CircularLoader";

const Account = () => {
   const { theme, setTheme } = useTheme();
   const reduceMotion = usePrefersReducedMotion();
   const { user, loading: authLoading, logoutUser } = useAuthContext();
   const [signingOut, setSigningOut] = useState(false);
   const [profile, setProfile] = useState(null);
   const [loading, setLoading] = useState(true);
   const [users, setUsers] = useState([]);
   const [selectedUser, setSelectedUser] = useState(null);
   const [imageError, setImageError] = useState(false);

   const [shareModalOpen, setShareModalOpen] = useState(false);
   const [unshareModalOpen, setUnshareModalOpen] = useState(false);

   const { isEditMode, toggleEditMode } = useEditMode();
   const {
      mobileSupported,
      enabled: appLockEnabled,
      graceMs: appLockGraceMs,
      biometricSupported,
      biometricEnabled,
      enableLock,
      disableLock,
      enableBiometric,
      disableBiometric,
   } = useAppLockContext();
   const [savingBiometric, setSavingBiometric] = useState(false);
   const [appLockModal, setAppLockModal] = useState({
      open: false,
      mode: "enable",
   });
   const [canShare, setCanShare] = useState(null);
   const [savingSharePermission, setSavingSharePermission] = useState(false);

   const [sharedRecipients, setSharedRecipients] = useState([]);
   const [unshareRecipient, setUnshareRecipient] = useState(null);
   const [loadingRecipients, setLoadingRecipients] = useState(true);
   const [showAllRecipients, setShowAllRecipients] = useState(false);

   // Fetch user profile and all users on mount for sharing
   useEffect(() => {
      const fetchProfile = async () => {
         if (user) {
            try {
               // Fetch current user details
               const details = await getUserDetails(user.uid);
               setProfile(details);
               setCanShare(details?.canShare || false);

               // Fetch all users except current user for sharing options
               const allUsers = await getAllUsers();

               const options = allUsers
                  .filter((u) => u.uid !== user.uid && u.canShare) // Exclude self and users who can't share
                  .map((u) => ({
                     value: u.uid,
                     label: u.name || u.email,
                  }));
               setUsers(options);
            } catch (err) {
               console.error("Error fetching user details:", err);
            } finally {
               setLoading(false);
            }
         } else {
            setLoading(false);
         }
      };

      fetchProfile();
   }, [user]);

   useEffect(() => {
      const fetchSharedRecipients = async () => {
         if (!user) return;
         try {
            setLoadingRecipients(true);
            const recipients = await getRecipientsSharedByMe();
            setSharedRecipients(recipients);
         } catch (err) {
            console.error("Error fetching shared recipients:", err);
         } finally {
            setLoadingRecipients(false);
         }
      };

      fetchSharedRecipients();
   }, [user]);

   // --- Update handler ---
   const handleUpdateSharedFunds = async (recipientId) => {
      try {
         toast.promise(updateSharedFunds(recipientId), {
            loading: "Updating shared funds...",
            success: (updatedCount) => {
               if (updatedCount > 0) {
                  return `${updatedCount} shared ${updatedCount === 1 ? "fund" : "funds"} updated successfully!`;
               } else {
                  return "No funds needed updating.";
               }
            },
            error: "Failed to update shared funds.",
         });
      } catch (err) {
         console.error(err);
         toast.error("Failed to update shared funds.");
      }
   };

   // --- Unshare handler ---
   const handleUnshareFunds = async (recipientId) => {
      try {
         toast.promise(unshareFunds(recipientId), {
            loading: "Unsharing funds...",
            success: (deleteCount) => {
               return `Unshared ${deleteCount} funds successfully!`;
            },
            error: "Failed to unshare funds.",
         });
         // remove from local state
         setSharedRecipients((prev) =>
            prev.filter((r) => r.uid !== recipientId),
         );
      } catch (err) {
         console.error(err);
         toast.error("Failed to unshare funds.");
      } finally {
         setUnshareModalOpen(false);
      }
   };

   if (authLoading || loading) {
      return <CircularLoader label="Loading Account..." compact={false} />;
   }

   if (!user) {
      return (
         <motion.div
            initial={{ opacity: 0, y: 30 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.5 }}
            className="bg-dark fixed top-1/2 left-1/2 flex -translate-x-1/2 -translate-y-1/2 flex-col items-center justify-center gap-1"
         >
            <p className="mb-4">You are not logged in.</p>
            <Link
               to="/login"
               className="text-on-action bg-action hover:bg-action-hover rounded-lg px-4 py-2 transition"
            >
               Go to Login
            </Link>
         </motion.div>
      );
   }

   const name = profile?.name || "Anonymous";
   const email = profile?.email || user.email || "No email set";
   const photoURL = !imageError ? user?.photoURL || profile?.photoURL : null;

   const initials = name
      .split(" ")
      .map((n) => n[0])
      .join("")
      .toUpperCase()
      .slice(0, 2);

   // --- Share funds action ---
   const handleShareFunds = async () => {
      if (!selectedUser.value) return;

      try {
         toast.promise(shareAllFunds(selectedUser.value), {
            loading: "Sharing funds...",
            success: (numberOfFundsShared) => {
               if (numberOfFundsShared === 0) {
                  return "No new funds to share.";
               } else {
                  setSharedRecipients((prev) => [
                     ...prev,
                     { uid: selectedUser.value, name: selectedUser.label },
                  ]);
                  // Remove selected user from dropdown options
                  setSelectedUser(null);
                  return `Funds shared successfully! ${numberOfFundsShared} funds shared.`;
               }
            },
            error: (error) => {
               if (error.message === "Recipient does not allow sharing") {
                  return "Recipient does not allow sharing.";
               } else if (error.message === "No funds to share") {
                  return "No funds to share.";
               }
            },
         });
      } catch {
         toast.error("Failed to share funds.");
      } finally {
         setShareModalOpen(false);
      }
   };

   // --- Toggle share permission ---
   const handleShareSwitch = async (newValue) => {
      if (savingSharePermission) return;

      setSavingSharePermission(true);
      setCanShare(newValue);
      try {
         const result = await updateUserSharePermission(newValue);
         if (result instanceof Error) throw result;
      } catch {
         setCanShare(canShare);
         toast.error("Failed to update share permission.");
      } finally {
         setSavingSharePermission(false);
      }
   };

   return (
      <>
         <div className="mx-auto max-w-5xl">
            <header className="mb-6">
               <p className="vh-label mb-2">PREFERENCES</p>
               <h1 className="vh-heading">Your account</h1>
               <p className="vh-subtitle mt-2 text-sm">
                  Profile, permissions and sharing in one place.
               </p>
            </header>
            <motion.div
               initial={{ opacity: 0, y: 40 }}
               animate={{ opacity: 1, y: 0 }}
               transition={{ duration: 0.6, ease: "easeOut" }}
               className="vh-panel relative flex w-full flex-col px-5 py-7 sm:px-8"
            >
               {/* Profile Section */}
               <motion.div
                  initial={{ opacity: 0, y: 20 }}
                  animate={{ opacity: 1, y: 0 }}
                  transition={{ duration: 0.6, delay: 0.2 }}
                  className="flex flex-col items-center gap-3 sm:flex-row sm:gap-5"
               >
                  {/* Profile Image */}
                  {photoURL ? (
                     <motion.img
                        src={photoURL}
                        alt="Profile"
                        onError={() => setImageError(true)}
                        initial={{ scale: 0.8, opacity: 0 }}
                        animate={{ scale: 1, opacity: 1 }}
                        transition={{ duration: 0.5, delay: 0.3 }}
                        whileHover={{ scale: 1.05 }}
                        className="border-brand h-16 w-16 rounded-full border-2 object-cover shadow-md md:h-20 md:w-20"
                     />
                  ) : (
                     <motion.div
                        // initial={{ scale: 0.8, opacity: 0 }}
                        // animate={{ scale: 1, opacity: 1 }}
                        // transition={{ duration: 0.5, delay: 0.3 }}
                        // whileHover={{ scale: 1.05 }}
                        className="border-brand bg-surface-raised flex h-16 w-16 items-center justify-center rounded-full border-2 shadow-md md:h-18 md:w-20"
                     >
                        {name !== "Anonymous" ? (
                           <span className="text-brand text-2xl font-bold md:text-3xl">
                              {initials}
                           </span>
                        ) : (
                           <User className="text-brand h-10 w-10 md:h-12 md:w-12" />
                        )}
                     </motion.div>
                  )}

                  {/* Name + Email */}
                  <div className="flex w-full min-w-0 flex-col items-center md:items-start">
                     <h2 className="text-light truncate text-base font-bold md:text-xl">
                        {name}
                     </h2>
                     <p className="text-muted max-w-full truncate text-sm md:text-base">
                        {email}
                     </p>
                  </div>
               </motion.div>

               <Divider className="my-5 md:my-6" />

               <motion.fieldset
                  initial={{ opacity: 0, y: 20 }}
                  animate={{ opacity: 1, y: 0 }}
                  transition={{ duration: 0.5, delay: 0.2 }}
                  className="mb-4 min-w-0"
               >
                  <legend className="text-light mb-2 text-sm font-semibold">
                     Appearance
                  </legend>
                  <div className="border-line bg-surface-raised relative inline-grid grid-cols-2 rounded-xl border p-1">
                     <motion.span
                        className="vh-appearance-indicator"
                        aria-hidden="true"
                        initial={false}
                        animate={{ x: theme === "dark" ? "100%" : "0%" }}
                        transition={
                           reduceMotion
                              ? { duration: 0 }
                              : { type: "spring", stiffness: 420, damping: 30 }
                        }
                     />
                     {[
                        ["light", "Light"],
                        ["dark", "Dark"],
                     ].map(([value, label]) => (
                        <label key={value} className="cursor-pointer">
                           <input
                              className="peer sr-only"
                              type="radio"
                              name="appearance"
                              value={value}
                              checked={theme === value}
                              onChange={() => setTheme(value)}
                           />
                           <span className="text-muted peer-checked:text-brand peer-focus-visible:outline-brand relative block rounded-lg px-4 py-2 text-center text-sm font-medium peer-focus-visible:outline-2 motion-safe:transition-colors">
                              {label}
                           </span>
                        </label>
                     ))}
                  </div>
               </motion.fieldset>

               {/* Switches */}
               <motion.div
                  initial={{ opacity: 0, y: 20 }}
                  animate={{ opacity: 1, y: 0 }}
                  transition={{ duration: 0.5, delay: 0.3 }}
                  className="vh-panel-soft space-y-4 p-5"
               >
                  {/* Edit Mode */}
                  <div className="flex items-center justify-between gap-2">
                     <p id="edit-mode-label" className="text-muted text-sm">
                        Turn on edit mode to modify or delete funds
                     </p>
                     <Switch
                        checked={isEditMode}
                        labelledBy="edit-mode-label"
                        onToggle={toggleEditMode}
                     />
                  </div>

                  {/* Share Permission */}
                  <div className="flex items-center justify-between gap-2">
                     <p
                        id="share-permission-label"
                        className="text-muted text-sm"
                     >
                        Permit other users to share funds with you
                     </p>
                     <Switch
                        onToggle={handleShareSwitch}
                        checked={canShare}
                        labelledBy="share-permission-label"
                        disabled={savingSharePermission}
                     />
                  </div>

                  {/* App Lock */}
                  {mobileSupported && (
                     <div className="border-line/60 space-y-2 border-t pt-4">
                        <div className="flex items-center justify-between gap-2">
                           <p
                              id="app-lock-label"
                              className="text-muted text-sm"
                           >
                              Require 4-digit PIN to open app on this device
                           </p>
                           <Switch
                              checked={appLockEnabled}
                              labelledBy="app-lock-label"
                              onToggle={(nextValue) =>
                                 setAppLockModal({
                                    open: true,
                                    mode: nextValue ? "enable" : "disable",
                                 })
                              }
                           />
                        </div>

                        {/* App Lock Details show only if app lock is enabled */}
                        <AnimatePresence initial={false}>
                           {appLockEnabled && (
                              <motion.div
                                 initial={
                                    reduceMotion
                                       ? false
                                       : { opacity: 0, height: 0 }
                                 }
                                 animate={{ opacity: 1, height: "auto" }}
                                 exit={
                                    reduceMotion
                                       ? { opacity: 0 }
                                       : { opacity: 0, height: 0 }
                                 }
                                 transition={
                                    reduceMotion
                                       ? { duration: 0 }
                                       : { duration: 0.2 }
                                 }
                                 className="space-y-3 overflow-hidden pt-1"
                              >
                                 <div className="flex flex-wrap items-center justify-between gap-2">
                                    <span className="text-muted text-xs">
                                       Auto-lock:{" "}
                                       <span className="text-light font-medium">
                                          {APP_LOCK_TIMING_OPTIONS.find(
                                             (o) => o.value === appLockGraceMs,
                                          )?.label || "30 seconds"}
                                       </span>
                                    </span>
                                    <button
                                       type="button"
                                       onClick={() =>
                                          setAppLockModal({
                                             open: true,
                                             mode: "change",
                                          })
                                       }
                                       className="text-brand text-xs font-medium hover:underline"
                                    >
                                       Change PIN / Timing
                                    </button>
                                 </div>

                                 {biometricSupported && (
                                    <div className="flex items-center justify-between gap-2">
                                       <p
                                          id="biometric-lock-label"
                                          className="text-muted text-xs sm:text-sm"
                                       >
                                          Use Fingerprint / Face ID to unlock
                                       </p>
                                       <Switch
                                          checked={biometricEnabled}
                                          labelledBy="biometric-lock-label"
                                          disabled={savingBiometric}
                                          onToggle={async (nextValue) => {
                                             if (savingBiometric) return;
                                             if (!nextValue) {
                                                disableBiometric();
                                                toast.success(
                                                   "Biometric unlock disabled",
                                                );
                                                return;
                                             }
                                             setSavingBiometric(true);
                                             try {
                                                await enableBiometric();
                                                toast.success(
                                                   "Biometric unlock enabled",
                                                );
                                             } catch (err) {
                                                if (
                                                   err?.name ===
                                                      "NotAllowedError" ||
                                                   err?.name === "AbortError"
                                                ) {
                                                   toast.error(
                                                      "Biometric setup cancelled",
                                                   );
                                                } else {
                                                   toast.error(
                                                      "Could not enable biometric unlock",
                                                   );
                                                }
                                             } finally {
                                                setSavingBiometric(false);
                                             }
                                          }}
                                       />
                                    </div>
                                 )}
                              </motion.div>
                           )}
                        </AnimatePresence>
                     </div>
                  )}
               </motion.div>

               <Divider className="my-5 md:my-6" />

               {/* Shared Recipients */}
               <motion.div
                  initial={{ opacity: 0, y: 20 }}
                  animate={{ opacity: 1, y: 0 }}
                  transition={{ duration: 0.5, delay: 0.4 }}
                  className="flex flex-col gap-3"
               >
                  <h3 className="text-light text-base font-semibold md:text-lg">
                     Shared Recipients
                  </h3>

                  {loadingRecipients ? (
                     <Loader2 className="text-brand h-6 w-6 animate-spin" />
                  ) : sharedRecipients.length === 0 ? (
                     <p className="text-muted text-sm">
                        No shared recipients yet.
                     </p>
                  ) : (
                     <>
                        <AnimatePresence>
                           {(showAllRecipients
                              ? sharedRecipients
                              : sharedRecipients.slice(0, 2)
                           ).map((recipient) => (
                              <motion.div
                                 key={recipient.uid}
                                 initial={{ opacity: 0, y: 10 }}
                                 animate={{ opacity: 1, y: 0 }}
                                 exit={{ opacity: 0, y: -10 }}
                                 transition={{ duration: 0.3 }}
                                 className="border-line flex flex-col items-center justify-between gap-1 rounded-lg border px-3 py-2 sm:flex-row"
                              >
                                 <span className="text-light truncate text-sm max-sm:max-w-40 sm:text-base">
                                    {recipient.name || recipient.email}
                                 </span>

                                 <div className="flex gap-2">
                                    {/* Update Button */}
                                    <motion.button
                                       whileTap={{ scale: 0.95 }}
                                       whileHover={{ scale: 1.05 }}
                                       onClick={() =>
                                          handleUpdateSharedFunds(recipient.uid)
                                       }
                                       className="text-light rounded-lg border border-blue-500/35 bg-blue-500/10 px-2 py-1 text-xs transition-colors hover:bg-blue-500/20 sm:text-sm"
                                    >
                                       Update
                                    </motion.button>

                                    {/* Unshare Button */}
                                    <motion.button
                                       whileTap={{ scale: 0.95 }}
                                       whileHover={{ scale: 1.05 }}
                                       onClick={() => {
                                          setUnshareModalOpen(true);
                                          setUnshareRecipient(recipient);
                                       }}
                                       className="text-light border-negative/35 rounded-lg border bg-red-500/10 px-2 py-1 text-xs transition-colors hover:bg-red-500/20 sm:text-sm"
                                    >
                                       Unshare
                                    </motion.button>
                                 </div>
                              </motion.div>
                           ))}
                        </AnimatePresence>

                        {sharedRecipients.length > 2 && (
                           <motion.button
                              whileHover={{ scale: 1.05 }}
                              whileTap={{ scale: 0.95 }}
                              onClick={() =>
                                 setShowAllRecipients((prev) => !prev)
                              }
                              className="text-brand mt-2 self-start text-sm hover:underline"
                           >
                              {showAllRecipients ? "Show Less" : "Show More..."}
                           </motion.button>
                        )}
                     </>
                  )}
               </motion.div>

               <Divider className="my-5 md:my-6" />

               {/* Share Funds Section */}
               <motion.div
                  initial={{ opacity: 0, y: 20 }}
                  animate={{ opacity: 1, y: 0 }}
                  transition={{ duration: 0.5, delay: 0.5 }}
                  className="flex flex-col gap-3"
               >
                  <h3 className="text-light text-base font-semibold sm:text-lg">
                     Share Your Funds
                  </h3>

                  <SearchSelect
                     label="Investor's name"
                     options={users.filter(
                        (u) =>
                           !sharedRecipients
                              .map((r) => r.uid)
                              .includes(u.value),
                     )} // List of users to share funds with except shared recipients
                     value={
                        selectedUser
                           ? users.find((u) => u.value === selectedUser.value)
                                ?.label
                           : ""
                     }
                     defaultValue="Select investor"
                     onChange={(opt) => setSelectedUser(opt)}
                     forOnChangeReturnsObject={true}
                     autoFocus={false}
                  />

                  <motion.button
                     onClick={() => setShareModalOpen(true)}
                     disabled={!selectedUser}
                     className={`text-on-action bg-action flex items-center justify-center gap-2 rounded-lg px-4 py-2 transition ${
                        selectedUser ? "hover:bg-action-hover" : ""
                     } disabled:cursor-not-allowed disabled:opacity-50`}
                  >
                     <Share2 className="h-5 w-5" /> Share Funds
                  </motion.button>
               </motion.div>

               <Divider className="my-5 md:my-6" />

               <div className="flex items-center justify-between gap-3 md:justify-center">
                  {/* Back / Home */}
                  <motion.div
                     className="text-muted text-center text-sm"
                     initial={{ opacity: 0, y: 20 }}
                     animate={{ opacity: 1, y: 0 }}
                     transition={{ duration: 0.5, delay: 0.6 }}
                  >
                     <Link
                        to="/"
                        className="text-brand font-medium hover:underline"
                     >
                        <span className="text-light/80">Go to</span> Home
                     </Link>
                  </motion.div>

                  {/* Sign Out (Phone View Only) */}
                  <motion.div
                     initial={reduceMotion ? false : { opacity: 0, y: 20 }}
                     animate={{ opacity: 1, y: 0 }}
                     transition={
                        reduceMotion
                           ? { duration: 0 }
                           : { duration: 0.5, delay: 0.6 }
                     }
                     className="md:hidden"
                  >
                     <motion.button
                        type="button"
                        whileTap={reduceMotion ? undefined : { scale: 0.98 }}
                        onClick={async () => {
                           setSigningOut(true);
                           try {
                              await logoutUser();
                              toast.success("Signed out successfully");
                           } catch {
                              toast.error(
                                 "Could not sign out. Please try again.",
                              );
                           } finally {
                              setSigningOut(false);
                           }
                        }}
                        disabled={signingOut}
                        className="border-negative/35 text-vh-red flex w-full items-center justify-center gap-2 rounded-lg border bg-red-500/10 px-4 py-2.5 text-sm font-medium transition-colors hover:bg-red-500/20 disabled:cursor-not-allowed disabled:opacity-50"
                     >
                        {signingOut ? (
                           <Loader2 className="h-4 w-4 animate-spin" />
                        ) : (
                           <LogOut className="h-4 w-4" />
                        )}
                        {signingOut ? "Signing out..." : "Sign out"}
                     </motion.button>
                  </motion.div>
               </div>
            </motion.div>
         </div>

         {shareModalOpen && (
            <ShareModal
               value={selectedUser.label}
               onConfirm={handleShareFunds}
               onCancel={() => setShareModalOpen(false)}
            />
         )}

         {unshareModalOpen && (
            <UnshareModal
               recipient={unshareRecipient}
               onConfirm={handleUnshareFunds}
               onCancel={() => setUnshareModalOpen(false)}
            />
         )}

         <AppLockModal
            open={appLockModal.open}
            mode={appLockModal.mode}
            initialGraceMs={appLockGraceMs}
            onVerifyCurrent={(pin) => verifyAppLockPin(user?.uid, pin)}
            onEnable={enableLock}
            onDisable={disableLock}
            onCancel={() =>
               setAppLockModal((prev) => ({ ...prev, open: false }))
            }
         />
      </>
   );
};

export default Account;

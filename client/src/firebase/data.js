import {
   doc,
   setDoc,
   collection,
   addDoc,
   getDocs,
   getDoc,
   updateDoc,
   deleteDoc,
   query,
   where,
   increment,
   writeBatch,
   serverTimestamp,
   arrayUnion,
   limit,
   arrayRemove,
   onSnapshot,
   orderBy,
} from "firebase/firestore";
import { auth, db } from "./firebase.config";
import {
   confirmPasswordReset,
   createUserWithEmailAndPassword,
   GoogleAuthProvider,
   sendPasswordResetEmail,
   signInWithEmailAndPassword,
   signInWithPopup,
   signOut,
   verifyPasswordResetCode,
} from "firebase/auth";

// Authentication

const googleProvider = new GoogleAuthProvider();

export const loginWithGoogle = async () => {
   // Sign in with Google
   const result = await signInWithPopup(auth, googleProvider);
   const user = result.user;

   // Check if user exists in Firestore
   const userRef = doc(db, "users", user.uid);
   const userSnap = await getDoc(userRef);

   if (!userSnap.exists()) {
      // Save user data if new
      await setDoc(userRef, {
         uid: user.uid,
         name: user.displayName,
         email: user.email,
         photoURL: user.photoURL,
         provider: "google",
         createdAt: new Date(),
      });
   }
   return user;
};

export const registerUser = async (email, password, name) => {
   if (!email) throw new Error("No email provided");
   if (!password) throw new Error("No password provided");
   if (!name) throw new Error("No name provided");

   // Create user in Firebase Authentication
   const userCredential = await createUserWithEmailAndPassword(
      auth,
      email,
      password,
   );
   const user = userCredential.user;

   // Store additional details in Firestore
   await setDoc(doc(db, "users", user.uid), {
      uid: user.uid,
      name: name,
      email: user.email,
      createdAt: new Date(),
      photoURL: null,
      provider: "emailAndPassword",
      canShare: false,
   });
   return user;
};

export const loginUser = async (email, password) => {
   if (!email) throw new Error("No email provided");
   if (!password) throw new Error("No password provided");

   const userCredential = await signInWithEmailAndPassword(
      auth,
      email,
      password,
   );
   return userCredential.user;
};

export const logoutUser = async () => {
   localStorage.removeItem("senderId");
   await signOut(auth);
};

export const resetPassword = async (email, actionCodeSettings) => {
   await sendPasswordResetEmail(auth, email, actionCodeSettings);
   return true;
};

export const verifyResetCode = (code) => verifyPasswordResetCode(auth, code);

export const updateResetPassword = (code, password) =>
   confirmPasswordReset(auth, code, password);

// Firestore

// ----------User----------

export const getUserDetails = async (uid) => {
   if (!uid) {
      const user = auth.currentUser;
      if (!user) return null;
      uid = user.uid;
   }

   const docRef = await getDoc(doc(db, "users", uid));

   if (!docRef.exists()) {
      return null;
   }

   return docRef.data();
};

// --- Update user share permission ---
export const updateUserSharePermission = async (canShare) => {
   const user = auth.currentUser;
   if (!user) return new Error("No user is logged in");
   const uid = user.uid;

   const userRef = doc(db, "users", uid);
   await updateDoc(userRef, { canShare: canShare });
};

// ------------------- Shared Funds -------------------

// Fetch all users (for SearchSelect options)
export const getAllUsers = async () => {
   const usersRef = collection(db, "users");
   const snap = await getDocs(usersRef);

   return snap.docs.map((d) => ({
      uid: d.id,
      ...d.data(),
   }));
};

// Share all funds with another user
export const shareAllFunds = async (recipientId) => {
   const user = auth.currentUser;
   if (!user) throw new Error("No user is logged in");

   if (!recipientId) throw new Error("No recipient id provided");

   // Get current user details
   const userDetails = await getUserDetails(user.uid);

   // Get all funds of the current user
   const fundsRef = collection(db, "users", user.uid, "funds");
   const fundsSnap = await getDocs(fundsRef);

   if (fundsSnap.empty) throw new Error("No funds to share");

   // Check if recipient allows sharing
   const recipientRef = doc(db, "users", recipientId);
   const recipientSnap = await getDoc(recipientRef);

   if (!recipientSnap.exists() || !recipientSnap.data().canShare) {
      throw new Error("Recipient does not allow sharing");
   }

   const funds = fundsSnap.docs.map((d) => ({
      id: d.id,
      ...d.data(),
   }));

   // Check already shared funds
   const alreadySharedRef = collection(
      db,
      "users",
      recipientId,
      "sharedFunds",
      user.uid,
      "funds",
   );
   const alreadySharedSnap = await getDocs(alreadySharedRef);
   const alreadyShared = alreadySharedSnap.docs.map((d) => ({
      id: d.id,
      ...d.data(),
   }));

   const fundsToShare = funds.filter((fund) => {
      return !alreadyShared.some((shared) => shared.id === fund.id);
   });

   if (fundsToShare.length === 0) {
      return 0;
   }

   // 🔥 Ensure parent doc exists: /sharedFunds/{senderUid}
   const senderDocRef = doc(
      db,
      "users",
      recipientId,
      "sharedFunds",
      user.uid,
   );
   await setDoc(
      senderDocRef,
      {
         createdAt: serverTimestamp(),
         senderUid: userDetails.uid,
         senderName: userDetails.name,
         senderEmail: userDetails.email,
      },
      { merge: true },
   );

   // Process in chunks of 30
   for (let i = 0; i < fundsToShare.length; i += 30) {
      const chunk = fundsToShare.slice(i, i + 30);
      const batch = writeBatch(db);

      chunk.forEach((fundData) => {
         const fundDocRef = doc(
            db,
            "users",
            recipientId,
            "sharedFunds",
            user.uid,
            "funds",
            fundData.id,
         );

         batch.set(fundDocRef, {
            ...fundData,
            sharedBy: { uid: user.uid, email: user.email },
            sharedAt: serverTimestamp(),
         });
      });

      await batch.commit();
   }

   // Add recipient id to sender profile
   const userRef = doc(db, "users", user.uid);
   await updateDoc(userRef, {
      sharedWith: arrayUnion(recipientId),
   });

   return fundsToShare.length;
};

// Get all senders who shared with the current user
export const getSendersWhoSharedWithMe = async () => {
   const user = auth.currentUser;
   if (!user) throw new Error("No user is logged in");

   // Path: /users/{currentUser}/sharedFunds
   const sharedFundsRef = collection(db, "users", user.uid, "sharedFunds");
   const snap = await getDocs(sharedFundsRef);

   if (snap.empty) return [];

   // Each docId = senderId who shared with me
   const recipients = snap.docs.map((doc) => ({
      senderId: doc.id,
      ...doc.data(), // optional metadata (e.g. name/email if you stored it)
   }));

   return recipients;
};

// Get all funds by sender Id
export const getSharedFundsBySenderId = async (senderId) => {
   const user = auth.currentUser;
   if (!user) throw new Error("No user is logged in");

   if (!senderId) throw new Error("No senderId provided");

   const fundsRef = collection(
      db,
      "users",
      user.uid,
      "sharedFunds",
      senderId,
      "funds",
   );
   const snap = await getDocs(fundsRef);

   if (snap.empty) return [];

   return snap.docs.map((d) => ({ id: d.id, ...d.data() }));
};

// Edit shared funds
export const editSharedFund = async (senderId, fundId, data) => {
   const user = auth.currentUser;

   if (!user) throw new Error("No user is logged in");
   if (!senderId && !fundId) throw new Error("No senderId or fundId provided");
   if (!data) throw new Error("No data provided");

   try {
      const fundRef = doc(
         db,
         "users",
         user.uid,
         "sharedFunds",
         senderId,
         "funds",
         fundId,
      );

      await updateDoc(fundRef, {
         ...data,
         updatedAt: serverTimestamp(),
      });

      return true;
   } catch (error) {
      console.error("Error editing shared fund:", error);
      throw error;
   }
};

// Get recipients with whom the logged-in user has shared funds
export const getRecipientsSharedByMe = async () => {
   const user = auth.currentUser;
   if (!user) throw new Error("No user is logged in");

   const userSnap = await getDoc(doc(db, "users", user.uid));
   const sharedWith = userSnap.data()?.sharedWith || [];

   const recipients = await Promise.all(
      sharedWith.map(async (recipientId) => {
         const recipientRef = doc(db, "users", recipientId);
         const recipientSnap = await getDoc(recipientRef);
         return { id: recipientId, ...recipientSnap.data() };
      }),
   );
   return recipients;
};

// Update shared funds
export const updateSharedFunds = async (recipientId) => {
   const user = auth.currentUser;
   if (!user) throw new Error("No user is logged in");

   if (!recipientId) throw new Error("No recipient id provided");

   // Calculate the total number of funds to update base on current user's funds updatedAt and sharedAt timestamps
   const fundsToUpdate = [];

   const currentUserFundsRef = collection(db, "users", user.uid, "funds");
   const currentUserSnap = await getDocs(currentUserFundsRef);

   const sharedFundsRef = collection(
      db,
      "users",
      recipientId,
      "sharedFunds",
      user.uid,
      "funds",
   );
   const sharedFundsSnap = await getDocs(sharedFundsRef);

   const currentUserFundsMap = {};
   const sharedFundsMap = {};

   currentUserSnap.docs.forEach((doc) => {
      currentUserFundsMap[doc.id] = doc.data();
   });

   sharedFundsSnap.docs.forEach((doc) => {
      sharedFundsMap[doc.id] = doc.data();
   });

   for (const [id, data] of Object.entries(currentUserFundsMap)) {
      const sharedData = sharedFundsMap[id];

      if (sharedData) {
         // Compare timestamps and decide if update is needed
         if (data.updatedAt > sharedData.sharedAt) {
            fundsToUpdate.push({ id, ...data });
         }
      }
   }

   // Update the shared funds for the recipient and update sharedAt timestamp
   const batch = writeBatch(db);

   fundsToUpdate.forEach((fund) => {
      const fundRef = doc(
         db,
         "users",
         recipientId,
         "sharedFunds",
         user.uid,
         "funds",
         fund.id,
      );
      batch.set(fundRef, { ...fund, sharedAt: serverTimestamp() });
   });
   await batch.commit();

   return fundsToUpdate.length;
};

// Unshare shared funds
export const unshareFunds = async (recipientId) => {
   const user = auth.currentUser;
   if (!user) throw new Error("No user is logged in");

   if (!recipientId) throw new Error("No recipient id provided");

   const sharedCollectionRef = collection(
      db,
      "users",
      recipientId,
      "sharedFunds",
      user.uid,
      "funds",
   );

   let deleteCount = 0;
   let hasMore = true;

   // Delete all docs under /funds in chunks of 30
   while (hasMore) {
      const q = query(sharedCollectionRef, limit(30));
      const snap = await getDocs(q);

      if (snap.empty) {
         hasMore = false;
         break;
      }

      const batch = writeBatch(db);

      snap.docs.forEach((doc) => {
         batch.delete(doc.ref);
         deleteCount++;
      });

      await batch.commit();

      if (snap.size < 30) {
         hasMore = false;
      }
   }

   // ✅ Remove parent sender doc if empty
   const senderDocRef = doc(
      db,
      "users",
      recipientId,
      "sharedFunds",
      user.uid,
   );
   const fundsLeftSnap = await getDocs(collection(senderDocRef, "funds"));

   if (fundsLeftSnap.empty) {
      await deleteDoc(senderDocRef);
   }

   // ✅ Also remove recipientId from sender's sharedWith array
   const userRef = doc(db, "users", user.uid);
   await updateDoc(userRef, {
      sharedWith: arrayRemove(recipientId),
   });

   return deleteCount;
};

// ------------------- Funds -------------------

// Get all funds for logged in user
export const getFunds = async () => {
   const user = auth.currentUser;
   if (!user) throw new Error("No user is logged in");

   try {
      const fundsRef = collection(db, "users", user.uid, "funds");
      const fundsSnap = await getDocs(fundsRef);

      return fundsSnap.docs.map((d) => ({ id: d.id, ...d.data() }));
   } catch (error) {
      console.error("Error fetching funds:", error);
      throw error;
   }
};

// Get all categories for logged in user
export const getCategory = async () => {
   const user = auth.currentUser;
   if (!user) throw new Error("No user is logged in");

   try {
      const categoryRef = collection(db, "users", user.uid, "categories");
      const categorySnap = await getDocs(categoryRef);

      return categorySnap.docs.map((d) => ({ id: d.id, ...d.data() }));
   } catch (error) {
      console.error("Error fetching categories:", error);
      throw error;
   }
};

const fetchWithTimeout = async (url, timeoutMs = 8000) => {
   const controller = new AbortController();
   const timer = setTimeout(() => controller.abort(), timeoutMs);
   try {
      return await fetch(url, { signal: controller.signal });
   } finally {
      clearTimeout(timer);
   }
};

// Fetch All data from API this returns all data about MF : Custom API
export const fetchAllDataFromApi = async () => {
   try {
      const res = await fetchWithTimeout(import.meta.env.VITE_NAV_DATA_API, 8000);
      const json = await res.json();

      if (!json?.data || !Array.isArray(json.data)) {
         throw new Error("Invalid data format from API");
      }

      return json.data; // Return the array of fund data [0: { schemeName, amfiCode, latestNav, navDate, isin1, isin2 }, ...]
   } catch (err) {
      console.error("Error fetching NAVs:", err);
      return [];
   }
};

// Fetch All NAVs from API this returns all NAVs about MF : Custom API
export const fetchAllNAVs = async () => {
   try {
      const res = await fetchWithTimeout(import.meta.env.VITE_NAV_DATA_API, 8000);
      const json = await res.json();

      if (!json?.data || !Array.isArray(json.data)) {
         throw new Error("Invalid data format from API");
      }

      // Normalize data to a map for quick lookup
      const navMap = {};

      json.data.forEach((item) => {
         // Add by scheme name (lowercase)
         navMap[item.schemeName.toLowerCase()] = {
            latestNav: item.latestNav,
            navDate: item.navDate,
         };

         // Add by AMFI code if available
         if (item.amfiCode) {
            navMap[item.amfiCode] = {
               latestNav: item.latestNav,
               navDate: item.navDate,
               schemeName: item.schemeName,
            };
         }
      });

      return navMap; // { "xyz fund": { latestNav: 123, navDate: "12 12 1234" }, "12345": { latestNav: 123, navDate: "12 12 1234" }, ... }
   } catch (err) {
      console.error("Error fetching NAVs:", err);
      return {};
   }
};

// Add new fund
export const addFund = async (fundData) => {
   const user = auth.currentUser;
   if (!user) throw new Error("No user is logged in");

   if (!fundData) throw new Error("No fund data provided");

   const userRef = doc(db, "users", user.uid);

   // for add fund
   const fundsRef = collection(userRef, "funds");
   const fundDocRef = await addDoc(fundsRef, {
      ...fundData,
      createdAt: new Date(),
   });

   // for add category
   const categoryRef = collection(userRef, "categories");
   const q = query(categoryRef, where("name", "==", fundData.category));
   const snap = await getDocs(q);

   if (snap.empty) {
      // if category doesn't exist, create it
      await addDoc(categoryRef, {
         name: fundData.category,
         count: 1,
         createdAt: new Date(),
      });
   } else {
      // if category exists, increment the count
      const categoryDocRef = snap.docs[0].ref;
      await updateDoc(categoryDocRef, {
         count: increment(1),
      });
   }

   return {
      id: fundDocRef.id,
      ...fundData,
   };
};

// Edit fund
export const editFund = async (fundId, updatedData) => {
   const user = auth.currentUser;
   if (!user) throw new Error("No user is logged in");

   if (!fundId) throw new Error("No fund id provided");
   if (!updatedData) throw new Error("No updated data provided");

   const fundRef = doc(db, "users", user.uid, "funds", fundId);

   // Get current fund before update (to know old category)
   const oldSnap = await getDoc(fundRef);

   if (!oldSnap.exists()) throw new Error("Fund not found");

   const oldData = oldSnap.data();

   // --- Update fund itself ---
   await updateDoc(fundRef, {
      ...updatedData,
      updatedAt: serverTimestamp(),
   });

   // --- If category changed, adjust category counts ---
   if (updatedData.category && updatedData.category !== oldData.category) {
      const oldCatQuery = query(
         collection(db, "users", user.uid, "categories"),
         where("name", "==", oldData.category),
      );
      const oldCatSnap = await getDocs(oldCatQuery);

      if (!oldCatSnap.empty) {
         const oldCatDocRef = oldCatSnap.docs[0].ref;
         const currentCount = oldCatSnap.docs[0].data().count || 1;

         if (currentCount > 1) {
            // Decrement count for old category
            await updateDoc(oldCatDocRef, {
               count: increment(-1),
               updatedAt: serverTimestamp(),
            });
         } else {
            // If no more funds in old category, delete it
            await deleteDoc(oldCatDocRef);
         }
      }

      const catRef = collection(db, "users", user.uid, "categories");
      const q = query(catRef, where("name", "==", updatedData.category));
      const newCatSnap = await getDocs(q);

      if (newCatSnap.empty) {
         // If new category doesn't exist, create it
         await addDoc(catRef, {
            name: updatedData.category,
            count: 1,
            createdAt: new Date(),
         });
      } else {
         // If category exists, increment the count
         await updateDoc(newCatSnap.docs[0].ref, {
            count: increment(1),
            updatedAt: serverTimestamp(),
         });
      }
   }

   // Return updated data
   return { id: fundId, ...updatedData };
};

// Delete fund
export const deleteFund = async (fundId) => {
   const user = auth.currentUser;
   if (!user) throw new Error("No user is logged in");

   if (!fundId) throw new Error("No fund id provided");

   const userRef = doc(db, "users", user.uid);
   const fundRef = doc(userRef, "funds", fundId);

   // Get the fund to find its category
   const fundSnap = await getDoc(fundRef);
   if (!fundSnap.exists()) throw new Error("Fund not found");

   const fundData = fundSnap.data();
   const categoryName = fundData.category;

   // Delete the fund
   await deleteDoc(fundRef);

   // Update the category count
   const categoryRef = collection(userRef, "categories");
   const q = query(categoryRef, where("name", "==", categoryName));
   const catSnap = await getDocs(q);

   if (!catSnap.empty) {
      const catDocRef = catSnap.docs[0].ref;
      const currentCount = catSnap.docs[0].data().count || 1;

      if (currentCount > 1) {
         // Decrement count
         await updateDoc(catDocRef, { count: increment(-1) });
      } else {
         // Optional: delete category if no funds left
         await deleteDoc(catDocRef);
      }
   }
};

// ------------------- Admin & App Config -------------------

const envMaintenanceEnabled =
   import.meta.env.VITE_MAINTENANCE_MODE === "true";

export const checkIsAdmin = async (uid) => {
   if (!uid) return false;
   try {
      const adminSnap = await getDoc(doc(db, "admins", uid));
      return adminSnap.exists();
   } catch {
      return false;
   }
};

export const subscribeMaintenanceConfig = (callback) =>
   onSnapshot(
      doc(db, "appConfig", "maintenance"),
      (snapshot) => {
         const data = snapshot.exists() ? snapshot.data() : {};
         const rawEtaTs = data.etaTimestamp;
         const etaTimestamp =
            rawEtaTs && typeof rawEtaTs.toDate === "function"
               ? rawEtaTs.toDate()
               : rawEtaTs
                 ? new Date(rawEtaTs)
                 : null;
         callback({
            enabled: Boolean(data.enabled) || envMaintenanceEnabled,
            title: data.title || "We'll be right back",
            message:
               data.message ||
               "VestHub is currently undergoing scheduled maintenance. Your portfolio and funds are safe.",
            eta: data.eta || "",
            etaTimestamp:
               etaTimestamp && !Number.isNaN(etaTimestamp.getTime())
                  ? etaTimestamp
                  : null,
         });
      },
      () => {
         callback({
            enabled: envMaintenanceEnabled,
            title: "We'll be right back",
            message:
               "VestHub is currently undergoing scheduled maintenance. Your portfolio and funds are safe.",
            eta: "",
            etaTimestamp: null,
         });
      },
   );

export const subscribeBannerConfig = (callback) =>
   onSnapshot(
      doc(db, "appConfig", "banner"),
      (snapshot) => {
         const data = snapshot.exists() ? snapshot.data() : {};
         const rawExpiresAt = data.expiresAt;
         const expiresAt =
            rawExpiresAt && typeof rawExpiresAt.toDate === "function"
               ? rawExpiresAt.toDate()
               : rawExpiresAt
                 ? new Date(rawExpiresAt)
                 : null;
         callback({
            enabled: Boolean(data.enabled),
            type: data.type === "warning" ? "warning" : "info",
            message: data.message || "",
            expiresAt:
               expiresAt && !Number.isNaN(expiresAt.getTime())
                  ? expiresAt
                  : null,
         });
      },
      () => {
         callback({
            enabled: false,
            type: "info",
            message: "",
            expiresAt: null,
         });
      },
   );

export const subscribeUserStatus = (uid, callback) => {
   if (!uid) return () => {};
   return onSnapshot(
      doc(db, "users", uid),
      (snapshot) => {
         const data = snapshot.exists() ? snapshot.data() : {};
         const rawUntil = data.bannedUntil;
         const bannedUntil =
            rawUntil && typeof rawUntil.toDate === "function"
               ? rawUntil.toDate()
               : rawUntil
                 ? new Date(rawUntil)
                 : null;
         callback({
            status: data.status || "active",
            banReason: data.banReason || "",
            bannedUntil,
         });
      },
      () => {
         callback({ status: "active", banReason: "", bannedUntil: null });
      },
   );
};

export const updateMaintenanceConfig = async ({
   enabled,
   title,
   message,
   eta,
   etaTimestamp = null,
}) => {
   await setDoc(
      doc(db, "appConfig", "maintenance"),
      {
         enabled: Boolean(enabled),
         title: String(title ?? "").trim() || "We'll be right back",
         message:
            String(message ?? "").trim() ||
            "VestHub is currently undergoing scheduled maintenance.",
         eta: String(eta ?? "").trim(),
         etaTimestamp: etaTimestamp ?? null,
         updatedAt: serverTimestamp(),
      },
      { merge: true },
   );
};

export const updateBannerConfig = async ({
   enabled,
   type,
   message,
   expiresAt = null,
}) => {
   await setDoc(
      doc(db, "appConfig", "banner"),
      {
         enabled: Boolean(enabled),
         type: type === "warning" ? "warning" : "info",
         message: String(message ?? "").trim(),
         expiresAt: expiresAt ?? null,
         updatedAt: serverTimestamp(),
      },
      { merge: true },
   );
};

export const getAdminUsersAndStats = async () => {
   const usersSnap = await getDocs(collection(db, "users"));
   const rawUsers = usersSnap.docs.map((docSnap) => ({
      id: docSnap.id,
      ...docSnap.data(),
   }));

   const users = await Promise.all(
      rawUsers.map(async (u) => {
         let fundCount = 0;
         try {
            const fundsSnap = await getDocs(
               collection(db, "users", u.id, "funds"),
            );
            fundCount = fundsSnap.size;
         } catch {
            fundCount = 0;
         }
         return { ...u, fundCount };
      }),
   );

   const now = Date.now();
   let activeUsers = 0;
   let bannedUsers = 0;
   let disabledUsers = 0;
   let totalFunds = 0;

   for (const u of users) {
      totalFunds += u.fundCount || 0;
      const until =
         u.bannedUntil && typeof u.bannedUntil.toDate === "function"
            ? u.bannedUntil.toDate().getTime()
            : u.bannedUntil
              ? new Date(u.bannedUntil).getTime()
              : null;
      if (u.status === "disabled") {
         disabledUsers += 1;
      } else if (u.status === "banned" && (!until || until > now)) {
         bannedUsers += 1;
      } else {
         activeUsers += 1;
      }
   }

   return {
      users,
      stats: {
         totalUsers: users.length,
         activeUsers,
         bannedUsers,
         disabledUsers,
         totalFunds,
      },
   };
};

export const setUserAccountStatus = async (
   targetUid,
   { status, banReason = "", bannedUntil = null },
) => {
   if (!targetUid) throw new Error("Target user ID is required");
   await updateDoc(doc(db, "users", targetUid), {
      status,
      banReason: String(banReason ?? "").trim(),
      bannedUntil: bannedUntil ?? null,
      statusUpdatedAt: serverTimestamp(),
   });
};

export const addAdminLog = async ({
   action,
   targetUid = null,
   targetEmail = null,
   details = "",
}) => {
   const user = auth.currentUser;
   await addDoc(collection(db, "adminLogs"), {
      action,
      targetUid,
      targetEmail,
      details,
      adminUid: user?.uid || null,
      adminEmail: user?.email || null,
      createdAt: serverTimestamp(),
   });
};

export const getAdminLogs = async (maxItems = 30) => {
   const snap = await getDocs(
      query(
         collection(db, "adminLogs"),
         orderBy("createdAt", "desc"),
         limit(maxItems),
      ),
   );
   return snap.docs.map((d) => ({ id: d.id, ...d.data() }));
};

export const subscribeAdminLogs = (maxItems = 25, callback) =>
   onSnapshot(
      query(
         collection(db, "adminLogs"),
         orderBy("createdAt", "desc"),
         limit(maxItems),
      ),
      (snap) => {
         callback(snap.docs.map((d) => ({ id: d.id, ...d.data() })));
      },
      () => {},
   );

// ----------AI Portfolio Chats----------

const MAX_AI_CHATS = 30;
const MAX_MESSAGES_PER_CHAT = 60;

const toEpochMs = (val) => {
   if (typeof val === "number" && Number.isFinite(val)) return val;
   if (val && typeof val.toMillis === "function") return val.toMillis();
   if (val && typeof val.seconds === "number") return val.seconds * 1000;
   return Date.now();
};

export const getAiChats = async () => {
   const user = auth.currentUser;
   if (!user) return [];

   const chatsRef = collection(db, "users", user.uid, "aiChats");
   const snap = await getDocs(
      query(chatsRef, orderBy("updatedAt", "desc"), limit(MAX_AI_CHATS)),
   );

   return snap.docs.map((d) => {
      const data = d.data();
      return {
         id: d.id,
         title: String(data?.title || "Portfolio chat"),
         language: data?.language === "en" ? "en" : "hinglish",
         preview: String(data?.preview || ""),
         messages: Array.isArray(data?.messages) ? data.messages : [],
         messageCount: Number(data?.messageCount) || 0,
         createdAtMs: toEpochMs(data?.createdAt),
         updatedAtMs: toEpochMs(data?.updatedAt),
      };
   });
};

export const saveAiChat = async ({
   id,
   title,
   language = "hinglish",
   messages = [],
   isNew = false,
}) => {
   const user = auth.currentUser;
   if (!user || !id) return null;

   const cleanMessages = messages
      .filter((m) => m && typeof m.text === "string" && m.text.trim())
      .slice(-MAX_MESSAGES_PER_CHAT)
      .map((m) => ({
         id: String(m.id || `msg_${Date.now()}`),
         role: m.role === "assistant" ? "assistant" : "user",
         text: m.text.trim(),
      }));

   if (cleanMessages.length === 0) return null;

   const lastMsg = cleanMessages[cleanMessages.length - 1];
   const preview = lastMsg.text.replace(/\s+/g, " ").trim().slice(0, 90);
   const chatRef = doc(db, "users", user.uid, "aiChats", id);

   const payload = {
      title: String(title || "Portfolio chat").trim().slice(0, 60),
      language: language === "en" ? "en" : "hinglish",
      preview,
      messages: cleanMessages,
      messageCount: cleanMessages.length,
      updatedAt: serverTimestamp(),
   };
   if (isNew) {
      payload.createdAt = serverTimestamp();
   }

   await setDoc(chatRef, payload, { merge: true });

   // Enforce max 30 saved chats per user (prune oldest automatically)
   if (isNew) {
      try {
         const chatsRef = collection(db, "users", user.uid, "aiChats");
         const snap = await getDocs(
            query(chatsRef, orderBy("updatedAt", "desc")),
         );
         if (snap.docs.length > MAX_AI_CHATS) {
            const batch = writeBatch(db);
            snap.docs.slice(MAX_AI_CHATS).forEach((oldDoc) => {
               batch.delete(oldDoc.ref);
            });
            await batch.commit();
         }
      } catch {
         // Non-blocking cleanup failure
      }
   }

   return { id, preview, messageCount: cleanMessages.length };
};

export const deleteAiChat = async (chatId) => {
   const user = auth.currentUser;
   if (!user || !chatId) return;
   await deleteDoc(doc(db, "users", user.uid, "aiChats", chatId));
};

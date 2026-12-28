import { auth, db } from "./firebase-config.js";
import {
  doc,
  getDoc,
  setDoc,
  collection,
  query,
  where,
  getDocs,
  serverTimestamp
} from "https://www.gstatic.com/firebasejs/11.0.2/firebase-firestore.js";

export async function loadUserProfile(targetUid) {
  if (!targetUid) return null;
  const snap = await getDoc(doc(db, "users", targetUid));
  return snap.exists() ? { id: snap.id, ...snap.data() } : null;
}

export async function saveUserProfile(uid, data) {
  if (!uid) throw new Error("Utilisateur non connecté.");

  const payload = {
    pseudo: (data.pseudo || "").trim().slice(0, 60),
    bio: (data.bio || "").trim().slice(0, 300),
    ville: (data.ville || "").trim().slice(0, 80),
    metier: (data.metier || "").trim().slice(0, 80),
    siteWeb: (data.siteWeb || "").trim().slice(0, 140),
    avatarUrl: (data.avatarUrl || "").trim(),
    coverUrl: (data.coverUrl || "").trim(),
    updatedAt: serverTimestamp()
  };

  await setDoc(doc(db, "users", uid), payload, { merge: true });
  return payload;
}

export async function loadFollowLists(uid) {
  const followsRef = collection(db, "follows");

  const [followingSnap, followersSnap] = await Promise.all([
    getDocs(query(followsRef, where("followerId", "==", uid))),
    getDocs(query(followsRef, where("followingId", "==", uid)))
  ]);

  const followingIds = followingSnap.docs
    .map((d) => d.data().followingId)
    .filter(Boolean);

  const followerIds = followersSnap.docs
    .map((d) => d.data().followerId)
    .filter(Boolean);

  const uniqueIds = [...new Set([...followingIds, ...followerIds])];
  const profiles = new Map();

  await Promise.all(
    uniqueIds.map(async (id) => {
      const p = await loadUserProfile(id);
      profiles.set(id, {
        uid: id,
        pseudo: p?.pseudo || p?.displayName || id.slice(0, 8),
        avatarUrl: p?.avatarUrl || "",
        bio: p?.bio || ""
      });
    })
  );

  return {
    following: followingIds.map((id) => profiles.get(id)),
    followers: followerIds.map((id) => profiles.get(id))
  };
}

export async function loadUserPosts(uid) {
  const colName = "publications";
  const snap = await getDocs(query(collection(db, colName), where("uid", "==", uid)));

  return snap.docs
    .map((d) => ({ id: d.id, ...d.data() }))
    .sort((a, b) => {
      const ta = a.createdAt?.toMillis ? a.createdAt.toMillis() : 0;
      const tb = b.createdAt?.toMillis ? b.createdAt.toMillis() : 0;
      return tb - ta;
    });
}

export function getCurrentUid() {
  return auth.currentUser?.uid || null;
}

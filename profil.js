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
  try {
    const snap = await getDoc(doc(db, "users", targetUid));
    return snap.exists() ? { id: snap.id, ...snap.data() } : null;
  } catch (err) {
    console.warn("loadUserProfile ignoré :", err);
    return null;
  }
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

async function safeQuery(q) {
  try {
    return await getDocs(q);
  } catch (err) {
    console.warn("Requête ignorée :", err);
    return { docs: [] };
  }
}

export async function loadFollowLists(uid) {
  const followsRef = collection(db, "follows");

  const [followingSnap, followersSnap] = await Promise.all([
    safeQuery(query(followsRef, where("followerId", "==", uid))),
    safeQuery(query(followsRef, where("followingId", "==", uid)))
  ]);

  const followingIds = followingSnap.docs
    .map((d) => d.data()?.followingId)
    .filter(Boolean);

  const followerIds = followersSnap.docs
    .map((d) => d.data()?.followerId)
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
    following: followingIds.map((id) => profiles.get(id)).filter(Boolean),
    followers: followerIds.map((id) => profiles.get(id)).filter(Boolean)
  };
}

export async function loadUserPosts(uid) {
  try {
    const postsRef = collection(db, "posts");
    const [byUid, byAuthorId, byAuthorIdEn] = await Promise.all([
      safeQuery(query(postsRef, where("uid", "==", uid))),
      safeQuery(query(postsRef, where("auteurId", "==", uid))),
      safeQuery(query(postsRef, where("authorId", "==", uid)))
    ]);

    const map = new Map();
    [...byUid.docs, ...byAuthorId.docs, ...byAuthorIdEn.docs].forEach((d) => {
      map.set(d.id, { id: d.id, ...d.data() });
    });

    return [...map.values()].sort((a, b) => {
      const ta = (a.createdAt || a.creeLe)?.toMillis ? (a.createdAt || a.creeLe).toMillis() : 0;
      const tb = (b.createdAt || b.creeLe)?.toMillis ? (b.createdAt || b.creeLe).toMillis() : 0;
      return tb - ta;
    });
  } catch (err) {
    console.warn("loadUserPosts ignoré :", err);
    return [];
  }
}

export function getCurrentUid() {
  return auth.currentUser?.uid || null;
}

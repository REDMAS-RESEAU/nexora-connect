import { db } from "./firebase-config.js";
import {
  collection, addDoc, query, orderBy,
  onSnapshot, updateDoc, doc, serverTimestamp
} from "https://www.gstatic.com/firebasejs/11.0.2/firebase-firestore.js";

export async function createNotification({ toUid, type, fromUid, fromName, targetId, preview }) {
  if (!toUid || toUid === fromUid) return;
  await addDoc(collection(db, "notifications", toUid, "items"), {
    type, // 'message' | 'comment' | 'post'
    fromUid,
    fromName,
    targetId,
    preview: (preview || "").slice(0, 120),
    read: false,
    createdAt: serverTimestamp()
  });
}

export function listenNotifications(uid, { onBadge, onToast, onList }) {
  const q = query(collection(db, "notifications", uid, "items"), orderBy("createdAt", "desc"));
  let firstLoad = true;
  return onSnapshot(q, (snap) => {
    const items = snap.docs.map(d => ({ id: d.id, ...d.data() }));
    const unread = items.filter(n => !n.read).length;
    onBadge?.(unread);
    onList?.(items);
    if (firstLoad) { firstLoad = false; return; }
    snap.docChanges().forEach(ch => {
      if (ch.type === "added" && !ch.doc.data().read) onToast?.(ch.doc.data());
    });
  });
}

export async function markNotificationRead(uid, notifId) {
  await updateDoc(doc(db, "notifications", uid, "items", notifId), { read: true });
}

import { db } from "./firebase-config.js";
import {
  collection,
  addDoc,
  query,
  where,
  onSnapshot,
  updateDoc,
  doc,
  serverTimestamp
} from "https://www.gstatic.com/firebasejs/11.0.2/firebase-firestore.js";

function toMillis(ts) {
  if (!ts) return Date.now();
  if (typeof ts.toMillis === "function") return ts.toMillis();
  if (typeof ts.seconds === "number") return ts.seconds * 1000;
  return 0;
}

export async function createNotification({ toUid, type, fromUid, fromName, targetId, preview }) {
  if (!toUid || toUid === fromUid) return;

  await addDoc(collection(db, "notifications"), {
    destinataireId: toUid,
    type, // 'message' | 'comment' | 'post'
    fromUid,
    fromName: fromName || "Membre",
    targetId: targetId || "",
    preview: (preview || "").slice(0, 120),
    read: false,
    createdAt: serverTimestamp()
  });
}

export function listenNotifications(uid, { onBadge, onToast, onList }) {
  const q = query(
    collection(db, "notifications"),
    where("destinataireId", "==", uid)
  );

  let firstLoad = true;
  const seenIds = new Set();

  return onSnapshot(
    q,
    (snap) => {
      const items = snap.docs
        .map((d) => ({ id: d.id, ...d.data() }))
        .sort((a, b) => toMillis(b.createdAt) - toMillis(a.createdAt));

      const unread = items.filter((n) => !n.read).length;
      onBadge?.(unread);
      onList?.(items);

      if (firstLoad) {
        snap.docs.forEach((d) => seenIds.add(d.id));
        firstLoad = false;
        return;
      }

      snap.docChanges().forEach((ch) => {
        if (ch.type === "added" && !seenIds.has(ch.doc.id)) {
          seenIds.add(ch.doc.id);
          const data = ch.doc.data();
          if (!data.read) onToast?.(data);
        }
      });
    },
    (err) => {
      console.error("Erreur écoute notifications :", err);
    }
  );
}

export async function markNotificationRead(notifId) {
  if (!notifId) return;
  await updateDoc(doc(db, "notifications", notifId), { read: true });
}

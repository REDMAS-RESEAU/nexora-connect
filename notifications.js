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

function normalizeNotif(docSnap) {
  const d = docSnap.data() || {};
  const isRead = typeof d.lu === "boolean" ? d.lu : Boolean(d.read);
  return {
    id: docSnap.id,
    ...d,
    read: isRead,
    fromName: d.emetteurPseudo || d.fromName || "Membre",
    preview: d.message || d.preview || "",
    createdAt: d.creeLe || d.createdAt || null
  };
}

export async function createNotification({ toUid, type, fromUid, fromName, targetId, preview }) {
  if (!toUid || toUid === fromUid) return;

  await addDoc(collection(db, "notifications"), {
    destinataireId: toUid,
    type: type || "post",
    emetteurId: fromUid,
    emetteurPseudo: fromName || "Membre",
    targetId: targetId || "",
    message: (preview || "").slice(0, 120),
    lu: false,
    creeLe: serverTimestamp()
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
        .map(normalizeNotif)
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
          const notif = normalizeNotif(ch.doc);
          if (!notif.read) onToast?.(notif);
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
  await updateDoc(doc(db, "notifications", notifId), { lu: true, read: true });
}

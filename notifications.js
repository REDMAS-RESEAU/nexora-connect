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

let soundUnlocked = false;
let audioCtx = null;

function unlockSound() {
  if (soundUnlocked) return;
  const AudioContextClass = window.AudioContext || window.webkitAudioContext;
  if (!AudioContextClass) return;
  audioCtx = audioCtx || new AudioContextClass();
  if (audioCtx.state === "suspended") {
    audioCtx.resume().catch(() => {});
  }
  soundUnlocked = true;
}

if (typeof window !== "undefined") {
  window.addEventListener("pointerdown", unlockSound, { once: true });
  window.addEventListener("keydown", unlockSound, { once: true });
}

export function playNotificationAlert({ vibrate = true } = {}) {
  unlockSound();

  if (audioCtx) {
    try {
      const now = audioCtx.currentTime;
      const osc = audioCtx.createOscillator();
      const gain = audioCtx.createGain();
      osc.type = "sine";
      osc.frequency.setValueAtTime(880, now);
      osc.frequency.exponentialRampToValueAtTime(1174, now + 0.12);
      gain.gain.setValueAtTime(0.001, now);
      gain.gain.exponentialRampToValueAtTime(0.12, now + 0.02);
      gain.gain.exponentialRampToValueAtTime(0.001, now + 0.28);
      osc.connect(gain);
      gain.connect(audioCtx.destination);
      osc.start(now);
      osc.stop(now + 0.3);
    } catch (e) {
      console.warn("Son bloqué :", e);
    }
  }

  if (vibrate && typeof navigator !== "undefined" && navigator.vibrate) {
    try {
      navigator.vibrate([120, 60, 120]);
    } catch (_) {}
  }
}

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
    fromUid: d.emetteurId || d.fromUid || "",
    fromName: d.emetteurPseudo || d.fromName || "Membre",
    preview: d.message || d.preview || "",
    createdAt: d.creeLe || d.createdAt || null
  };
}

export async function createNotification({ toUid, type, fromUid, fromName, targetId, preview }) {
  if (!toUid || toUid === fromUid) return;

  try {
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
  } catch (err) {
    console.warn("Notification non envoyée (règles Firestore ?) :", err);
  }
}

export function listenNotifications(uid, { onBadge, onToast, onList, onError, sound = true, vibrate = true } = {}) {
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
          if (!notif.read && notif.fromUid !== uid) {
            if (sound || vibrate) {
              playNotificationAlert({ vibrate });
            }
            onToast?.(notif);
          }
        }
      });
    },
    (err) => {
      console.error("Erreur écoute notifications :", err);
      onError?.(err);
    }
  );
}

export async function markNotificationRead(notifId) {
  if (!notifId) return;
  try {
    await updateDoc(doc(db, "notifications", notifId), { lu: true });
  } catch (err) {
    console.warn("Impossible de marquer la notification comme lue :", err);
  }
}

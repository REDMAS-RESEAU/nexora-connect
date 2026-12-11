// Import des fonctions nécessaires depuis le CDN officiel Firebase (v11)
import { initializeApp } from "https://www.gstatic.com/firebasejs/11.0.2/firebase-app.js";
import { getAuth } from "https://www.gstatic.com/firebasejs/11.0.2/firebase-auth.js";
import { getFirestore } from "https://www.gstatic.com/firebasejs/11.0.2/firebase-firestore.js";

// Configuration de ton projet Firebase Nexora
const firebaseConfig = {
  apiKey: "AIzaSyDmJleorSivcuOryatei2RBsZvxqVsUIJg",
  authDomain: "nexora-connect-de40b.firebaseapp.com",
  projectId: "nexora-connect-de40b",
  storageBucket: "nexora-connect-de40b.firebasestorage.app",
  messagingSenderId: "822486951602",
  appId: "1:822486951602:web:6cc3af42fd0961423fcbab"
};

// Initialisation de Firebase et exportation des services
const app = initializeApp(firebaseConfig);
export const auth = getAuth(app);
export const db = getFirestore(app);

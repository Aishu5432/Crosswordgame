// Import the functions you need from the SDKs you need
import { initializeApp } from "firebase/app";
import { getAnalytics } from "firebase/analytics";
import { getAuth } from "firebase/auth";  // ADD THIS IMPORT

// Your web app's Firebase configuration
const firebaseConfig = {
  apiKey: "AIzaSyCo1BuJBd7O78BXCxplwh26s9ZxpRE4aBw",
  authDomain: "interactive-gamified-learning.firebaseapp.com",
  projectId: "interactive-gamified-learning",
  storageBucket: "interactive-gamified-learning.firebasestorage.app",
  messagingSenderId: "802738528105",
  appId: "1:802738528105:web:d00647c1db5f2ecc1f67f8",
  measurementId: "G-T8QSW7F9T7"
};

// Initialize Firebase
const app = initializeApp(firebaseConfig);
const analytics = getAnalytics(app);
const auth = getAuth(app);  // ADD THIS LINE

// Export what you need
export { app, auth, analytics };  // ADD auth TO EXPORTS
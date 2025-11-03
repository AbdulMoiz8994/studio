import { initializeApp, getApps, getApp } from 'firebase/app';
import { getFirestore } from 'firebase/firestore';

export const firebaseConfig = {
  "projectId": "studio-3920458423-c2b54",
  "appId": "1:478351545825:web:bbd5de7480d1f751512ea0",
  "apiKey": "AIzaSyCqYdoWI_jygZQTP3zToLqJYGeTEKONuyg",
  "authDomain": "studio-3920458423-c2b54.firebaseapp.com",
  "measurementId": "",
  "messagingSenderId": "478351545825"
};

// Initialize Firebase for server-side usage
let firebaseApp;
try {
  // Try to initialize with environment variables (production)
  firebaseApp = initializeApp();
} catch (e) {
  // Fall back to config object (development)
  firebaseApp = initializeApp(firebaseConfig);
}

// Export Firestore instance for server-side usage
export const db = getFirestore(firebaseApp);

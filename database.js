import { initializeApp } from "firebase/app";
import { getFirestore } from "firebase/firestore";

// ======= CONFIG FIREBASE ==========
const firebaseConfig = {
  apiKey: "AIzaSyAzd2XfZJTx2ZOoam3D6vsEFcPr9dov4lo",
  authDomain: "demo2hongvan.firebaseapp.com",
  projectId: "demo2hongvan",
  storageBucket: "demo2hongvan.appspot.com",
  messagingSenderId: "123806083304",
  appId: "1:123806083304:web:0898996c0f4e063c19103e"
};

// Khởi tạo Firebase app
const app = initializeApp(firebaseConfig);

// Khởi tạo Firestore
const db = getFirestore(app);

export { app, db };

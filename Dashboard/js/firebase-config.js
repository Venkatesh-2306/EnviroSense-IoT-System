/* ==========================================================================
   EnviroSense Web Dashboard - Firebase Manager & SDK Integration
   Supports Firebase Realtime Database & Cloud Firestore Real-time Listeners
   ========================================================================== */

import { initializeApp, deleteApp } from "https://www.gstatic.com/firebasejs/10.8.0/firebase-app.js";
import { getDatabase, ref, query, limitToLast, onValue } from "https://www.gstatic.com/firebasejs/10.8.0/firebase-database.js";
import { getFirestore, doc, onSnapshot } from "https://www.gstatic.com/firebasejs/10.8.0/firebase-firestore.js";

const CONFIG_STORAGE_KEY = 'envirosense_firebase_config_v1';

export const firebaseConfig = {
  apiKey: "AIzaSyCijiIuT3xI9yN3fV8-NWBrvF45TdJbli8",
  authDomain: "g-iot-environment-system.firebaseapp.com",
  databaseURL: "https://g-iot-environment-system-default-rtdb.firebaseio.com",
  projectId: "g-iot-environment-system",
  storageBucket: "g-iot-environment-system.appspot.com",
  messagingSenderId: "130135273508",
  appId: "1:130135273508:android:4ff980138c871606fb68b1",
  defaultDataPath: "envirosense_telemetry"
};

export class FirebaseManager {
  constructor() {
    this.app = null;
    this.db = null;
    this.firestore = null;
    this.activeListener = null;
    this.config = this.loadStoredConfig();
  }

  getDefaultConfig() {
    return {
      ...firebaseConfig,
      databaseType: "rtdb",
      dataPath: "envirosense_telemetry"
    };
  }

  loadStoredConfig() {
    try {
      const stored = localStorage.getItem(CONFIG_STORAGE_KEY);
      if (stored) {
        return { ...this.getDefaultConfig(), ...JSON.parse(stored) };
      }
    } catch (e) {
      console.warn("Failed to load stored Firebase config", e);
    }
    return this.getDefaultConfig();
  }

  saveConfig(newConfig) {
    this.config = { ...this.config, ...newConfig };
    try {
      localStorage.setItem(CONFIG_STORAGE_KEY, JSON.stringify(this.config));
    } catch (e) {
      console.error("Failed to save config to localStorage", e);
    }
  }

  clearConfig() {
    localStorage.removeItem(CONFIG_STORAGE_KEY);
    this.config = this.getDefaultConfig();
  }

  hasValidConfig() {
    return Boolean(
      this.config &&
      this.config.apiKey && 
      this.config.projectId && 
      (this.config.databaseURL || this.config.databaseType === 'firestore')
    );
  }

  async initialize(onDataReceived, onStatusChanged) {
    this.disconnect();

    if (!this.hasValidConfig()) {
      onStatusChanged(false, "No Configuration");
      return false;
    }

    try {
      this.app = initializeApp(this.config, "EnviroSenseApp");

      if (this.config.databaseType === "firestore") {
        this.firestore = getFirestore(this.app);
        const docRef = doc(this.firestore, this.config.dataPath || "envirosense_telemetry");
        
        this.activeListener = onSnapshot(docRef, (docSnap) => {
          if (docSnap.exists()) {
            onDataReceived(docSnap.data());
            onStatusChanged(true, "CONNECTED (Firestore)");
          }
        }, (error) => {
          console.error("Firestore Listener Error:", error);
          onStatusChanged(false, "Connection Error");
        });

      } else {
        this.db = getDatabase(this.app);
        const path = this.config.dataPath || "envirosense_telemetry/latest";
        const telemetryRef = ref(this.db, path);

        this.activeListener = onValue(telemetryRef, (snapshot) => {
          if (snapshot.exists()) {
            const data = snapshot.val();
            onDataReceived(data, new Date());
            onStatusChanged(true, "CONNECTED (RTDB)");
          }
        }, (error) => {
          console.error("RTDB Listener Error:", error);
          onStatusChanged(false, "Connection Error");
        });
      }

      return true;

    } catch (err) {
      console.error("Firebase Initialization Failed:", err);
      onStatusChanged(false, "Initialization Error");
      return false;
    }
  }

  disconnect() {
    if (this.activeListener) {
      if (typeof this.activeListener === 'function') {
        this.activeListener();
      }
      this.activeListener = null;
    }
    if (this.app) {
      try {
        deleteApp(this.app);
      } catch (e) {}
      this.app = null;
    }
  }
}

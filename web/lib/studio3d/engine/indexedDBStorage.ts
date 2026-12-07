import { StudioSceneConfig } from './types';

const DB_NAME = '3d_studio_db';
const DB_VERSION = 1;
const STORE_NAME = 'projects';
const ACTIVE_PROJECT_KEY = 'active_project';

function openDatabase(): Promise<IDBDatabase> {
  return new Promise((resolve, reject) => {
    if (typeof window === 'undefined' || !window.indexedDB) {
      reject(new Error('IndexedDB not supported in this environment'));
      return;
    }

    const request = window.indexedDB.open(DB_NAME, DB_VERSION);

    request.onupgradeneeded = () => {
      const db = request.result;
      if (!db.objectStoreNames.contains(STORE_NAME)) {
        db.createObjectStore(STORE_NAME);
      }
    };

    request.onsuccess = () => resolve(request.result);
    request.onerror = () => reject(request.error);
  });
}

/**
 * Saves a 3D scene project state to browser IndexedDB storage.
 */
export async function saveProjectToDB(scene: StudioSceneConfig): Promise<void> {
  try {
    const db = await openDatabase();
    return new Promise((resolve, reject) => {
      const tx = db.transaction(STORE_NAME, 'readwrite');
      const store = tx.objectStore(STORE_NAME);
      const req = store.put(scene, ACTIVE_PROJECT_KEY);

      req.onsuccess = () => resolve();
      req.onerror = () => reject(req.error);
    });
  } catch (err) {
    console.warn('Failed to auto-save project to IndexedDB:', err);
  }
}

/**
 * Loads the last saved 3D scene project state from browser IndexedDB storage.
 */
export async function loadProjectFromDB(): Promise<StudioSceneConfig | null> {
  try {
    const db = await openDatabase();
    return new Promise((resolve, reject) => {
      const tx = db.transaction(STORE_NAME, 'readonly');
      const store = tx.objectStore(STORE_NAME);
      const req = store.get(ACTIVE_PROJECT_KEY);

      req.onsuccess = () => resolve((req.result as StudioSceneConfig) || null);
      req.onerror = () => reject(req.error);
    });
  } catch (err) {
    console.warn('Failed to load project from IndexedDB:', err);
    return null;
  }
}

/**
 * Clears saved project state from IndexedDB.
 */
export async function clearProjectInDB(): Promise<void> {
  try {
    const db = await openDatabase();
    return new Promise((resolve, reject) => {
      const tx = db.transaction(STORE_NAME, 'readwrite');
      const store = tx.objectStore(STORE_NAME);
      const req = store.delete(ACTIVE_PROJECT_KEY);

      req.onsuccess = () => resolve();
      req.onerror = () => reject(req.error);
    });
  } catch (err) {
    console.warn('Failed to clear project in IndexedDB:', err);
  }
}

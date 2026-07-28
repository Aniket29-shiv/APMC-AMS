"use client";

// Minimal IndexedDB queue for offline audit scans (§5.5). APMC yards have poor
// coverage — scans persist locally and sync when connectivity returns.

export type QueuedScan = {
  id?: number;
  cycleId: string;
  code: string;
  locationId: string | null;
  conditionChanged: boolean;
  remark: string | null;
  scannedAt: string; // ISO
};

const DB_NAME = "ams-audit";
const STORE = "scans";

function openDb(): Promise<IDBDatabase> {
  return new Promise((resolve, reject) => {
    const req = indexedDB.open(DB_NAME, 1);
    req.onupgradeneeded = () => {
      if (!req.result.objectStoreNames.contains(STORE)) {
        req.result.createObjectStore(STORE, { keyPath: "id", autoIncrement: true });
      }
    };
    req.onsuccess = () => resolve(req.result);
    req.onerror = () => reject(req.error);
  });
}

export async function enqueueScan(scan: QueuedScan): Promise<void> {
  const dbi = await openDb();
  await new Promise<void>((resolve, reject) => {
    const tx = dbi.transaction(STORE, "readwrite");
    tx.objectStore(STORE).add(scan);
    tx.oncomplete = () => resolve();
    tx.onerror = () => reject(tx.error);
  });
  dbi.close();
}

export async function listScans(): Promise<QueuedScan[]> {
  const dbi = await openDb();
  const scans = await new Promise<QueuedScan[]>((resolve, reject) => {
    const req = dbi.transaction(STORE, "readonly").objectStore(STORE).getAll();
    req.onsuccess = () => resolve(req.result as QueuedScan[]);
    req.onerror = () => reject(req.error);
  });
  dbi.close();
  return scans;
}

export async function removeScan(id: number): Promise<void> {
  const dbi = await openDb();
  await new Promise<void>((resolve, reject) => {
    const tx = dbi.transaction(STORE, "readwrite");
    tx.objectStore(STORE).delete(id);
    tx.oncomplete = () => resolve();
    tx.onerror = () => reject(tx.error);
  });
  dbi.close();
}

export async function queueCount(): Promise<number> {
  const dbi = await openDb();
  const count = await new Promise<number>((resolve, reject) => {
    const req = dbi.transaction(STORE, "readonly").objectStore(STORE).count();
    req.onsuccess = () => resolve(req.result);
    req.onerror = () => reject(req.error);
  });
  dbi.close();
  return count;
}

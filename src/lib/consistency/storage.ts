export type StorageStatus = {
  mode: "durable" | "memory-only";
  error: string | null;
  lastOkAt: string | null;
};

const status: StorageStatus = { mode: "durable", error: null, lastOkAt: null };
const listeners = new Set<(s: StorageStatus) => void>();

export function getStorageStatus() {
  return { ...status };
}

export function subscribeStorageStatus(fn: (s: StorageStatus) => void) {
  listeners.add(fn);
  return () => listeners.delete(fn);
}

function emit(next: Partial<StorageStatus>) {
  const prev = getStorageStatus();
  Object.assign(status, next);
  const snap = getStorageStatus();
  if (prev.mode === snap.mode && prev.error === snap.error && prev.lastOkAt === snap.lastOkAt) return;
  listeners.forEach((fn) => fn(snap));
}

export function markStorageOk() {
  emit({ mode: "durable", error: null, lastOkAt: new Date().toISOString() });
}

export function markStorageError(message: string, mode: StorageStatus["mode"] = status.mode) {
  emit({ mode, error: message });
}

export function isQuotaError(err: unknown) {
  if (!err || typeof err !== "object") return false;
  const name = (err as { name?: string }).name;
  return name === "QuotaExceededError" || name === "NS_ERROR_DOM_QUOTA_REACHED";
}

function storageMessage(err: unknown) {
  if (isQuotaError(err)) return "Storage is full. Your latest change may not be saved on this device.";
  const msg = err instanceof Error ? err.message : String(err);
  if (/denied|not available|security/i.test(msg)) return "Browser storage is unavailable. Changes may only last for this session.";
  return "Could not save to this device. Your data is still in memory for now.";
}

export function safeStorage(): Storage | null {
  try {
    if (typeof window === "undefined" || !window.localStorage) return null;
    const s = window.localStorage;
    const k = "__consistency_probe__";
    s.setItem(k, "1");
    s.removeItem(k);
    return s;
  } catch (err) {
    markStorageError(storageMessage(err), "memory-only");
    return null;
  }
}

export function createZustandStorage() {
  let backing: Storage | null | undefined;
  let disabled = false;
  const getBacking = () => {
    if (disabled) return null;
    if (backing === undefined) backing = safeStorage();
    if (!backing) disabled = true;
    return backing;
  };
  return {
    getItem: (name: string) => {
      const s = getBacking();
      if (!s) return null;
      try {
        const raw = s.getItem(name);
        if (raw) {
          try { JSON.parse(raw); } catch {
            markStorageError("Saved local data could not be read. Your existing data was not overwritten.");
            if (typeof window !== "undefined") (window as any).__consistency_corrupt_raw__ = raw;
            disabled = true; // prevent overwriting corrupt data
            return null;
          }
        }
        return raw;
      } catch (err) {
        markStorageError(storageMessage(err), "memory-only");
        disabled = true;
        return null;
      }
    },
    setItem: (name: string, value: string) => {
      const s = getBacking();
      if (!s) {
        markStorageError("Browser storage is unavailable. Changes may only last for this session.", "memory-only");
        return;
      }
      try {
        s.setItem(name, value);
        markStorageOk();
      } catch (err) {
        const quota = isQuotaError(err);
        markStorageError(storageMessage(err), quota ? "durable" : "memory-only");
        if (!quota) disabled = true;
        throw err; // let caller know write failed
      }
    },
    removeItem: (name: string) => {
      const s = getBacking();
      if (!s) return;
      try { s.removeItem(name); } catch { /* ignore */ }
    },
  };
}

export function readRawPersisted(name: string) {
  try {
    if (typeof window === "undefined") return null;
    return window.localStorage.getItem(name);
  } catch {
    return null;
  }
}

export function clearPersisted(name: string) {
  try { if (typeof window !== "undefined") window.localStorage.removeItem(name); } catch { /* ignore */ }
}

export function exportRawString(filename: string, content: string) {
  const blob = new Blob([content], { type: "application/json" });
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url; a.download = filename; a.click();
  URL.revokeObjectURL(url);
}

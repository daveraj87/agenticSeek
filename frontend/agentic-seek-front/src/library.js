// Screenshots are kept in this browser only (IndexedDB). Nothing is uploaded.
const DB = "save-it-somewhere";
const STORE = "screenshots";

function open() {
  return new Promise((resolve, reject) => {
    if (!window.indexedDB) return reject(new Error("This browser cannot store screenshots."));
    const request = window.indexedDB.open(DB, 1);
    request.onupgradeneeded = () => request.result.createObjectStore(STORE, { keyPath: "id" });
    request.onsuccess = () => resolve(request.result);
    request.onerror = () => reject(request.error);
  });
}

async function run(mode, action) {
  const db = await open();
  return new Promise((resolve, reject) => {
    const tx = db.transaction(STORE, mode);
    const request = action(tx.objectStore(STORE));
    tx.oncomplete = () => { db.close(); resolve(request.result); };
    tx.onerror = tx.onabort = () => { db.close(); reject(tx.error); };
  });
}

export const listShots = async () =>
  (await run("readonly", (s) => s.getAll())).sort((a, b) => b.added - a.added);
export const saveShot = (shot) => run("readwrite", (s) => s.put(shot));
export const removeShot = (id) => run("readwrite", (s) => s.delete(id));

// Every word typed must appear in the screenshot's text or file name.
export function findShots(shots, query) {
  const words = query.toLowerCase().split(/\s+/).filter(Boolean);
  if (!words.length) return shots;
  return shots.filter((shot) => {
    const haystack = `${shot.name} ${shot.text || ""}`.toLowerCase();
    return words.every((word) => haystack.includes(word));
  });
}

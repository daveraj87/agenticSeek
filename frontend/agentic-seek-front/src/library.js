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

// Free screenshots before payment is asked for. It only applies once there is a
// payment link (REACT_APP_BUY_URL), so testers are never stuck.
export const FREE_LIMIT = 30;
export const roomLeft = (count, buyUrl) => (buyUrl ? Math.max(0, FREE_LIMIT - count) : Infinity);

const toDataUrl = (blob) =>
  new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => resolve(reader.result);
    reader.onerror = () => reject(reader.error);
    reader.readAsDataURL(blob);
  });

// A backup is one JSON file holding every picture and the words read from it.
export async function makeBackup(shots) {
  const items = [];
  for (const { id, name, added, text, blob } of shots) {
    items.push({ id, name, added, text, image: await toDataUrl(blob) });
  }
  return JSON.stringify({ app: DB, version: 1, shots: items });
}

export function readBackup(json) {
  const data = JSON.parse(json);
  if (data?.app !== DB || !Array.isArray(data.shots)) throw new Error("Not a backup file.");
  return data.shots.map(({ id, name, added, text, image }) => {
    const match = /^data:(image\/(?:png|jpe?g|webp));base64,(.*)$/.exec(image || "");
    if (!id || !match) throw new Error("The backup file is damaged.");
    const bytes = Uint8Array.from(window.atob(match[2]), (c) => c.charCodeAt(0));
    return {
      id: String(id),
      name: String(name || "Screenshot"),
      added: Number(added) || Date.now(),
      text: typeof text === "string" ? text : null,
      blob: new Blob([bytes], { type: match[1] }),
    };
  });
}

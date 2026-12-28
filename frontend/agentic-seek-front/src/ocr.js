// Reads the words in an image inside the browser. The reader is downloaded once
// from jsDelivr; the image itself never leaves this device.
const SRC = "https://cdn.jsdelivr.net/npm/tesseract.js@5.1.1/dist/tesseract.min.js";
let workerPromise;

function loadScript() {
  if (window.Tesseract) return Promise.resolve();
  return new Promise((resolve, reject) => {
    const script = document.createElement("script");
    script.src = SRC;
    script.onload = () => resolve();
    script.onerror = () => { script.remove(); reject(new Error("Could not download the text reader.")); };
    document.head.appendChild(script);
  });
}

export async function readWords(image) {
  if (!workerPromise) {
    workerPromise = loadScript()
      .then(() => window.Tesseract.createWorker("eng"))
      .catch((error) => { workerPromise = undefined; throw error; });
  }
  const worker = await workerPromise;
  const { data } = await worker.recognize(image);
  return data.text.trim();
}

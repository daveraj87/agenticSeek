import React, { useCallback, useEffect, useMemo, useRef, useState } from "react";
import {
  listShots, saveShot, removeShot, findShots, makeBackup, readBackup, roomLeft, FREE_LIMIT,
} from "../library";
import { readWords } from "../ocr";
import "./ScreenshotLibrary.css";

const TYPES = /^image\/(png|jpe?g|webp)$/;
const BUY_URL = process.env.REACT_APP_BUY_URL;

function Picture({ blob, alt }) {
  const [url, setUrl] = useState("");
  useEffect(() => {
    const next = URL.createObjectURL(blob);
    setUrl(next);
    return () => URL.revokeObjectURL(next);
  }, [blob]);
  return url ? <img src={url} alt={alt} /> : null;
}

export function ScreenshotLibrary() {
  const [shots, setShots] = useState([]);
  const [query, setQuery] = useState("");
  const [reading, setReading] = useState(0);
  const [problem, setProblem] = useState("");
  const [openId, setOpenId] = useState(null);
  const [confirming, setConfirming] = useState(false);
  const [dragging, setDragging] = useState(false);
  const [full, setFull] = useState(false);
  const picker = useRef(null);
  const restorer = useRef(null);
  const queue = useRef(Promise.resolve());
  const removed = useRef(new Set());

  const refresh = useCallback(async () => {
    try {
      setShots(await listShots());
    } catch (error) {
      setProblem("Your browser would not open the screenshot store.");
    }
  }, []);

  useEffect(() => { refresh(); }, [refresh]);

  // Images are read one at a time so a big batch doesn't freeze the page.
  const read = useCallback((shot) => {
    setReading((n) => n + 1);
    queue.current = queue.current.then(async () => {
      let text = null;
      try {
        text = await readWords(shot.blob);
      } catch (error) {
        setProblem("Saved, but the words could not be read. Check your internet and press Read again.");
      }
      try {
        if (!removed.current.has(shot.id)) await saveShot({ ...shot, text });
        await refresh();
      } catch (error) {
        setProblem("A screenshot could not be saved. Your browser may be out of space.");
      }
      setReading((n) => n - 1);
    });
  }, [refresh]);

  const add = useCallback(async (files) => {
    const images = Array.from(files || []).filter((f) => TYPES.test(f.type));
    if (!images.length) {
      setProblem("Choose a PNG, JPG or WebP image.");
      return;
    }
    setProblem("");
    let room = Infinity;
    try {
      room = roomLeft((await listShots()).length, BUY_URL);
    } catch (error) {
      // Saving below reports a store that will not open.
    }
    setFull(images.length > room);
    if (navigator.storage && navigator.storage.persist) navigator.storage.persist();
    for (const file of images.slice(0, room)) {
      const shot = {
        id: `${Date.now()}-${Math.random().toString(36).slice(2)}`,
        name: file.name || "Pasted screenshot",
        added: Date.now(),
        blob: file,
        text: null,
      };
      try {
        await saveShot(shot);
      } catch (error) {
        setProblem("A screenshot could not be saved. Your browser may be out of space.");
        continue;
      }
      await refresh();
      read(shot);
    }
  }, [read, refresh]);

  const backUp = async () => {
    try {
      const url = URL.createObjectURL(new Blob([await makeBackup(shots)], { type: "application/json" }));
      const link = document.createElement("a");
      link.href = url;
      link.download = `save-it-somewhere-backup-${new Date().toISOString().slice(0, 10)}.json`;
      link.click();
      setTimeout(() => URL.revokeObjectURL(url), 1000);
    } catch (error) {
      setProblem("The backup could not be made.");
    }
  };

  // Restoring adds what is missing and leaves existing screenshots alone.
  const restore = async (file) => {
    if (!file) return;
    setProblem("");
    try {
      const have = new Set((await listShots()).map((s) => s.id));
      const missing = readBackup(await file.text()).filter((s) => !have.has(s.id));
      // Restoring counts towards the free limit, or backups could be stacked past it.
      const room = roomLeft(have.size, BUY_URL);
      setFull(missing.length > room);
      for (const shot of missing.slice(0, room)) {
        removed.current.delete(shot.id);
        await saveShot(shot);
      }
    } catch (error) {
      setProblem("That backup could not be restored. Choose a file made with Back up.");
    }
    refresh();
  };

  useEffect(() => {
    const onPaste = (event) => {
      const files = Array.from(event.clipboardData?.files || []);
      if (files.length) add(files);
    };
    window.addEventListener("paste", onPaste);
    return () => window.removeEventListener("paste", onPaste);
  }, [add]);

  const found = useMemo(() => findShots(shots, query), [shots, query]);
  const open = shots.find((s) => s.id === openId);

  const close = () => { setOpenId(null); setConfirming(false); };
  const remove = async (id) => {
    removed.current.add(id);
    await removeShot(id);
    close();
    refresh();
  };

  return (
    <div
      className={`library ${dragging ? "dragging" : ""}`}
      onDragOver={(e) => { e.preventDefault(); setDragging(true); }}
      onDragLeave={(e) => { if (!e.currentTarget.contains(e.relatedTarget)) setDragging(false); }}
      onDrop={(e) => { e.preventDefault(); setDragging(false); add(e.dataTransfer.files); }}
    >
      <div className="library-inner">
        <div className="library-intro">
          <h2>Save it. Find it<span className="dot">.</span></h2>
          <p>Add a screenshot, then search for any word in it. Your screenshots never leave your device. No account, no uploads.</p>
          <button type="button" className="add-button" onClick={() => picker.current.click()}>
            Add screenshots
          </button>
          <span className="hint">or drop them here, or paste</span>
          <input
            ref={picker}
            type="file"
            accept="image/png,image/jpeg,image/webp"
            multiple
            hidden
            data-testid="picker"
            onChange={(e) => { add(e.target.files); e.target.value = ""; }}
          />
        </div>

        {shots.length > 0 && (
          <input
            type="search"
            className="library-search"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Search for a word you remember..."
            aria-label="Search your screenshots"
          />
        )}
        {reading > 0 && <p className="notice" role="status">Reading {reading} screenshot{reading > 1 ? "s" : ""}...</p>}
        {problem && <p className="error" role="alert">{problem}</p>}
        {full && (
          <p className="notice" role="alert">
            The free version holds {FREE_LIMIT} screenshots. <a href={BUY_URL}>Get unlimited for US$12, paid once</a>.
          </p>
        )}
        {shots.length > 0 && found.length === 0 && (
          <p className="notice">No screenshot has "{query}".</p>
        )}

        <div className="backup">
          {shots.length > 0 && <button type="button" onClick={backUp}>Back up</button>}
          <button type="button" onClick={() => restorer.current.click()}>Restore a backup</button>
          <input
            ref={restorer}
            type="file"
            accept="application/json,.json"
            hidden
            data-testid="restorer"
            onChange={(e) => { restore(e.target.files[0]); e.target.value = ""; }}
          />
        </div>

        <div className="shots">
          {found.map((shot) => (
            <button type="button" key={shot.id} className="shot" onClick={() => setOpenId(shot.id)}>
              <Picture blob={shot.blob} alt={shot.name} />
              <span>{shot.text ? shot.text.slice(0, 80) : shot.text === "" ? "No words found" : "Words not read yet"}</span>
            </button>
          ))}
        </div>
      </div>

      {open && (
        <div className="viewer" role="dialog" aria-label={open.name} onClick={close}>
          <div className="viewer-card" onClick={(e) => e.stopPropagation()}>
            <Picture blob={open.blob} alt={open.name} />
            <pre>{open.text || (open.text === "" ? "No words found" : "Words not read yet")}</pre>
            <div className="viewer-actions">
              {open.text === null && (
                <button type="button" onClick={() => { read(open); close(); }}>Read again</button>
              )}
              <button type="button" onClick={() => (confirming ? remove(open.id) : setConfirming(true))}>
                {confirming ? "Yes, delete it" : "Delete"}
              </button>
              <button type="button" className="primary" onClick={close}>Close</button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}

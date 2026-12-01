"use client";

import { useEffect, useMemo, useState } from "react";

export type MediaItem = { src: string; name: string; bytes: number; folder: string };

export function formatBytes(n: number) {
  return n >= 1024 * 1024 ? `${(n / 1024 / 1024).toFixed(1)} MB` : `${Math.max(1, Math.round(n / 1024))} KB`;
}

function guessAlt(name: string) {
  return name.replace(/\.[a-z0-9]+$/i, "").replace(/[-_]+/g, " ").replace(/\s+\d+x\d+$/, "").trim();
}

/** The "Add Media" / "Featured image" dialog: pick an image from the library. */
export function MediaModal({
  media,
  title,
  button,
  withAlt,
  onSelect,
  onClose,
}: {
  media: MediaItem[];
  title: string;
  button: string;
  withAlt: boolean;
  onSelect: (item: MediaItem, alt: string) => void;
  onClose: () => void;
}) {
  const [q, setQ] = useState("");
  const [folder, setFolder] = useState("");
  const [sel, setSel] = useState<MediaItem | null>(null);
  const [alt, setAlt] = useState("");

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => e.key === "Escape" && onClose();
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [onClose]);

  const folders = useMemo(() => [...new Set(media.map((m) => m.folder))], [media]);
  const shown = media.filter((m) => (!folder || m.folder === folder) && (!q || m.name.toLowerCase().includes(q.toLowerCase())));

  return (
    <>
      <div className="wa-modal-backdrop" onClick={onClose} />
      <div className="wa-modal" role="dialog" aria-modal="true" aria-label={title}>
        <div className="wa-modal-head">
          <h2>{title}</h2>
          <button type="button" className="wa-modal-close" aria-label="Close dialog" onClick={onClose}>×</button>
        </div>
        <div className="wa-modal-body">
          <div className="wa-modal-grid">
            <div className="wa-tablenav" style={{ marginTop: 0 }}>
              <div className="wa-tablenav-left">
                <select value={folder} onChange={(e) => setFolder(e.target.value)} aria-label="Filter by date">
                  <option value="">All dates</option>
                  {folders.map((f) => (
                    <option key={f} value={f}>{new Date(`${f.replace("/", "-")}-01T12:00:00Z`).toLocaleDateString("en-US", { month: "long", year: "numeric", timeZone: "UTC" })}</option>
                  ))}
                </select>
              </div>
              <input type="search" placeholder="Search media" value={q} onChange={(e) => setQ(e.target.value)} aria-label="Search media" />
            </div>
            <ul className="wa-media-grid">
              {shown.map((m) => (
                <li key={m.src}>
                  <button
                    type="button"
                    className={`wa-media-tile${sel?.src === m.src ? " is-selected" : ""}`}
                    style={{ width: "100%" }}
                    aria-pressed={sel?.src === m.src}
                    title={m.name}
                    onClick={() => {
                      setSel(m);
                      setAlt(guessAlt(m.name));
                    }}
                    onDoubleClick={() => onSelect(m, alt || guessAlt(m.name))}
                  >
                    {/* eslint-disable-next-line @next/next/no-img-element */}
                    <img src={m.src} alt="" loading="lazy" />
                  </button>
                </li>
              ))}
            </ul>
            {shown.length === 0 && <p className="wa-muted">No media items found.</p>}
          </div>
          <div className="wa-modal-side">
            <h3>Attachment details</h3>
            {sel ? (
              <>
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img src={sel.src} alt="" />
                <div style={{ fontWeight: 600, wordBreak: "break-all" }}>{sel.name}</div>
                <div className="wa-muted">{formatBytes(sel.bytes)} · {sel.folder}</div>
                {withAlt && (
                  <>
                    <label htmlFor="media-alt">Alt Text</label>
                    <input id="media-alt" type="text" value={alt} onChange={(e) => setAlt(e.target.value)} />
                    <p className="description">Describe the image. Include the focus keyword where it fits naturally.</p>
                  </>
                )}
                <label htmlFor="media-url">File URL</label>
                <input id="media-url" type="text" readOnly value={sel.src} onFocus={(e) => e.currentTarget.select()} />
              </>
            ) : (
              <p className="wa-muted">Select an image to see its details.</p>
            )}
          </div>
        </div>
        <div className="wa-modal-foot">
          <button type="button" className="wa-btn wa-btn-primary wa-btn-lg" disabled={!sel} onClick={() => sel && onSelect(sel, alt)}>
            {button}
          </button>
        </div>
      </div>
    </>
  );
}

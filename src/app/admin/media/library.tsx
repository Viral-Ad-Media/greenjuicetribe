"use client";

import { useMemo, useState } from "react";
import { formatBytes, type MediaItem } from "../editor/media-modal";

/** Media Library grid with an attachment details panel. */
export function MediaLibrary({ media, usage }: { media: MediaItem[]; usage: Record<string, string[]> }) {
  const [q, setQ] = useState("");
  const [folder, setFolder] = useState("");
  const [sel, setSel] = useState<MediaItem | null>(null);
  const [copied, setCopied] = useState(false);
  const folders = useMemo(() => [...new Set(media.map((m) => m.folder))], [media]);
  const shown = media.filter((m) => (!folder || m.folder === folder) && (!q || m.name.toLowerCase().includes(q.toLowerCase())));

  return (
    <>
      <div className="wa-media-toolbar">
        <div className="wa-tablenav-left">
          <select value={folder} onChange={(e) => setFolder(e.target.value)} aria-label="Filter by date">
            <option value="">All dates</option>
            {folders.map((f) => (
              <option key={f} value={f}>{new Date(`${f.replace("/", "-")}-01T12:00:00Z`).toLocaleDateString("en-US", { month: "long", year: "numeric", timeZone: "UTC" })}</option>
            ))}
          </select>
          <span className="wa-muted">{shown.length} items</span>
        </div>
        <input type="search" placeholder="Search media" aria-label="Search media" value={q} onChange={(e) => setQ(e.target.value)} />
      </div>
      <div className={sel ? "wa-modal-body" : undefined} style={sel ? { alignItems: "start", gap: 16 } : undefined}>
        <ul className="wa-media-grid">
          {shown.map((m) => (
            <li key={m.src}>
              <button
                type="button"
                className={`wa-media-tile${sel?.src === m.src ? " is-selected" : ""}`}
                style={{ width: "100%" }}
                title={m.name}
                aria-pressed={sel?.src === m.src}
                onClick={() => { setSel(sel?.src === m.src ? null : m); setCopied(false); }}
              >
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img src={m.src} alt="" loading="lazy" />
              </button>
            </li>
          ))}
        </ul>
        {sel && (
          <aside className="wa-postbox" style={{ position: "sticky", top: 52 }}>
            <h2 className="wa-postbox-h">
              Attachment details
              <button type="button" aria-label="Close details" onClick={() => setSel(null)}>×</button>
            </h2>
            <div className="wa-postbox-in">
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img src={sel.src} alt="" style={{ width: "100%", maxHeight: 220, objectFit: "contain", background: "#f0f0f1" }} />
              <p style={{ fontWeight: 600, wordBreak: "break-all" }}>{sel.name}</p>
              <p className="wa-muted">Uploaded to {sel.folder} · {formatBytes(sel.bytes)}</p>
              <label className="wa-field-label" htmlFor="file-url">File URL</label>
              <div style={{ display: "flex", gap: 4 }}>
                <input id="file-url" type="text" readOnly value={sel.src} style={{ flex: 1, minWidth: 0 }} onFocus={(e) => e.currentTarget.select()} />
                <button type="button" className="wa-btn" onClick={() => { navigator.clipboard?.writeText(sel.src); setCopied(true); }}>{copied ? "Copied!" : "Copy URL"}</button>
              </div>
              <p className="wa-field-label" style={{ marginTop: 14 }}>Used in</p>
              {usage[sel.src]?.length ? (
                <ul style={{ margin: 0, paddingLeft: 16, listStyle: "disc" }}>{usage[sel.src].map((t) => <li key={t}>{t}</li>)}</ul>
              ) : <p className="wa-muted" style={{ margin: 0 }}>Not used in any post or page.</p>}
              <p style={{ marginBottom: 0 }}><a href={sel.src} target="_blank" rel="noopener">View media file</a></p>
            </div>
          </aside>
        )}
      </div>
    </>
  );
}

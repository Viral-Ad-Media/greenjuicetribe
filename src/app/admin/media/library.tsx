"use client";

import { useRouter } from "next/navigation";
import { useMemo, useRef, useState } from "react";
import type { LibraryItem } from "@/lib/media";
import { formatBytes } from "../editor/media-modal";
import { deleteMedia, updateMediaAlt } from "./actions";
import { ImageEditor } from "./image-editor";
import { uploadImage } from "./upload";

const MAX_BYTES = 25 * 1024 * 1024;

/** Media Library grid with upload, drag-and-drop, an attachment details panel and the image editor. */
export function MediaLibrary({ media, usage, canUpload, canDelete }: { media: LibraryItem[]; usage: Record<string, string[]>; canUpload: boolean; canDelete: boolean }) {
  const router = useRouter();
  const [q, setQ] = useState("");
  const [folder, setFolder] = useState("");
  const [selSrc, setSelSrc] = useState<string | null>(null);
  const [copied, setCopied] = useState(false);
  const [editing, setEditing] = useState(false);
  const [uploads, setUploads] = useState<{ name: string; pct: number; error?: string }[]>([]);
  const [dragOver, setDragOver] = useState(false);
  const [alt, setAlt] = useState("");
  const [altSaved, setAltSaved] = useState(false);
  const fileRef = useRef<HTMLInputElement>(null);
  const folders = useMemo(() => [...new Set(media.map((m) => m.folder))], [media]);
  const shown = media.filter((m) => (!folder || m.folder === folder) && (!q || m.name.toLowerCase().includes(q.toLowerCase())));
  const sel = media.find((m) => m.src === selSrc) ?? null;

  function select(m: LibraryItem | null) {
    setSelSrc(m?.src ?? null);
    setCopied(false);
    setAlt(m?.alt ?? "");
    setAltSaved(false);
  }

  async function addFiles(list: FileList | File[]) {
    const files = [...list].filter((f) => f.type.startsWith("image/"));
    if (!files.length) return;
    setUploads((u) => [...u, ...files.map((f) => ({ name: f.name, pct: 0, error: f.size > MAX_BYTES ? "Larger than 25 MB" : undefined }))]);
    for (const f of files) {
      if (f.size > MAX_BYTES) continue;
      const set = (patch: { pct?: number; error?: string }) => setUploads((u) => u.map((x) => (x.name === f.name ? { ...x, ...patch } : x)));
      try {
        await uploadImage(f, "uploads", (pct) => set({ pct }));
        set({ pct: 100 });
      } catch (e) {
        set({ error: (e as Error).message || "Upload failed" });
      }
    }
    router.refresh();
    setTimeout(() => setUploads((u) => u.filter((x) => x.error)), 1500);
  }

  return (
    <div
      className={`wa-media-drop${dragOver ? " is-over" : ""}`}
      onDragOver={(e) => { if (canUpload && e.dataTransfer.types.includes("Files")) { e.preventDefault(); setDragOver(true); } }}
      onDragLeave={(e) => { if (e.currentTarget === e.target) setDragOver(false); }}
      onDrop={(e) => { if (!canUpload) return; e.preventDefault(); setDragOver(false); addFiles(e.dataTransfer.files); }}
    >
      <div className="wa-media-toolbar">
        <div className="wa-tablenav-left">
          {canUpload && (
            <>
              <button type="button" className="wa-btn wa-btn-primary" onClick={() => fileRef.current?.click()}>Add New Media File</button>
              <input ref={fileRef} type="file" accept="image/*" multiple hidden onChange={(e) => { if (e.target.files) addFiles(e.target.files); e.target.value = ""; }} />
            </>
          )}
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
      {canUpload && <p className="description" style={{ marginTop: -6 }}>Drop images anywhere on this page to upload them. Maximum upload file size: 25 MB.</p>}
      {uploads.length > 0 && (
        <ul className="wa-upload-list" aria-live="polite">
          {uploads.map((u) => (
            <li key={u.name} className={u.error ? "is-error" : undefined}>
              <span>{u.name}</span>
              {u.error ? <span>{u.error}</span> : <progress max={100} value={u.pct} aria-label={`Uploading ${u.name}`} />}
            </li>
          ))}
        </ul>
      )}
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
                onClick={() => select(sel?.src === m.src ? null : m)}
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
              <button type="button" aria-label="Close details" onClick={() => select(null)}>×</button>
            </h2>
            <div className="wa-postbox-in">
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img src={sel.src} alt="" style={{ width: "100%", maxHeight: 220, objectFit: "contain", background: "#f0f0f1" }} />
              {canUpload && <p style={{ margin: "8px 0" }}><button type="button" className="wa-btn" onClick={() => setEditing(true)}>Edit Image</button></p>}
              <p style={{ fontWeight: 600, wordBreak: "break-all" }}>{sel.name}</p>
              <p className="wa-muted">
                Uploaded to {sel.folder} · {formatBytes(sel.bytes)}
                {sel.width && sel.height ? ` · ${sel.width} × ${sel.height} px` : ""}
              </p>
              {sel.id != null && (
                <>
                  <label className="wa-field-label" htmlFor="media-alt">Alt Text</label>
                  <div style={{ display: "flex", gap: 4 }}>
                    <input id="media-alt" type="text" value={alt} style={{ flex: 1, minWidth: 0 }} onChange={(e) => { setAlt(e.target.value); setAltSaved(false); }} />
                    <button type="button" className="wa-btn" onClick={async () => { await updateMediaAlt(sel.id!, alt); setAltSaved(true); router.refresh(); }}>{altSaved ? "Saved" : "Save"}</button>
                  </div>
                </>
              )}
              <label className="wa-field-label" htmlFor="file-url">File URL</label>
              <div style={{ display: "flex", gap: 4 }}>
                <input id="file-url" type="text" readOnly value={sel.src} style={{ flex: 1, minWidth: 0 }} onFocus={(e) => e.currentTarget.select()} />
                <button type="button" className="wa-btn" onClick={() => { navigator.clipboard?.writeText(sel.src); setCopied(true); }}>{copied ? "Copied!" : "Copy URL"}</button>
              </div>
              <p className="wa-field-label" style={{ marginTop: 14 }}>Used in</p>
              {usage[sel.src]?.length ? (
                <ul style={{ margin: 0, paddingLeft: 16, listStyle: "disc" }}>{usage[sel.src].map((t) => <li key={t}>{t}</li>)}</ul>
              ) : <p className="wa-muted" style={{ margin: 0 }}>Not used in any post or page.</p>}
              <p style={{ marginBottom: 0 }}>
                <a href={sel.src} target="_blank" rel="noopener">View media file</a>
                {sel.id != null && canDelete && (
                  <>
                    {" | "}
                    <button
                      type="button"
                      className="wa-link-btn wa-delete-link"
                      onClick={async () => {
                        const warn = usage[sel.src]?.length ? ` It is used in ${usage[sel.src].length} post(s), which will show a broken image.` : "";
                        if (!confirm(`Delete this file permanently?${warn}`)) return;
                        await deleteMedia(sel.id!);
                        select(null);
                        router.refresh();
                      }}
                    >
                      Delete permanently
                    </button>
                  </>
                )}
              </p>
              {sel.id == null && <p className="description">This file shipped with the site, so it can&apos;t be deleted here.</p>}
            </div>
          </aside>
        )}
      </div>
      {editing && sel && (
        <ImageEditor
          src={sel.src}
          name={sel.name}
          onClose={() => setEditing(false)}
          onSaved={(url) => { setEditing(false); router.refresh(); setSelSrc(url); }}
        />
      )}
    </div>
  );
}

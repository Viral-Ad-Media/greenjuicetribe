"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import { uploadImage } from "../media/upload";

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
  onSelectMany,
  onClose,
  canUpload = false,
}: {
  media: MediaItem[];
  /** Shows an "Upload files" button (needs a connected Blob store). */
  canUpload?: boolean;
  title: string;
  button: string;
  withAlt: boolean;
  onSelect?: (item: MediaItem, alt: string) => void;
  /** Turns on multiple selection (for galleries). */
  onSelectMany?: (items: { item: MediaItem; alt: string }[]) => void;
  onClose: () => void;
}) {
  const [q, setQ] = useState("");
  const [folder, setFolder] = useState("");
  const [sel, setSel] = useState<MediaItem | null>(null);
  const [alt, setAlt] = useState("");
  const multiple = !!onSelectMany;
  const [picked, setPicked] = useState<MediaItem[]>([]);
  const [alts, setAlts] = useState<Record<string, string>>({});
  const [added, setAdded] = useState<MediaItem[]>([]);
  const [busy, setBusy] = useState<string | null>(null);
  const fileRef = useRef<HTMLInputElement>(null);
  const all = useMemo(() => [...added, ...media.filter((m) => !added.some((a) => a.src === m.src))], [added, media]);

  async function onFiles(files: FileList) {
    for (const f of [...files].filter((x) => x.type.startsWith("image/"))) {
      if (f.size > 25 * 1024 * 1024) { setBusy(`${f.name} is larger than 25 MB.`); continue; }
      try {
        setBusy(`Uploading ${f.name}…`);
        const src = await uploadImage(f, "uploads", (p) => setBusy(`Uploading ${f.name}… ${Math.round(p)}%`));
        const d = new Date();
        const item: MediaItem = { src, name: f.name, bytes: f.size, folder: `${d.getUTCFullYear()}/${String(d.getUTCMonth() + 1).padStart(2, "0")}` };
        setAdded((a) => [item, ...a]);
        if (multiple) {
          setPicked((p) => [...p, item]);
          setAlts((a) => ({ ...a, [src]: guessAlt(f.name) }));
        }
        setSel(item);
        setAlt(guessAlt(f.name));
        setBusy(null);
      } catch (e) {
        setBusy(`Couldn't upload ${f.name}: ${(e as Error).message}`);
      }
    }
  }

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => e.key === "Escape" && onClose();
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [onClose]);

  const folders = useMemo(() => [...new Set(all.map((m) => m.folder))], [all]);
  const shown = all.filter((m) => (!folder || m.folder === folder) && (!q || m.name.toLowerCase().includes(q.toLowerCase())));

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
                {canUpload && (
                  <>
                    <button type="button" className="wa-btn" onClick={() => fileRef.current?.click()} disabled={!!busy?.startsWith("Uploading")}>Upload files</button>
                    <input ref={fileRef} type="file" accept="image/*" multiple={multiple} hidden onChange={(e) => { if (e.target.files) onFiles(e.target.files); e.target.value = ""; }} />
                  </>
                )}
                <select value={folder} onChange={(e) => setFolder(e.target.value)} aria-label="Filter by date">
                  <option value="">All dates</option>
                  {folders.map((f) => (
                    <option key={f} value={f}>{new Date(`${f.replace("/", "-")}-01T12:00:00Z`).toLocaleDateString("en-US", { month: "long", year: "numeric", timeZone: "UTC" })}</option>
                  ))}
                </select>
              </div>
              <input type="search" placeholder="Search media" value={q} onChange={(e) => setQ(e.target.value)} aria-label="Search media" />
            </div>
            {busy && <p role="status" className="description" style={{ marginTop: 0 }}>{busy}</p>}
            <ul className="wa-media-grid">
              {shown.map((m) => (
                <li key={m.src}>
                  <button
                    type="button"
                    className={`wa-media-tile${(multiple ? picked.some((p) => p.src === m.src) : sel?.src === m.src) ? " is-selected" : ""}`}
                    style={{ width: "100%" }}
                    aria-pressed={multiple ? picked.some((p) => p.src === m.src) : sel?.src === m.src}
                    title={m.name}
                    onClick={() => {
                      if (multiple) {
                        const on = picked.some((p) => p.src === m.src);
                        setPicked(on ? picked.filter((p) => p.src !== m.src) : [...picked, m]);
                        setAlts((a) => (m.src in a ? a : { ...a, [m.src]: guessAlt(m.name) }));
                        setSel(on ? null : m);
                        setAlt(alts[m.src] ?? guessAlt(m.name));
                        return;
                      }
                      setSel(m);
                      setAlt(guessAlt(m.name));
                    }}
                    onDoubleClick={() => !multiple && onSelect?.(m, alt || guessAlt(m.name))}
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
                    <input
                      id="media-alt"
                      type="text"
                      value={alt}
                      onChange={(e) => {
                        setAlt(e.target.value);
                        if (multiple) setAlts((a) => ({ ...a, [sel.src]: e.target.value }));
                      }}
                    />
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
          {multiple && <span className="wa-muted" style={{ marginRight: "auto" }}>{picked.length} selected. Click images to add or remove them.</span>}
          <button
            type="button"
            className="wa-btn wa-btn-primary wa-btn-lg"
            disabled={multiple ? picked.length === 0 : !sel}
            onClick={() => {
              if (multiple) onSelectMany?.(picked.map((item) => ({ item, alt: alts[item.src] ?? guessAlt(item.name) })));
              else if (sel) onSelect?.(sel, alt);
            }}
          >
            {button}
          </button>
        </div>
      </div>
    </>
  );
}

"use client";

import { useEffect, useRef, useState } from "react";
import { uploadImage } from "./upload";

type Rect = { x: number; y: number; w: number; h: number }; // fractions 0–1 of the rotated image

const RATIOS: { label: string; value: number | null }[] = [
  { label: "Free", value: null },
  { label: "1:1", value: 1 },
  { label: "4:3", value: 4 / 3 },
  { label: "3:2", value: 3 / 2 },
  { label: "16:9", value: 16 / 9 },
];

/**
 * WordPress-style "Edit Image": rotate, flip, crop and scale in the browser with a canvas,
 * then save the result as a new file in the Media Library (the original is kept).
 */
export function ImageEditor({ src, name, onClose, onSaved }: { src: string; name: string; onClose: () => void; onSaved: (url: string) => void }) {
  const [img, setImg] = useState<HTMLImageElement | null>(null);
  const [loadError, setLoadError] = useState(false);
  const [rotate, setRotate] = useState(0); // 0, 90, 180, 270
  const [flipH, setFlipH] = useState(false);
  const [flipV, setFlipV] = useState(false);
  const [crop, setCrop] = useState<Rect | null>(null);
  const [ratio, setRatio] = useState<number | null>(null);
  const [maxWidth, setMaxWidth] = useState<number>(0);
  const [format, setFormat] = useState<"image/jpeg" | "image/webp" | "image/png">("image/jpeg");
  const [status, setStatus] = useState<string | null>(null);
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const drag = useRef<{ x: number; y: number } | null>(null);

  useEffect(() => {
    const i = new Image();
    i.crossOrigin = "anonymous";
    i.onload = () => {
      setImg(i);
      setMaxWidth(i.naturalWidth);
    };
    i.onerror = () => setLoadError(true);
    i.src = src;
  }, [src]);

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => e.key === "Escape" && onClose();
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [onClose]);

  const sideways = rotate % 180 !== 0;
  const fullW = img ? (sideways ? img.naturalHeight : img.naturalWidth) : 0;
  const fullH = img ? (sideways ? img.naturalWidth : img.naturalHeight) : 0;

  /** Draws the rotated and flipped image (optionally cropped and scaled) onto a canvas. */
  function render(target: HTMLCanvasElement, opts: { crop: Rect | null; scaleTo?: number; preview?: number }) {
    if (!img) return;
    const base = document.createElement("canvas");
    base.width = fullW;
    base.height = fullH;
    const b = base.getContext("2d")!;
    b.translate(fullW / 2, fullH / 2);
    b.rotate((rotate * Math.PI) / 180);
    b.scale(flipH ? -1 : 1, flipV ? -1 : 1);
    b.drawImage(img, -img.naturalWidth / 2, -img.naturalHeight / 2);
    const c = opts.crop ?? { x: 0, y: 0, w: 1, h: 1 };
    const sx = Math.round(c.x * fullW);
    const sy = Math.round(c.y * fullH);
    const sw = Math.max(1, Math.round(c.w * fullW));
    const sh = Math.max(1, Math.round(c.h * fullH));
    const limit = opts.preview ?? opts.scaleTo ?? sw;
    const scale = Math.min(1, limit / sw);
    target.width = Math.max(1, Math.round(sw * scale));
    target.height = Math.max(1, Math.round(sh * scale));
    target.getContext("2d")!.drawImage(base, sx, sy, sw, sh, 0, 0, target.width, target.height);
  }

  // The preview shows the whole (rotated) image; the crop box is drawn over it.
  useEffect(() => {
    if (canvasRef.current && img) render(canvasRef.current, { crop: null, preview: 900 });
    // eslint-disable-next-line react-hooks/exhaustive-deps -- render reads the same state listed here
  }, [img, rotate, flipH, flipV]);

  function point(e: React.PointerEvent) {
    const r = canvasRef.current!.getBoundingClientRect();
    return { x: Math.min(1, Math.max(0, (e.clientX - r.left) / r.width)), y: Math.min(1, Math.max(0, (e.clientY - r.top) / r.height)) };
  }
  function onDown(e: React.PointerEvent) {
    (e.target as Element).setPointerCapture(e.pointerId);
    drag.current = point(e);
    setCrop(null);
  }
  function onMove(e: React.PointerEvent) {
    if (!drag.current) return;
    const p = point(e);
    const s = drag.current;
    let w = Math.abs(p.x - s.x);
    let h = Math.abs(p.y - s.y);
    if (ratio) {
      // Keep the chosen aspect ratio in real pixels.
      const hFromW = (w * fullW) / ratio / fullH;
      if (hFromW <= h || h === 0) h = hFromW;
      else w = (h * fullH * ratio) / fullW;
    }
    const x = p.x < s.x ? s.x - w : s.x;
    const y = p.y < s.y ? s.y - h : s.y;
    setCrop({ x: Math.max(0, x), y: Math.max(0, y), w: Math.min(w, 1 - Math.max(0, x)), h: Math.min(h, 1 - Math.max(0, y)) });
  }
  function onUp() {
    drag.current = null;
    if (crop && (crop.w < 0.01 || crop.h < 0.01)) setCrop(null);
  }

  const outW = Math.round((crop?.w ?? 1) * fullW);
  const outH = Math.round((crop?.h ?? 1) * fullH);
  const scaleW = Math.min(maxWidth || outW, outW);

  async function save() {
    if (!img) return;
    setStatus("Saving…");
    try {
      const out = document.createElement("canvas");
      render(out, { crop, scaleTo: scaleW });
      const blob = await new Promise<Blob | null>((r) => out.toBlob(r, format, 0.88));
      if (!blob) throw new Error("Couldn't create the image");
      const ext = format === "image/png" ? "png" : format === "image/webp" ? "webp" : "jpg";
      const base = name.replace(/\.[a-z0-9]+$/i, "");
      const file = new File([blob], `${base}-edited-${out.width}x${out.height}.${ext}`, { type: format });
      const url = await uploadImage(file, "edited");
      setStatus(null);
      onSaved(url);
    } catch (e) {
      setStatus(`Couldn't save: ${(e as Error).message}`);
    }
  }

  return (
    <>
      <div className="wa-modal-backdrop" onClick={onClose} />
      <div className="wa-modal" role="dialog" aria-modal="true" aria-label="Edit image">
        <div className="wa-modal-head">
          <h2>Edit Image</h2>
          <button type="button" className="wa-modal-close" aria-label="Close dialog" onClick={onClose}>×</button>
        </div>
        <div className="wa-modal-body wa-imgedit">
          <div className="wa-imgedit-stage">
            {loadError ? (
              <p className="wa-muted">This image can&apos;t be edited here because its server doesn&apos;t allow it. Download it and upload it again to edit it.</p>
            ) : !img ? (
              <p className="wa-muted">Loading…</p>
            ) : (
              <div className="wa-imgedit-canvas">
                <canvas ref={canvasRef} onPointerDown={onDown} onPointerMove={onMove} onPointerUp={onUp} aria-label="Drag on the image to choose a crop area" />
                {crop && (
                  <div
                    className="wa-imgedit-crop"
                    style={{ left: `${crop.x * 100}%`, top: `${crop.y * 100}%`, width: `${crop.w * 100}%`, height: `${crop.h * 100}%` }}
                    aria-hidden="true"
                  />
                )}
              </div>
            )}
          </div>
          <div className="wa-modal-side">
            <div className="wa-imgedit-tools" role="toolbar" aria-label="Image tools">
              <button type="button" className="wa-btn" onClick={() => { setRotate((r) => (r + 270) % 360); setCrop(null); }}>↺ Rotate left</button>
              <button type="button" className="wa-btn" onClick={() => { setRotate((r) => (r + 90) % 360); setCrop(null); }}>↻ Rotate right</button>
              <button type="button" className="wa-btn" aria-pressed={flipH} onClick={() => { setFlipH((f) => !f); setCrop(null); }}>⇋ Flip horizontal</button>
              <button type="button" className="wa-btn" aria-pressed={flipV} onClick={() => { setFlipV((f) => !f); setCrop(null); }}>⇵ Flip vertical</button>
            </div>
            <h3>Crop</h3>
            <p className="description" style={{ marginTop: 0 }}>Drag across the image to choose the area to keep.</p>
            <label htmlFor="ie-ratio">Aspect ratio</label>
            <select id="ie-ratio" value={String(ratio ?? "")} onChange={(e) => { setRatio(e.target.value ? Number(e.target.value) : null); setCrop(null); }}>
              {RATIOS.map((r) => <option key={r.label} value={r.value ?? ""}>{r.label}</option>)}
            </select>
            {crop && <p style={{ margin: "6px 0" }}><button type="button" className="wa-link-btn" onClick={() => setCrop(null)}>Clear crop</button></p>}
            <h3>Scale</h3>
            <label htmlFor="ie-width">Width (px)</label>
            <input id="ie-width" type="number" min={50} max={outW} value={scaleW} onChange={(e) => setMaxWidth(Number(e.target.value) || outW)} />
            <p className="description" style={{ marginTop: 4 }}>
              New size: {scaleW} × {outW ? Math.round((outH * scaleW) / outW) : 0} px
            </p>
            <label htmlFor="ie-format">Save as</label>
            <select id="ie-format" value={format} onChange={(e) => setFormat(e.target.value as typeof format)}>
              <option value="image/jpeg">JPEG (photos)</option>
              <option value="image/webp">WebP (smaller files)</option>
              <option value="image/png">PNG (graphics, transparency)</option>
            </select>
            {status && <p role="status" className={status.startsWith("Couldn't") ? "wa-gate" : "description"}>{status}</p>}
          </div>
        </div>
        <div className="wa-modal-foot">
          <span className="wa-muted" style={{ marginRight: "auto" }}>Saves a new copy. The original stays in the library.</span>
          <button type="button" className="wa-btn" onClick={onClose}>Cancel</button>
          <button type="button" className="wa-btn wa-btn-primary" disabled={!img || status === "Saving…"} onClick={save}>Save as new image</button>
        </div>
      </div>
    </>
  );
}

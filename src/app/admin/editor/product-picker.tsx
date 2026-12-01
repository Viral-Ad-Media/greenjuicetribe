"use client";

import Link from "next/link";
import { useEffect, useState } from "react";

export type PickerProduct = { id: number; name: string; imageUrl: string | null; badge: string; price: string };

/** "Insert product" dialog: choose one product, or several to show side by side. */
export function ProductPicker({ products, onInsert, onClose }: { products: PickerProduct[]; onInsert: (ids: number[]) => void; onClose: () => void }) {
  const [sel, setSel] = useState<number[]>([]);
  const [q, setQ] = useState("");
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => e.key === "Escape" && onClose();
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [onClose]);
  const shown = products.filter((p) => p.name.toLowerCase().includes(q.trim().toLowerCase()));
  const toggle = (id: number) => setSel((s) => (s.includes(id) ? s.filter((x) => x !== id) : s.length >= 3 ? s : [...s, id]));

  return (
    <div className="wa-modal-backdrop" onMouseDown={(e) => e.target === e.currentTarget && onClose()}>
      <div className="wa-modal" role="dialog" aria-modal="true" aria-labelledby="pp-title" style={{ maxWidth: 760, margin: "0 auto", inset: "8vh 16px auto", maxHeight: "84vh" }}>
        <div className="wa-modal-head">
          <h2 id="pp-title">Insert affiliate product</h2>
          <button type="button" className="wa-modal-close" onClick={onClose} aria-label="Close">×</button>
        </div>
        <div className="wa-modal-body" style={{ display: "block", padding: 16, overflow: "auto" }}>
          {products.length === 0 ? (
            <p>No products yet. <Link href="/admin/products/new/" target="_blank">Add a product</Link> (opens in a new tab), then come back.</p>
          ) : (
            <>
              <p style={{ marginTop: 0 }}>Pick one product, or up to three to show side by side.</p>
              <input type="search" placeholder="Search products…" value={q} onChange={(e) => setQ(e.target.value)} style={{ width: "100%", marginBottom: 12 }} aria-label="Search products" />
              <ul className="wa-pp-list">
                {shown.map((p) => {
                  const n = sel.indexOf(p.id);
                  return (
                    <li key={p.id}>
                      <label className={n >= 0 ? "is-on" : undefined}>
                        <input type="checkbox" checked={n >= 0} onChange={() => toggle(p.id)} />
                        {p.imageUrl ? (
                          // eslint-disable-next-line @next/next/no-img-element
                          <img src={p.imageUrl} alt="" className="wa-thumb" />
                        ) : (
                          <span className="wa-thumb" />
                        )}
                        <span style={{ flex: 1 }}>
                          <strong>{p.name}</strong>
                          <span className="wa-muted" style={{ display: "block", fontSize: 12 }}>{[p.badge, p.price].filter(Boolean).join(" · ") || `Product #${p.id}`}</span>
                        </span>
                        {n >= 0 && <span className="wa-pp-num">{n + 1}</span>}
                      </label>
                    </li>
                  );
                })}
              </ul>
            </>
          )}
        </div>
        <div className="wa-modal-foot">
          <Link href="/admin/products/" target="_blank" style={{ marginRight: "auto" }}>Manage products</Link>
          <button type="button" className="wa-btn wa-btn-primary" disabled={sel.length === 0} onClick={() => onInsert(sel)}>
            {sel.length > 1 ? `Insert ${sel.length} side by side` : "Insert into post"}
          </button>
        </div>
      </div>
    </div>
  );
}

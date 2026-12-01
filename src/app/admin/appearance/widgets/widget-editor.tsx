"use client";

import Link from "next/link";
import { useActionState, useEffect, useState } from "react";
import { WIDGET_AREAS, WIDGET_TYPES, type Widget, type WidgetAreaKey, type WidgetsConfig, type WidgetType } from "@/lib/site-chrome";
import { saveWidgets, type ChromeSaveState } from "../actions";

const uid = () => Math.random().toString(36).slice(2, 10);
const typeLabel = (t: WidgetType) => WIDGET_TYPES.find((x) => x.type === t)?.label ?? t;

function blank(type: WidgetType, menus: { id: string }[]): Widget {
  const id = uid();
  switch (type) {
    case "text":
      return { id, type, title: "", text: "" };
    case "menu":
      return { id, type, title: "", menuId: menus[0]?.id ?? "" };
    case "recent":
      return { id, type, title: "Recent Posts", count: 5 };
    case "categories":
      return { id, type, title: "Categories" };
    case "product":
      return { id, type, title: "Our top pick", productId: null };
  }
}

export function WidgetEditor({
  initial,
  menus,
  products,
}: {
  initial: WidgetsConfig;
  menus: { id: string; name: string }[];
  products: { id: number; name: string }[];
}) {
  const [config, setConfig] = useState<WidgetsConfig>(initial);
  const [open, setOpen] = useState<string | null>(null);
  const [adding, setAdding] = useState<Record<string, WidgetType>>({});
  const [dirty, setDirty] = useState(false);
  const [state, action, pending] = useActionState<ChromeSaveState, FormData>(saveWidgets, {});
  const [seen, setSeen] = useState(state.savedAt);
  if (state.savedAt !== seen) {
    setSeen(state.savedAt);
    setDirty(false);
  }
  useEffect(() => {
    const warn = (e: BeforeUnloadEvent) => dirty && e.preventDefault();
    window.addEventListener("beforeunload", warn);
    return () => window.removeEventListener("beforeunload", warn);
  }, [dirty]);

  function setArea(area: WidgetAreaKey, fn: (list: Widget[]) => Widget[]) {
    setConfig((c) => ({ ...c, [area]: fn(c[area]) }));
    setDirty(true);
  }
  function patch(area: WidgetAreaKey, id: string, p: Partial<Widget>) {
    setArea(area, (list) => list.map((w) => (w.id === id ? ({ ...w, ...p } as Widget) : w)));
  }
  function moveTo(from: WidgetAreaKey, id: string, to: WidgetAreaKey) {
    const w = config[from].find((x) => x.id === id);
    if (!w || from === to) return;
    setConfig((c) => ({ ...c, [from]: c[from].filter((x) => x.id !== id), [to]: [...c[to], w] }));
    setDirty(true);
  }

  return (
    <form action={action}>
      <input type="hidden" name="config" value={JSON.stringify(config)} />
      {state.ok && !dirty && <div className="wa-notice wa-notice-success" role="status"><p><strong>Widgets saved.</strong> <a href="/" target="_blank" rel="noopener">View site</a></p></div>}
      {state.error && <div className="wa-notice wa-notice-error" role="alert"><p>{state.error}</p></div>}
      <div className="wa-widgets-top">
        <p className="wa-muted" style={{ margin: 0 }}>
          Widgets are the blocks in your footer and under each post. Add, reorder or move them between areas, then save. Footer links come from your{" "}
          <Link href="/admin/appearance/menus/">menus</Link>.
        </p>
        <button className="wa-btn wa-btn-primary" disabled={pending || !dirty}>{pending ? "Saving…" : dirty ? "Save Widgets" : "Saved"}</button>
      </div>

      <div className="wa-widget-areas">
        {WIDGET_AREAS.map((area) => {
          const list = config[area.key];
          return (
            <section key={area.key} className="wa-widget-area">
              <h2 className="wa-widget-area-h">{area.label}</h2>
              <p className="description" style={{ margin: "0 12px 8px" }}>{area.description}</p>
              <ul className="wa-widget-list">
                {list.length === 0 && <li className="wa-muted" style={{ padding: "4px 12px 8px" }}>No widgets. This area is hidden on the site.</li>}
                {list.map((w, i) => (
                  <li key={w.id} className="wa-widget">
                    <div className="wa-widget-bar">
                      <button type="button" className="wa-widget-title" aria-expanded={open === w.id} onClick={() => setOpen(open === w.id ? null : w.id)}>
                        <strong>{typeLabel(w.type)}</strong>
                        {w.title && <span className="wa-muted">: {w.title}</span>}
                      </button>
                      <span className="wa-menu-move">
                        <button type="button" aria-label="Move up" disabled={i === 0} onClick={() => setArea(area.key, (l) => { const n = [...l]; [n[i - 1], n[i]] = [n[i], n[i - 1]]; return n; })}>↑</button>
                        <button type="button" aria-label="Move down" disabled={i === list.length - 1} onClick={() => setArea(area.key, (l) => { const n = [...l]; [n[i + 1], n[i]] = [n[i], n[i + 1]]; return n; })}>↓</button>
                      </span>
                    </div>
                    {open === w.id && (
                      <div className="wa-widget-in">
                        <div className="wa-form-field">
                          <label htmlFor={`t-${w.id}`}>Title</label>
                          <input id={`t-${w.id}`} type="text" value={w.title} onChange={(e) => patch(area.key, w.id, { title: e.target.value })} />
                        </div>
                        {w.type === "text" && (
                          <div className="wa-form-field">
                            <label htmlFor={`x-${w.id}`}>Text</label>
                            <textarea id={`x-${w.id}`} rows={5} value={w.text} onChange={(e) => patch(area.key, w.id, { text: e.target.value })} />
                            <p className="description">Markdown works: **bold**, _italic_, [link text](/page/).</p>
                          </div>
                        )}
                        {w.type === "menu" && (
                          <div className="wa-form-field">
                            <label htmlFor={`m-${w.id}`}>Select Menu</label>
                            <select id={`m-${w.id}`} value={w.menuId} onChange={(e) => patch(area.key, w.id, { menuId: e.target.value })}>
                              <option value="">— Select —</option>
                              {menus.map((m) => <option key={m.id} value={m.id}>{m.name}</option>)}
                            </select>
                            {menus.length === 0 && <p className="description">No menus yet. <Link href="/admin/appearance/menus/">Create a menu</Link>.</p>}
                          </div>
                        )}
                        {w.type === "recent" && (
                          <div className="wa-form-field">
                            <label htmlFor={`n-${w.id}`}>Number of posts to show</label>
                            <input id={`n-${w.id}`} type="number" min={1} max={10} value={w.count} onChange={(e) => patch(area.key, w.id, { count: Number(e.target.value) || 1 })} style={{ width: 70 }} />
                          </div>
                        )}
                        {w.type === "product" && (
                          <div className="wa-form-field">
                            <label htmlFor={`p-${w.id}`}>Product</label>
                            <select id={`p-${w.id}`} value={w.productId ?? ""} onChange={(e) => patch(area.key, w.id, { productId: Number(e.target.value) || null })}>
                              <option value="">— Select —</option>
                              {products.map((p) => <option key={p.id} value={p.id}>{p.name}</option>)}
                            </select>
                            {products.length === 0 && <p className="description">No products yet. <Link href="/admin/products/new/">Add a product</Link>.</p>}
                          </div>
                        )}
                        <div className="wa-form-field">
                          <label htmlFor={`a-${w.id}`}>Move to</label>
                          <select id={`a-${w.id}`} value={area.key} onChange={(e) => moveTo(area.key, w.id, e.target.value as WidgetAreaKey)}>
                            {WIDGET_AREAS.map((a) => <option key={a.key} value={a.key}>{a.label}</option>)}
                          </select>
                        </div>
                        <p style={{ margin: 0 }}>
                          <button type="button" className="wa-link-delete" onClick={() => setArea(area.key, (l) => l.filter((x) => x.id !== w.id))}>Delete</button>
                          {" | "}
                          <button type="button" className="wa-link-btn" onClick={() => setOpen(null)}>Done</button>
                        </p>
                      </div>
                    )}
                  </li>
                ))}
              </ul>
              <div className="wa-widget-add">
                <label className="screen-reader-text" htmlFor={`add-${area.key}`}>Widget to add to {area.label}</label>
                <select id={`add-${area.key}`} value={adding[area.key] ?? "text"} onChange={(e) => setAdding({ ...adding, [area.key]: e.target.value as WidgetType })}>
                  {WIDGET_TYPES.map((t) => <option key={t.type} value={t.type}>{t.label}</option>)}
                </select>
                <button
                  type="button"
                  className="wa-btn"
                  onClick={() => {
                    const w = blank(adding[area.key] ?? "text", menus);
                    setArea(area.key, (l) => [...l, w]);
                    setOpen(w.id);
                  }}
                >
                  Add Widget
                </button>
              </div>
            </section>
          );
        })}
      </div>
    </form>
  );
}

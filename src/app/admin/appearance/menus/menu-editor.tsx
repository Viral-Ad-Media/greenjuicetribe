"use client";

import Link from "next/link";
import { useActionState, useEffect, useState } from "react";
import { MENU_LOCATIONS, type Menu, type MenuItem, type MenusConfig } from "@/lib/site-chrome";
import { saveMenus, type ChromeSaveState } from "../actions";

type Source = { label: string; href: string };
const uid = () => Math.random().toString(36).slice(2, 10);

function AddBox({ title, items, onAdd, open, onToggle }: { title: string; items: Source[]; onAdd: (s: Source[]) => void; open: boolean; onToggle: () => void }) {
  const [picked, setPicked] = useState<string[]>([]);
  const [q, setQ] = useState("");
  const shown = q ? items.filter((i) => i.label.toLowerCase().includes(q.toLowerCase())) : items;
  return (
    <div className="wa-acc">
      <button type="button" className="wa-acc-h" aria-expanded={open} onClick={onToggle}>{title}</button>
      {open && (
        <div className="wa-acc-in">
          {items.length > 8 && <input type="search" placeholder="Search" value={q} onChange={(e) => setQ(e.target.value)} aria-label={`Search ${title}`} style={{ width: "100%", marginBottom: 8 }} />}
          <ul className="wa-acc-list">
            {shown.length === 0 && <li className="wa-muted">Nothing here yet.</li>}
            {shown.map((i) => (
              <li key={i.href}>
                <label className="wa-check">
                  <input type="checkbox" checked={picked.includes(i.href)} onChange={(e) => setPicked((p) => (e.target.checked ? [...p, i.href] : p.filter((x) => x !== i.href)))} />
                  {i.label}
                </label>
              </li>
            ))}
          </ul>
          <div className="wa-acc-foot">
            <button type="button" className="wa-link-btn" onClick={() => setPicked(shown.map((i) => i.href))}>Select All</button>
            <button
              type="button"
              className="wa-btn"
              disabled={!picked.length}
              onClick={() => {
                onAdd(items.filter((i) => picked.includes(i.href)));
                setPicked([]);
              }}
            >
              Add to Menu
            </button>
          </div>
        </div>
      )}
    </div>
  );
}

export function MenuEditor({ initial, sources }: { initial: MenusConfig; sources: { pages: Source[]; posts: Source[]; categories: Source[] } }) {
  const [config, setConfig] = useState<MenusConfig>(initial);
  const [currentId, setCurrentId] = useState(initial.locations.primary ?? initial.menus[0]?.id ?? "");
  const [pickId, setPickId] = useState(currentId);
  const [openItem, setOpenItem] = useState<string | null>(null);
  const [openBox, setOpenBox] = useState("pages");
  const [custom, setCustom] = useState({ href: "https://", label: "" });
  const [dragId, setDragId] = useState<string | null>(null);
  const [dirty, setDirty] = useState(false);
  const [state, action, pending] = useActionState<ChromeSaveState, FormData>(saveMenus, {});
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

  const menu = config.menus.find((m) => m.id === currentId);

  function update(fn: (c: MenusConfig) => MenusConfig) {
    setConfig(fn);
    setDirty(true);
  }
  function updateMenu(fn: (m: Menu) => Menu) {
    update((c) => ({ ...c, menus: c.menus.map((m) => (m.id === currentId ? fn(m) : m)) }));
  }
  function updateItem(id: string, patch: Partial<MenuItem>) {
    updateMenu((m) => ({ ...m, items: m.items.map((i) => (i.id === id ? { ...i, ...patch } : i)) }));
  }
  function move(id: string, to: number) {
    updateMenu((m) => {
      const from = m.items.findIndex((i) => i.id === id);
      if (from < 0 || to < 0 || to >= m.items.length) return m;
      const items = [...m.items];
      const [it] = items.splice(from, 1);
      items.splice(to, 0, it);
      return { ...m, items };
    });
  }
  function add(list: Source[]) {
    if (!menu) return;
    updateMenu((m) => ({ ...m, items: [...m.items, ...list.map((s) => ({ id: uid(), label: s.label, href: s.href }))] }));
  }
  function createMenu() {
    const id = uid();
    update((c) => ({ ...c, menus: [...c.menus, { id, name: "New menu", items: [] }] }));
    setCurrentId(id);
    setPickId(id);
  }

  return (
    <form action={action}>
      <input type="hidden" name="config" value={JSON.stringify(config)} />
      {state.ok && !dirty && <div className="wa-notice wa-notice-success" role="status"><p><strong>Menus saved.</strong> <a href="/" target="_blank" rel="noopener">View site</a></p></div>}
      {state.error && <div className="wa-notice wa-notice-error" role="alert"><p>{state.error}</p></div>}

      <div className="wa-menu-select">
        {config.menus.length > 0 ? (
          <>
            <label htmlFor="menu-pick">Select a menu to edit:</label>
            <select id="menu-pick" value={pickId} onChange={(e) => setPickId(e.target.value)}>
              {config.menus.map((m) => (
                <option key={m.id} value={m.id}>{m.name}{config.locations.primary === m.id ? " (Header menu)" : ""}</option>
              ))}
            </select>
            <button type="button" className="wa-btn" onClick={() => { setCurrentId(pickId); setOpenItem(null); }}>Select</button>
            <span>or <button type="button" className="wa-link-btn" onClick={createMenu}>create a new menu</button>.</span>
          </>
        ) : (
          <span>You have no menus. <button type="button" className="wa-link-btn" onClick={createMenu}>Create a menu</button>.</span>
        )}
      </div>

      {menu && (
        <div className="wa-menus">
          <div className="wa-menus-add">
            <h2 className="wa-h2">Add menu items</h2>
            <AddBox title="Pages" items={sources.pages} onAdd={add} open={openBox === "pages"} onToggle={() => setOpenBox(openBox === "pages" ? "" : "pages")} />
            <AddBox title="Posts" items={sources.posts} onAdd={add} open={openBox === "posts"} onToggle={() => setOpenBox(openBox === "posts" ? "" : "posts")} />
            <AddBox title="Categories" items={sources.categories} onAdd={add} open={openBox === "cats"} onToggle={() => setOpenBox(openBox === "cats" ? "" : "cats")} />
            <div className="wa-acc">
              <button type="button" className="wa-acc-h" aria-expanded={openBox === "custom"} onClick={() => setOpenBox(openBox === "custom" ? "" : "custom")}>Custom Links</button>
              {openBox === "custom" && (
                <div className="wa-acc-in">
                  <div className="wa-form-field">
                    <label htmlFor="cl-url">URL</label>
                    <input id="cl-url" type="text" value={custom.href} onChange={(e) => setCustom({ ...custom, href: e.target.value })} style={{ width: "100%" }} />
                  </div>
                  <div className="wa-form-field">
                    <label htmlFor="cl-label">Link Text</label>
                    <input id="cl-label" type="text" value={custom.label} onChange={(e) => setCustom({ ...custom, label: e.target.value })} style={{ width: "100%" }} />
                  </div>
                  <div className="wa-acc-foot" style={{ justifyContent: "flex-end" }}>
                    <button
                      type="button"
                      className="wa-btn"
                      disabled={!custom.label.trim() || !custom.href.trim() || custom.href === "https://"}
                      onClick={() => {
                        add([{ label: custom.label.trim(), href: custom.href.trim() }]);
                        setCustom({ href: "https://", label: "" });
                      }}
                    >
                      Add to Menu
                    </button>
                  </div>
                </div>
              )}
            </div>
          </div>

          <div className="wa-menus-main">
            <h2 className="wa-h2">Menu structure</h2>
            <div className="wa-menu-box">
              <div className="wa-menu-box-head">
                <label htmlFor="menu-name">Menu Name</label>
                <input id="menu-name" type="text" value={menu.name} onChange={(e) => updateMenu((m) => ({ ...m, name: e.target.value }))} />
                <button className="wa-btn wa-btn-primary" disabled={pending}>{pending ? "Saving…" : "Save Menu"}</button>
              </div>
              <div className="wa-menu-box-body">
                <p className="description" style={{ marginTop: 0 }}>Drag the items into the order you prefer, or use the arrows. Click an item to change its text or link.</p>
                {menu.items.length === 0 && <p className="wa-muted">Add menu items from the column on the left.</p>}
                <ul className="wa-menu-items">
                  {menu.items.map((it, i) => (
                    <li
                      key={it.id}
                      className={`wa-menu-item${dragId === it.id ? " is-dragging" : ""}`}
                      draggable
                      onDragStart={(e) => {
                        setDragId(it.id);
                        e.dataTransfer.effectAllowed = "move";
                      }}
                      onDragOver={(e) => {
                        e.preventDefault();
                        if (dragId && dragId !== it.id) move(dragId, i);
                      }}
                      onDragEnd={() => setDragId(null)}
                    >
                      <div className="wa-menu-item-bar">
                        <span className="wa-drag" aria-hidden="true">⋮⋮</span>
                        <button type="button" className="wa-menu-item-title" aria-expanded={openItem === it.id} onClick={() => setOpenItem(openItem === it.id ? null : it.id)}>
                          {it.label}
                          <span className="wa-muted">{/^https?:/.test(it.href) ? "Custom Link" : it.href}</span>
                        </button>
                        <span className="wa-menu-move">
                          <button type="button" aria-label={`Move ${it.label} up`} disabled={i === 0} onClick={() => move(it.id, i - 1)}>↑</button>
                          <button type="button" aria-label={`Move ${it.label} down`} disabled={i === menu.items.length - 1} onClick={() => move(it.id, i + 1)}>↓</button>
                        </span>
                      </div>
                      {openItem === it.id && (
                        <div className="wa-menu-item-settings">
                          <div className="wa-form-field">
                            <label htmlFor={`lbl-${it.id}`}>Navigation Label</label>
                            <input id={`lbl-${it.id}`} type="text" value={it.label} onChange={(e) => updateItem(it.id, { label: e.target.value })} />
                          </div>
                          <div className="wa-form-field">
                            <label htmlFor={`url-${it.id}`}>URL</label>
                            <input id={`url-${it.id}`} type="text" value={it.href} onChange={(e) => updateItem(it.id, { href: e.target.value })} />
                          </div>
                          <label className="wa-check">
                            <input type="checkbox" checked={!!it.newTab} onChange={(e) => updateItem(it.id, { newTab: e.target.checked })} /> Open link in a new tab
                          </label>
                          <p style={{ margin: "10px 0 0" }}>
                            <button type="button" className="wa-link-delete" onClick={() => updateMenu((m) => ({ ...m, items: m.items.filter((x) => x.id !== it.id) }))}>Remove</button>
                            {" | "}
                            <button type="button" className="wa-link-btn" onClick={() => setOpenItem(null)}>Done</button>
                          </p>
                        </div>
                      )}
                    </li>
                  ))}
                </ul>

                <h3 className="wa-menu-settings-h">Menu Settings</h3>
                <div className="wa-menu-settings">
                  <span>Display location</span>
                  <div className="wa-stack">
                    {MENU_LOCATIONS.map((loc) => {
                      const other = config.locations.primary && config.locations.primary !== menu.id ? config.menus.find((m) => m.id === config.locations.primary) : null;
                      return (
                        <label key={loc.key} className="wa-check">
                          <input
                            type="checkbox"
                            checked={config.locations.primary === menu.id}
                            onChange={(e) => update((c) => ({ ...c, locations: { primary: e.target.checked ? menu.id : null } }))}
                          />
                          {loc.label}
                          {other && <span className="wa-muted"> (currently set to: {other.name})</span>}
                        </label>
                      );
                    })}
                    <span className="description">
                      Footer menus are placed with a <strong>Navigation Menu</strong> widget. <Link href="/admin/appearance/widgets/">Manage widgets</Link>
                    </span>
                  </div>
                </div>
              </div>
              <div className="wa-menu-box-foot">
                <button
                  type="button"
                  className="wa-link-delete"
                  onClick={() => {
                    if (!confirm(`Delete the menu “${menu.name}”? Widgets that show it will be hidden.`)) return;
                    const rest = config.menus.filter((m) => m.id !== menu.id);
                    update((c) => ({ menus: rest, locations: { primary: c.locations.primary === menu.id ? null : c.locations.primary } }));
                    setCurrentId(rest[0]?.id ?? "");
                    setPickId(rest[0]?.id ?? "");
                  }}
                >
                  Delete Menu
                </button>
                <button className="wa-btn wa-btn-primary" disabled={pending}>{pending ? "Saving…" : "Save Menu"}</button>
              </div>
            </div>
          </div>
        </div>
      )}
      {!menu && config.menus.length === 0 && dirty && (
        <p><button className="wa-btn wa-btn-primary" disabled={pending}>Save changes</button></p>
      )}
    </form>
  );
}

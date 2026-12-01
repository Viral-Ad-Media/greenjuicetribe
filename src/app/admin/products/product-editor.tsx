"use client";

import Link from "next/link";
import { useActionState, useRef, useState } from "react";
import { ProductBox, type ProductBoxData } from "@/components/product-box";
import { MediaModal, type MediaItem } from "../editor/media-modal";
import { saveProduct, type ProductSaveState } from "./actions";

const BUTTON_PRESETS = [
  { name: "Amazon yellow", bg: "#f0c14b", fg: "#1f2a1a" },
  { name: "Leaf green", bg: "#5a9137", fg: "#ffffff" },
  { name: "Orange", bg: "#f97316", fg: "#ffffff" },
  { name: "Charcoal", bg: "#1f2a1a", fg: "#ffffff" },
  { name: "Blue", bg: "#2271b1", fg: "#ffffff" },
  { name: "Red", bg: "#dc2626", fg: "#ffffff" },
];
const ACCENTS = ["#5a9137", "#f0c14b", "#f97316", "#2271b1", "#7c3aed", "#dc2626", "#1f2a1a"];

const LAYOUTS: { value: ProductBoxData["layout"]; label: string; hint: string }[] = [
  { value: "horizontal", label: "Horizontal", hint: "Image left, details right. Best for reviews." },
  { value: "card", label: "Card", hint: "Centered and stacked. Great side by side." },
  { value: "compact", label: "Compact", hint: "Slim row with image, name and button." },
];

function LayoutIcon({ layout }: { layout: string }) {
  const c = "#c3c4c7", d = "#2271b1";
  if (layout === "card")
    return (
      <svg viewBox="0 0 60 44" aria-hidden="true"><rect x="18" y="4" width="24" height="16" rx="2" fill={c} /><rect x="14" y="24" width="32" height="4" rx="2" fill={c} /><rect x="20" y="32" width="20" height="7" rx="3.5" fill={d} /></svg>
    );
  if (layout === "compact")
    return (
      <svg viewBox="0 0 60 44" aria-hidden="true"><rect x="4" y="14" width="14" height="14" rx="2" fill={c} /><rect x="22" y="16" width="20" height="4" rx="2" fill={c} /><rect x="22" y="23" width="14" height="3" rx="1.5" fill={c} /><rect x="44" y="17" width="12" height="8" rx="4" fill={d} /></svg>
    );
  return (
    <svg viewBox="0 0 60 44" aria-hidden="true"><rect x="4" y="6" width="20" height="32" rx="2" fill={c} /><rect x="28" y="8" width="26" height="4" rx="2" fill={c} /><rect x="28" y="16" width="22" height="3" rx="1.5" fill={c} /><rect x="28" y="22" width="24" height="3" rx="1.5" fill={c} /><rect x="28" y="30" width="16" height="7" rx="3.5" fill={d} /></svg>
  );
}

export type ProductFormValues = ProductBoxData & { id: number | null };

export function ProductEditor({
  initial,
  media,
  canUpload,
  usedIn,
}: {
  initial: ProductFormValues;
  media: MediaItem[];
  canUpload: boolean;
  usedIn: { id: number; title: string; editHref: string }[];
}) {
  const [state, action, pending] = useActionState<ProductSaveState, FormData>(saveProduct, {});
  const [p, setP] = useState<ProductFormValues>(initial);
  const [picker, setPicker] = useState(false);
  const [device, setDevice] = useState<"desktop" | "mobile">("desktop");
  const [uploading, setUploading] = useState<string | null>(null);
  const [copied, setCopied] = useState(false);
  const fileRef = useRef<HTMLInputElement>(null);
  const set = <K extends keyof ProductFormValues>(k: K, v: ProductFormValues[K]) => setP((x) => ({ ...x, [k]: v }));
  const field = (k: keyof ProductFormValues) => ({
    name: k,
    value: String(p[k] ?? ""),
    onChange: (e: React.ChangeEvent<HTMLInputElement | HTMLTextAreaElement>) => set(k, e.target.value as never),
  });
  const shortcode = p.id ? `[product id="${p.id}"]` : "";

  async function onUpload(file: File) {
    setUploading(`Uploading ${file.name}…`);
    try {
      const { upload } = await import("@vercel/blob/client");
      const blob = await upload(`products/${file.name}`, file, { access: "public", handleUploadUrl: "/api/admin/upload" });
      setP((x) => ({ ...x, imageUrl: blob.url, imageAlt: x.imageAlt || x.name }));
      setUploading(null);
    } catch (e) {
      setUploading(`Upload failed: ${(e as Error).message}`);
    }
  }

  return (
    <form action={action}>
      {p.id && <input type="hidden" name="id" value={p.id} />}
      {state.error && <div className="wa-notice wa-notice-error" role="alert"><p>{state.error}</p></div>}

      <div className="wa-poststuff">
        <div>
          <input className="wa-title-input" placeholder="Product name" aria-label="Product name" required autoComplete="off" {...field("name")} />

          <div className="wa-postbox" style={{ marginTop: 16 }}>
            <h2 className="wa-postbox-h">Live preview</h2>
            <div className="wa-postbox-in">
              <div className="wa-tabs" role="tablist" aria-label="Preview size" style={{ marginBottom: 12 }}>
                <button type="button" role="tab" aria-selected={device === "desktop"} className={device === "desktop" ? "is-active" : ""} onClick={() => setDevice("desktop")}>Desktop</button>
                <button type="button" role="tab" aria-selected={device === "mobile"} className={device === "mobile" ? "is-active" : ""} onClick={() => setDevice("mobile")}>Mobile</button>
              </div>
              <div className="wa-pbox-stage">
                <div style={{ maxWidth: device === "mobile" ? 375 : 720, margin: "0 auto", transition: "max-width .2s" }}>
                  <div className="pbox-wrap" style={{ margin: "14px 0" }}><ProductBox p={p} /></div>
                </div>
              </div>
              <p className="wa-muted" style={{ marginBottom: 0 }}>This is exactly how the box appears inside a post. Links open the product URL; the preview links are live.</p>
            </div>
          </div>

          <div className="wa-postbox">
            <h2 className="wa-postbox-h">Product details</h2>
            <div className="wa-postbox-in">
              <table className="wa-form-table">
                <tbody>
                  <tr>
                    <th scope="row"><label htmlFor="pr-url">Product URL</label></th>
                    <td>
                      <input id="pr-url" type="text" className="regular-text" style={{ width: "100%" }} placeholder="https://… or amazon:Product Name" {...field("url")} />
                      <p className="description">Where the image, name and button link to. Type <code>amazon:</code> and the product name to get an Amazon search link with your affiliate tag. All product links are marked <code>nofollow sponsored</code>.</p>
                    </td>
                  </tr>
                  <tr>
                    <th scope="row">Product image</th>
                    <td>
                      <div className="wa-pimg">
                        <div className="wa-pimg-thumb">
                          {p.imageUrl ? (
                            // eslint-disable-next-line @next/next/no-img-element -- admin preview of any URL
                            <img src={p.imageUrl} alt="" />
                          ) : (
                            <span>No image</span>
                          )}
                        </div>
                        <div>
                          <div style={{ display: "flex", flexWrap: "wrap", gap: 6 }}>
                            <button type="button" className="wa-btn" onClick={() => setPicker(true)}>Choose from Media Library</button>
                            {canUpload && (
                              <>
                                <button type="button" className="wa-btn" onClick={() => fileRef.current?.click()} disabled={!!uploading && uploading.startsWith("Uploading")}>Upload image</button>
                                <input ref={fileRef} type="file" accept="image/*" hidden onChange={(e) => { const f = e.target.files?.[0]; if (f) void onUpload(f); e.target.value = ""; }} />
                              </>
                            )}
                            {p.imageUrl && <button type="button" className="wa-link-delete" onClick={() => set("imageUrl", null)}>Remove image</button>}
                          </div>
                          {uploading && <p className="description" role="status">{uploading}</p>}
                          <label htmlFor="pr-img" className="screen-reader-text">Image URL</label>
                          <input id="pr-img" type="text" name="imageUrl" style={{ width: "100%", marginTop: 8 }} placeholder="…or paste an image URL (https://…)" value={p.imageUrl ?? ""} onChange={(e) => set("imageUrl", e.target.value || null)} />
                          {!canUpload && <p className="description">Uploading from your computer turns on once file storage is connected. For now, pick from the library or paste an image URL.</p>}
                        </div>
                      </div>
                    </td>
                  </tr>
                  <tr>
                    <th scope="row"><label htmlFor="pr-alt">Image alt text</label></th>
                    <td><input id="pr-alt" type="text" style={{ width: "100%" }} placeholder={p.name || "Describe the image"} {...field("imageAlt")} /></td>
                  </tr>
                  <tr>
                    <th scope="row"><label htmlFor="pr-badge">Badge</label></th>
                    <td>
                      <input id="pr-badge" type="text" placeholder="e.g. Best overall" {...field("badge")} />
                      <p className="description">A short label on the corner of the box. Leave blank for none.</p>
                    </td>
                  </tr>
                  <tr>
                    <th scope="row"><label htmlFor="pr-price">Price</label></th>
                    <td>
                      <input id="pr-price" type="text" placeholder="e.g. $199 or Under $100" {...field("price")} />
                      <p className="description">Free text. Prices change, so a range like &ldquo;Under $100&rdquo; ages better.</p>
                    </td>
                  </tr>
                  <tr>
                    <th scope="row"><label htmlFor="pr-rating">Star rating</label></th>
                    <td><input id="pr-rating" type="number" min={0} max={5} step={0.1} style={{ width: 90 }} {...field("rating")} /> <span className="wa-muted">out of 5 (blank hides the stars)</span></td>
                  </tr>
                  <tr>
                    <th scope="row"><label htmlFor="pr-desc">Short description</label></th>
                    <td><textarea id="pr-desc" rows={3} style={{ width: "100%" }} {...field("description")} /></td>
                  </tr>
                  <tr>
                    <th scope="row"><label htmlFor="pr-pros">Pros</label></th>
                    <td><textarea id="pr-pros" rows={4} style={{ width: "100%" }} placeholder={"One per line\nQuiet motor\nEasy to clean"} {...field("pros")} /></td>
                  </tr>
                  <tr>
                    <th scope="row"><label htmlFor="pr-cons">Cons</label></th>
                    <td><textarea id="pr-cons" rows={3} style={{ width: "100%" }} placeholder="One per line" {...field("cons")} /></td>
                  </tr>
                  <tr>
                    <th scope="row"><label htmlFor="pr-btn">Button text</label></th>
                    <td><input id="pr-btn" type="text" {...field("buttonText")} /></td>
                  </tr>
                </tbody>
              </table>
            </div>
          </div>
        </div>

        <div>
          <div className="wa-postbox">
            <h2 className="wa-postbox-h">{p.id ? "Update" : "Publish"}</h2>
            <div className="wa-postbox-in">
              {p.id ? (
                <p style={{ marginTop: 0 }}>Used in {usedIn.length === 0 ? "no posts yet" : `${usedIn.length} post${usedIn.length === 1 ? "" : "s"}`}. Saving updates every box at once.</p>
              ) : (
                <p style={{ marginTop: 0 }}>Save the product to get its shortcode.</p>
              )}
              <div className="wa-pub-major" style={{ display: "flex", justifyContent: "space-between", alignItems: "center", margin: "0 -12px -12px", padding: "10px 12px" }}>
                <Link href="/admin/products/">Back to products</Link>
                <button className="wa-btn wa-btn-primary" disabled={pending}>{pending ? "Saving…" : p.id ? "Update" : "Save Product"}</button>
              </div>
            </div>
          </div>

          {p.id && (
            <div className="wa-postbox">
              <h2 className="wa-postbox-h">Shortcode</h2>
              <div className="wa-postbox-in">
                <p style={{ marginTop: 0 }}>Paste this on its own line in any post:</p>
                <div style={{ display: "flex", gap: 6 }}>
                  <input type="text" readOnly value={shortcode} onFocus={(e) => e.target.select()} style={{ flex: 1, fontFamily: "monospace" }} aria-label="Shortcode" />
                  <button type="button" className="wa-btn" onClick={() => { void navigator.clipboard.writeText(shortcode); setCopied(true); setTimeout(() => setCopied(false), 1500); }}>{copied ? "Copied" : "Copy"}</button>
                </div>
                <p className="description">Show several side by side with <code>[product id=&quot;{p.id},2,3&quot;]</code>. Or use the <strong>product</strong> button in the post editor.</p>
                {usedIn.length > 0 && (
                  <ul className="wa-mini-list">
                    {usedIn.map((u) => <li key={u.id}><Link href={u.editHref}>{u.title}</Link></li>)}
                  </ul>
                )}
              </div>
            </div>
          )}

          <div className="wa-postbox">
            <h2 className="wa-postbox-h">Design</h2>
            <div className="wa-postbox-in">
              <fieldset className="wa-design-set">
                <legend>Layout</legend>
                <div className="wa-layouts">
                  {LAYOUTS.map((l) => (
                    <label key={l.value} className={`wa-layout${p.layout === l.value ? " is-on" : ""}`} title={l.hint}>
                      <input type="radio" name="layout" value={l.value} checked={p.layout === l.value} onChange={() => set("layout", l.value)} />
                      <LayoutIcon layout={l.value} />
                      <span>{l.label}</span>
                    </label>
                  ))}
                </div>
                <p className="description">{LAYOUTS.find((l) => l.value === p.layout)?.hint}</p>
              </fieldset>

              <fieldset className="wa-design-set">
                <legend>Button color</legend>
                <div className="wa-swatches">
                  {BUTTON_PRESETS.map((b) => (
                    <button key={b.name} type="button" title={b.name} aria-label={b.name} aria-pressed={p.buttonColor === b.bg && p.buttonTextColor === b.fg}
                      className="wa-swatch" style={{ background: b.bg, color: b.fg }} onClick={() => setP((x) => ({ ...x, buttonColor: b.bg, buttonTextColor: b.fg }))}>Aa</button>
                  ))}
                </div>
                <div className="wa-color-row">
                  <label>Background <input type="color" name="buttonColor" value={p.buttonColor} onChange={(e) => set("buttonColor", e.target.value)} /></label>
                  <label>Text <input type="color" name="buttonTextColor" value={p.buttonTextColor} onChange={(e) => set("buttonTextColor", e.target.value)} /></label>
                </div>
              </fieldset>

              <fieldset className="wa-design-set">
                <legend>Accent color</legend>
                <p className="description" style={{ marginTop: 0 }}>Used for the top border, the badge and the pros ticks.</p>
                <div className="wa-swatches">
                  {ACCENTS.map((c) => (
                    <button key={c} type="button" aria-label={`Accent ${c}`} aria-pressed={p.accentColor === c} className="wa-swatch is-round" style={{ background: c }} onClick={() => set("accentColor", c)} />
                  ))}
                  <input type="color" name="accentColor" value={p.accentColor} onChange={(e) => set("accentColor", e.target.value)} aria-label="Custom accent color" />
                </div>
              </fieldset>

              <fieldset className="wa-design-set">
                <legend>Frame</legend>
                <select name="frame" value={p.frame} onChange={(e) => set("frame", e.target.value as ProductBoxData["frame"])}>
                  <option value="shadow">Soft shadow</option>
                  <option value="outline">Colored outline</option>
                  <option value="none">No frame</option>
                </select>
              </fieldset>

              <fieldset className="wa-design-set">
                <legend>Image fit</legend>
                <label><input type="radio" name="imageFit" value="contain" checked={p.imageFit === "contain"} onChange={() => set("imageFit", "contain")} /> Show the whole product</label>
                <label><input type="radio" name="imageFit" value="cover" checked={p.imageFit === "cover"} onChange={() => set("imageFit", "cover")} /> Fill the square (crops edges)</label>
              </fieldset>

              <label style={{ display: "block", marginTop: 8 }}>
                <input type="checkbox" name="openInNewTab" checked={p.openInNewTab} onChange={(e) => set("openInNewTab", e.target.checked)} /> Open links in a new tab
              </label>
            </div>
          </div>
        </div>
      </div>

      {picker && (
        <MediaModal
          media={media}
          title="Product image"
          button="Use this image"
          withAlt
          onClose={() => setPicker(false)}
          onSelect={(item, alt) => {
            setP((x) => ({ ...x, imageUrl: item.src, imageAlt: alt || x.imageAlt }));
            setPicker(false);
          }}
        />
      )}
    </form>
  );
}

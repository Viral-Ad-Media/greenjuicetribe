"use client";

import { useState } from "react";
import {
  normalize, scoreColor, SEO_GROUP_LABELS, TITLE_SUFFIX, type SeoGroup, type SeoResult,
} from "@/lib/seo/analyze";
import { IconArrow, IconKey, IconLeaf, IconSettings } from "../_components/icons";

export type SeoFields = {
  seoTitle: string;
  seoDescription: string;
  focusKeyword: string;
  secondaryKeywords: string;
  canonicalUrl: string;
  robotsNoindex: boolean;
};

function Meter({ value, min, max }: { value: number; min: number; max: number }) {
  const pct = Math.min(100, Math.round((value / max) * 100));
  const cls = value === 0 ? "bad" : value >= min && value <= max ? "good" : value > max ? "bad" : "ok";
  return (
    <div className="wa-meter" aria-hidden="true">
      <span className={cls} style={{ width: `${Math.max(pct, value ? 4 : 0)}%` }} />
    </div>
  );
}

/** Bolds the focus keyword in the snippet preview, the way search results bold query terms. */
function Highlight({ text, keyword }: { text: string; keyword: string }) {
  const k = normalize(keyword);
  if (!k) return <>{text}</>;
  const i = text.toLowerCase().indexOf(k);
  if (i < 0) return <>{text}</>;
  return (
    <>
      {text.slice(0, i)}
      <b>{text.slice(i, i + k.length)}</b>
      {text.slice(i + k.length)}
    </>
  );
}

const GROUPS: SeoGroup[] = ["basic", "additional", "title", "readability"];

export function SeoPanel({
  fields,
  onChange,
  result,
  title,
  slug,
  onSlug,
  excerpt,
  siteUrl,
  gate,
}: {
  fields: SeoFields;
  onChange: (patch: Partial<SeoFields>) => void;
  result: SeoResult;
  title: string;
  slug: string;
  onSlug: (s: string) => void;
  excerpt: string;
  siteUrl: string;
  gate: { minScore: number; mode: "block" | "warn"; applies: boolean };
}) {
  const [tab, setTab] = useState<"general" | "advanced">("general");
  const [editing, setEditing] = useState(false);
  const [open, setOpen] = useState<Record<SeoGroup, boolean>>({ basic: true, additional: false, title: false, readability: false });
  const [closed, setClosed] = useState(false);

  const shownTitle = result.stats.effectiveTitle;
  const shownDesc = result.stats.effectiveDescription || "Write a meta description so search engines show a summary of this post.";
  const host = siteUrl.replace(/^https?:\/\//, "");
  const hasKw = normalize(fields.focusKeyword).length > 0;
  const color = hasKw ? scoreColor(result.score) : "none";

  return (
    <div className={`wa-postbox${closed ? " is-closed" : ""}`} id="seo-panel">
      <h2 className="wa-postbox-h">
        <span style={{ display: "flex", alignItems: "center", gap: 8 }}>
          SEO
          <span className={`wa-score ${color}`}>{hasKw ? `${result.score} / 100` : "Set a focus keyword"}</span>
        </span>
        <button type="button" aria-expanded={!closed} aria-label="Toggle panel: SEO" onClick={() => setClosed((c) => !c)}>
          <IconArrow style={{ transform: closed ? "rotate(-90deg)" : undefined }} />
        </button>
      </h2>
      <div className="wa-postbox-in">
        <div className="wa-tabs" role="tablist">
          <button type="button" role="tab" aria-selected={tab === "general"} className={tab === "general" ? "is-active" : ""} onClick={() => setTab("general")}>
            <IconKey /> General
          </button>
          <button type="button" role="tab" aria-selected={tab === "advanced"} className={tab === "advanced" ? "is-active" : ""} onClick={() => setTab("advanced")}>
            <IconSettings /> Advanced
          </button>
        </div>

        {tab === "general" && (
          <div role="tabpanel">
            <div className="wa-field-label">Preview</div>
            <div className="wa-serp">
              <div className="wa-serp-site">
                <span className="wa-serp-fav"><IconLeaf /></span>
                <span>
                  <div className="wa-serp-name">Green Juice Tribe</div>
                  <div className="wa-serp-url">{`https://${host} › ${slug || "…"}`}</div>
                </span>
              </div>
              <span className="wa-serp-title"><Highlight text={shownTitle} keyword={fields.focusKeyword} /></span>
              <div className="wa-serp-desc"><Highlight text={shownDesc} keyword={fields.focusKeyword} /></div>
            </div>
            <div className="wa-serp-tools">
              <button type="button" className="wa-btn" onClick={() => setEditing((e) => !e)} aria-expanded={editing}>
                {editing ? "Close Snippet Editor" : "Edit Snippet"}
              </button>
              <span className="wa-muted">The title and description search engines show for this {gate.applies ? "post" : "page"}.</span>
            </div>

            {editing && (
              <div>
                <div className="wa-field">
                  <label htmlFor="seo-title">
                    Title <span className="wa-count">{shownTitle.length} / 60</span>
                  </label>
                  <input
                    id="seo-title"
                    type="text"
                    value={fields.seoTitle}
                    placeholder={`${title}${TITLE_SUFFIX}`}
                    onChange={(e) => onChange({ seoTitle: e.target.value })}
                  />
                  <Meter value={shownTitle.length} min={30} max={60} />
                  <p className="description">Leave blank to use the post title followed by “{TITLE_SUFFIX.trim()}”.</p>
                </div>
                <div className="wa-field">
                  <label htmlFor="seo-slug">
                    Permalink <span className="wa-count">{slug.length} / 75</span>
                  </label>
                  <input id="seo-slug" type="text" value={slug} onChange={(e) => onSlug(e.target.value)} />
                  <Meter value={slug.length} min={1} max={75} />
                </div>
                <div className="wa-field">
                  <label htmlFor="seo-desc">
                    Description <span className="wa-count">{result.stats.effectiveDescription.length} / 160</span>
                  </label>
                  <textarea
                    id="seo-desc"
                    rows={3}
                    value={fields.seoDescription}
                    placeholder={excerpt || "Summarize the post in 120–160 characters and include the focus keyword."}
                    onChange={(e) => onChange({ seoDescription: e.target.value })}
                  />
                  <Meter value={result.stats.effectiveDescription.length} min={120} max={160} />
                  <p className="description">Leave blank to use the excerpt.</p>
                </div>
              </div>
            )}

            <div className="wa-field wa-kw-row">
              <div>
                <label className="wa-field-label" htmlFor="focus-kw">Focus Keyword</label>
                <input
                  id="focus-kw"
                  type="text"
                  value={fields.focusKeyword}
                  placeholder="Example: masticating juicer"
                  onChange={(e) => onChange({ focusKeyword: e.target.value })}
                />
              </div>
              <span className={`wa-score ${color}`} style={{ minHeight: 30 }}>{hasKw ? `${result.score} / 100` : "— / 100"}</span>
            </div>
            {hasKw && (
              <div className="wa-kw-meta">
                Used {result.stats.keywordCount} time{result.stats.keywordCount === 1 ? "" : "s"} in {result.stats.words.toLocaleString()} words · density {result.stats.density}%
              </div>
            )}
            <div className="wa-field">
              <label htmlFor="secondary-kw">Secondary Keywords <span className="wa-muted" style={{ fontWeight: 400 }}>(comma-separated)</span></label>
              <input
                id="secondary-kw"
                type="text"
                value={fields.secondaryKeywords}
                placeholder="Example: slow juicer, cold press juicer"
                onChange={(e) => onChange({ secondaryKeywords: e.target.value })}
              />
            </div>

            {gate.applies && (
              <div className={`wa-gate ${result.score >= gate.minScore ? "ok" : gate.mode === "warn" ? "warn" : ""}`}>
                {result.score >= gate.minScore
                  ? `Ready to publish: the score is at or above the ${gate.minScore} target.`
                  : gate.mode === "block"
                    ? `Publishing is locked until the score reaches ${gate.minScore}. Fix the red items below.`
                    : `The score is below the ${gate.minScore} target. You can still publish (warn-only mode).`}
              </div>
            )}

            {GROUPS.map((g) => {
              const checks = result.checks.filter((c) => c.group === g);
              const errors = checks.filter((c) => c.status !== "pass").length;
              return (
                <div key={g} className="wa-seo-group">
                  <button type="button" aria-expanded={open[g]} onClick={() => setOpen((o) => ({ ...o, [g]: !o[g] }))}>
                    <span>{SEO_GROUP_LABELS[g]}</span>
                    <span style={{ display: "flex", gap: 8, alignItems: "center" }}>
                      <span className={`wa-chip ${errors ? "bad" : "good"}`}>{errors ? `${errors} Error${errors === 1 ? "" : "s"}` : "All Good"}</span>
                      <IconArrow style={{ width: 16, height: 16, fill: "#646970", transform: open[g] ? "rotate(180deg)" : undefined }} />
                    </span>
                  </button>
                  {open[g] && (
                    <ul>
                      {checks.map((c) => (
                        <li key={c.id}>
                          <span className={`wa-tick ${c.status}`} aria-label={c.status}>{c.status === "pass" ? "✓" : c.status === "partial" ? "!" : "✕"}</span>
                          <span>{c.message}</span>
                          <span className="wa-pts">{c.earned}/{c.weight}</span>
                        </li>
                      ))}
                    </ul>
                  )}
                </div>
              );
            })}
          </div>
        )}

        {tab === "advanced" && (
          <div role="tabpanel">
            <div className="wa-field">
              <span className="wa-field-label">Robots Meta</span>
              <label className="wa-check">
                <input type="checkbox" checked={fields.robotsNoindex} onChange={(e) => onChange({ robotsNoindex: e.target.checked })} />
                No Index <span className="wa-muted">(hide this from search engines and the sitemap)</span>
              </label>
            </div>
            <div className="wa-field">
              <label htmlFor="canonical">Canonical URL</label>
              <input
                id="canonical"
                type="text"
                value={fields.canonicalUrl}
                placeholder={`${siteUrl}/${slug}/`}
                onChange={(e) => onChange({ canonicalUrl: e.target.value })}
              />
              <p className="description">Only set this if the content is a copy of another URL. Leave blank to use this post&apos;s own URL.</p>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}

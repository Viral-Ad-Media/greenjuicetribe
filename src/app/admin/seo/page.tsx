import type { Metadata } from "next";
import Link from "next/link";
import { and, eq, ne } from "drizzle-orm";
import { db } from "@/db";
import { posts } from "@/db/schema";
import { analyzeMany, getSeoSettings } from "@/lib/admin";
import { editPath } from "@/lib/admin-paths";
import { SEO_GROUP_LABELS } from "@/lib/seo/analyze";
import { SeoBadge } from "../_components/ui";

export const metadata: Metadata = { title: "SEO Report" };

export default async function SeoReport() {
  const [rows, settings] = await Promise.all([
    db.select().from(posts).where(and(eq(posts.type, "post"), ne(posts.status, "trash"))),
    getSeoSettings(),
  ]);
  const seo = analyzeMany(rows);
  const list = rows
    .map((p) => ({ p, r: seo.get(p.id)! }))
    .map((x) => ({ ...x, score: x.p.focusKeyword ? x.r.score : 0 }))
    .sort((a, b) => a.score - b.score);
  const avg = list.length ? Math.round(list.reduce((s, x) => s + x.score, 0) / list.length) : 0;

  // Which checks fail most often across the site
  const failCounts = new Map<string, { label: string; n: number }>();
  for (const { r } of list) {
    for (const c of r.checks) {
      if (c.status === "pass") continue;
      const key = c.id;
      const cur = failCounts.get(key) ?? { label: `${SEO_GROUP_LABELS[c.group]}: ${c.message.replace(/\d[\d,.]*/g, "N")}`, n: 0 };
      cur.n++;
      failCounts.set(key, cur);
    }
  }
  const common = [...failCounts.values()].sort((a, b) => b.n - a.n).slice(0, 6);

  return (
    <>
      <div className="wa-head"><h1 className="wa-h1">SEO Report</h1></div>
      <p className="wa-muted" style={{ marginTop: 0 }}>
        Every blog post is scored 0–100 with checks modeled on Rank Math. Posts need {settings.minScore}+ to be published
        ({settings.mode === "block" ? "enforced" : "warn only"}). <Link href="/admin/settings/?tab=seo">Change the rule</Link>.
      </p>
      <div className="wa-stat-row" style={{ maxWidth: 640 }}>
        <div className="wa-stat"><b>{avg}</b><span>Average score</span></div>
        <div className="wa-stat"><b>{list.filter((x) => x.score >= settings.minScore).length}/{list.length}</b><span>At {settings.minScore}+</span></div>
        <div className="wa-stat"><b>{list.filter((x) => x.score >= 90).length}</b><span>At 90+</span></div>
      </div>
      {common.length > 0 && (
        <div className="wa-postbox" style={{ maxWidth: 900 }}>
          <h2 className="wa-postbox-h">Most common issues</h2>
          <div className="wa-postbox-in">
            <ul className="wa-mini-list">
              {common.map((c) => (
                <li key={c.label}><span>{c.label}</span><span className="wa-muted">{c.n} post{c.n === 1 ? "" : "s"}</span></li>
              ))}
            </ul>
          </div>
        </div>
      )}
      <table className="wa-table">
        <thead>
          <tr>
            <th scope="col">Post</th>
            <th scope="col" className="col-seo">Score</th>
            <th scope="col" className="col-small hide-sm">Words</th>
            <th scope="col" className="hide-sm">Top things to fix</th>
          </tr>
        </thead>
        <tbody>
          {list.map(({ p, r, score }) => {
            const fixes = r.checks.filter((c) => c.status !== "pass").sort((a, b) => b.weight - b.earned - (a.weight - a.earned)).slice(0, 3);
            return (
              <tr key={p.id}>
                <td>
                  <Link className="row-title" href={editPath("post", p.id)}>{p.title}</Link>
                  {p.status === "draft" && <span className="post-state"> — Draft</span>}
                  <div className="wa-muted">{p.focusKeyword ? <>Keyword: {p.focusKeyword}</> : "No focus keyword"}</div>
                </td>
                <td className="col-seo"><SeoBadge score={p.focusKeyword ? score : null} /></td>
                <td className="col-small hide-sm">{r.stats.words.toLocaleString()}</td>
                <td className="hide-sm">
                  {fixes.length ? (
                    <ul style={{ margin: 0, paddingLeft: 16, listStyle: "disc" }}>
                      {fixes.map((f) => <li key={f.id}>{f.message} <span className="wa-muted">(−{Math.round((f.weight - f.earned) * 10) / 10})</span></li>)}
                    </ul>
                  ) : <span style={{ color: "#00a32a" }}>Everything passes</span>}
                </td>
              </tr>
            );
          })}
        </tbody>
      </table>
    </>
  );
}

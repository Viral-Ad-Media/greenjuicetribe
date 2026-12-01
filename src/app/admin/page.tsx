import type { Metadata } from "next";
import Link from "next/link";
import { ne } from "drizzle-orm";
import { db } from "@/db";
import { categories, posts } from "@/db/schema";
import { analyzeMany, getSeoSettings } from "@/lib/admin";
import { editPath } from "@/lib/admin-paths";
import { quickDraft } from "./actions";
import { IconChart, IconPage, IconPin, IconTag } from "./_components/icons";
import { FlashNotices, SeoBadge } from "./_components/ui";

export const metadata: Metadata = { title: { absolute: "Dashboard ‹ Green Juice Tribe" } };

const fmt = new Intl.DateTimeFormat("en-US", { month: "short", day: "numeric", hour: "numeric", minute: "2-digit", timeZone: "UTC" });

export default async function Dashboard({ searchParams }: PageProps<"/admin">) {
  const [rows, cats, settings] = await Promise.all([db.select().from(posts).where(ne(posts.status, "trash")), db.select().from(categories), getSeoSettings()]);
  const blog = rows.filter((r) => r.type === "post");
  const pages = rows.filter((r) => r.type === "page");
  const published = blog.filter((r) => r.status === "published").sort((a, b) => (b.publishedAt?.getTime() ?? 0) - (a.publishedAt?.getTime() ?? 0));
  const drafts = blog.filter((r) => r.status === "draft").sort((a, b) => b.updatedAt.getTime() - a.updatedAt.getTime());
  const seo = analyzeMany(blog);
  const scored = blog.map((p) => ({ p, score: p.focusKeyword ? seo.get(p.id)!.score : 0 }));
  const avg = scored.length ? Math.round(scored.reduce((s, x) => s + x.score, 0) / scored.length) : 0;
  const passing = scored.filter((x) => x.score >= settings.minScore).length;
  const lowest = [...scored].sort((a, b) => a.score - b.score).slice(0, 5);

  return (
    <>
      <div className="wa-head"><h1 className="wa-h1">Dashboard</h1></div>
      <FlashNotices searchParams={searchParams} />

      <section className="wa-welcome" aria-label="Welcome">
        <h2>Welcome to Green Juice Tribe</h2>
        <p>Your site&apos;s admin. Write, optimize and publish from here.</p>
        <div className="wa-welcome-cols">
          <div>
            <div className="wa-welcome-ico"><IconPin /></div>
            <h3>Write your next post</h3>
            <p>Every post gets a live SEO score while you write.</p>
            <Link href="/admin/posts/new/">Add a new blog post</Link>
          </div>
          <div>
            <div className="wa-welcome-ico"><IconChart /></div>
            <h3>Keep your SEO green</h3>
            <p>Posts need {settings.minScore}+ to publish{settings.mode === "warn" ? " (warn-only right now)" : ""}.</p>
            <Link href="/admin/seo/">Open the SEO report</Link>
          </div>
          <div>
            <div className="wa-welcome-ico"><IconPage /></div>
            <h3>View your site</h3>
            <p>See your changes live.</p>
            <a href="/" target="_blank" rel="noopener">Visit the homepage</a>
          </div>
        </div>
      </section>

      <div className="wa-dash">
        <div>
          <div className="wa-postbox">
            <h2 className="wa-postbox-h">At a Glance</h2>
            <div className="wa-postbox-in">
              <ul className="wa-glance">
                <li><Link href="/admin/posts/"><IconPin /> {blog.length} Posts</Link></li>
                <li><Link href="/admin/pages/"><IconPage /> {pages.length} Pages</Link></li>
                <li><Link href="/admin/categories/"><IconTag /> {cats.length} Categories</Link></li>
                <li><Link href="/admin/posts/?post_status=draft"><IconPin /> {drafts.length} Drafts</Link></li>
              </ul>
            </div>
          </div>

          <div className="wa-postbox">
            <h2 className="wa-postbox-h">Activity</h2>
            <div className="wa-postbox-in wa-activity">
              {drafts.length > 0 && (
                <>
                  <h3>Drafts</h3>
                  <ul>
                    {drafts.slice(0, 3).map((p) => (
                      <li key={p.id}><span>{fmt.format(p.updatedAt)}</span><Link href={editPath("post", p.id)}>{p.title}</Link></li>
                    ))}
                  </ul>
                </>
              )}
              <h3>Recently Published</h3>
              <ul>
                {published.slice(0, 5).map((p) => (
                  <li key={p.id}><span>{p.publishedAt ? fmt.format(p.publishedAt) : ""}</span><Link href={editPath("post", p.id)}>{p.title}</Link></li>
                ))}
              </ul>
            </div>
          </div>
        </div>

        <div>
          <div className="wa-postbox">
            <h2 className="wa-postbox-h">SEO Overview</h2>
            <div className="wa-postbox-in">
              <div className="wa-stat-row">
                <div className="wa-stat"><b>{avg}</b><span>Average score</span></div>
                <div className="wa-stat"><b>{passing}/{blog.length}</b><span>At {settings.minScore}+</span></div>
                <div className="wa-stat"><b>{blog.filter((p) => !p.focusKeyword).length}</b><span>No keyword</span></div>
              </div>
              <div className="wa-field-label" style={{ marginBottom: 2 }}>Lowest scores</div>
              <ul className="wa-mini-list">
                {lowest.map(({ p, score }) => (
                  <li key={p.id}>
                    <Link href={editPath("post", p.id)}>{p.title}</Link>
                    <SeoBadge score={p.focusKeyword ? score : null} />
                  </li>
                ))}
              </ul>
              <p style={{ marginBottom: 0 }}><Link href="/admin/seo/">View full SEO report →</Link></p>
            </div>
          </div>

          <div className="wa-postbox">
            <h2 className="wa-postbox-h">Quick Draft</h2>
            <div className="wa-postbox-in">
              <form action={quickDraft}>
                <div className="wa-form-field">
                  <label htmlFor="qd-title">Title</label>
                  <input id="qd-title" name="title" type="text" style={{ width: "100%" }} autoComplete="off" />
                </div>
                <div className="wa-form-field">
                  <label htmlFor="qd-content">Content</label>
                  <textarea id="qd-content" name="content" rows={3} placeholder="What's on your mind?" style={{ width: "100%" }} />
                </div>
                <button className="wa-btn wa-btn-primary">Save Draft</button>
              </form>
            </div>
          </div>
        </div>
      </div>
    </>
  );
}

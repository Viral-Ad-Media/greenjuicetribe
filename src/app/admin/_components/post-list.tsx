import { asc, eq, inArray } from "drizzle-orm";
import Link from "next/link";
import { db } from "@/db";
import { categories, postCategories, posts, user } from "@/db/schema";
import { can } from "@/lib/auth";
import { requirePage } from "@/lib/permissions";
import { analyzeMany, getSeoSettings } from "@/lib/admin";
import { editPath } from "@/lib/admin-paths";
import { listAction } from "../actions";
import { CheckAll, ConfirmButton } from "./check-all";
import { FlashNotices, SeoBadge, wpDate } from "./ui";

const PER_PAGE = 20;
type SP = Record<string, string | string[] | undefined>;
const one = (v: string | string[] | undefined) => (Array.isArray(v) ? v[0] : v) ?? "";

/** The WordPress-style "All Posts" / "All Pages" screen. */
export async function PostList({ type, searchParams }: { type: "post" | "page"; searchParams: Promise<SP> }) {
  const session = await requirePage(type === "page" ? "edit_pages" : "edit_posts");
  const seesAll = can(session.role, "edit_others_posts");
  const q = await searchParams;
  const status = one(q.post_status) || "all";
  const s = one(q.s).trim();
  const cat = Number(one(q.cat)) || 0;
  const orderby = one(q.orderby) || "date";
  const order = one(q.order) === "asc" ? "asc" : "desc";
  const paged = Math.max(1, Number(one(q.paged)) || 1);
  const base = type === "page" ? "/admin/pages/" : "/admin/posts/";
  const noun = type === "page" ? "Pages" : "Posts";

  const [allRows, cats, links, settings, users] = await Promise.all([
    db.select().from(posts).where(eq(posts.type, type)),
    db.select().from(categories).orderBy(asc(categories.sortOrder)),
    db.select().from(postCategories),
    getSeoSettings(),
    db.select({ id: user.id, name: user.name, email: user.email }).from(user),
  ]);
  // Authors see only their own posts, like WordPress's "Mine".
  const rows = seesAll ? allRows : allRows.filter((r) => r.authorId === session.user.id);
  const authorName = new Map(users.map((u) => [u.id, u.name || u.email.split("@")[0]]));
  const active = rows.filter((r) => r.status !== "trash");
  const seo = type === "post" ? analyzeMany(active) : new Map();
  const catById = new Map(cats.map((c) => [c.id, c]));
  const catsOf = (id: number) => links.filter((l) => l.postId === id).map((l) => catById.get(l.categoryId)!).filter(Boolean);

  const counts = {
    all: active.length,
    published: rows.filter((r) => r.status === "published").length,
    draft: rows.filter((r) => r.status === "draft").length,
    trash: rows.filter((r) => r.status === "trash").length,
    seo: type === "post" ? active.filter((r) => (seo.get(r.id)?.score ?? 0) < settings.minScore).length : 0,
  };

  let list = status === "all" ? active : status === "seo" ? active.filter((r) => (seo.get(r.id)?.score ?? 0) < settings.minScore) : rows.filter((r) => r.status === status);
  if (s) list = list.filter((r) => `${r.title} ${r.slug} ${r.focusKeyword ?? ""}`.toLowerCase().includes(s.toLowerCase()));
  if (cat) list = list.filter((r) => links.some((l) => l.postId === r.id && l.categoryId === cat));
  const dateOf = (r: (typeof rows)[number]) => (r.publishedAt ?? r.updatedAt).getTime();
  list.sort((a, b) => {
    const d =
      orderby === "title" ? a.title.localeCompare(b.title) : orderby === "seo" ? (seo.get(a.id)?.score ?? 0) - (seo.get(b.id)?.score ?? 0) : dateOf(a) - dateOf(b);
    return order === "asc" ? d : -d;
  });
  const total = list.length;
  const pages = Math.max(1, Math.ceil(total / PER_PAGE));
  const pageRows = list.slice((paged - 1) * PER_PAGE, paged * PER_PAGE);

  const url = (patch: Record<string, string | number | null>) => {
    const p = new URLSearchParams();
    const merged: Record<string, string> = { post_status: status === "all" ? "" : status, s, cat: cat ? String(cat) : "", orderby: orderby === "date" ? "" : orderby, order: order === "desc" ? "" : order, paged: paged > 1 ? String(paged) : "" };
    for (const [k, v] of Object.entries(patch)) merged[k] = v === null ? "" : String(v);
    for (const [k, v] of Object.entries(merged)) if (v) p.set(k, v);
    const qs = p.toString();
    return qs ? `${base}?${qs}` : base;
  };
  const back = url({});
  const sortLink = (key: string, label: string) => {
    const on = orderby === key;
    const nextOrder = on && order === "asc" ? "desc" : on ? "asc" : key === "title" ? "asc" : "desc";
    return (
      <Link href={url({ orderby: key === "date" ? null : key, order: nextOrder === "desc" ? null : "asc", paged: null })}>
        {label} <span className="wa-sorting-ind">{on ? (order === "asc" ? "▲" : "▼") : "⇅"}</span>
      </Link>
    );
  };
  const isTrash = status === "trash";
  const formId = `wa-bulk-${type}`;

  const tabs: [string, string, number][] = [
    ["all", "All", counts.all],
    ["published", "Published", counts.published],
    ["draft", "Drafts", counts.draft],
    ...(type === "post" && counts.seo ? ([["seo", `Below SEO ${settings.minScore}`, counts.seo]] as [string, string, number][]) : []),
    ...(counts.trash ? ([["trash", "Trash", counts.trash]] as [string, string, number][]) : []),
  ];

  const pager = (
    <div className="wa-pages">
      <span>{total} item{total === 1 ? "" : "s"}</span>
      {pages > 1 && (
        <>
          <Link className="wa-btn" aria-disabled={paged === 1} href={url({ paged: 1 })}>«</Link>
          <Link className="wa-btn" aria-disabled={paged === 1} href={url({ paged: Math.max(1, paged - 1) })}>‹</Link>
          <span>{paged} of {pages}</span>
          <Link className="wa-btn" aria-disabled={paged === pages} href={url({ paged: Math.min(pages, paged + 1) })}>›</Link>
          <Link className="wa-btn" aria-disabled={paged === pages} href={url({ paged: pages })}>»</Link>
        </>
      )}
    </div>
  );

  const head = (
    <tr>
      <td className="check-column"><CheckAll form={formId} /></td>
      <th scope="col">{sortLink("title", "Title")}</th>
      <th scope="col" className="col-small hide-sm">Author</th>
      {type === "post" && <th scope="col" className="col-cats hide-sm">Categories</th>}
      {type === "post" && <th scope="col" className="col-seo">{sortLink("seo", "SEO Details")}</th>}
      <th scope="col" className="col-date hide-sm">{sortLink("date", "Date")}</th>
    </tr>
  );

  return (
    <>
      <div className="wa-head">
        <h1 className="wa-h1">{noun}</h1>
        <Link href={`${base}new/`} className="wa-btn wa-page-action">Add New {type === "page" ? "Page" : "Post"}</Link>
        {s && <span className="wa-subtitle">Search results for: <strong>{s}</strong></span>}
      </div>
      <hr className="wa-hr" style={{ border: 0, margin: 0 }} />
      <FlashNotices searchParams={searchParams} />

      <ul className="wa-subsubsub">
        {tabs.map(([key, label, n]) => (
          <li key={key}>
            <Link href={url({ post_status: key === "all" ? null : key, paged: null })} className={status === key ? "is-current" : undefined}>
              {label} <span className="count">({n})</span>
            </Link>
          </li>
        ))}
      </ul>

      <div className="wa-tablenav">
        <div className="wa-tablenav-left">
          <label className="screen-reader-text" htmlFor={`${formId}-action`}>Select bulk action</label>
          <select id={`${formId}-action`} name="action" form={formId} defaultValue="-1">
            <option value="-1">Bulk actions</option>
            {isTrash ? (
              <>
                <option value="restore">Restore</option>
                <option value="delete">Delete permanently</option>
              </>
            ) : (
              <>
                <option value="draft">Switch to draft</option>
                <option value="trash">Move to Trash</option>
                {type === "post" && (
                  <optgroup label="Categories">
                    <option value="add_cat">Add to category</option>
                    <option value="remove_cat">Remove from category</option>
                    <option value="set_cat">Move to category (replace)</option>
                  </optgroup>
                )}
              </>
            )}
          </select>
          {type === "post" && !isTrash && (
            <>
              <label className="screen-reader-text" htmlFor={`${formId}-cat`}>Category for bulk edit</label>
              <select id={`${formId}-cat`} name="bulk_cat" form={formId} defaultValue="" title="Category used by the category bulk actions">
                <option value="">Category…</option>
                {cats.map((c) => (
                  <option key={c.id} value={c.id}>{c.parentSlug ? "— " : ""}{c.name}</option>
                ))}
              </select>
            </>
          )}
          <button className="wa-btn" form={formId}>Apply</button>
          {type === "post" && (
            <form method="get" action={base} className="wa-tablenav-left">
              {status !== "all" && <input type="hidden" name="post_status" value={status} />}
              {s && <input type="hidden" name="s" value={s} />}
              <label className="screen-reader-text" htmlFor="cat">Filter by category</label>
              <select id="cat" name="cat" defaultValue={cat || ""}>
                <option value="">All Categories</option>
                {cats.map((c) => (
                  <option key={c.id} value={c.id}>{c.parentSlug ? "   " : ""}{c.name}</option>
                ))}
              </select>
              <button className="wa-btn">Filter</button>
            </form>
          )}
        </div>
        <form method="get" action={base} className="wa-search" role="search">
          {status !== "all" && <input type="hidden" name="post_status" value={status} />}
          <label className="screen-reader-text" htmlFor="post-search">Search {noun}</label>
          <input type="search" id="post-search" name="s" defaultValue={s} />
          <button className="wa-btn">Search {noun}</button>
        </form>
      </div>

      <form id={formId} action={listAction}>
        <input type="hidden" name="back" value={back} />
        <div className="wa-tablenav" style={{ justifyContent: "flex-end", margin: "0 0 4px" }}>{pager}</div>
        <table className="wa-table">
          <thead>{head}</thead>
          <tbody>
            {pageRows.length === 0 && (
              <tr className="no-items">
                <td colSpan={type === "post" ? 6 : 4}>No {noun.toLowerCase()} found{isTrash ? " in Trash" : ""}.</td>
              </tr>
            )}
            {pageRows.map((r) => {
              const result = seo.get(r.id);
              const href = editPath(type, r.id);
              const rowCats = catsOf(r.id);
              return (
                <tr key={r.id}>
                  <th scope="row" className="check-column">
                    <label className="screen-reader-text" htmlFor={`cb-${r.id}`}>Select {r.title}</label>
                    <input id={`cb-${r.id}`} type="checkbox" name="ids" value={r.id} />
                  </th>
                  <td>
                    <strong>
                      {isTrash ? <span className="row-title">{r.title}</span> : <Link className="row-title" href={href}>{r.title}</Link>}
                      {r.status === "draft" && status !== "draft" && <span className="post-state"> — Draft</span>}
                      {r.robotsNoindex && <span className="post-state"> — Noindex</span>}
                    </strong>
                    <div className="row-actions">
                      {isTrash ? (
                        <>
                          <span><button name="row" value={`restore:${r.id}`}>Restore</button></span>
                          <span className="delete">
                            <ConfirmButton name="row" value={`delete:${r.id}`} message={`Permanently delete “${r.title}”? This can't be undone.`}>Delete Permanently</ConfirmButton>
                          </span>
                        </>
                      ) : (
                        <>
                          <span><Link href={href}>Edit</Link></span>
                          <span className="trash"><button name="row" value={`trash:${r.id}`}>Trash</button></span>
                          <span>
                            {r.status === "published" ? (
                              <a href={`/${r.slug}/`} target="_blank" rel="noopener">View</a>
                            ) : (
                              <Link href={href}>Preview</Link>
                            )}
                          </span>
                        </>
                      )}
                    </div>
                  </td>
                  <td className="col-small hide-sm">{(r.authorId && authorName.get(r.authorId)) || "—"}</td>
                  {type === "post" && (
                    <td className="col-cats hide-sm">
                      {rowCats.length
                        ? rowCats.map((c, i) => (
                            <span key={c.id}>
                              {i > 0 && ", "}
                              <Link href={url({ cat: c.id, paged: null })}>{c.name}</Link>
                            </span>
                          ))
                        : "—"}
                    </td>
                  )}
                  {type === "post" && (
                    <td className="col-seo">
                      <div className="wa-seo-col">
                        <SeoBadge score={result ? (r.focusKeyword ? result.score : null) : null} title={r.focusKeyword ? `SEO score` : "No focus keyword set"} />
                        <small>{r.focusKeyword ? <>Keyword: <strong>{r.focusKeyword}</strong></> : "Focus keyword not set"}</small>
                      </div>
                    </td>
                  )}
                  <td className="col-date hide-sm">
                    {r.status === "published" ? "Published" : "Last Modified"}
                    <br />
                    {wpDate(r.status === "published" ? r.publishedAt : r.updatedAt)}
                  </td>
                </tr>
              );
            })}
          </tbody>
          <tfoot>{head}</tfoot>
        </table>
        <div className="wa-tablenav" style={{ justifyContent: "flex-end" }}>{pager}</div>
      </form>
    </>
  );
}

export async function categoriesForEditor() {
  return db.select().from(categories).orderBy(asc(categories.sortOrder));
}

export async function categoryIdsFor(postId: number) {
  const rows = await db.select({ id: postCategories.categoryId }).from(postCategories).where(inArray(postCategories.postId, [postId]));
  return rows.map((r) => r.id);
}

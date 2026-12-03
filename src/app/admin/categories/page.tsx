import type { Metadata } from "next";
import Link from "next/link";
import { asc } from "drizzle-orm";
import { db } from "@/db";
import { categories, postCategories } from "@/db/schema";
import { categoryHref } from "@/lib/content";
import { deleteCategories, saveCategory } from "../actions";
import { CheckAll, ConfirmButton } from "../_components/check-all";
import { FlashNotices } from "../_components/ui";
import { requirePage } from "@/lib/permissions";

export const metadata: Metadata = { title: "Categories" };

export default async function CategoriesPage({ searchParams }: PageProps<"/admin/categories">) {
  await requirePage("manage_categories");
  const q = await searchParams;
  const editId = Number(q.edit) || 0;
  const [cats, links] = await Promise.all([db.select().from(categories).orderBy(asc(categories.sortOrder)), db.select().from(postCategories)]);
  const editing = cats.find((c) => c.id === editId);
  const count = (id: number) => links.filter((l) => l.categoryId === id).length;
  const topLevel = cats.filter((c) => !c.parentSlug && c.id !== editing?.id);

  const form = (
    <form action={saveCategory}>
      {editing && <input type="hidden" name="id" value={editing.id} />}
      <div className="wa-form-field">
        <label htmlFor="cat-name">Name</label>
        <input id="cat-name" name="name" type="text" defaultValue={editing?.name} required />
        <p className="description">The name is how it appears on your site.</p>
      </div>
      <div className="wa-form-field">
        <label htmlFor="cat-slug">Slug</label>
        <input id="cat-slug" name="slug" type="text" defaultValue={editing?.slug} />
        <p className="description">The URL-friendly version of the name: /slug/. Changing it changes the category&apos;s URL.</p>
      </div>
      <div className="wa-form-field">
        <label htmlFor="cat-parent">Parent Category</label>
        <select id="cat-parent" name="parent" defaultValue={editing?.parentSlug ?? ""}>
          <option value="">None</option>
          {topLevel.map((c) => <option key={c.id} value={c.slug}>{c.name}</option>)}
        </select>
        <p className="description">A child category lives at /parent/child/.</p>
      </div>
      <div className="wa-form-field">
        <label htmlFor="cat-desc">Description</label>
        <textarea id="cat-desc" name="description" rows={5} defaultValue={editing?.description} />
        <p className="description">Shown at the top of the category page and used as its meta description.</p>
      </div>
      <button className="wa-btn wa-btn-primary">{editing ? "Update" : "Add New Category"}</button>
      {editing && <> <Link href="/admin/categories/" className="wa-btn">Cancel</Link></>}
    </form>
  );

  return (
    <>
      <div className="wa-head"><h1 className="wa-h1">{editing ? "Edit Category" : "Categories"}</h1></div>
      <FlashNotices searchParams={searchParams} />
      <div className="wa-col-wrap">
        <div>
          <h2 className="wa-h2" style={{ marginTop: 8 }}>{editing ? `Edit “${editing.name}”` : "Add New Category"}</h2>
          {form}
        </div>
        <div>
          <form id="wa-cats" action={deleteCategories}>
            <div className="wa-tablenav">
              <div className="wa-tablenav-left">
                <select name="action" defaultValue="-1" aria-label="Bulk actions">
                  <option value="-1">Bulk actions</option>
                  <option value="delete">Delete</option>
                </select>
                <ConfirmButton className="wa-btn" message="Delete the selected categories? Posts in them stay, just uncategorized.">Apply</ConfirmButton>
              </div>
              <span className="wa-muted">{cats.length} items</span>
            </div>
            <table className="wa-table">
              <thead>
                <tr>
                  <td className="check-column"><CheckAll form="wa-cats" /></td>
                  <th scope="col">Name</th>
                  <th scope="col" className="hide-sm">Description</th>
                  <th scope="col" className="col-date">Slug</th>
                  <th scope="col" className="col-small">Count</th>
                </tr>
              </thead>
              <tbody>
                {cats.map((c) => (
                  <tr key={c.id}>
                    <th scope="row" className="check-column"><input type="checkbox" name="ids" value={c.id} aria-label={`Select ${c.name}`} /></th>
                    <td>
                      <strong>{c.parentSlug ? "— " : ""}<Link className="row-title" href={`/admin/categories/?edit=${c.id}`}>{c.name}</Link></strong>
                      <div className="row-actions">
                        <span><Link href={`/admin/categories/?edit=${c.id}`}>Edit</Link></span>
                        <span className="delete"><ConfirmButton name="row" value={c.id} message={`Delete the category “${c.name}”?`}>Delete</ConfirmButton></span>
                        <span><a href={categoryHref(c)} target="_blank" rel="noopener">View</a></span>
                      </div>
                    </td>
                    <td className="hide-sm">{c.description || <span className="wa-muted">—</span>}</td>
                    <td className="col-date">{c.slug}</td>
                    <td className="col-small"><Link href={`/admin/posts/?cat=${c.id}`}>{count(c.id)}</Link></td>
                  </tr>
                ))}
              </tbody>
            </table>
          </form>
        </div>
      </div>
    </>
  );
}

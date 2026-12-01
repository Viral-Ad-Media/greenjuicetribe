# Green Juice Tribe

The greenjuicetribe.com site, rebuilt from WordPress with **Next.js 16, Tailwind CSS 4, Neon Postgres (Drizzle ORM) and Better Auth**.

- Public site: home, blog, posts and pages at `/<slug>/`, category pages (`/juicers/`, `/blenders/single-serve-blenders/` and so on), sitemap and robots.
- Admin at `/admin/`: create, edit, publish and delete posts and pages in Markdown. Only emails listed in `ADMIN_EMAILS` can create an account.
- Old WordPress URLs and slugs are kept, so existing links and search rankings carry over.

## Setup

```bash
npm install
cp .env.example .env.local   # fill in DATABASE_URL, BETTER_AUTH_SECRET, ADMIN_EMAILS
npm run db:migrate           # create the tables
npm run db:seed              # load the articles from content/ into the database
npm run dev
```

Then open http://localhost:3000/sign-in/, choose **Create the admin account** with an email from `ADMIN_EMAILS`, and you'll land in `/admin/`.

### Environment variables

| Variable | What it is |
|---|---|
| `DATABASE_URL` | Neon connection string. A `localhost` URL uses plain node-postgres for local development. |
| `BETTER_AUTH_SECRET` | Long random string, for example from `openssl rand -base64 32` |
| `BETTER_AUTH_URL` | Public URL of the site, for example `https://greenjuicetribe.com` |
| `ADMIN_EMAILS` | Comma-separated emails allowed to sign up and use `/admin/` |
| `NEXT_PUBLIC_AMAZON_TAG` | Optional Amazon Associates tag added to every "Check price" link |
| `NEXT_PUBLIC_SITE_URL` | Used for the sitemap, robots and canonical URLs |

### Deploying (Vercel)

1. Import this repo in Vercel and add the Neon integration (it sets `DATABASE_URL` and `DATABASE_URL_UNPOOLED`).
2. Add `BETTER_AUTH_SECRET`, `BETTER_AUTH_URL`, `ADMIN_EMAILS` and `NEXT_PUBLIC_SITE_URL`.
3. Deploy. The `vercel-build` script runs the database migrations, loads the articles **only if the database is empty**, runs the one-time SEO upgrade (`scripts/seo-upgrade.ts`, see below), then builds. Public pages render at request time, so a build never depends on what's in the database.
4. Point the domain at Vercel.

Schema changes: edit `src/db/schema.ts`, run `npm run db:generate`, and commit the new file in `drizzle/`. The next deploy applies it.

## Content

- `content/posts/*.md` and `content/pages/*.md` hold the starting articles. The file name is the URL slug. Frontmatter gives `title`, `excerpt`, `categories` (comma-separated category slugs), `date` and `image`.
- After seeding, **the database is the source of truth**. Edit in `/admin/`. `npm run db:seed` only inserts missing items. `npm run db:seed -- --force` overwrites the database with the files.
- Product buttons: write `[Check price on Amazon](amazon:Product Name)`. It becomes an Amazon search link with your tag.
- Images live in `public/uploads/`, with the same paths as WordPress. They were copied from the 2026-10-19 backup.

## Admin and SEO

`/admin/` is a WordPress-style dashboard: Dashboard, Posts, Media, Pages, Comments, Appearance, Users, Settings and an SEO Report. Sign in at `/sign-in/` with an address listed in `ADMIN_EMAILS`.

Every blog post has an SEO panel modeled on Rank Math: focus and secondary keywords, SEO title, meta description, slug, canonical URL, noindex, a Google preview, and a live 0–100 score built from 24 checks (keyword in title, meta, URL and intro, length, density, subheadings, image alt, internal and dofollow external links, title length, readability and more). The logic is in `src/lib/seo/analyze.ts` and runs the same in the browser and on the server.

- **Publishing gate.** Posts below the minimum score can't be published or updated while published. The default is 80. Change it, or switch to warn-only, under Settings → SEO. Pages aren't gated.
- `npm run seo:audit` scores every post in `content/posts` (add `-v` for the failing checks).
- `npm run seo:upgrade` fills the new SEO fields in a database that was seeded before the panel existed. Posts still holding the original imported text also get the SEO-optimized text from `content/posts`. Posts already edited in the admin keep their text. Posts that already have a focus keyword are skipped, so it is safe on every deploy.
- `npm run media:manifest` rebuilds `src/generated/media.json` (the Media Library list) after adding files to `public/uploads/`.

### Affiliate product boxes

Admin → **Products** holds reusable product boxes: name, product URL (`amazon:Product Name` becomes a tagged Amazon search link), image (from the Media Library, a pasted URL, or an upload), badge, price, star rating, description, pros, cons and button text. The **Design** panel sets the layout (horizontal, card or compact), button and accent colors, frame and image fit, with a live desktop/mobile preview. Put one in a post with `[product id="3"]` on its own line, or several side by side with `[product id="1,2,3"]`, or use the **product** button in the post editor. All product links are `nofollow sponsored`.

Uploading images from your computer needs a Vercel Blob store connected to the project (it sets `BLOB_READ_WRITE_TOKEN`). Without it, the Upload button is hidden and the library and URL options still work.

### Table of contents

Settings → **Reading** turns the table of contents on or off for blog posts, and sets its heading, the minimum number of headings, whether H3s are included, and whether it starts closed on phones. Each post's **Table of Contents** box can follow the site default, always show it, or hide it.

### Revisions and autosave

Every save of a post or page stores a revision (the newest 30 are kept). The **Revisions** row in the Publish box opens a compare screen with a line-by-line diff against the current version or the version before it, and **Restore This Revision** rolls back the title, content, excerpt and SEO fields (the SEO publishing rule still applies to live posts). While you edit, the editor autosaves about once a minute to a separate copy, so the live post never changes until you save; if you leave without saving, the editor offers to restore it next time. Unsaved new posts are backed up in the browser instead.

### Redirects

Tools → **Redirects** adds 301 (permanent) or 302 (temporary) redirects from an old path, including old date URLs like `/2022/10/07/post/`, to a page on the site or any https:// address. Loops are refused. Changing a published post's permalink adds a redirect from the old URL automatically. Redirects are checked when a page renders, so cached pages stay cached; the built-in WordPress redirects in `next.config.ts` still apply.

### Menus and widgets

Appearance → **Menus** edits the header menu and any other menus (add pages, posts, categories or custom links, then drag to reorder). Appearance → **Widgets** fills the three footer columns, the footer bottom bar and an "After each post" area with text, menu, recent posts, categories or affiliate product widgets. Both start from what the site showed before, and are saved in the `options` table as JSON.

Frontmatter can also set `focus_keyword`, `secondary_keywords`, `seo_title` and `seo_description`.

## About the old site (security)

The WordPress backup this was rebuilt from was **compromised**. It contained a login backdoor, a hidden admin user, doorway pages that served content from a third-party domain, and rogue Google verification files. **None of that code or those files were carried over.** Only images were copied, and the articles were rewritten from scratch.

The attacker's doorway URLs now redirect to the real articles (see `next.config.ts`). After switching the domain:

- In Google Search Console, remove any verified owners you don't recognize, and submit the new `/sitemap.xml`.
- Change the old hosting, database and WordPress passwords, or shut that hosting down.

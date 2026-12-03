import {
  boolean,
  index,
  integer,
  pgTable,
  primaryKey,
  text,
  timestamp,
  uniqueIndex,
} from "drizzle-orm/pg-core";

/* ---------- Site content ---------- */

export const categories = pgTable("categories", {
  id: integer("id").primaryKey().generatedAlwaysAsIdentity(),
  slug: text("slug").notNull().unique(),
  name: text("name").notNull(),
  description: text("description").notNull().default(""),
  // A child category is served at /<parent-slug>/<slug>/ (e.g. /blenders/single-serve-blenders/)
  parentSlug: text("parent_slug"),
  sortOrder: integer("sort_order").notNull().default(0),
});

export const posts = pgTable("posts", {
  id: integer("id").primaryKey().generatedAlwaysAsIdentity(),
  slug: text("slug").notNull().unique(),
  // "post" is served at /<slug>/ and listed on /blog; "page" is served at /<slug>/ only.
  type: text("type", { enum: ["post", "page"] }).notNull().default("post"),
  // "trash" works like WordPress's Trash: hidden from the site, restorable from the admin.
  status: text("status", { enum: ["draft", "published", "trash"] }).notNull().default("draft"),
  title: text("title").notNull(),
  excerpt: text("excerpt").notNull().default(""),
  content: text("content").notNull().default(""), // Markdown
  featuredImage: text("featured_image"),
  seoTitle: text("seo_title"),
  seoDescription: text("seo_description"),
  // SEO panel (modeled on Rank Math): a primary focus keyword plus comma-separated secondary keywords.
  focusKeyword: text("focus_keyword"),
  secondaryKeywords: text("secondary_keywords").notNull().default(""),
  canonicalUrl: text("canonical_url"),
  robotsNoindex: boolean("robots_noindex").notNull().default(false),
  // Table of contents: "default" follows Settings → Reading; "show" / "hide" override it for this post.
  tocMode: text("toc_mode", { enum: ["default", "show", "hide"] }).notNull().default("default"),
  // The user who wrote it (Better Auth user id). Null for posts imported or written before roles existed.
  authorId: text("author_id"),
  publishedAt: timestamp("published_at", { withTimezone: true }),
  createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
  updatedAt: timestamp("updated_at", { withTimezone: true }).notNull().defaultNow(),
});

export const postCategories = pgTable(
  "post_categories",
  {
    postId: integer("post_id")
      .notNull()
      .references(() => posts.id, { onDelete: "cascade" }),
    categoryId: integer("category_id")
      .notNull()
      .references(() => categories.id, { onDelete: "cascade" }),
  },
  (t) => [primaryKey({ columns: [t.postId, t.categoryId] })],
);

/**
 * Affiliate products, inserted into articles with the shortcode [product id="N"]
 * (several ids, comma-separated, render side by side). Like an affiliate-box plugin.
 */
export const products = pgTable("products", {
  id: integer("id").primaryKey().generatedAlwaysAsIdentity(),
  name: text("name").notNull(),
  // Where the image, title and button link to. "amazon:Search Words" becomes a tagged Amazon search link.
  url: text("url").notNull().default(""),
  imageUrl: text("image_url"),
  imageAlt: text("image_alt").notNull().default(""),
  badge: text("badge").notNull().default(""), // e.g. "Best overall"
  description: text("description").notNull().default(""),
  price: text("price").notNull().default(""), // free text, e.g. "$199" or "Under $100"
  rating: text("rating").notNull().default(""), // "4.5" out of 5, blank hides the stars
  pros: text("pros").notNull().default(""), // one per line
  cons: text("cons").notNull().default(""), // one per line
  buttonText: text("button_text").notNull().default("Check price on Amazon"),
  // Design options
  layout: text("layout", { enum: ["horizontal", "card", "compact"] }).notNull().default("horizontal"),
  buttonColor: text("button_color").notNull().default("#f0c14b"),
  buttonTextColor: text("button_text_color").notNull().default("#1f2a1a"),
  accentColor: text("accent_color").notNull().default("#5a9137"),
  frame: text("frame", { enum: ["shadow", "outline", "none"] }).notNull().default("shadow"),
  imageFit: text("image_fit", { enum: ["contain", "cover"] }).notNull().default("contain"),
  openInNewTab: boolean("open_in_new_tab").notNull().default(true),
  createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
  updatedAt: timestamp("updated_at", { withTimezone: true }).notNull().defaultNow(),
});

/**
 * Saved versions of a post, like WordPress revisions. Every save stores one ("revision");
 * the editor also keeps one rolling "autosave" per post that never touches the live post.
 */
export const postRevisions = pgTable(
  "post_revisions",
  {
    id: integer("id").primaryKey().generatedAlwaysAsIdentity(),
    postId: integer("post_id")
      .notNull()
      .references(() => posts.id, { onDelete: "cascade" }),
    kind: text("kind", { enum: ["revision", "autosave"] }).notNull().default("revision"),
    title: text("title").notNull(),
    content: text("content").notNull().default(""),
    excerpt: text("excerpt").notNull().default(""),
    seoTitle: text("seo_title"),
    seoDescription: text("seo_description"),
    focusKeyword: text("focus_keyword"),
    author: text("author").notNull().default(""),
    createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
  },
  (t) => [index("post_revisions_post_idx").on(t.postId, t.createdAt)],
);

/** Redirects managed in the admin (Tools → Redirects), checked before a page 404s. */
export const redirects = pgTable("redirects", {
  id: integer("id").primaryKey().generatedAlwaysAsIdentity(),
  // Always stored as a path with leading and trailing slashes, e.g. /old-post/
  source: text("source").notNull().unique(),
  destination: text("destination").notNull(),
  permanent: boolean("permanent").notNull().default(true),
  note: text("note").notNull().default(""),
  createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
  updatedAt: timestamp("updated_at", { withTimezone: true }).notNull().defaultNow(),
});

/**
 * People other than administrators who may sign in, and what they can do (Users → Add New).
 * Administrators are the emails in ADMIN_EMAILS, so they can never be locked out from here.
 */
export const staff = pgTable("staff", {
  email: text("email").primaryKey(), // lowercase
  role: text("role", { enum: ["editor", "author"] }).notNull(),
  createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
});

/** Files uploaded through the admin (stored in Vercel Blob). Files in public/uploads come from src/generated/media.json. */
export const media = pgTable("media", {
  id: integer("id").primaryKey().generatedAlwaysAsIdentity(),
  url: text("url").notNull().unique(),
  name: text("name").notNull(),
  bytes: integer("bytes").notNull().default(0),
  width: integer("width"),
  height: integer("height"),
  alt: text("alt").notNull().default(""),
  uploadedBy: text("uploaded_by").notNull().default(""),
  createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
});

/** Site settings, like WordPress's wp_options (for example the minimum SEO score to publish). */
export const options = pgTable("options", {
  key: text("key").primaryKey(),
  value: text("value").notNull(),
});

/* ---------- Better Auth ---------- */

export const user = pgTable("user", {
  id: text("id").primaryKey(),
  name: text("name").notNull(),
  email: text("email").notNull().unique(),
  emailVerified: boolean("email_verified").notNull().default(false),
  image: text("image"),
  createdAt: timestamp("created_at").notNull().defaultNow(),
  updatedAt: timestamp("updated_at").notNull().defaultNow(),
});

export const session = pgTable(
  "session",
  {
    id: text("id").primaryKey(),
    expiresAt: timestamp("expires_at").notNull(),
    token: text("token").notNull(),
    createdAt: timestamp("created_at").notNull().defaultNow(),
    updatedAt: timestamp("updated_at").notNull().defaultNow(),
    ipAddress: text("ip_address"),
    userAgent: text("user_agent"),
    userId: text("user_id")
      .notNull()
      .references(() => user.id, { onDelete: "cascade" }),
  },
  (t) => [uniqueIndex("session_token_idx").on(t.token)],
);

export const account = pgTable("account", {
  id: text("id").primaryKey(),
  accountId: text("account_id").notNull(),
  providerId: text("provider_id").notNull(),
  userId: text("user_id")
    .notNull()
    .references(() => user.id, { onDelete: "cascade" }),
  accessToken: text("access_token"),
  refreshToken: text("refresh_token"),
  idToken: text("id_token"),
  accessTokenExpiresAt: timestamp("access_token_expires_at"),
  refreshTokenExpiresAt: timestamp("refresh_token_expires_at"),
  scope: text("scope"),
  password: text("password"),
  createdAt: timestamp("created_at").notNull().defaultNow(),
  updatedAt: timestamp("updated_at").notNull().defaultNow(),
});

export const verification = pgTable("verification", {
  id: text("id").primaryKey(),
  identifier: text("identifier").notNull(),
  value: text("value").notNull(),
  expiresAt: timestamp("expires_at").notNull(),
  createdAt: timestamp("created_at").notNull().defaultNow(),
  updatedAt: timestamp("updated_at").notNull().defaultNow(),
});

export type Post = typeof posts.$inferSelect;
export type Category = typeof categories.$inferSelect;
export type Product = typeof products.$inferSelect;

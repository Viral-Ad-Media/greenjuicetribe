/**
 * Menus and widgets (Appearance → Menus / Widgets). Stored as JSON in the options table under
 * "menus" and "widgets". This file is shared by the admin editors and the site, so no server code here.
 */

export type MenuItem = { id: string; label: string; href: string; newTab?: boolean };
export type Menu = { id: string; name: string; items: MenuItem[] };
export type MenusConfig = { menus: Menu[]; locations: { primary: string | null } };

export const MENU_LOCATIONS = [{ key: "primary", label: "Header menu", description: "The links across the top of every page." }] as const;

export type Widget =
  | { id: string; type: "text"; title: string; text: string }
  | { id: string; type: "menu"; title: string; menuId: string }
  | { id: string; type: "recent"; title: string; count: number }
  | { id: string; type: "categories"; title: string }
  | { id: string; type: "product"; title: string; productId: number | null };
export type WidgetType = Widget["type"];

export const WIDGET_TYPES: { type: WidgetType; label: string; description: string }[] = [
  { type: "text", label: "Text", description: "A title and some text. Markdown links and **bold** work." },
  { type: "menu", label: "Navigation Menu", description: "One of your menus as a list of links." },
  { type: "recent", label: "Recent Posts", description: "Your newest posts." },
  { type: "categories", label: "Categories", description: "Links to your top-level categories." },
  { type: "product", label: "Affiliate Product", description: "One of your product boxes." },
];

export const WIDGET_AREAS = [
  { key: "footer-1", label: "Footer column 1", description: "Left column of the footer." },
  { key: "footer-2", label: "Footer column 2", description: "Middle column of the footer." },
  { key: "footer-3", label: "Footer column 3", description: "Right column of the footer." },
  { key: "footer-bottom", label: "Footer bottom bar", description: "The small print under the footer. {year} becomes the current year." },
  { key: "after-post", label: "After each post", description: "Shown under every blog post, above related posts. Good for a featured product." },
] as const;
export type WidgetAreaKey = (typeof WIDGET_AREAS)[number]["key"];
export type WidgetsConfig = Record<WidgetAreaKey, Widget[]>;

/* ---------- Defaults: exactly what the site showed before menus were editable ---------- */

export const DEFAULT_MENUS: MenusConfig = {
  menus: [
    {
      id: "main",
      name: "Main menu",
      items: [
        { id: "m1", label: "Juicers", href: "/juicers/" },
        { id: "m2", label: "Blenders", href: "/blenders/" },
        { id: "m3", label: "Recipes", href: "/recipes/" },
        { id: "m4", label: "Guides", href: "/buying-guides/" },
        { id: "m5", label: "Blog", href: "/blog/" },
      ],
    },
    {
      id: "explore",
      name: "Footer: Explore",
      items: [
        { id: "e1", label: "Juicers", href: "/juicers/" },
        { id: "e2", label: "Blenders", href: "/blenders/" },
        { id: "e3", label: "Green juice recipes", href: "/green-juice-recipe/" },
        { id: "e4", label: "Comparisons", href: "/comparisons/" },
      ],
    },
    {
      id: "about",
      name: "Footer: About",
      items: [
        { id: "a1", label: "About us", href: "/about/" },
        { id: "a2", label: "Affiliate disclosure", href: "/affiliate-disclosure/" },
        { id: "a3", label: "Privacy policy", href: "/privacy-policy/" },
      ],
    },
  ],
  locations: { primary: "main" },
};

export const DEFAULT_WIDGETS: WidgetsConfig = {
  "footer-1": [
    {
      id: "w1",
      type: "text",
      title: "Green Juice Tribe",
      text: "Juicer and blender guides, green juice recipes and smoothie tips for people who want to drink more plants.",
    },
  ],
  "footer-2": [{ id: "w2", type: "menu", title: "Explore", menuId: "explore" }],
  "footer-3": [{ id: "w3", type: "menu", title: "About", menuId: "about" }],
  "footer-bottom": [
    {
      id: "w4",
      type: "text",
      title: "",
      text: "© {year} Green Juice Tribe. As an Amazon Associate we may earn from qualifying purchases. Content is for general information and isn't medical advice.",
    },
  ],
  "after-post": [],
};

/* ---------- Validation (used when saving and when reading, so bad JSON can't break the site) ---------- */

const str = (v: unknown, max: number) => (typeof v === "string" ? v.slice(0, max) : "");
const id = (v: unknown) => (typeof v === "string" && /^[\w-]{1,40}$/.test(v) ? v : Math.random().toString(36).slice(2, 10));

/** Allows site paths, http(s) URLs, #anchors, mailto: and tel:. Anything else becomes "#". */
export function safeHref(v: unknown) {
  const s = str(v, 500).trim();
  if (!s) return "#";
  if (/^(https?:\/\/|mailto:|tel:)/i.test(s) || s.startsWith("/") || s.startsWith("#")) return s;
  if (/^[a-z0-9.-]+\.[a-z]{2,}(\/|$)/i.test(s)) return `https://${s}`;
  return "#";
}

export function cleanMenus(input: unknown): MenusConfig {
  const o = (input && typeof input === "object" ? input : {}) as Partial<MenusConfig>;
  const menus = (Array.isArray(o.menus) ? o.menus : []).slice(0, 20).map((m) => ({
    id: id(m?.id),
    name: str(m?.name, 80).trim() || "Menu",
    items: (Array.isArray(m?.items) ? m.items : []).slice(0, 40).map((it) => ({
      id: id(it?.id),
      label: str(it?.label, 80).trim() || "Link",
      href: safeHref(it?.href),
      ...(it?.newTab ? { newTab: true } : {}),
    })),
  }));
  const primary = typeof o.locations?.primary === "string" && menus.some((m) => m.id === o.locations!.primary) ? o.locations.primary : null;
  return { menus, locations: { primary } };
}

export function cleanWidgets(input: unknown): WidgetsConfig {
  const o = (input && typeof input === "object" ? input : {}) as Record<string, unknown>;
  const out = {} as WidgetsConfig;
  for (const { key } of WIDGET_AREAS) {
    const list = Array.isArray(o[key]) ? (o[key] as Record<string, unknown>[]) : [];
    out[key] = list.slice(0, 12).flatMap((w): Widget[] => {
      const base = { id: id(w?.id), title: str(w?.title, 120) };
      switch (w?.type) {
        case "text":
          return [{ ...base, type: "text", text: str(w.text, 4000) }];
        case "menu":
          return [{ ...base, type: "menu", menuId: str(w.menuId, 40) }];
        case "recent": {
          const n = Math.round(Number(w.count));
          return [{ ...base, type: "recent", count: Number.isFinite(n) ? Math.min(10, Math.max(1, n)) : 5 }];
        }
        case "categories":
          return [{ ...base, type: "categories" }];
        case "product": {
          const n = Number(w.productId);
          return [{ ...base, type: "product", productId: Number.isInteger(n) && n > 0 ? n : null }];
        }
        default:
          return [];
      }
    });
  }
  return out;
}

export function parseJson<T>(raw: string | undefined, clean: (v: unknown) => T, fallback: T): T {
  if (!raw) return fallback;
  try {
    return clean(JSON.parse(raw));
  } catch {
    return fallback;
  }
}

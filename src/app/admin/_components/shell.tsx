"use client";

import Link from "next/link";
import { usePathname, useRouter, useSearchParams } from "next/navigation";
import { useEffect, useRef, useState, useSyncExternalStore } from "react";
import { authClient } from "@/lib/auth-client";
import {
  IconBrush, IconCart, IconChart, IconCollapse, IconComment, IconGauge, IconLeaf, IconMedia, IconMenu, IconPage, IconPin, IconPlus,
  IconSettings, IconTools, IconUsers,
} from "./icons";

type Sub = { href: string; label: string; match?: (path: string, query: URLSearchParams) => boolean; cap?: string };
type Item = { key: string; href: string; label: string; icon: React.ReactNode; match: (path: string) => boolean; sub?: Sub[]; badge?: number; cap?: string };

// The "Collapse menu" choice is remembered per browser.
function subscribeFold(cb: () => void) {
  window.addEventListener("wa-fold", cb);
  window.addEventListener("storage", cb);
  return () => {
    window.removeEventListener("wa-fold", cb);
    window.removeEventListener("storage", cb);
  };
}
function readFold() {
  try {
    return localStorage.getItem("wa-folded") === "1";
  } catch {
    return false;
  }
}

export function AdminShell({
  user,
  caps,
  seoAlerts,
  children,
}: {
  user: { name: string; email: string; role: string };
  caps: string[];
  seoAlerts: number;
  children: React.ReactNode;
}) {
  const path = usePathname();
  const query = useSearchParams();
  const router = useRouter();
  const folded = useSyncExternalStore(subscribeFold, readFold, () => false);
  const [menuOpen, setMenuOpen] = useState(false);
  const [menuPath, setMenuPath] = useState(path);
  const [userOpen, setUserOpen] = useState(false);
  const userRef = useRef<HTMLDivElement>(null);

  // Close the mobile menu after navigating.
  if (menuPath !== path) {
    setMenuPath(path);
    setMenuOpen(false);
  }
  useEffect(() => {
    const close = (e: MouseEvent) => {
      if (userRef.current && !userRef.current.contains(e.target as Node)) setUserOpen(false);
    };
    document.addEventListener("click", close);
    return () => document.removeEventListener("click", close);
  }, []);

  const items: Item[] = [
    { key: "dashboard", href: "/admin/", label: "Dashboard", icon: <IconGauge />, match: (p) => p === "/admin/", sub: [{ href: "/admin/", label: "Home" }] },
    {
      key: "posts", href: "/admin/posts/", label: "Posts", icon: <IconPin />,
      match: (p) => p.startsWith("/admin/posts") || p.startsWith("/admin/categories"),
      sub: [
        { href: "/admin/posts/", label: "All Posts", match: (p) => p === "/admin/posts/" || p.startsWith("/admin/posts/edit/") },
        { href: "/admin/posts/new/", label: "Add New Post" },
        { href: "/admin/categories/", label: "Categories", cap: "manage_categories" },
      ],
    },
    { key: "media", href: "/admin/media/", label: "Media", icon: <IconMedia />, cap: "upload_files", match: (p) => p.startsWith("/admin/media"), sub: [{ href: "/admin/media/", label: "Library" }] },
    {
      key: "pages", href: "/admin/pages/", label: "Pages", icon: <IconPage />, cap: "edit_pages",
      match: (p) => p.startsWith("/admin/pages"),
      sub: [
        { href: "/admin/pages/", label: "All Pages", match: (p) => p === "/admin/pages/" || p.startsWith("/admin/pages/edit/") },
        { href: "/admin/pages/new/", label: "Add New Page" },
      ],
    },
    {
      key: "products", href: "/admin/products/", label: "Products", icon: <IconCart />, cap: "manage_products",
      match: (p) => p.startsWith("/admin/products"),
      sub: [
        { href: "/admin/products/", label: "All Products", match: (p) => p === "/admin/products/" || p.startsWith("/admin/products/edit/") },
        { href: "/admin/products/new/", label: "Add New Product" },
      ],
    },
    { key: "comments", href: "/admin/comments/", label: "Comments", icon: <IconComment />, match: (p) => p.startsWith("/admin/comments"), cap: "edit_others_posts" },
    {
      key: "appearance", href: "/admin/appearance/", label: "Appearance", icon: <IconBrush />, cap: "manage_options", match: (p) => p.startsWith("/admin/appearance"),
      sub: [
        { href: "/admin/appearance/", label: "Themes" },
        { href: "/admin/appearance/menus/", label: "Menus" },
        { href: "/admin/appearance/widgets/", label: "Widgets" },
        { href: "/admin/settings/?tab=reading", label: "Table of Contents" },
      ],
    },
    {
      key: "tools", href: "/admin/redirects/", label: "Tools", icon: <IconTools />, cap: "manage_options",
      match: (p) => p.startsWith("/admin/redirects") || p.startsWith("/admin/tools"),
      sub: [
        { href: "/admin/redirects/", label: "Redirects" },
        { href: "/admin/tools/import/", label: "Import" },
        { href: "/admin/tools/export/", label: "Export" },
      ],
    },
    {
      key: "users", href: caps.includes("manage_options") ? "/admin/users/" : "/admin/profile/", label: caps.includes("manage_options") ? "Users" : "Profile", icon: <IconUsers />,
      match: (p) => p.startsWith("/admin/users") || p.startsWith("/admin/profile"),
      sub: [
        { href: "/admin/users/", label: "All Users", cap: "manage_options" },
        { href: "/admin/users/new/", label: "Add New User", cap: "manage_options" },
        { href: "/admin/profile/", label: "Profile" },
      ],
    },
    {
      key: "settings", href: "/admin/settings/", label: "Settings", icon: <IconSettings />, cap: "manage_options", match: (p) => p.startsWith("/admin/settings"),
      sub: [
        { href: "/admin/settings/", label: "General", match: (p, q) => p === "/admin/settings/" && !q.get("tab") },
        { href: "/admin/settings/?tab=reading", label: "Reading", match: (p, q) => p === "/admin/settings/" && q.get("tab") === "reading" },
        { href: "/admin/settings/?tab=seo", label: "SEO", match: (p, q) => p === "/admin/settings/" && q.get("tab") === "seo" },
      ],
    },
    {
      key: "seo", href: "/admin/seo/", label: "SEO Report", icon: <IconChart />, match: (p) => p.startsWith("/admin/seo"), badge: seoAlerts,
      sub: [{ href: "/admin/seo/", label: "Content Analysis" }, { href: "/admin/settings/?tab=seo", label: "Publishing Rules", cap: "manage_options" }],
    },
  ];
  const visible = items
    .filter((it) => !it.cap || caps.includes(it.cap))
    .map((it) => ({ ...it, sub: it.sub?.filter((x) => !x.cap || caps.includes(x.cap)) }));

  function toggleFold() {
    try {
      localStorage.setItem("wa-folded", folded ? "0" : "1");
    } catch {}
    window.dispatchEvent(new Event("wa-fold"));
  }

  const initial = (user.name || user.email).trim().charAt(0).toUpperCase();

  return (
    <div className={`wa${folded ? " is-folded" : ""}${menuOpen ? " is-menu-open" : ""}`}>
      <div className="wa-bar" role="navigation" aria-label="Toolbar">
        <div className="wa-bar-group">
          <button type="button" className="wa-bar-burger" aria-label="Menu" aria-expanded={menuOpen} onClick={() => setMenuOpen((o) => !o)}>
            <IconMenu />
          </button>
          <a href="/" target="_blank" rel="noopener" title="Visit site">
            <IconLeaf />
            <span className="wa-bar-hide-sm">Green Juice Tribe</span>
          </a>
          <Link href="/admin/posts/new/" title="New post">
            <IconPlus />
            <span className="wa-bar-hide-sm">New</span>
          </Link>
        </div>
        <div className="wa-bar-group">
          <div ref={userRef} className={`wa-bar-menu${userOpen ? " is-open" : ""}`}>
            <button type="button" aria-expanded={userOpen} onClick={() => setUserOpen((o) => !o)}>
              <span className="wa-bar-hide-sm">Howdy, {user.name || user.email}</span>
              <span className="wa-avatar" aria-hidden="true">{initial}</span>
            </button>
            {userOpen && (
              <div className="wa-bar-drop">
                <div className="wa-bar-who">
                  <div style={{ color: "#fff" }}>{user.name || user.email}</div>
                  <div>{user.email}</div>
                  <div>{user.role}</div>
                </div>
                <Link href="/admin/profile/" onClick={() => setUserOpen(false)}>Edit Profile</Link>
                <button
                  type="button"
                  onClick={async () => {
                    await authClient.signOut();
                    router.push("/sign-in/");
                  }}
                >
                  Log Out
                </button>
              </div>
            )}
          </div>
        </div>
      </div>

      <nav className="wa-menu" aria-label="Main menu">
        <ul>
          {visible.map((it) => {
            const current = it.match(path);
            return (
              <li key={it.key} className={`wa-menu-item${current ? " is-current" : ""}${it.sub ? " has-sub" : ""}`}>
                {it.key === "posts" || it.key === "comments" || (it.key === "users" && !caps.includes("edit_others_posts")) ? <div className="wa-menu-sep" /> : null}
                <Link href={it.href} className="wa-menu-top" aria-current={current ? "page" : undefined}>
                  <span className="wa-ico">{it.icon}</span>
                  <span className="wa-menu-label">
                    {it.label}
                    {it.badge ? <span className="wa-badge-count" title="Posts below the SEO score target">{it.badge}</span> : null}
                  </span>
                </Link>
                {it.sub && (
                  <ul className="wa-sub">
                    {it.sub.map((s) => {
                      const on = current && (s.match ? s.match(path, query) : path === s.href);
                      return (
                        <li key={s.href + s.label}>
                          <Link href={s.href} className={on ? "is-current" : undefined}>{s.label}</Link>
                        </li>
                      );
                    })}
                  </ul>
                )}
              </li>
            );
          })}
        </ul>
        <button type="button" className="wa-collapse" onClick={toggleFold} aria-label={folded ? "Expand main menu" : "Collapse main menu"}>
          <span className="wa-ico"><IconCollapse /></span>
          <span className="wa-menu-label">Collapse menu</span>
        </button>
      </nav>

      <div className="wa-main" onClick={() => menuOpen && setMenuOpen(false)}>
        <div className="wa-wrap">{children}</div>
        <div className="wa-footer">
          <span>Thank you for juicing with <a href="/" target="_blank" rel="noopener">Green Juice Tribe</a>.</span>
          <span>Next.js admin</span>
        </div>
      </div>
    </div>
  );
}

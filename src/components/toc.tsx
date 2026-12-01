"use client";

import { useEffect, useState } from "react";
import type { Heading } from "@/lib/markdown";

/** Highlights the section being read. Shared by the sidebar and the mobile box. */
function useActiveHeading(ids: string[]) {
  const [active, setActive] = useState<string | null>(null);
  useEffect(() => {
    const els = ids.map((id) => document.getElementById(id)).filter((e): e is HTMLElement => !!e);
    if (els.length === 0) return;
    const obs = new IntersectionObserver(
      (entries) => {
        const visible = entries.filter((e) => e.isIntersecting).sort((a, b) => a.boundingClientRect.top - b.boundingClientRect.top);
        if (visible[0]) setActive(visible[0].target.id);
      },
      { rootMargin: "0px 0px -70% 0px" },
    );
    els.forEach((e) => obs.observe(e));
    return () => obs.disconnect();
  }, [ids]);
  return active;
}

function TocList({ headings, active }: { headings: Heading[]; active: string | null }) {
  return (
    <ol className="toc-list">
      {headings.map((h) => (
        <li key={h.id} className={h.depth === 3 ? "is-sub" : undefined}>
          <a href={`#${h.id}`} aria-current={active === h.id ? "location" : undefined}>{h.text}</a>
        </li>
      ))}
    </ol>
  );
}

export function TableOfContents({ headings, title, collapsed }: { headings: Heading[]; title: string; collapsed: boolean }) {
  const [ids] = useState(() => headings.map((h) => h.id));
  const active = useActiveHeading(ids);
  return (
    <>
      <details className="toc toc-mobile" open={!collapsed}>
        <summary>{title}<span className="toc-count">{headings.length} sections</span></summary>
        <TocList headings={headings} active={active} />
      </details>
      <nav className="toc toc-side" aria-label={title}>
        <p className="toc-title">{title}</p>
        <TocList headings={headings} active={active} />
      </nav>
    </>
  );
}

export function ReadingProgress() {
  const [pct, setPct] = useState(0);
  useEffect(() => {
    const on = () => {
      const el = document.getElementById("article-body");
      if (!el) return;
      const r = el.getBoundingClientRect();
      const total = r.height - window.innerHeight;
      setPct(total > 0 ? Math.min(100, Math.max(0, (-r.top / total) * 100)) : 0);
    };
    on();
    window.addEventListener("scroll", on, { passive: true });
    window.addEventListener("resize", on);
    return () => { window.removeEventListener("scroll", on); window.removeEventListener("resize", on); };
  }, []);
  return <div className="reading-progress" aria-hidden="true" style={{ transform: `scaleX(${pct / 100})` }} />;
}

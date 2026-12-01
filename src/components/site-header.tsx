import Image from "next/image";
import Link from "next/link";
import type { MenuItem } from "@/lib/site-chrome";
import { MenuLink } from "./widgets";

/** The header. Its links come from Appearance → Menus (the menu set as "Header menu"). */
export function SiteHeader({ items }: { items: MenuItem[] }) {
  return (
    <header className="sticky top-0 z-30 border-b border-leaf-100 bg-cream/90 backdrop-blur">
      <div className="mx-auto flex max-w-6xl items-center justify-between gap-4 px-4 py-3">
        <Link href="/" className="shrink-0" aria-label="Green Juice Tribe home">
          <Image src="/uploads/2022/10/Green-Juice-02.png" alt="Green Juice" width={160} height={55} priority className="h-10 w-auto" />
        </Link>
        {items.length > 0 && (
          <nav className="-mr-2 flex items-center gap-1 overflow-x-auto text-sm font-semibold" aria-label="Main">
            {items.map((n) => (
              <MenuLink
                key={n.id}
                item={n}
                className="whitespace-nowrap rounded-full px-3 py-2 text-ink/80 transition hover:bg-leaf-100 hover:text-leaf-800"
              />
            ))}
          </nav>
        )}
      </div>
    </header>
  );
}

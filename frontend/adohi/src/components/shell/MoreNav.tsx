"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { useEffect, useId, useRef, useState } from "react";
import { NavIcon } from "@/components/primitives/NavIcon";
import { isMoreItemActive, isMoreSectionActive, MORE_NAV_ITEMS } from "@/lib/nav";

export function MoreNav({ variant }: { variant: "sidebar" | "topbar" }) {
  const pathname = usePathname();
  const [open, setOpen] = useState(false);
  const wrapRef = useRef<HTMLDivElement>(null);
  const menuId = useId();
  const sectionActive = isMoreSectionActive(pathname);

  useEffect(() => {
    setOpen(false);
  }, [pathname]);

  useEffect(() => {
    if (!open) return;
    function onPointerDown(event: PointerEvent) {
      if (!wrapRef.current?.contains(event.target as Node)) setOpen(false);
    }
    function onKey(event: KeyboardEvent) {
      if (event.key === "Escape") setOpen(false);
    }
    window.addEventListener("pointerdown", onPointerDown);
    window.addEventListener("keydown", onKey);
    return () => {
      window.removeEventListener("pointerdown", onPointerDown);
      window.removeEventListener("keydown", onKey);
    };
  }, [open]);

  const triggerClass =
    variant === "sidebar"
      ? `nav-button ${sectionActive ? "active" : ""}`
      : `icon-button more-topbar ${sectionActive ? "active" : ""}`;

  return (
    <div className={`more-nav more-nav-${variant}`} ref={wrapRef}>
      <button
        type="button"
        className={triggerClass}
        aria-haspopup="menu"
        aria-expanded={open}
        aria-controls={menuId}
        aria-label="More"
        onClick={() => setOpen((current) => !current)}
      >
        <NavIcon glyph="more" />
        {variant === "sidebar" ? <span className="nav-label">More</span> : null}
      </button>
      {open ? (
        <div className="more-menu" role="menu" id={menuId} aria-label="More">
          {MORE_NAV_ITEMS.map((item) => {
            const active = isMoreItemActive(pathname, item.href);
            return (
              <Link
                key={item.href}
                href={item.href}
                role="menuitem"
                className={active ? "active" : undefined}
                aria-current={active ? "page" : undefined}
              >
                <NavIcon glyph={item.icon} />
                <span>{item.label}</span>
              </Link>
            );
          })}
        </div>
      ) : null}
    </div>
  );
}

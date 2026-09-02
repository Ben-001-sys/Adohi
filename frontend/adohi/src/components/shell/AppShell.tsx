"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import type { ReactNode } from "react";
import { Toasts } from "@/components/primitives";
import { NavIcon } from "@/components/primitives/NavIcon";
import { FirstRunBanner } from "@/components/onboarding/FirstRunBanner";
import { useApp } from "@/context/AppProvider";
import { isNavActive } from "@/lib/nav";
import { MoreNav } from "./MoreNav";
import { Overlays } from "./Overlays";

export function AppShell({ children }: { children: ReactNode }) {
  const pathname = usePathname();
  const app = useApp();
  const space = app.activeSpace;
  const connectionClass = !app.online ? "is-offline" : app.syncing ? "is-syncing" : "";
  const canCreate = space.create.length > 0;

  return (
    <div className="app-shell" data-modal={app.modal || undefined} data-ready={app.ready ? "true" : undefined}>
      <header className="topbar">
        <Link href="/" className="wordmark" aria-label="Go to Home">Adohi</Link>
        <button type="button" className="space-button" aria-haspopup="dialog" onClick={() => app.openModal("spaces")}>
          <span className="space-dot" aria-hidden="true" />
          <span id="spaceButtonLabel">{space.name}</span>
          <NavIcon glyph="chevron-down" size={14} className="i8-icon" />
        </button>
        <button type="button" className="search-trigger" aria-label="Search Adohi or run an action" onClick={() => app.openModal("search")}>
          <NavIcon glyph="search" />
          <span>Search Adohi or run an action…</span>
          <kbd>⌘ K</kbd>
        </button>
        <div className="topbar-actions">
          <button
            type="button"
            className={`icon-button status-button ${connectionClass}`}
            aria-label="Connectivity status"
            onClick={app.toggleNetwork}
          >
            <span id="syncIcon" aria-hidden="true">
              <NavIcon glyph={!app.online ? "wifi-off" : app.syncing ? "refresh" : "wifi"} size={16} className="i8-icon" />
            </span>
            <span id="syncLabel">{app.syncing ? "Syncing" : app.online ? "Online" : "Offline"}</span>
          </button>
          <Link href="/notifications" className="icon-button notification-trigger" aria-label="Notifications">
            <NavIcon glyph="bell" />
            <span className="notification-dot" />
          </Link>
          {space.id !== "guest" ? <MoreNav variant="topbar" /> : null}
          <button type="button" className="avatar-button" aria-haspopup="dialog" aria-label="Account menu" onClick={() => app.openModal("account")}>
            {app.authenticated ? app.account.initials : "→"}
          </button>
        </div>
      </header>

      <aside className="sidebar" aria-label="Primary">
        <nav>
          {space.nav.map((item) => {
            const active = isNavActive(pathname, item.href, space);
            return (
              <Link
                key={item.href}
                href={item.href}
                className={`nav-button ${active ? "active" : ""}`}
                aria-current={active ? "page" : undefined}
                aria-label={item.label}
              >
                <NavIcon glyph={item.icon} />
                <span className="nav-label">{item.label}</span>
              </Link>
            );
          })}
          {space.id !== "guest" ? <MoreNav variant="sidebar" /> : null}
        </nav>
        <div className="sidebar-foot">
          {canCreate ? (
            <button type="button" className="secondary-action" onClick={() => app.openModal("create")}>
              <NavIcon glyph="plus" />
              <span>Create</span>
            </button>
          ) : null}
          <Link
            href="/settings"
            className={`quiet-action ${isNavActive(pathname, "/settings", space) ? "active" : ""}`}
            aria-current={isNavActive(pathname, "/settings", space) ? "page" : undefined}
            aria-label="Settings"
          >
            <NavIcon glyph="settings" />
            <span className="nav-label">Settings</span>
          </Link>
        </div>
      </aside>

      <main id="main" className="main" tabIndex={-1}>
        <FirstRunBanner />
        {children}
      </main>

      <nav className="bottom-nav" aria-label="Mobile navigation">
        {space.mobile.map((item) =>
          item.href === "create" ? (
            canCreate ? (
              <button key="create" type="button" className="create-mobile" aria-label="Create" onClick={() => app.openModal("create")}>
                <NavIcon glyph="plus" size={20} className="i8-icon" />
              </button>
            ) : null
          ) : (
            <Link
              key={item.href}
              href={item.href}
              className={isNavActive(pathname, item.href, space) ? "active" : ""}
              aria-current={isNavActive(pathname, item.href, space) ? "page" : undefined}
            >
              <NavIcon glyph={item.icon} />
              <span>{item.label}</span>
            </Link>
          ),
        )}
      </nav>

      <Overlays />
      <Toasts items={app.toasts} />
    </div>
  );
}

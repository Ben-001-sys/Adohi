"use client";

import Link from "next/link";
import { useEffect, useRef, useState } from "react";
import { Button } from "@/components/primitives";
import { NavIcon } from "@/components/primitives/NavIcon";
import { useApp } from "@/context/AppProvider";
import { actionsFor, type ActionDefinition, type ActionObjectType } from "@/services/actions/registry";

const FIXTURE_CAPABILITIES = ["tools.manage", "share.create", "content.view", "content.publish"];

function renderAction(
  action: ActionDefinition,
  objectId: string,
  objectType: ActionObjectType,
  app: ReturnType<typeof useApp>,
) {
  if (action.id === "share") {
    return (
      <Button key={action.id} variant="ghost" small onClick={() => app.shareObject(objectType, objectId)}>
        {action.label}
      </Button>
    );
  }
  if (action.id === "add-to-collection") {
    const first = app.collections[0];
    return (
      <Button
        key={action.id}
        variant="ghost"
        small
        onClick={() => first && void app.addSavedToCollection(first.id, objectId)}
      >
        {action.label}
      </Button>
    );
  }
  if (action.id === "add-to-list") {
    return (
      <Link key={action.id} href="/create/list" className="button ghost small">
        {action.label}
      </Link>
    );
  }
  if (action.href) {
    return (
      <Link key={action.id} href={action.href(objectId)} className="button ghost small">
        {action.label}
      </Link>
    );
  }
  const href =
    action.id === "plan" ? "/create/plan"
    : action.id === "compare" ? "/create/comparison"
    : action.id === "note" ? "/create/note"
    : action.id === "remember" ? "/remember"
    : null;
  if (!href) return null;
  return (
    <Link key={action.id} href={href} className="button ghost small">
      {action.label}
    </Link>
  );
}

export function ActionRow({
  objectType,
  objectId,
}: {
  objectType: ActionObjectType;
  objectId: string;
}) {
  const app = useApp();
  const [open, setOpen] = useState(false);
  const menuRef = useRef<HTMLDivElement>(null);
  const capabilities = app.dataMode === "fixtures" ? FIXTURE_CAPABILITIES : app.capabilities;
  const actions = actionsFor({ objectType, capabilities, spaceType: app.activeSpace.type });

  useEffect(() => {
    if (!open) return;

    const handlePointerDown = (event: MouseEvent) => {
      if (menuRef.current && !menuRef.current.contains(event.target as Node)) {
        setOpen(false);
      }
    };

    document.addEventListener("mousedown", handlePointerDown);
    return () => document.removeEventListener("mousedown", handlePointerDown);
  }, [open]);

  if (!actions.length) return null;
  const visible = actions.slice(0, 4);
  const extra = actions.slice(4);
  return (
    <div className="card-actions action-row" ref={menuRef}>
      {visible.map((action) => renderAction(action, objectId, objectType, app))}
      {extra.length ? (
        <div className="action-menu-wrap">
          <Button variant="ghost" small aria-expanded={open} aria-label="More actions" onClick={() => setOpen((current) => !current)}>
            <NavIcon glyph="more" size={16} className="i8-icon" />
          </Button>
          {open ? (
            <div className="action-menu" role="menu" aria-label="More actions">
              {extra.map((action) => (
                <div key={action.id} className="action-menu-item" onClick={() => setOpen(false)}>
                  {renderAction(action, objectId, objectType, app)}
                </div>
              ))}
            </div>
          ) : null}
        </div>
      ) : null}
    </div>
  );
}

"use client";

import { useEffect, useRef, type ButtonHTMLAttributes, type InputHTMLAttributes, type ReactNode, type SelectHTMLAttributes, type TextareaHTMLAttributes } from "react";
import { NavIcon } from "@/components/primitives/NavIcon";

type ButtonVariant = "primary" | "secondary" | "ghost" | "danger" | "link";

export function Button({
  variant = "primary",
  small,
  className = "",
  type = "button",
  ...props
}: ButtonHTMLAttributes<HTMLButtonElement> & { variant?: ButtonVariant; small?: boolean }) {
  if (variant === "link") {
    return <button type={type} className={`link-button ${className}`} {...props} />;
  }
  const extra = [variant !== "primary" ? variant : "", small ? "small" : "", className].filter(Boolean).join(" ");
  return <button type={type} className={`button ${extra}`.trim()} {...props} />;
}

export function Chip({
  tone,
  children,
  className = "",
}: {
  tone?: "private" | "unlisted" | "public" | "sponsored" | "verified" | "offline" | "syncing";
  children: ReactNode;
  className?: string;
}) {
  return <span className={`chip ${tone ?? ""} ${className}`.trim()}>{children}</span>;
}

export function Switch({
  on,
  label,
  onToggle,
}: {
  on: boolean;
  label: string;
  onToggle: () => void;
}) {
  return <button type="button" className={`switch ${on ? "on" : ""}`} aria-label={label} aria-pressed={on} onClick={onToggle} />;
}

export function Progress({ value }: { value: number }) {
  return (
    <div className="progress" role="progressbar" aria-valuenow={Math.round(value)} aria-valuemin={0} aria-valuemax={100}>
      <span style={{ width: `${Math.min(100, Math.max(0, value))}%` }} />
    </div>
  );
}

export function Field({
  label,
  hint,
  children,
}: {
  label: string;
  hint?: string;
  children: ReactNode;
}) {
  return (
    <div className="field">
      <label>{label}</label>
      {children}
      {hint ? <small>{hint}</small> : null}
    </div>
  );
}

export function TextInput(props: InputHTMLAttributes<HTMLInputElement>) {
  return <input {...props} />;
}

export function TextArea(props: TextareaHTMLAttributes<HTMLTextAreaElement>) {
  return <textarea {...props} />;
}

export function Select(props: SelectHTMLAttributes<HTMLSelectElement>) {
  return <select {...props} />;
}

export function EmptyState({
  emoji,
  title,
  body,
  children,
}: {
  emoji: string;
  title: string;
  body: string;
  children?: ReactNode;
}) {
  return (
    <div className="empty-state">
      <div className="emoji">
        <NavIcon glyph={emoji} size={48} className="i8-icon" />
      </div>
      <h2>{title}</h2>
      <p>{body}</p>
      {children}
    </div>
  );
}

export function Tabs({
  items,
  value,
  onChange,
}: {
  items: string[];
  value: string;
  onChange: (value: string) => void;
}) {
  return (
    <div className="tabs" role="tablist">
      {items.map((item) => (
        <button
          key={item}
          type="button"
          role="tab"
          aria-selected={item === value}
          className={item === value ? "active" : ""}
          onClick={() => onChange(item)}
        >
          {item}
        </button>
      ))}
    </div>
  );
}

export function Toasts({ items }: { items: Array<{ id: string; title: string; detail?: string }> }) {
  const regionRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const node = regionRef.current;
    if (!node || typeof node.showPopover !== "function") return;

    const promote = () => {
      try {
        if (node.matches(":popover-open")) node.hidePopover();
        if (items.length) node.showPopover();
      } catch {
        /* Popover API unavailable; fixed positioning still applies. */
      }
    };

    promote();
    window.addEventListener("adohi:overlay-open", promote);
    return () => window.removeEventListener("adohi:overlay-open", promote);
  }, [items]);

  return (
    <div ref={regionRef} popover="manual" className="toast-region" aria-live="polite" aria-atomic="true">
      {items.map((item) => (
        <div key={item.id} className="toast">
          <strong>{item.title}</strong>
          {item.detail ? <small>{item.detail}</small> : null}
        </div>
      ))}
    </div>
  );
}

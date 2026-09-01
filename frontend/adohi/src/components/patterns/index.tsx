"use client";

import Link from "next/link";
import type { ReactNode } from "react";
import { Chip } from "@/components/primitives";
import { NavIcon } from "@/components/primitives/NavIcon";
import { useApp } from "@/context/AppProvider";

export function DemoBanner() {
  const app = useApp();
  if (app.dataMode === "live") return null;
  return (
    <div className="demo-banner">
      <span>
        <strong>Interactive frontend foundation</strong> · Data and transactions are simulated through replaceable mock adapters.
      </span>
      <Link href="/welcome" className="link-button">About this demo</Link>
    </div>
  );
}

export function PageHeader({
  kicker,
  title,
  subtitle,
  actions,
}: {
  kicker: string;
  title: string;
  subtitle?: string;
  actions?: ReactNode;
}) {
  return (
    <header className="page-header">
      <div>
        <p className="page-kicker">{kicker}</p>
        <h1 className="page-title">{title}</h1>
        {subtitle ? <p className="page-subtitle">{subtitle}</p> : null}
      </div>
      {actions ? <div className="header-actions">{actions}</div> : null}
    </header>
  );
}

export function ObjectRow({
  thumb,
  title,
  meta,
  action,
}: {
  thumb: ReactNode;
  title: string;
  meta: string;
  action?: ReactNode;
}) {
  return (
    <div className="object-row">
      <div className="object-thumb">{typeof thumb === "string" ? <NavIcon glyph={thumb} size={32} className="i8-icon" /> : thumb}</div>
      <div className="object-meta">
        <strong>{title}</strong>
        <small>{meta}</small>
      </div>
      {action ? <div className="object-actions">{action}</div> : null}
    </div>
  );
}

export function AttentionItem({
  icon,
  title,
  meta,
  action,
}: {
  icon: string;
  title: string;
  meta: string;
  action?: ReactNode;
}) {
  return (
    <div className="attention-item">
      <span className="attention-icon"><NavIcon glyph={icon} size={20} className="i8-icon" /></span>
      <span className="attention-copy">
        <strong>{title}</strong>
        <small>{meta}</small>
      </span>
      {action}
    </div>
  );
}

export function MetricStrip({ items }: { items: Array<{ value: string; label: string }> }) {
  return (
    <div className="metric-strip">
      {items.map((item) => (
        <div key={item.label} className="metric">
          <b>{item.value}</b>
          <span>{item.label}</span>
        </div>
      ))}
    </div>
  );
}

export function PolicyNote({
  tone,
  children,
}: {
  tone?: "warning" | "success" | "danger";
  children: ReactNode;
}) {
  return <div className={`policy-note ${tone ?? ""}`.trim()}>{children}</div>;
}

export function Stepper({ step, total }: { step: number; total: number }) {
  return (
    <div className="stepper" aria-hidden="true">
      {Array.from({ length: total }, (_, index) => (
        <span key={index} className={index + 1 < step ? "done" : index + 1 === step ? "current" : ""} />
      ))}
    </div>
  );
}

export function Timeline({
  items,
}: {
  items: Array<{ title: string; meta: string; state: "done" | "current" | "pending" }>;
}) {
  return (
    <div className="timeline">
      {items.map((item) => (
        <div key={item.title} className={`timeline-item ${item.state === "pending" ? "" : item.state}`}>
          <strong>{item.title}</strong>
          <small>{item.meta}</small>
        </div>
      ))}
    </div>
  );
}

export function VisibilityBadge({ value }: { value: "Private" | "Unlisted" | "Public" }) {
  const tone = value === "Public" ? "public" : value === "Unlisted" ? "unlisted" : "private";
  const label = value === "Private" ? "Only me" : value;
  return <Chip tone={tone}>{label}</Chip>;
}

export function SectionHead({
  title,
  aside,
}: {
  title: string;
  aside?: ReactNode;
}) {
  return (
    <div className="section-head">
      <h2>{title}</h2>
      {aside}
    </div>
  );
}

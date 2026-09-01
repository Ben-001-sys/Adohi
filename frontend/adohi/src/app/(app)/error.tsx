"use client";

import { Button } from "@/components/primitives";
import { NavIcon } from "@/components/primitives/NavIcon";

export default function Error({ reset }: { error: Error; reset: () => void }) {
  return (
    <div className="page">
      <div className="empty-state">
        <div className="emoji"><NavIcon glyph="warning" size={48} className="i8-icon" /></div>
        <h2>Something went wrong</h2>
        <p>This surface failed to load. You can retry without leaving Adohi.</p>
        <Button onClick={reset}>Retry</Button>
      </div>
    </div>
  );
}

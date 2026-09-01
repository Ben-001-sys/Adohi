import Link from "next/link";
import { AppShell } from "@/components/shell/AppShell";
import { NavIcon } from "@/components/primitives/NavIcon";

export default function NotFound() {
  return (
    <AppShell>
      <div className="page">
        <div className="empty-state">
          <div className="emoji"><NavIcon glyph="search" size={48} className="i8-icon" /></div>
          <h2>That surface isn&apos;t here</h2>
          <p>The frontend foundation focuses on representative high-value vertical slices rather than hundreds of shallow screens.</p>
          <Link href="/" className="button">Go home</Link>
        </div>
      </div>
    </AppShell>
  );
}

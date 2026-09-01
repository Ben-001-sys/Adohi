import { NavIcon } from "@/components/primitives/NavIcon";

export default function Loading() {
  return (
    <div className="page">
      <div className="empty-state">
        <div className="emoji"><NavIcon glyph="loading" size={48} className="i8-icon" /></div>
        <h2>Loading</h2>
        <p>Getting this surface ready.</p>
      </div>
    </div>
  );
}

import { iconPngUrl } from "@/icons/icons8";

export function NavIcon({
  glyph,
  size = 22,
  className = "nav-icon",
}: {
  glyph: string;
  size?: number;
  className?: string;
}) {
  const src = iconPngUrl(glyph, size * 2);
  if (!src) {
    return (
      <span className={className} aria-hidden="true">
        {glyph}
      </span>
    );
  }
  return (
    <span
      className={`${className}${className.includes("i8-icon") ? "" : " i8-icon"}`.trim()}
      aria-hidden="true"
      style={{
        width: size,
        height: size,
        backgroundColor: "currentColor",
        WebkitMask: `url("${src}") center / contain no-repeat`,
        mask: `url("${src}") center / contain no-repeat`,
      }}
    />
  );
}

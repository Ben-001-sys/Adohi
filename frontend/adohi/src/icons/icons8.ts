import lock from "../../icons8.json";

export type IconName = keyof typeof lock.icons;

const GLYPH_ALIASES: Record<string, IconName> = {
  "⌂": "home",
  "⌕": "search",
  "⚙": "settings",
  "◉": "bell",
  "＋": "plus",
  "+": "plus",
  "●": "wifi",
  "♡": "heart",
  "▦": "collections",
  "✓": "check",
  "◇": "package",
  "⇣": "wifi-off",
  "◎": "megaphone",
  "◌": "people",
  "✦": "idea",
  "▤": "document",
  "↗": "share",
  "⌁": "chart",
  "⌘": "plugin",
  "◷": "calendar",
  "≡": "list",
  "✎": "note",
  "⇄": "compare",
  "↓": "download",
  "?": "help",
  "%": "discount",
  "▣": "archive",
  "○": "hide",
  "📦": "package",
  "🎒": "bag",
  "💻": "laptop",
  "🎧": "headphones",
  "!": "warning",
  "↻": "loading",
  "i": "info",
  "→": "logout",
  "×": "close",
  "⌄": "chevron-down",
  "⋯": "more",
};

export function resolveIconName(name: string): IconName | null {
  if (name in lock.icons) return name as IconName;
  return GLYPH_ALIASES[name] ?? null;
}

export function iconPngUrl(name: string, size = 48): string | null {
  const key = resolveIconName(name);
  if (!key) return null;
  const id = lock.icons[key].id;
  return `https://img.icons8.com/?id=${id}&format=png&size=${size}`;
}

export const ICONS8_PACK = lock.pack;

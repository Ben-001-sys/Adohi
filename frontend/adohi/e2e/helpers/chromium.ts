import { existsSync, readdirSync } from "node:fs";
import { homedir } from "node:os";
import path from "node:path";

const RELATIVE_BINARIES = [
  "chrome-linux64/chrome",
  "chrome-linux/chrome",
  "chrome-mac-arm64/Google Chrome for Testing",
  "chrome-mac/Google Chrome for Testing",
  "chrome-mac-arm64/Chromium",
  "chrome-mac/Chromium",
  "chrome-win64/chrome.exe",
  "chrome-win/chrome.exe",
];

function sandboxPlaywrightRoots(): string[] {
  const sandbox = "/tmp/cursor-sandbox-cache";
  if (!existsSync(sandbox)) return [];
  try {
    return readdirSync(sandbox)
      .map((name) => path.join(sandbox, name, "playwright"))
      .filter((root) => existsSync(root));
  } catch {
    return [];
  }
}

function browserRoots(): string[] {
  const roots = [
    process.env.PLAYWRIGHT_BROWSERS_PATH,
    path.join(homedir(), ".cache", "ms-playwright"),
    path.join(homedir(), "Library", "Caches", "ms-playwright"),
    path.join(homedir(), "AppData", "Local", "ms-playwright"),
    ...sandboxPlaywrightRoots(),
  ].filter((value): value is string => Boolean(value));
  return [...new Set(roots)].filter((root) => existsSync(root));
}

/** Full Chromium — never chrome-headless-shell, which may be geo-blocked. */
export function resolveChromiumExecutable(): string | undefined {
  if (process.env.ADOHI_CHROME && existsSync(process.env.ADOHI_CHROME)) {
    return process.env.ADOHI_CHROME;
  }

  for (const root of browserRoots()) {
    let entries: string[] = [];
    try {
      entries = readdirSync(root);
    } catch {
      continue;
    }
    const chromiumDirs = entries
      .filter((name) => /^chromium-\d+$/.test(name))
      .sort((a, b) => b.localeCompare(a, undefined, { numeric: true }));
    for (const dir of chromiumDirs) {
      for (const relative of RELATIVE_BINARIES) {
        const candidate = path.join(root, dir, relative);
        if (existsSync(candidate)) return candidate;
      }
    }
  }
  return undefined;
}

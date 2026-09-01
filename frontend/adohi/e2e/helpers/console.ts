import type { ConsoleMessage, Page, Request } from "@playwright/test";

const IGNORED_CONSOLE = [
  /Download the React DevTools/i,
  /\[HMR\]/i,
  /Fast Refresh/i,
];

export type PageMonitor = {
  consoleErrors: string[];
  pageErrors: string[];
  failedRequests: string[];
};

export function attachPageMonitor(page: Page): PageMonitor {
  const monitor: PageMonitor = {
    consoleErrors: [],
    pageErrors: [],
    failedRequests: [],
  };

  page.on("console", (message: ConsoleMessage) => {
    if (message.type() !== "error") return;
    const text = message.text();
    if (IGNORED_CONSOLE.some((pattern) => pattern.test(text))) return;
    monitor.consoleErrors.push(text);
  });

  page.on("pageerror", (error) => {
    monitor.pageErrors.push(error.message);
  });

  page.on("requestfailed", (request: Request) => {
    const failure = request.failure();
    monitor.failedRequests.push(`${request.method()} ${request.url()} ${failure?.errorText ?? ""}`.trim());
  });

  return monitor;
}

export function hydrationErrors(monitor: PageMonitor): string[] {
  return [...monitor.consoleErrors, ...monitor.pageErrors].filter((text) =>
    /hydration|did not match|Minified React error/i.test(text),
  );
}

export function criticalFailedRequests(monitor: PageMonitor): string[] {
  return monitor.failedRequests.filter((line) => {
    if (/favicon|\.map(\s|$)|hot-update|webpack/i.test(line)) return false;
    if (/ERR_ABORTED|NS_BINDING_ABORTED/i.test(line)) return false;
    return true;
  });
}

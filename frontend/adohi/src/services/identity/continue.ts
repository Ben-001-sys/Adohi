export const CONTINUE_INTENTS = [
  "view",
  "save",
  "follow",
  "join",
  "accept_invitation",
  "collaborate",
  "buy",
] as const;

export type ContinueIntent = (typeof CONTINUE_INTENTS)[number];

export type ParsedContinue = {
  path: string;
  pathname: string;
  intent: ContinueIntent | null;
};

export function parseContinueIntent(raw?: string | null): ContinueIntent | null {
  if (!raw) return null;
  return (CONTINUE_INTENTS as readonly string[]).includes(raw) ? (raw as ContinueIntent) : null;
}

export function sanitizeContinuePath(raw?: string | null): string {
  if (!raw) return "/";
  let path = raw;
  try {
    if (raw.startsWith("http://") || raw.startsWith("https://")) {
      const url = new URL(raw);
      path = `${url.pathname}${url.search}`;
    }
  } catch {
    return "/";
  }
  if (!path.startsWith("/") || path.startsWith("//") || path.includes("\\")) return "/";
  if (path.startsWith("/auth/") || path.startsWith("/api/")) return "/";
  const [pathname, query = ""] = path.split("?");
  const params = new URLSearchParams(query);
  const next = new URLSearchParams();
  const intent = parseContinueIntent(params.get("intent"));
  if (intent) next.set("intent", intent);
  if (params.get("converted") === "1") next.set("converted", "1");
  const search = next.toString();
  return search ? `${pathname}?${search}` : pathname;
}

/** @deprecated Use sanitizeContinuePath. Kept so existing imports keep working. */
export function safeNextPath(raw?: string | null): string {
  return sanitizeContinuePath(raw);
}

export function continuePath(path: string, intent?: ContinueIntent | null): string {
  const sanitized = sanitizeContinuePath(path);
  const url = new URL(sanitized, "http://adohi.local");
  if (intent) url.searchParams.set("intent", intent);
  const search = url.searchParams.toString();
  return search ? `${url.pathname}?${search}` : url.pathname;
}

export function parseContinue(raw?: string | null): ParsedContinue {
  const path = sanitizeContinuePath(raw);
  const url = new URL(path, "http://adohi.local");
  return {
    path,
    pathname: url.pathname,
    intent: parseContinueIntent(url.searchParams.get("intent")),
  };
}

export function continueCopy(
  intent: ContinueIntent | null,
  context?: { objectTitle?: string; spaceName?: string },
): { title: string; body: string } {
  const object = context?.objectTitle?.trim();
  const space = context?.spaceName?.trim();
  switch (intent) {
    case "save":
      return {
        title: object ? `Save ${object}` : "Save this to your Adohi Space",
        body: "Create an account to keep this saved and access it later.",
      };
    case "follow":
      return {
        title: space ? `Follow ${space}` : "Follow this Space",
        body: space
          ? `Sign in or create an account to follow ${space}.`
          : "Sign in or create an account to follow this Space.",
      };
    case "join":
      return {
        title: space ? `Join ${space}` : "Join this Space",
        body: space
          ? `Create an account to join ${space} and continue.`
          : "Create an account to join this Space and continue.",
      };
    case "accept_invitation":
      return {
        title: space ? `Join ${space}` : "Accept this invitation",
        body: "Create an account to accept this invitation. You'll return here afterward.",
      };
    case "collaborate":
      return {
        title: "Join the collaboration",
        body: "Create an account so we can keep your access connected to you.",
      };
    case "buy":
      return {
        title: object ? `Continue with ${object}` : "Continue to checkout",
        body: "Sign in or create an account to continue this purchase.",
      };
    case "view":
    default:
      return {
        title: "Continue where you left off",
        body: "Sign in or create an account. You'll return to the same place afterward.",
      };
  }
}

export function resumeCopy(intent: ContinueIntent | null): string {
  switch (intent) {
    case "save":
      return "Finishing your save…";
    case "follow":
      return "Finishing follow…";
    case "join":
      return "Finishing join…";
    case "accept_invitation":
      return "Accepting invitation…";
    case "collaborate":
      return "Connecting collaboration…";
    case "buy":
      return "Returning to this product…";
    default:
      return "Continuing where you left off…";
  }
}

export function loginHref(next?: string, intent?: ContinueIntent | null): string {
  return `/auth/login?next=${encodeURIComponent(continuePath(next ?? "/", intent))}`;
}

export const ENTRY_CONTEXTS = [
  "PRODUCT",
  "COLLECTION",
  "EVENT_INVITATION",
  "CREATOR",
  "BUSINESS",
  "DIRECT_SIGNUP",
] as const;

export type EntryContext = (typeof ENTRY_CONTEXTS)[number];

export function isHomeLikePath(path: string): boolean {
  const pathname = new URL(sanitizeContinuePath(path), "http://adohi.local").pathname;
  return pathname === "/" || pathname === "/welcome" || pathname === "/login" || pathname === "/start";
}

export function postAuthPath(continuePathValue: string, firstRun: boolean): string {
  const dest = sanitizeContinuePath(continuePathValue);
  if (firstRun && isHomeLikePath(dest)) return "/start";
  return dest;
}

export function entryContextFromPath(path: string, intent?: ContinueIntent | null): EntryContext {
  const sanitized = sanitizeContinuePath(path);
  const url = new URL(sanitized, "http://adohi.local");
  const pathname = url.pathname;
  const resolved = intent ?? parseContinueIntent(url.searchParams.get("intent"));
  if (
    pathname.startsWith("/products") ||
    pathname.startsWith("/cart") ||
    pathname.startsWith("/checkout") ||
    resolved === "buy"
  ) {
    return "PRODUCT";
  }
  if (pathname.startsWith("/shared") || pathname.startsWith("/collections")) {
    return "COLLECTION";
  }
  if (pathname.startsWith("/events") || pathname.startsWith("/invitations") || resolved === "accept_invitation") {
    return "EVENT_INVITATION";
  }
  if (pathname.startsWith("/space") || pathname.startsWith("/creator") || pathname.startsWith("/audience") || resolved === "follow") {
    return "CREATOR";
  }
  if (
    pathname.startsWith("/catalog") ||
    pathname.startsWith("/orders") ||
    pathname.startsWith("/customers") ||
    pathname.startsWith("/members") ||
    pathname.startsWith("/inventory")
  ) {
    return "BUSINESS";
  }
  return "DIRECT_SIGNUP";
}

export function onboardingCopy(context: EntryContext): {
  kicker: string;
  title: string;
  body: string;
  primary: string;
  primaryHref: string;
  secondary: string;
  secondaryHref: string;
} {
  switch (context) {
    case "PRODUCT":
      return {
        kicker: "Commerce",
        title: "This product is still here",
        body: "View it, save it, or continue toward checkout when you're ready. Nothing was moved to a generic home screen.",
        primary: "Back to the product",
        primaryHref: "",
        secondary: "Open Saved",
        secondaryHref: "/saved",
      };
    case "COLLECTION":
      return {
        kicker: "Save and organize",
        title: "Keep this with your things",
        body: "Save it, add it to a collection, and come back later. Organization starts with one save.",
        primary: "Back to the collection",
        primaryHref: "",
        secondary: "Open collections",
        secondaryHref: "/collections",
      };
    case "EVENT_INVITATION":
      return {
        kicker: "Invitation",
        title: "You're invited",
        body: "See what this is and what you're being asked to do. After you accept, you'll return here.",
        primary: "Continue to the invitation",
        primaryHref: "",
        secondary: "Home",
        secondaryHref: "/",
      };
    case "CREATOR":
      return {
        kicker: "Creator Space",
        title: "Explore this Space",
        body: "Follow, read, and save what you like. Creating your own Space is optional and happens later.",
        primary: "Back to the Space",
        primaryHref: "",
        secondary: "Discover",
        secondaryHref: "/discover",
      };
    case "BUSINESS":
      return {
        kicker: "Work Space",
        title: "Get to the work",
        body: "This Space already has people, roles, and capabilities. Open it and continue from there.",
        primary: "Continue",
        primaryHref: "",
        secondary: "Home",
        secondaryHref: "/",
      };
    default:
      return {
        kicker: "Welcome to Adohi",
        title: "Save things. Organize them. Plan what matters. Share when you want.",
        body: "Start with something useful. You can explore the rest of Adohi whenever you're ready.",
        primary: "Start saving",
        primaryHref: "/saved",
        secondary: "Explore Adohi",
        secondaryHref: "/discover",
      };
  }
}

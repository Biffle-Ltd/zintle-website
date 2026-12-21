export const SITE_ORIGIN = "https://zintle.ai";
export const SITE_OG_IMAGE = `${SITE_ORIGIN}/zintle-og.png`;
export const SITE_ICON = `${SITE_ORIGIN}/zintle-icon.png`;
export const DEFAULT_PAGE_TITLE = "Zintle: AI Personas Who Actually Get You";
/** Title product routes used before the marketing refresh. Keep it on those routes. */
export const APP_SHELL_DOCUMENT_TITLE = "Zintle AI - Interactive Storytelling";
export const DEFAULT_PAGE_DESCRIPTION =
  "Talk to AI astrologers, storytellers, coaches and companions trained like professionals. In Hindi, English and Hinglish. 24×7.";

export type RouteMeta = {
  path: string;
  title: string;
  description: string;
};

export const MARKETING_ROUTE_META: RouteMeta[] = [
  {
    path: "/",
    title: DEFAULT_PAGE_TITLE,
    description: DEFAULT_PAGE_DESCRIPTION,
  },
  {
    path: "/pricing",
    title: "Plans & Pricing · Zintle",
    description:
      "Start with a ₹2 trial, top up with coin packs, or go PRO. Pay the way India pays.",
  },
  {
    path: "/about",
    title: "About Zintle: AI Personas, Trained Like Professionals",
    description:
      "Why we built Zintle, how our personas learn, and our commitment to safe, honest AI companionship.",
  },
  {
    path: "/creators",
    title: "Zintle for Creators: Your Digital Self",
    description:
      "Turn your audience into conversations. Zintle builds, runs and monetises an AI persona with your face, voice and point of view.",
  },
  {
    path: "/safety",
    title: "Safety Center · Zintle",
    description:
      "How Zintle keeps conversations private, honest and safe: AI labelling, 18+ controls, reporting and human review.",
  },
  {
    path: "/contact",
    title: "Contact Zintle",
    description:
      "Support, partnerships and grievance contacts for Zintle (Sofnics Tech Labs Pvt. Ltd.).",
  },
  {
    path: "/guidelines",
    title: "Community & Content Guidelines · Zintle",
    description:
      "The rules that keep Zintle safe, honest and respectful for everyone.",
  },
  {
    path: "/terms",
    title: "Terms of Use · Zintle",
    description:
      "The agreement that governs your use of Zintle, including accounts, payments and AI personas.",
  },
  {
    path: "/privacy",
    title: "Privacy Policy · Zintle",
    description:
      "How Zintle collects, uses and protects your data, aligned to India's DPDP Act.",
  },
  {
    path: "/refund",
    title: "Refund Policy · Zintle",
    description:
      "When refunds apply for Zintle coins, PRO plans and the ₹2 trial.",
  },
  {
    path: "/child-safety",
    title: "Child Safety Standards · Zintle",
    description:
      "Zintle, operated by Sofnics Tech Labs Pvt. Ltd., has zero tolerance for Child Sexual Abuse and Exploitation (CSAE) and Child Sexual Abuse Material (CSAM).",
  },
  {
    path: "/child-safety-standards",
    title: "Child Safety Standards · Zintle",
    description:
      "Zintle, operated by Sofnics Tech Labs Pvt. Ltd., has zero tolerance for Child Sexual Abuse and Exploitation (CSAE) and Child Sexual Abuse Material (CSAM).",
  },
];

const META_BY_PATH = new Map(
  MARKETING_ROUTE_META.map((entry) => [entry.path, entry]),
);

const APP_PATH_PREFIXES = [
  "/coins",
  "/campaign",
  "/subscriptions",
  "/welcome-back-offer",
  "/fb-redirect",
  "/payment-status",
];

export function isAppShellPath(pathname: string): boolean {
  return APP_PATH_PREFIXES.some(
    (prefix) => pathname === prefix || pathname.startsWith(`${prefix}/`),
  );
}

export function getRouteMeta(pathname: string): RouteMeta {
  return (
    META_BY_PATH.get(pathname) ?? {
      path: pathname,
      title: DEFAULT_PAGE_TITLE,
      description: DEFAULT_PAGE_DESCRIPTION,
    }
  );
}

export const ORGANIZATION_JSON_LD = {
  "@context": "https://schema.org",
  "@type": "Organization",
  name: "Zintle",
  legalName: "Sofnics Tech Labs Pvt. Ltd.",
  url: SITE_ORIGIN,
  logo: SITE_ICON,
  sameAs: [
    "https://x.com/zintleapp",
    "https://www.instagram.com/zintleapp/",
    "https://facebook.com/Zintle.ai",
  ],
};

export const CREATOR_WAITLIST_MAILTO =
  "mailto:partnerships@zintle.ai?subject=Creator%20waitlist&body=" +
  encodeURIComponent(
    [
      "Name:",
      "Handle and platform:",
      "Follower count:",
      "Niche:",
      "Language:",
      "Email or WhatsApp:",
    ].join("\n"),
  );

import fs from "node:fs";
import path from "path";
import { fileURLToPath } from "node:url";
import { defineConfig, loadEnv, type Plugin } from "vite";
import react from "@vitejs/plugin-react";
import tailwindcss from "@tailwindcss/vite";
import {
  MARKETING_ROUTE_META,
  ORGANIZATION_JSON_LD,
  SITE_OG_IMAGE,
  SITE_ORIGIN,
  type RouteMeta,
} from "./utils/routeMeta";
import { childSafetyPrerenderHtml } from "./pages/childSafetyContent";

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const ZNW_BOOT_FILE = path.join(__dirname, "znw-boot.js");
const ZNW_BOOT_PLACEHOLDER = "/*__ZNW_BOOT_JS__*/";

function inlineWebviewBoot(apiHost: string): Plugin {
  const readBoot = () => {
    const source = fs.readFileSync(ZNW_BOOT_FILE, "utf8");
    if (source.includes("</script")) {
      throw new Error("znw-boot.js must not contain </script");
    }
    const hostLine = /var HOST = "[^"]*";/;
    if (!hostLine.test(source)) {
      throw new Error('znw-boot.js missing `var HOST = "..."` to inject');
    }
    // Identity replace is success: znw-boot already has this host.
    return source.replace(hostLine, `var HOST = ${JSON.stringify(apiHost)};`);
  };

  return {
    name: "inline-webview-boot",
    transformIndexHtml: {
      order: "pre",
      handler(html) {
        if (!html.includes(ZNW_BOOT_PLACEHOLDER)) {
          throw new Error(`index.html missing ${ZNW_BOOT_PLACEHOLDER}`);
        }
        return html.replace(ZNW_BOOT_PLACEHOLDER, () => readBoot());
      },
    },
    configureServer(server) {
      server.watcher.add(ZNW_BOOT_FILE);
    },
    handleHotUpdate({ file, server }) {
      if (file.endsWith("znw-boot.js")) {
        server.ws.send({ type: "full-reload", path: "*" });
        return [];
      }
    },
  };
}

function escapeHtml(value: string): string {
  return value
    .replaceAll("&", "&amp;")
    .replaceAll("<", "&lt;")
    .replaceAll(">", "&gt;")
    .replaceAll('"', "&quot;");
}

function marketingHeadTags(meta: RouteMeta): string {
  const url = `${SITE_ORIGIN}${meta.path === "/" ? "/" : meta.path}`;
  const title = escapeHtml(meta.title);
  const description = escapeHtml(meta.description);
  const jsonLd =
    meta.path === "/"
      ? `<script id="znw-org-jsonld" type="application/ld+json">${JSON.stringify(ORGANIZATION_JSON_LD).replaceAll("<", "\\u003c")}</script>`
      : "";
  return [
    `<title>${title}</title>`,
    `<meta name="description" content="${description}" />`,
    `<link rel="canonical" href="${url}" />`,
    `<meta property="og:type" content="website" />`,
    `<meta property="og:site_name" content="Zintle" />`,
    `<meta property="og:title" content="${title}" />`,
    `<meta property="og:description" content="${description}" />`,
    `<meta property="og:url" content="${url}" />`,
    `<meta property="og:image" content="${SITE_OG_IMAGE}" />`,
    `<meta property="og:image:width" content="1200" />`,
    `<meta property="og:image:height" content="630" />`,
    `<meta property="og:image:alt" content="Zintle" />`,
    `<meta name="twitter:card" content="summary_large_image" />`,
    `<meta name="twitter:title" content="${title}" />`,
    `<meta name="twitter:description" content="${description}" />`,
    `<meta name="twitter:image" content="${SITE_OG_IMAGE}" />`,
    jsonLd,
  ]
    .filter(Boolean)
    .join("\n    ");
}

function injectMarketingMeta(
  html: string,
  meta: RouteMeta,
  options: { preloadHero: boolean } = { preloadHero: true },
): string {
  const tags = marketingHeadTags(meta);
  html = html.replace(/<title>[^<]*<\/title>\s*/i, "");
  html = html.replace(/\s*<meta\s+name="description"[^>]*>\s*/i, "");
  const viewport = html.match(/<meta\s+name="viewport"[^>]*>/i);
  if (!viewport) {
    throw new Error("prerender-marketing-html: viewport meta missing");
  }
  const preload =
    options.preloadHero && meta.path === "/"
      ? `\n    <link rel="preload" as="image" href="/hero-app.webp" type="image/webp" fetchpriority="high" />`
      : "";
  return html.replace(viewport[0], `${viewport[0]}\n    ${tags}${preload}`);
}

const APP_SHELL_FILE = "app-shell.html";

/**
 * vercel.json serves this file for every route without its own HTML: /coins,
 * /subscriptions, /campaign, /fb-redirect and so on. It has the homepage's meta
 * tags but not its hero image preload, and the icon is inline. The Zintle app
 * keeps no cache, so each linked file costs a request on every open.
 * The homepage keeps icon files because search engines cannot use inline ones.
 */
function appShellHtml(html: string, homeMeta: RouteMeta): string {
  const icon = fs.readFileSync(path.join(__dirname, "public/favicon-32.png"));
  const inlineIcon = `<link rel="icon" type="image/png" sizes="32x32" href="data:image/png;base64,${icon.toString("base64")}" />`;
  const iconLinks = /<link\s+rel="(?:apple-touch-)?icon"[^>]*>\s*/gi;
  if (!iconLinks.test(html)) {
    throw new Error("prerender-marketing-html: icon links missing");
  }
  const withoutIcons = html.replace(iconLinks, "");
  return injectMarketingMeta(withoutIcons, homeMeta, {
    preloadHero: false,
  }).replace("</title>", () => `</title>\n    ${inlineIcon}`);
}

function prerenderMarketingHtml(): Plugin {
  return {
    name: "prerender-marketing-html",
    apply: "build",
    closeBundle() {
      const dist = path.resolve(__dirname, "dist");
      const source = path.join(dist, "index.html");
      if (!fs.existsSync(source)) {
        throw new Error("prerender-marketing-html: dist/index.html missing");
      }
      const html = fs.readFileSync(source, "utf8");
      for (const meta of MARKETING_ROUTE_META) {
        let rendered = injectMarketingMeta(html, meta);
        if (
          meta.path === "/child-safety" ||
          meta.path === "/child-safety-standards"
        ) {
          rendered = rendered.replace(
            '<div id="root"></div>',
            `<div id="root">${childSafetyPrerenderHtml()}</div>`,
          );
        }
        if (meta.path === "/") {
          fs.writeFileSync(
            path.join(dist, APP_SHELL_FILE),
            appShellHtml(html, meta),
          );
          fs.writeFileSync(source, rendered);
          continue;
        }
        const dir = path.join(dist, meta.path.slice(1));
        fs.mkdirSync(dir, { recursive: true });
        fs.writeFileSync(path.join(dir, "index.html"), rendered);
      }
    },
  };
}

/** Google Analytics runs on every page. Load it as one file instead of three. */
const FIREBASE_ANALYTICS_MODULES =
  /node_modules\/(?:@firebase\/(?:app|analytics|installations|component|logger|util)|firebase\/(?:app|analytics)|idb)\//;

export default defineConfig(({ mode }) => {
  const env = loadEnv(mode, process.cwd(), "");
  const apiHost =
    mode === "production"
      ? "https://prod.biffle.ai"
      : env.VITE_API_HOST?.trim() || "https://prod.biffle.ai";
  const zintleStatsProxy = {
    "/zintle-stats": {
      target: apiHost,
      changeOrigin: true,
      rewrite: (requestPath: string) =>
        requestPath.replace(/^\/zintle-stats$/, "/api/v1/zintle/stats/"),
    },
  };
  return {
    plugins: [
      inlineWebviewBoot(apiHost),
      tailwindcss(),
      react(),
      prerenderMarketingHtml(),
    ],
    server: {
      port: 3000,
      host: true,
      strictPort: true,
      allowedHosts: true,
      proxy: zintleStatsProxy,
    },
    preview: {
      port: 3000,
      host: "localhost",
      strictPort: true,
      proxy: zintleStatsProxy,
    },
    build: {
      rollupOptions: {
        output: {
          manualChunks(id) {
            if (FIREBASE_ANALYTICS_MODULES.test(id.replaceAll("\\", "/"))) {
              return "firebase-analytics";
            }
          },
        },
      },
    },
    resolve: {
      alias: {
        "@": path.resolve(__dirname, "."),
      },
    },
  };
});

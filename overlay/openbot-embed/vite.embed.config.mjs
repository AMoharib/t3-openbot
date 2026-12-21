import { createRequire } from "node:module";
import * as NodeFs from "node:fs";
import * as NodePath from "node:path";
import { fileURLToPath } from "node:url";

const dir = NodePath.dirname(fileURLToPath(import.meta.url));
const repoRoot = NodePath.join(dir, "..");
const openbotRoot = NodePath.join(repoRoot, ".openbot-src");
const extRoot = NodePath.join(openbotRoot, "apps/browser-extension");
const extSrc = NodePath.join(extRoot, "src");
const vendorOut = NodePath.join(repoRoot, "apps/web/src/openbot/vendor");
const require = createRequire(NodePath.join(openbotRoot, "package.json"));

const { default: solidPlugin } = require("@solidjs/vite-plugin");
const { default: tailwindcss } = require("@tailwindcss/vite");
const { defineConfig } = require("vite");
const { lazyLanguageCatalogs } = require(
  NodePath.join(openbotRoot, "packages/i18n/src/vite-plugin.ts"),
);

const PROXY_API = "http://127.0.0.1:28425";

function patchAccountApiUrl() {
  return {
    name: "openbot-patch-account-api-url",
    transform(code, id) {
      if (!id.endsWith("/browser-extension/src/account.ts")) return null;
      return code.replace(
        "export const ACCOUNT_API_URL = import.meta.env.VITE_OPENBOT_API_URL;",
        "export const ACCOUNT_API_URL = ((globalThis).__T3_OPENBOT_API_URL__ ?? import.meta.env.VITE_OPENBOT_API_URL);",
      );
    },
  };
}

function shadowDomCssAssets() {
  let emittedCss = "";
  return {
    name: "openbot-shadow-dom-css",
    generateBundle(_outputOptions, bundle) {
      for (const [fileName, asset] of Object.entries(bundle)) {
        if (
          asset.type === "asset" &&
          fileName.endsWith(".css") &&
          typeof asset.source === "string"
        ) {
          emittedCss = asset.source;
          delete bundle[fileName];
        }
      }
    },
    closeBundle() {
      if (!emittedCss) return;
      const hostRules = [];
      let shadowCss = emittedCss.replace(/@font-face\s*\{[^}]*\}/g, (block) => {
        hostRules.push(block);
        return "";
      });
      shadowCss = shadowCss.replace(/@property\s+[^{]+\{[^}]*\}/g, (block) => {
        hostRules.push(block);
        return "";
      });
      shadowCss = shadowCss
        .replace(
          /:root\[data-openbot-color-scheme="light"\]/g,
          ':host([data-openbot-color-scheme="light"])',
        )
        .replace(/:root/g, ":host")
        .replace(/html,\s*body,\s*#root/g, ":host, .openbot-shadow-root");
      NodeFs.mkdirSync(vendorOut, { recursive: true });
      NodeFs.writeFileSync(
        NodePath.join(vendorOut, "openbot-embed-host.css"),
        `${hostRules.join("\n")}\n`,
      );
      NodeFs.writeFileSync(NodePath.join(vendorOut, "openbot-embed.css"), shadowCss);
    },
  };
}

export default defineConfig({
  root: extRoot,
  cacheDir: NodePath.join(openbotRoot, "node_modules/.vite-t3-openbot-embed"),
  resolve: {
    alias: {
      "@openbot-ext": extSrc,
    },
    dedupe: ["solid-js", "@solidjs/web", "@solidjs/signals"],
  },
  define: {
    "import.meta.env.VITE_OPENBOT_API_URL": JSON.stringify(PROXY_API),
    "import.meta.env.VITE_OPENBOT_WEB_URL": JSON.stringify("https://openbot.run"),
    "import.meta.env.VITE_OPENBOT_ANALYTICS_URL": JSON.stringify(""),
    "import.meta.env.VITE_OPENBOT_X_RULES_URL": JSON.stringify(`${PROXY_API}/v1/remote/x-rules`),
    __OPENBOT_X_NOTES__: JSON.stringify(false),
  },
  build: {
    // Match apps/web vite OXC baseline (Electron shell).
    target: "chrome111",
    outDir: vendorOut,
    emptyOutDir: false,
    minify: true,
    cssCodeSplit: false,
    lib: {
      entry: NodePath.join(extSrc, "t3-openbot-embed/entry.tsx"),
      formats: ["es"],
      fileName: () => "openbot-embed.mjs",
    },
    rollupOptions: {
      output: {
        assetFileNames: "openbot-embed[extname]",
        inlineDynamicImports: true,
      },
    },
  },
  plugins: [
    lazyLanguageCatalogs(),
    tailwindcss(),
    solidPlugin(),
    patchAccountApiUrl(),
    shadowDomCssAssets(),
  ],
});

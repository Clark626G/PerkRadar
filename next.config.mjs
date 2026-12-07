import { builtinModules } from "node:module";

/**
 * Why the edge externals below exist:
 * src/middleware.ts means Next also compiles src/instrumentation.ts for the
 * edge runtime, and webpack follows its dynamic import of ./lib/scheduler
 * into db.ts / refresh.ts / sources.ts, which import Node-only modules
 * (node:fs, node:path, node:sqlite, node:crypto, bare fs, ...).
 * Next's own edge externals only cover the middleware/apiEdge layers plus a
 * five-module polyfill allowlist (buffer, events, assert, util,
 * async_hooks), so the edge compiler fails on the rest with
 * "UnhandledSchemeError: Reading from node:... is not handled" /
 * "Can't resolve 'fs'". The server compiler is unaffected (it externalizes
 * builtins via externalsPresets.node), which is why serverExternalPackages
 * alone cannot fix this.
 * Mapping every Node builtin to a `commonjs node:` external for the edge
 * compiler mirrors Next's own getEdgePolyfilledModules() pattern. The
 * stubs are never loaded at runtime: register() returns before the dynamic
 * import whenever NEXT_RUNTIME is not "nodejs".
 */
const edgeNodeExternals = {};
for (const mod of builtinModules) {
  // builtinModules lists bare names (and, for some modules, the node:-prefixed
  // form too) but never the node:-prefixed form of subpaths such as
  // timers/promises, so register both forms explicitly for every entry.
  const name = mod.replace(/^node:/, "");
  const value = `commonjs node:${name}`;
  edgeNodeExternals[name] = value;
  edgeNodeExternals[`node:${name}`] = value;
}

/** @type {import('next').NextConfig} */
const nextConfig = {
  distDir: process.env.NEXT_DIST_DIR || ".next",
  serverExternalPackages: ["node:sqlite"],
  webpack: (config, { nextRuntime }) => {
    if (nextRuntime === "edge") {
      config.externals = [...(config.externals ?? []), edgeNodeExternals];
    }
    return config;
  },
};

export default nextConfig;

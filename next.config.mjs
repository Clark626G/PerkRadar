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
 * "Can't resolve 'fs'". The server compiler externalizes builtins via
 * externalsPresets.node, but it still chokes on node:sqlite (the 2900515
 * deploy failed on it alone), so the map is applied to both server
 * compilers (isServer covers edge and nodejs) instead of edge only.
 * Mapping every Node builtin to a `commonjs node:` external for the server
 * compilers mirrors Next's own getEdgePolyfilledModules() pattern. The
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
// node:sqlite is missing from module.builtinModules on some Node 22
// releases (and on those it never gets registered by the loop above),
// which is why the 2900515 deploy still failed on node:sqlite alone.
// Register it explicitly, both forms.
edgeNodeExternals["sqlite"] = "commonjs node:sqlite";
edgeNodeExternals["node:sqlite"] = "commonjs node:sqlite";

/** @type {import('next').NextConfig} */
const nextConfig = {
  distDir: process.env.NEXT_DIST_DIR || ".next",
  serverExternalPackages: ["node:sqlite"],
  webpack: (config, { isServer }) => {
    if (isServer) {
      config.externals = [...(config.externals ?? []), edgeNodeExternals];
    }
    return config;
  },
};

export default nextConfig;

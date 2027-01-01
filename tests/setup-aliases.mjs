import { registerHooks } from "node:module";
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath, pathToFileURL } from "node:url";

const rootDir = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const srcDir = path.join(rootDir, "src");

function resolveWithExtensions(basePath) {
  const candidates = [
    basePath,
    `${basePath}.ts`,
    `${basePath}.tsx`,
    `${basePath}.mjs`,
    `${basePath}.js`,
    path.join(basePath, "index.ts"),
    path.join(basePath, "index.tsx"),
  ];
  for (const candidate of candidates) {
    if (fs.existsSync(candidate) && fs.statSync(candidate).isFile()) {
      return pathToFileURL(candidate).href;
    }
  }
  return null;
}

registerHooks({
  resolve(specifier, context, nextResolve) {
    if (specifier === "next/server") {
      return nextResolve("next/server.js", context);
    }

    if (specifier === "next/cache") {
      return {
        shortCircuit: true,
        url: "data:text/javascript,export function unstable_noStore(){} export function revalidatePath(){}",
      };
    }

    if (specifier === "next/headers") {
      return {
        shortCircuit: true,
        url: "data:text/javascript,export async function cookies(){ return { getAll: () => [], get: () => undefined, set(){}, delete(){} }; }",
      };
    }

    if (specifier.startsWith("@/")) {
      const target = path.join(srcDir, specifier.slice(2));
      const resolved = resolveWithExtensions(target);
      if (resolved) {
        return { shortCircuit: true, url: resolved };
      }
    }

    if (
      (specifier.startsWith("./") || specifier.startsWith("../")) &&
      context.parentURL?.startsWith("file://")
    ) {
      const parentDir = path.dirname(fileURLToPath(context.parentURL));
      const target = path.resolve(parentDir, specifier);
      const resolved = resolveWithExtensions(target);
      if (resolved) {
        return { shortCircuit: true, url: resolved };
      }
    }

    return nextResolve(specifier, context);
  },
});

import { type ClassValue, clsx } from "clsx";
import { twMerge } from "tailwind-merge";

export function cn(...inputs: ClassValue[]) {
  return twMerge(clsx(inputs));
}

// Fallback query-key generator used by use-api.ts when a hook passes no
// queryKey. Every hook in this sandbox passes an explicit queryKey, so this
// only has to be deterministic — the production version hashes with node
// crypto; this sandbox version uses a plain string hash (no node builtins in
// the client bundle).
export function getFunctionSignature(fn: unknown): string {
  const originalFn =
    (fn as { __originalFunc?: unknown }).__originalFunc ?? fn;
  const boundArgs = (fn as { __boundArgs?: unknown[] }).__boundArgs ?? [];

  const code = String(originalFn);
  const identifier = JSON.stringify({
    name: (originalFn as { name?: string }).name || "anonymous",
    args: boundArgs,
  });

  const input = code + identifier;
  let hash = 5381;
  for (let i = 0; i < input.length; i++) {
    hash = ((hash << 5) + hash + input.charCodeAt(i)) | 0;
  }
  return `fn_${(hash >>> 0).toString(16)}`;
}

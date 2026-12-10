// Compressed share links: JSON -> deflate (fflate) -> URL-safe Base64.
// Import this module with a dynamic import() on click so fflate stays out of first-load JS.
import { deflateSync, inflateSync, strFromU8, strToU8 } from "fflate";

function toBase64Url(bytes: Uint8Array): string {
  let bin = "";
  for (let i = 0; i < bytes.length; i++) bin += String.fromCharCode(bytes[i]);
  return btoa(bin).replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/, "");
}

function fromBase64Url(token: string): Uint8Array {
  const padded = token.replace(/-/g, "+").replace(/_/g, "/") + "===".slice((token.length + 3) % 4);
  const bin = atob(padded);
  const out = new Uint8Array(bin.length);
  for (let i = 0; i < bin.length; i++) out[i] = bin.charCodeAt(i);
  return out;
}

export function encodeCompressed(data: unknown): string {
  return toBase64Url(deflateSync(strToU8(JSON.stringify(data)), { level: 9 }));
}

/** Returns null for anything that is not a valid compressed payload. */
export function decodeCompressed<T>(token: string): T | null {
  try {
    const raw = token.trim().replace(/^#?[a-z]+=/, "");
    if (!raw) return null;
    return JSON.parse(strFromU8(inflateSync(fromBase64Url(raw)))) as T;
  } catch {
    return null;
  }
}

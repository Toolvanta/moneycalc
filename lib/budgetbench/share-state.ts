// Compressed share links for the budget planner: JSON -> deflate (fflate) -> URL-safe Base64.
// Loaded with import() only when the user clicks "Copy share link" or opens a #s= link.

import { deflateSync, inflateSync, strFromU8, strToU8 } from "fflate";

function toB64Url(bytes: Uint8Array): string {
  let bin = "";
  for (let i = 0; i < bytes.length; i++) bin += String.fromCharCode(bytes[i]);
  return btoa(bin).replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/, "");
}

function fromB64Url(token: string): Uint8Array {
  const padded = token.replace(/-/g, "+").replace(/_/g, "/") + "===".slice((token.length + 3) % 4);
  const bin = atob(padded);
  const out = new Uint8Array(bin.length);
  for (let i = 0; i < bin.length; i++) out[i] = bin.charCodeAt(i);
  return out;
}

export function encodeState(data: unknown): string {
  return toB64Url(deflateSync(strToU8(JSON.stringify(data)), { level: 9 }));
}

/** Accepts the token, "s=token" or "#s=token". Returns null for anything unreadable. */
export function decodeState<T>(input: string): T | null {
  try {
    const raw = input.trim().replace(/^#/, "").replace(/^s=/, "");
    if (!raw) return null;
    return JSON.parse(strFromU8(inflateSync(fromB64Url(raw)))) as T;
  } catch {
    return null;
  }
}

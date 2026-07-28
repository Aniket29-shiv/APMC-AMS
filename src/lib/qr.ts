import QRCode from "qrcode";
import { randomBytes } from "crypto";

export function newShortId(): string {
  // 8 chars, URL-safe
  return randomBytes(6).toString("base64url").slice(0, 8);
}

export function assetShortUrl(shortId: string): string {
  const base = process.env.NEXT_PUBLIC_APP_URL ?? "http://localhost:3000";
  return `${base}/a/${shortId}`;
}

export async function qrDataUrl(payload: string, size = 256): Promise<string> {
  return QRCode.toDataURL(payload, { width: size, margin: 1, errorCorrectionLevel: "M" });
}

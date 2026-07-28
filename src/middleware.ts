import createMiddleware from "next-intl/middleware";
import { routing } from "./i18n/routing";

export default createMiddleware(routing);

export const config = {
  // Skip API routes, NextAuth, static files, and the public QR landing (/a/<shortId>)
  matcher: ["/((?!api|a/|_next|_vercel|favicon.ico|uploads|.*\\..*).*)"],
};

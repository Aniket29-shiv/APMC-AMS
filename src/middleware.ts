import createMiddleware from "next-intl/middleware";
import { routing } from "./i18n/routing";

export default createMiddleware(routing);

export const config = {
  // Skip API routes, NextAuth, static files, and public QR pages (/a/<shortId>, /gp/<no>)
  matcher: ["/((?!api|a/|gp/|_next|_vercel|favicon.ico|uploads|.*\\..*).*)"],
};

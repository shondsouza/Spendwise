import { type NextRequest } from "next/server";
import { updateSession } from "@/lib/supabase/middleware";

export async function middleware(request: NextRequest) {
  return await updateSession(request);
}

export const config = {
  // Skip static and PWA assets (manifest, service worker, workbox chunks,
  // offline page, icons, images): they need no session refresh, and running
  // Supabase auth on every icon/SW fetch slows installs and update checks.
  matcher: [
    "/((?!_next/static|\\.well-known/|_next/image|favicon.ico|manifest.json|service-worker.js|workbox-.*\\.js|fallback-.*\\.js|offline.html|brand/|icons/|images/|.*\\.(?:svg|png|jpg|jpeg|webp|ico)$).*)",
  ],
};

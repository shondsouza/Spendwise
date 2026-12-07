import { LandingPage } from "@/components/landing/landing-page";

// Static: served straight from the CDN with no server work or cold start.
// Signed-in visitors are sent on to /dashboard by the middleware.
export default function RootPage() {
  return <LandingPage />;
}

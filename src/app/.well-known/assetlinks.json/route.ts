import { NextResponse } from "next/server";

// Digital Asset Links for the Android app (a Trusted Web Activity, see
// android/). Android checks this file to confirm the app and this site belong
// together; without a matching fingerprint the app opens with a browser URL
// bar instead of full screen.
//
// ANDROID_SHA256_CERT_FINGERPRINTS: comma-separated SHA-256 fingerprints, e.g.
// the upload key's and the Play App Signing key's (Play Console → Setup →
// App signing). ANDROID_PACKAGE_NAME defaults to the package in android/.
const DEFAULT_PACKAGE_NAME = "com.shondsouza.spendwise";

export const dynamic = "force-dynamic";

export function GET() {
  const packageName = process.env.ANDROID_PACKAGE_NAME?.trim() || DEFAULT_PACKAGE_NAME;
  const fingerprints = (process.env.ANDROID_SHA256_CERT_FINGERPRINTS ?? "")
    .split(",")
    .map((value) => value.trim().toUpperCase())
    .filter(Boolean);

  const statements = fingerprints.length
    ? [
        {
          relation: ["delegate_permission/common.handle_all_urls"],
          target: {
            namespace: "android_app",
            package_name: packageName,
            sha256_cert_fingerprints: fingerprints,
          },
        },
      ]
    : [];

  return NextResponse.json(statements, {
    headers: { "Cache-Control": "public, max-age=3600" },
  });
}

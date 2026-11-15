import { NextResponse } from "next/server";
import { createClient } from "@/lib/supabase/server";
import { needsOnboarding } from "@/lib/auth/onboarding";

export async function GET(request: Request) {
  const requestUrl = new URL(request.url);
  const code = requestUrl.searchParams.get("code");

  if (code) {
    const supabase = await createClient();
    const { error } = await supabase.auth.exchangeCodeForSession(code);

    if (!error) {
      const {
        data: { user },
      } = await supabase.auth.getUser();
      const next = user && needsOnboarding(user) ? "/auth/welcome" : "/dashboard";
      return NextResponse.redirect(new URL(next, requestUrl.origin));
    }

    return NextResponse.redirect(
      new URL(
        `/auth/login?error=${encodeURIComponent(error.message)}`,
        requestUrl.origin
      )
    );
  }

  // Provider errors (e.g. the user cancelled on Google's consent screen)
  const providerError =
    requestUrl.searchParams.get("error_description") || requestUrl.searchParams.get("error");

  return NextResponse.redirect(
    new URL(
      `/auth/login?error=${encodeURIComponent(providerError || "auth_callback_failed")}`,
      requestUrl.origin
    )
  );
}

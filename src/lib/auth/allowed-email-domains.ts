/**
 * Email providers that can be used to create a new account.
 * Keep in sync with public.hook_before_user_created in
 * supabase/migrations/20261114000000_restrict_signup_email_domains.sql,
 * which enforces the same list on the server.
 */
export const ALLOWED_EMAIL_PROVIDERS = [
  { name: "Google", domains: ["gmail.com", "googlemail.com"] },
  {
    name: "Outlook",
    domains: [
      "outlook.com",
      "outlook.in",
      "hotmail.com",
      "hotmail.co.uk",
      "hotmail.co.in",
      "live.com",
      "live.in",
      "msn.com",
    ],
  },
  { name: "Apple", domains: ["icloud.com", "me.com", "mac.com"] },
] as const;

const ALLOWED_DOMAINS: ReadonlySet<string> = new Set(
  ALLOWED_EMAIL_PROVIDERS.flatMap((provider) => provider.domains)
);

export function isAllowedSignupEmail(email: string): boolean {
  const domain = email.trim().toLowerCase().split("@").pop();
  return !!domain && ALLOWED_DOMAINS.has(domain);
}

export const ALLOWED_PROVIDERS_LABEL = "Gmail, Outlook or iCloud";

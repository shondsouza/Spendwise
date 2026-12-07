import type { Metadata } from "next";
import Link from "next/link";

// Public privacy policy. Google Play requires a reachable privacy policy URL
// and an account-deletion URL for apps with sign-in; both point here
// (https://<domain>/privacy and https://<domain>/privacy#delete-account).
export const metadata: Metadata = {
  title: "Privacy Policy",
  description: "How SpendWise handles your data.",
};

const LAST_UPDATED = "7 December 2026";
const SUPPORT_EMAIL = process.env.NEXT_PUBLIC_SUPPORT_EMAIL;

export default function PrivacyPage() {
  return (
    <main className="min-h-screen bg-[var(--bg-primary)] px-5 py-12 text-[var(--text-primary)]">
      <article className="mx-auto max-w-2xl space-y-8 text-[15px] leading-relaxed">
        <header className="space-y-2">
          <Link href="/" className="text-sm text-[var(--text-secondary)] hover:underline">
            ← SpendWise
          </Link>
          <h1 className="text-3xl font-semibold tracking-tight">Privacy Policy</h1>
          <p className="text-sm text-[var(--text-secondary)]">Last updated {LAST_UPDATED}</p>
        </header>

        <section className="space-y-3">
          <p>
            SpendWise is a personal expense tracker, available on the web and as an Android app.
            This policy explains what data SpendWise stores, why, and how you can delete it.
          </p>
        </section>

        <section className="space-y-3">
          <h2 className="text-xl font-semibold">What we collect</h2>
          <ul className="list-disc space-y-2 pl-5">
            <li>
              <strong>Account details:</strong> your email address and, if you sign in with Google,
              your name and profile picture from your Google account.
            </li>
            <li>
              <strong>Financial records you enter:</strong> expenses, income, budgets, money lent or
              borrowed, and related notes, categories and dates.
            </li>
            <li>
              <strong>Preferences:</strong> settings such as currency and theme.
            </li>
            <li>
              <strong>Usage analytics:</strong> anonymous, cookie-free page-view statistics through
              Vercel Web Analytics. These are not linked to your account.
            </li>
          </ul>
          <p>
            SpendWise does not connect to your bank, does not read SMS or other apps, and does not
            collect your location, contacts or device identifiers.
          </p>
        </section>

        <section className="space-y-3">
          <h2 className="text-xl font-semibold">How we use it</h2>
          <p>
            Your data is used only to provide the app to you: to show your records, totals, budgets
            and charts. We do not sell your data, use it for advertising, or share it with anyone
            except the service providers below.
          </p>
        </section>

        <section className="space-y-3">
          <h2 className="text-xl font-semibold">Service providers</h2>
          <ul className="list-disc space-y-2 pl-5">
            <li>
              <strong>Supabase</strong> stores your account and records in an encrypted database.
              Access is restricted so each user can read only their own data.
            </li>
            <li>
              <strong>Vercel</strong> hosts the app and provides anonymous analytics.
            </li>
            <li>
              <strong>Google Gemini</strong> powers the optional SpendWise AI assistant. When you
              ask it a question, your question and a summary of your recent records are sent to
              Google to generate the answer. If you never use the assistant, nothing is sent.
            </li>
            <li>
              <strong>Google Sign-In</strong>, if you choose it to log in.
            </li>
          </ul>
          <p>All data is sent over encrypted (HTTPS) connections.</p>
        </section>

        <section id="delete-account" className="scroll-mt-8 space-y-3">
          <h2 className="text-xl font-semibold">Deleting your account and data</h2>
          <p>
            You can delete your account at any time from <strong>Settings → Delete account</strong>{" "}
            in the app or on the website. This permanently deletes your account and every record
            stored with it. Deletion is immediate and cannot be undone; backups are overwritten
            within 90 days.
          </p>
          {SUPPORT_EMAIL ? (
            <p>
              If you can no longer sign in, email{" "}
              <a className="underline" href={`mailto:${SUPPORT_EMAIL}`}>
                {SUPPORT_EMAIL}
              </a>{" "}
              from the address on your account and we will delete it for you.
            </p>
          ) : null}
        </section>

        <section className="space-y-3">
          <h2 className="text-xl font-semibold">Children</h2>
          <p>
            SpendWise is not directed at children under 13 and does not knowingly collect their
            data.
          </p>
        </section>

        <section className="space-y-3">
          <h2 className="text-xl font-semibold">Changes and contact</h2>
          <p>
            If this policy changes, the new version will be posted on this page with a new date.
            {SUPPORT_EMAIL ? (
              <>
                {" "}
                Questions:{" "}
                <a className="underline" href={`mailto:${SUPPORT_EMAIL}`}>
                  {SUPPORT_EMAIL}
                </a>
                .
              </>
            ) : null}
          </p>
        </section>
      </article>
    </main>
  );
}

# SpendWise - Daily Expense Tracker

A production-grade daily expense tracking web application built with modern web technologies.

SpendWise is a fast and intuitive expense tracking application that helps you manage your finances. Track your spending, monitor income, set budgets, and gain insights into your financial habits with stunning visualizations.

## Local development

Install dependencies with `npm ci`. Copy `.env.example` to `.env.local` and set the Supabase values for your development project. Start Next.js with `npm run dev`.

## Verification

- Run `npm run check` to lint the source, check TypeScript, and run the Vitest suite. The ledger action tests simulate Supabase calls and do not write to a database.
- Run `npm run test:watch` while changing calculations or validation rules.
- Run `npm run build` to check the production build and PWA generation. Next.js downloads Inter and Outfit from Google Fonts during the build.

## Shared financial logic

Expense and income server actions delegate to `src/lib/supabase/ledger.ts`. The module stores table configuration only. Each operation resolves its own user and client through `getActionContext` in `src/lib/supabase/server.ts`.

Keep shared calendar dates and database amount limits in `src/lib/validations/fields.ts`. Add domain-specific rules to the corresponding schema and regression tests beside it. For loan updates, omitting disbursements preserves the existing list. Sending an empty JSON array clears it.

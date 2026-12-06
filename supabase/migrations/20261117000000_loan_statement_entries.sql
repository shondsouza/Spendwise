-- Bank statement lines for a loan account (one row per statement transaction).
-- Imported from the lender's statement; used for the "Bank statement" section
-- on the Loans page. Replaced wholesale on each import.

create table if not exists public.loan_statement_entries (
  id          uuid primary key default gen_random_uuid(),
  loan_id     uuid not null references public.user_loans(id) on delete cascade,
  user_id     uuid not null references auth.users(id) on delete cascade default auth.uid(),
  seq         integer not null,               -- order within the statement
  txn_date    date not null,
  particulars text not null,
  debit       numeric(14, 2) not null default 0,
  credit      numeric(14, 2) not null default 0,
  balance     numeric(14, 2) not null,        -- running balance (Dr positive)
  category    text not null check (category in (
                'disbursement', 'interest', 'interest_reversal',
                'subsidy', 'collection', 'collection_reversal', 'repayment', 'other')),
  created_at  timestamptz not null default now(),
  unique (loan_id, seq)
);

create index if not exists loan_statement_entries_loan_idx
  on public.loan_statement_entries (loan_id, seq);

alter table public.loan_statement_entries enable row level security;

drop policy if exists "Users manage own statement entries" on public.loan_statement_entries;
create policy "Users manage own statement entries"
  on public.loan_statement_entries
  for all
  using (auth.uid() = user_id)
  with check (
    auth.uid() = user_id
    and exists (select 1 from public.user_loans l where l.id = loan_id and l.user_id = auth.uid())
  );

-- Supabase Auth "Before User Created" hook: only Gmail, Outlook/Hotmail/Live and
-- iCloud addresses may create an account. Existing users are unaffected (the hook
-- only runs on sign-up). Google OAuth sign-ups are allowed; anonymous (guest)
-- sign-ups are rejected.
-- Keep the domain list in sync with src/lib/auth/allowed-email-domains.ts.
--
-- After applying, enable it in the dashboard:
--   Authentication -> Hooks -> Before User Created -> Postgres -> public.hook_before_user_created

create or replace function public.hook_before_user_created(event jsonb)
returns jsonb
language plpgsql
stable
as $$
declare
  user_email text := lower(coalesce(event->'user'->>'email', ''));
  provider text := coalesce(event->'user'->'app_metadata'->>'provider', '');
  is_anon boolean := coalesce((event->'user'->>'is_anonymous')::boolean, false);
  domain text;
begin
  if is_anon or provider = 'anonymous' then
    return jsonb_build_object(
      'error', jsonb_build_object(
        'http_code', 403,
        'message', 'Guest sessions are no longer available. Please create an account.'
      )
    );
  end if;

  if provider = 'google' or user_email = '' then
    return '{}'::jsonb;
  end if;

  domain := split_part(user_email, '@', 2);

  if domain = any (array[
    'gmail.com', 'googlemail.com',
    'outlook.com', 'outlook.in', 'hotmail.com', 'hotmail.co.uk', 'hotmail.co.in',
    'live.com', 'live.in', 'msn.com',
    'icloud.com', 'me.com', 'mac.com'
  ]) then
    return '{}'::jsonb;
  end if;

  return jsonb_build_object(
    'error', jsonb_build_object(
      'http_code', 403,
      'message', 'New accounts need a Gmail, Outlook or iCloud email address.'
    )
  );
end;
$$;

grant execute on function public.hook_before_user_created(jsonb) to supabase_auth_admin;
revoke execute on function public.hook_before_user_created(jsonb) from authenticated, anon, public;

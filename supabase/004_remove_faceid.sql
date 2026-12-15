-- Angela's Closet: remove Face ID. Run after 003_faceid.sql.
-- Sign-in is username and password again; sessions last 30 days.

drop function if exists public.app_reset_faceid(text, text);
drop function if exists public.svc_session(text);
drop function if exists public.svc_new_challenge(text, text, text);
drop function if exists public.svc_take_challenge(text, text);
drop function if exists public.svc_user_passkeys(text);
drop function if exists public.svc_get_passkey(text);
drop function if exists public.svc_add_passkey(text, text, text, bigint, text, text);
drop function if exists public.svc_passkey_login(text, bigint);

create or replace function public._auth(p_token text) returns public.accounts
language plpgsql security definer set search_path = public, extensions as $$
declare a public.accounts;
begin
  select acc.* into a from public.sessions s join public.accounts acc on acc.username = s.username
   where s.token = p_token and s.expires_at > now();
  if not found then raise exception 'Session expired. Please sign in again.' using errcode = '28000'; end if;
  if a.suspended then raise exception 'This account is suspended. Contact the administrator.' using errcode = '28000'; end if;
  if a.role <> 'admin' and coalesce((public._setting('maintenance')->>'on')::boolean, false) then
    raise exception 'The closet is closed for maintenance. Please come back soon.' using errcode = '28000'; end if;
  perform set_config('app.actor', a.username, true);
  if a.last_seen is null or a.last_seen < now() - interval '2 minutes' then
    update public.accounts set last_seen = now() where username = a.username; end if;
  return a;
end $$;

create or replace function public.app_login(p_username text, p_password text) returns json
language plpgsql security definer set search_path = public, extensions as $$
declare a public.accounts; t text;
begin
  select * into a from public.accounts where lower(username) = lower(trim(p_username));
  if not found or a.pass_hash <> extensions.crypt(p_password, a.pass_hash) then
    perform public._log('login_failed', coalesce(a.username, trim(p_username)), null);
    perform pg_sleep(0.4);
    return json_build_object('error', 'Wrong username or password'); end if;
  if a.suspended then perform public._log('login_blocked', a.username, 'suspended');
    return json_build_object('error', 'This account is suspended. Contact the administrator.'); end if;
  if a.role <> 'admin' and coalesce((public._setting('maintenance')->>'on')::boolean, false) then
    perform public._log('login_blocked', a.username, 'maintenance');
    return json_build_object('error', 'The closet is closed for maintenance. Please come back soon.'); end if;
  delete from public.sessions where expires_at < now();
  t := encode(extensions.gen_random_bytes(32), 'hex');
  insert into public.sessions(token, username, expires_at) values (t, a.username, now() + interval '30 days');
  perform set_config('app.actor', a.username, true);
  update public.accounts set last_login = now(), last_seen = now() where username = a.username;
  perform public._log('login', a.username, null);
  return json_build_object('token', t, 'username', a.username, 'role', a.role);
end $$;

create or replace function public.app_list_users(p_token text) returns jsonb
language plpgsql security definer set search_path = public, extensions as $$
declare a public.accounts := public._auth(p_token);
begin
  if a.role <> 'admin' then raise exception 'Admins only'; end if;
  return coalesce((select jsonb_agg(jsonb_build_object(
    'username', u.username, 'role', u.role, 'created_at', u.created_at, 'suspended', u.suspended,
    'last_login', u.last_login, 'last_seen', u.last_seen,
    'sessions', (select count(*) from public.sessions s where s.username = u.username and s.expires_at > now()),
    'items', (select count(*) from public.items i where i.owner = u.username),
    'looks', (select count(*) from public.looks l where l.owner = u.username)) order by u.created_at)
    from public.accounts u), '[]'::jsonb);
end $$;

delete from public.sessions where setup_only;
alter table public.sessions drop column if exists setup_only;
drop table if exists public.webauthn_challenges;
drop table if exists public.passkeys;

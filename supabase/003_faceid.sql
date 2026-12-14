-- Angela's Closet — Face ID (passkeys). Run after 002_admin.sql.
-- New members stay "waiting for Face ID" until their first sign-in sets it up.
-- The svc_* functions are only callable by the passkey Edge Function (service role).

alter table public.sessions add column if not exists setup_only boolean not null default false;

create table if not exists public.passkeys (
  id text primary key,
  username text not null references public.accounts(username) on delete cascade on update cascade,
  public_key text not null,
  counter bigint not null default 0,
  transports text,
  device text,
  created_at timestamptz not null default now(),
  last_used timestamptz
);
create index if not exists passkeys_user_idx on public.passkeys(username);
create table if not exists public.webauthn_challenges (
  challenge text primary key,
  username text,
  kind text not null,
  expires_at timestamptz not null default now() + interval '5 minutes'
);
alter table public.passkeys enable row level security;
alter table public.webauthn_challenges enable row level security;
revoke all on public.passkeys, public.webauthn_challenges from anon, authenticated;

create or replace function public._auth(p_token text) returns public.accounts
language plpgsql security definer set search_path = public, extensions as $$
declare a public.accounts; so boolean;
begin
  select acc.* into a from public.sessions s join public.accounts acc on acc.username = s.username
   where s.token = p_token and s.expires_at > now();
  if not found then raise exception 'Session expired. Please sign in again.' using errcode = '28000'; end if;
  select s.setup_only into so from public.sessions s where s.token = p_token;
  if so then raise exception 'Please finish setting up Face ID first.' using errcode = '28000'; end if;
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
declare a public.accounts; t text; need boolean;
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
  need := a.role <> 'admin' and not exists (select 1 from public.passkeys k where k.username = a.username);
  delete from public.sessions where expires_at < now();
  delete from public.webauthn_challenges where expires_at < now();
  t := encode(extensions.gen_random_bytes(32), 'hex');
  insert into public.sessions(token, username, setup_only, expires_at)
    values (t, a.username, need, case when need then now() + interval '30 minutes' else now() + interval '30 days' end);
  perform set_config('app.actor', a.username, true);
  if need then
    perform public._log('setup_started', a.username, null);
  else
    update public.accounts set last_login = now(), last_seen = now() where username = a.username;
    perform public._log('login', a.username, 'password');
  end if;
  return json_build_object('token', t, 'username', a.username, 'role', a.role, 'setup', need);
end $$;

create or replace function public.app_list_users(p_token text) returns jsonb
language plpgsql security definer set search_path = public, extensions as $$
declare a public.accounts := public._auth(p_token);
begin
  if a.role <> 'admin' then raise exception 'Admins only'; end if;
  return coalesce((select jsonb_agg(jsonb_build_object(
    'username', u.username, 'role', u.role, 'created_at', u.created_at, 'suspended', u.suspended,
    'last_login', u.last_login, 'last_seen', u.last_seen,
    'sessions', (select count(*) from public.sessions s where s.username = u.username and s.expires_at > now() and not s.setup_only),
    'passkeys', (select count(*) from public.passkeys k where k.username = u.username),
    'items', (select count(*) from public.items i where i.owner = u.username),
    'looks', (select count(*) from public.looks l where l.owner = u.username)) order by u.created_at)
    from public.accounts u), '[]'::jsonb);
end $$;

create or replace function public.app_reset_faceid(p_token text, p_username text) returns void
language plpgsql security definer set search_path = public, extensions as $$
declare a public.accounts := public._auth(p_token); t public.accounts;
begin
  if a.role <> 'admin' then raise exception 'Admins only'; end if;
  select * into t from public.accounts where lower(username) = lower(p_username);
  if not found then raise exception 'No such user'; end if;
  delete from public.passkeys where username = t.username;
  if t.username <> a.username then delete from public.sessions where username = t.username; end if;
  perform public._log('faceid_reset', t.username, null);
end $$;

create or replace function public.svc_session(p_token text) returns jsonb
language sql stable security definer set search_path = public as $$
  select jsonb_build_object('username', a.username, 'role', a.role, 'setup_only', s.setup_only)
    from public.sessions s join public.accounts a on a.username = s.username
   where s.token = p_token and s.expires_at > now() and not a.suspended;
$$;

create or replace function public.svc_new_challenge(p_challenge text, p_username text, p_kind text) returns void
language sql security definer set search_path = public as $$
  delete from public.webauthn_challenges where expires_at < now();
  insert into public.webauthn_challenges(challenge, username, kind) values (p_challenge, p_username, p_kind);
$$;

create or replace function public.svc_take_challenge(p_challenge text, p_kind text) returns jsonb
language plpgsql security definer set search_path = public as $$
declare c public.webauthn_challenges;
begin
  delete from public.webauthn_challenges where challenge = p_challenge and kind = p_kind returning * into c;
  if not found or c.expires_at < now() then return null; end if;
  return jsonb_build_object('username', c.username);
end $$;

create or replace function public.svc_user_passkeys(p_username text) returns jsonb
language sql stable security definer set search_path = public as $$
  select coalesce(jsonb_agg(jsonb_build_object('id', k.id, 'transports', k.transports)), '[]'::jsonb)
    from public.passkeys k where lower(k.username) = lower(p_username);
$$;

create or replace function public.svc_get_passkey(p_id text) returns jsonb
language sql stable security definer set search_path = public as $$
  select jsonb_build_object('username', k.username, 'public_key', k.public_key, 'counter', k.counter, 'transports', k.transports)
    from public.passkeys k where k.id = p_id;
$$;

create or replace function public.svc_add_passkey(p_token text, p_id text, p_public_key text, p_counter bigint, p_transports text, p_device text) returns jsonb
language plpgsql security definer set search_path = public, extensions as $$
declare s public.sessions; a public.accounts;
begin
  select * into s from public.sessions where token = p_token and expires_at > now();
  if not found then raise exception 'Session expired. Please sign in again.'; end if;
  select * into a from public.accounts where username = s.username;
  perform set_config('app.actor', a.username, true);
  insert into public.passkeys(id, username, public_key, counter, transports, device)
    values (p_id, a.username, p_public_key, coalesce(p_counter, 0), nullif(p_transports, ''), nullif(p_device, ''));
  perform public._log('faceid_added', a.username, nullif(p_device, ''));
  if s.setup_only then
    update public.sessions set setup_only = false, expires_at = now() + interval '30 days' where token = p_token;
    update public.accounts set last_login = now(), last_seen = now() where username = a.username;
    perform public._log('login', a.username, 'first sign-in');
  end if;
  return jsonb_build_object('token', p_token, 'username', a.username, 'role', a.role);
end $$;

create or replace function public.svc_passkey_login(p_id text, p_counter bigint) returns jsonb
language plpgsql security definer set search_path = public, extensions as $$
declare k public.passkeys; a public.accounts; t text;
begin
  select * into k from public.passkeys where id = p_id;
  if not found then return jsonb_build_object('error', 'This Face ID is no longer linked to an account. Sign in with your password.', 'reset', true); end if;
  select * into a from public.accounts where username = k.username;
  if a.suspended then perform public._log('login_blocked', a.username, 'suspended');
    return jsonb_build_object('error', 'This account is suspended. Contact the administrator.'); end if;
  if a.role <> 'admin' and coalesce((public._setting('maintenance')->>'on')::boolean, false) then
    perform public._log('login_blocked', a.username, 'maintenance');
    return jsonb_build_object('error', 'The closet is closed for maintenance. Please come back soon.'); end if;
  update public.passkeys set counter = greatest(counter, coalesce(p_counter, 0)), last_used = now() where id = p_id;
  delete from public.sessions where expires_at < now();
  t := encode(extensions.gen_random_bytes(32), 'hex');
  insert into public.sessions(token, username) values (t, a.username);
  update public.accounts set last_login = now(), last_seen = now() where username = a.username;
  perform set_config('app.actor', a.username, true);
  perform public._log('login', a.username, 'face id');
  return jsonb_build_object('token', t, 'username', a.username, 'role', a.role);
end $$;

revoke all on function public.svc_session(text), public.svc_new_challenge(text, text, text), public.svc_take_challenge(text, text),
  public.svc_user_passkeys(text), public.svc_get_passkey(text), public.svc_add_passkey(text, text, text, bigint, text, text),
  public.svc_passkey_login(text, bigint) from public, anon, authenticated;
grant execute on function public.svc_session(text), public.svc_new_challenge(text, text, text), public.svc_take_challenge(text, text),
  public.svc_user_passkeys(text), public.svc_get_passkey(text), public.svc_add_passkey(text, text, text, bigint, text, text),
  public.svc_passkey_login(text, bigint) to service_role;
grant execute on function public.app_reset_faceid(text, text) to anon, authenticated;

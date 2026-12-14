// @ts-nocheck
// Angela's Closet: Face ID (passkey) verification. Supabase Edge Function "passkey".
import { generateRegistrationOptions, verifyRegistrationResponse, generateAuthenticationOptions, verifyAuthenticationResponse } from 'npm:@simplewebauthn/server@13.1.1';
import { isoBase64URL } from 'npm:@simplewebauthn/server@13.1.1/helpers';

const ORIGINS = ['https://jameel-eng.github.io', 'http://localhost:5178'];
const DB = Deno.env.get('SUPABASE_URL');
const KEY = Deno.env.get('SUPABASE_SERVICE_ROLE_KEY');

async function rpc(fn, args) {
  const headers = { apikey: KEY, 'Content-Type': 'application/json' };
  if (!KEY.startsWith('sb_')) headers.Authorization = 'Bearer ' + KEY;
  const r = await fetch(DB + '/rest/v1/rpc/' + fn, { method: 'POST', headers, body: JSON.stringify(args) });
  const t = await r.text();
  const d = t ? JSON.parse(t) : null;
  if (!r.ok) throw new Error((d && d.message) || 'Database error');
  return d;
}
const tr = s => (s ? s.split(',') : undefined);
const challengeOf = resp => JSON.parse(isoBase64URL.toUTF8String(resp.response.clientDataJSON)).challenge;

Deno.serve(async req => {
  const origin = req.headers.get('origin') || '';
  const cors = {
    'Access-Control-Allow-Origin': ORIGINS.includes(origin) ? origin : ORIGINS[0],
    'Access-Control-Allow-Headers': 'authorization, apikey, content-type, x-client-info',
    'Access-Control-Allow-Methods': 'POST, OPTIONS',
    Vary: 'Origin',
  };
  const out = (body, status = 200) => new Response(JSON.stringify(body), { status, headers: { ...cors, 'Content-Type': 'application/json' } });
  if (req.method === 'OPTIONS') return new Response('ok', { headers: cors });
  if (!ORIGINS.includes(origin)) return out({ error: 'Origin not allowed' }, 403);
  const rpID = new URL(origin).hostname;
  try {
    const { action, token, response, username, device } = await req.json();

    if (action === 'register-options') {
      const s = await rpc('svc_session', { p_token: token });
      if (!s) return out({ error: 'Session expired. Please sign in again.', auth: true }, 401);
      const have = await rpc('svc_user_passkeys', { p_username: s.username });
      const opts = await generateRegistrationOptions({
        rpName: "Angela's Closet", rpID, userName: s.username, userDisplayName: s.username,
        userID: new TextEncoder().encode(s.username.toLowerCase()),
        attestationType: 'none',
        excludeCredentials: have.map(c => ({ id: c.id, transports: tr(c.transports) })),
        authenticatorSelection: { authenticatorAttachment: 'platform', residentKey: 'preferred', userVerification: 'required' },
      });
      await rpc('svc_new_challenge', { p_challenge: opts.challenge, p_username: s.username, p_kind: 'reg' });
      return out(opts);
    }

    if (action === 'register-verify') {
      const s = await rpc('svc_session', { p_token: token });
      if (!s) return out({ error: 'Session expired. Please sign in again.', auth: true }, 401);
      const challenge = challengeOf(response);
      const ch = await rpc('svc_take_challenge', { p_challenge: challenge, p_kind: 'reg' });
      if (!ch || ch.username !== s.username) return out({ error: 'This request expired. Please try again.' }, 400);
      const v = await verifyRegistrationResponse({ response, expectedChallenge: challenge, expectedOrigin: origin, expectedRPID: rpID, requireUserVerification: true });
      if (!v.verified || !v.registrationInfo) return out({ error: 'Face ID could not be verified. Please try again.' }, 400);
      const c = v.registrationInfo.credential;
      const r = await rpc('svc_add_passkey', {
        p_token: token, p_id: c.id, p_public_key: isoBase64URL.fromBuffer(c.publicKey), p_counter: c.counter,
        p_transports: (c.transports || response.response.transports || []).join(','), p_device: String(device || '').slice(0, 80),
      });
      return out(r);
    }

    if (action === 'login-options') {
      const have = username ? await rpc('svc_user_passkeys', { p_username: username }) : [];
      const opts = await generateAuthenticationOptions({
        rpID, userVerification: 'required',
        allowCredentials: have.map(c => ({ id: c.id, transports: tr(c.transports) })),
      });
      await rpc('svc_new_challenge', { p_challenge: opts.challenge, p_username: null, p_kind: 'auth' });
      return out({ ...opts, known: have.length > 0 });
    }

    if (action === 'login-verify') {
      const challenge = challengeOf(response);
      const ch = await rpc('svc_take_challenge', { p_challenge: challenge, p_kind: 'auth' });
      if (!ch) return out({ error: 'This request expired. Please try again.' }, 400);
      const pk = await rpc('svc_get_passkey', { p_id: response.id });
      if (!pk) return out({ error: 'This Face ID is no longer linked to an account. Sign in with your password.', reset: true }, 400);
      const v = await verifyAuthenticationResponse({
        response, expectedChallenge: challenge, expectedOrigin: origin, expectedRPID: rpID, requireUserVerification: true,
        credential: { id: response.id, publicKey: isoBase64URL.toBuffer(pk.public_key), counter: Number(pk.counter), transports: tr(pk.transports) },
      });
      if (!v.verified) return out({ error: 'Face ID could not be verified. Please try again.' }, 400);
      const r = await rpc('svc_passkey_login', { p_id: response.id, p_counter: v.authenticationInfo.newCounter });
      return out(r, r.error ? 400 : 200);
    }

    return out({ error: 'Unknown action' }, 400);
  } catch (e) {
    return out({ error: e.message || 'Something went wrong' }, 400);
  }
});

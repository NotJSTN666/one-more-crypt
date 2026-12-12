// Sends "Rowley wants to race" to the phones of players who turned race alerts on, when someone
// has been alone in the open Crypt Race for a while. Called by call_race() (see schema.sql) with
// the new call's id, and nothing else: it looks the call up itself, so a call can only ever be
// sent once, and only while it's fresh. call_race() keeps calls rare (one every 15 minutes for
// everyone, one every 30 for each player). Each phone gets at most one race alert every two hours,
// and only between 9 AM and 10 PM its own time. Players with the game open are skipped: they get
// the in-game pop-up instead.
// Deploy: supabase functions deploy race-push --no-verify-jwt
import webpush from 'npm:web-push@3.6.7';
import { createClient } from 'npm:@supabase/supabase-js@2.45.4';

const SITE = 'https://onemorecrypt.com/';
const FRESH_MS = 2 * 60_000;
const EACH_HOURS = 2;
const MAX_SENDS = 300;
const PUSH_HOSTS = ['fcm.googleapis.com', 'updates.push.services.mozilla.com', 'web.push.apple.com', '.push.apple.com', '.notify.windows.com'];

const sb = createClient(Deno.env.get('SUPABASE_URL')!, Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')!, { auth: { persistSession: false } });

const allowed = (endpoint: string) => {
  try {
    const u = new URL(endpoint);
    return u.protocol === 'https:' && PUSH_HOSTS.some((h) => (h.startsWith('.') ? u.hostname.endsWith(h) : u.hostname === h));
  } catch {
    return false;
  }
};

/** The hour (0-23) it is now in a time zone, or -1 if the zone isn't one. */
function hourIn(tz: string): number {
  try {
    return Number(new Intl.DateTimeFormat('en-US', { timeZone: tz, hour: 'numeric', hourCycle: 'h23' }).format(new Date()));
  } catch {
    return -1;
  }
}

async function deliver(id: number) {
  // Claim it: only one sender ever gets a row back.
  const { data: claimed } = await sb
    .from('race_calls')
    .update({ pushed_at: new Date().toISOString() })
    .eq('id', id)
    .is('pushed_at', null)
    .gt('created_at', new Date(Date.now() - FRESH_MS).toISOString())
    .select('user_id, name');
  const call = claimed?.[0];
  if (!call) return;
  // Whoever has the game open sees the pop-up in the game, and the caller is the caller.
  const { data: here } = await sb.from('presence').select('user_id').gt('updated_at', new Date(Date.now() - 2 * 60_000).toISOString()).not('user_id', 'is', null);
  const skip = new Set<string>([call.user_id, ...(here ?? []).map((p: { user_id: string }) => p.user_id)]);
  const quiet = new Date(Date.now() - EACH_HOURS * 3600_000).toISOString();
  const { data: subs } = await sb
    .from('push_subs')
    .select('endpoint, p256dh, auth, tz, user_id')
    .eq('races', true)
    .or(`race_at.is.null,race_at.lt.${quiet}`)
    .limit(2000);
  const to = (subs ?? []).filter((s) => !skip.has(s.user_id) && allowed(s.endpoint) && hourIn(s.tz) >= 9 && hourIn(s.tz) < 22).slice(0, MAX_SENDS);
  if (!to.length) return;
  const { data: cfg } = await sb.from('push_config').select('public_key, private_key').eq('id', 1).maybeSingle();
  if (!cfg) return;
  webpush.setVapidDetails(SITE, cfg.public_key, cfg.private_key);
  const payload = JSON.stringify({ title: `⚔️ ${call.name} wants to race`, body: 'Same crypt, same hero, five minutes. Tap to join the open race.', tag: 'race', url: `${SITE}?race=open` });
  const sent: string[] = [];
  for (const s of to) {
    try {
      // (a race is only worth joining for a few minutes)
      await webpush.sendNotification({ endpoint: s.endpoint, keys: { p256dh: s.p256dh, auth: s.auth } }, payload, { TTL: 300, urgency: 'high', topic: 'race' });
      sent.push(s.endpoint);
    } catch (e) {
      const status = (e as { statusCode?: number }).statusCode;
      if (status === 404 || status === 410) await sb.from('push_subs').delete().eq('endpoint', s.endpoint);
      else console.log(`send failed (${status ?? (e as Error).message})`);
    }
  }
  for (let i = 0; i < sent.length; i += 100) await sb.from('push_subs').update({ race_at: new Date().toISOString() }).in('endpoint', sent.slice(i, i + 100));
  console.log(`race call ${id}: sent ${sent.length} of ${to.length}`);
}

Deno.serve(async (req) => {
  const { id } = await req.json().catch(() => ({}));
  if (!Number.isInteger(id) || id < 1) return new Response('no', { status: 400 });
  // Answer straight away; the sending carries on after.
  // @ts-ignore EdgeRuntime is Supabase's
  EdgeRuntime.waitUntil(deliver(id).catch((e) => console.log(`race call ${id}: ${(e as Error).message}`)));
  return new Response('ok');
});

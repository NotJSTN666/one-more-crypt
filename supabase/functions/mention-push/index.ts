// Sends "Rowley mentioned you" to the phones of a player who was @mentioned in the crypt chat,
// for players with reminders on and Chat ticked. Called by the chat_mentions_push trigger (see
// schema.sql) with the new mention's id, and nothing else: it looks the mention up itself, so a
// call can only ever send a real, recent, unsent mention once. It waits a few seconds first, so a
// player whose game is open (and showed the pop-up, marking it seen) isn't buzzed as well. At
// most one a player every few minutes; the rest are marked sent without a buzz.
// Chat watchers (the keeper; see chat_watchers in schema.sql) also get a row for every message,
// marked `watch`: each of those buzzes on its own, as "Rowley in Crypt chat", with no quiet spell.
// Deploy: supabase functions deploy mention-push --no-verify-jwt
import webpush from 'npm:web-push@3.6.7';
import { createClient } from 'npm:@supabase/supabase-js@2.45.4';

const SITE = 'https://onemorecrypt.com/';
const WAIT_MS = 15_000;
const QUIET_MINUTES = 5;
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

async function deliver(id: number) {
  await new Promise((r) => setTimeout(r, WAIT_MS));
  // Claim it: only one sender ever gets a row back.
  const since = new Date(Date.now() - 10 * 60_000).toISOString();
  const { data: claimed } = await sb
    .from('chat_mentions')
    .update({ pushed_at: new Date().toISOString() })
    .eq('id', id)
    .is('pushed_at', null)
    .eq('seen', false)
    .gt('created_at', since)
    .select('*');
  const m = claimed?.[0];
  if (!m) return;
  const watch = m.watch === true;
  if (!watch) {
    // Someone chatting back and forth: one buzz is enough for a few minutes.
    const quiet = new Date(Date.now() - QUIET_MINUTES * 60_000).toISOString();
    const { count } = await sb.from('chat_mentions').select('id', { count: 'exact', head: true }).eq('user_id', m.user_id).neq('id', id).eq('watch', false).gt('pushed_at', quiet);
    if (count) return;
  }
  const { data: subs } = await sb.from('push_subs').select('endpoint, p256dh, auth').eq('user_id', m.user_id).eq('mentions', true);
  if (!subs?.length) return;
  const { data: cfg } = await sb.from('push_config').select('public_key, private_key').eq('id', 1).maybeSingle();
  if (!cfg) return;
  webpush.setVapidDetails(SITE, cfg.public_key, cfg.private_key);
  const body = m.body.length > 120 ? `${m.body.slice(0, 118)}…` : m.body;
  const payload = watch
    ? JSON.stringify({ title: `💬 ${m.from_name} in Crypt chat`, body, tag: `chat-${m.chat_id}`, url: `${SITE}?chat=1` })
    : JSON.stringify({ title: `💬 ${m.from_name} mentioned you`, body, tag: 'mention', url: `${SITE}?chat=1` });
  for (const s of subs) {
    if (!allowed(s.endpoint)) continue;
    try {
      await webpush.sendNotification({ endpoint: s.endpoint, keys: { p256dh: s.p256dh, auth: s.auth } }, payload, { TTL: 6 * 3600, urgency: 'normal', topic: watch ? `chat${m.chat_id}` : 'mention' });
    } catch (e) {
      const status = (e as { statusCode?: number }).statusCode;
      if (status === 404 || status === 410) await sb.from('push_subs').delete().eq('endpoint', s.endpoint);
      else console.log(`send failed (${status ?? (e as Error).message})`);
    }
  }
}

Deno.serve(async (req) => {
  const { id } = await req.json().catch(() => ({}));
  if (!Number.isInteger(id) || id < 1) return new Response('no', { status: 400 });
  // Answer straight away; the waiting and sending carry on after.
  // @ts-ignore EdgeRuntime is Supabase's
  EdgeRuntime.waitUntil(deliver(id).catch((e) => console.log(`mention ${id}: ${(e as Error).message}`)));
  return new Response('ok');
});

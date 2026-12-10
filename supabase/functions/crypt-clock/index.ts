// Feeds the Ulanzi pixel clock on the desk (AWTRIX NG firmware): two screens, how many players
// have the game open right now ("2 live", in green) and how many runs today's Daily has had
// ("77 runs", in gold). Short words and no icons, so both fit the 32-pixel screen without scrolling.
// pg_cron calls it every minute (see schema.sql); it counts both, then publishes them to the
// clock's two pushed apps through a public MQTT broker the clock also listens to. Messages are
// retained, so a clock that has just switched on shows the numbers at once. The topic prefix is
// the CLOCK_PREFIX secret (a long random name, so no one else's clock or script lands on it), and
// a call must carry it in x-clock-key, so only the scheduled job can make it publish.
// Deploy: supabase functions deploy crypt-clock --no-verify-jwt
import mqtt from 'npm:mqtt@5.10.1';

const BROKER = 'wss://broker.hivemq.com:8884/mqtt';
const url = Deno.env.get('SUPABASE_URL')!;
const key = Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')!;
const prefix = Deno.env.get('CLOCK_PREFIX') ?? '';

/** Rows matching a PostgREST filter, counted without fetching them. */
async function count(path: string): Promise<number> {
  const res = await fetch(`${url}/rest/v1/${path}`, { method: 'HEAD', headers: { apikey: key, Authorization: `Bearer ${key}`, Prefer: 'count=exact', Range: '0-0' } });
  const total = res.headers.get('content-range')?.split('/')[1];
  if (!res.ok || !total || total === '*') throw new Error(`count ${path.split('?')[0]}: HTTP ${res.status}`);
  return Number(total);
}

/** Today's Daily number: Daily #1 was 2026-10-14, Central time (src/daily.ts). */
function dailyNo(): number {
  const [y, m, d] = new Intl.DateTimeFormat('en-CA', { timeZone: 'America/Chicago', year: 'numeric', month: '2-digit', day: '2-digit' }).format(Date.now()).split('-').map(Number);
  return Math.round((Date.UTC(y, m - 1, d) - Date.UTC(2026, 9, 14)) / 86_400_000) + 1;
}

Deno.serve(async (req) => {
  if (prefix.length < 12 || req.headers.get('x-clock-key') !== prefix) return new Response('no', { status: 403 });
  const since = new Date(Date.now() - 120_000).toISOString();
  const n = dailyNo();
  const [online, plays] = await Promise.all([
    count(`presence?select=device&updated_at=gt.${encodeURIComponent(since)}`),
    count(`runs?select=id&mode=eq.daily&daily_no=eq.${n}`),
  ]);
  // lifetime: if the numbers stop coming (say this job fails), the clock marks the screen stale
  // after ten minutes instead of showing an old count as if it were live. AWTRIX NG rejects
  // unknown keys, so only its own field names go in. Text that fits stands still; a count big
  // enough not to fit scrolls.
  const app = (text: string, textColor: string) => JSON.stringify({ text, textColor, durationMs: 8000, lifetimeMs: 600_000, lifetimeExpiry: 'mark' });
  const client = await mqtt.connectAsync(BROKER, { clientId: `omc-${crypto.randomUUID().slice(0, 8)}`, connectTimeout: 8000, reconnectPeriod: 0 });
  try {
    await client.publishAsync(`${prefix}/cmd/apps/pushed/cryptlive`, app(`${online} live`, '#8CFF9E'), { retain: true, qos: 1 });
    await client.publishAsync(`${prefix}/cmd/apps/pushed/cryptdaily`, app(`${plays} ${plays === 1 ? 'run' : 'runs'}`, '#F2C14E'), { retain: true, qos: 1 });
  } finally {
    await client.endAsync();
  }
  return Response.json({ online, daily: n, plays });
});

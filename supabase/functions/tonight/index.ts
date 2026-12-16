// Feeds the "Tonight's crypt" Home screen widget on the owner's phone: today's Daily number, how
// many players it has had, who leads and on which floor, Endless runs since midnight (Central
// time), players a day over the last 7 Dailies, and how many have the game open right now.
// Everything here is already public in the game (the Daily board, the live counter), so the
// function is open to a plain GET with no key, and answers only with counts and the leader's
// board name. The maker's own account (JSTN) is left out of every number.
// Deploy: supabase functions deploy tonight --no-verify-jwt
const url = Deno.env.get('SUPABASE_URL')!;
const key = Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')!;
const MAKER = 'JSTN';
const headers = { apikey: key, Authorization: `Bearer ${key}` };

/** Rows matching a PostgREST filter, counted without fetching them. */
async function count(path: string): Promise<number> {
  const res = await fetch(`${url}/rest/v1/${path}`, { method: 'HEAD', headers: { ...headers, Prefer: 'count=exact', Range: '0-0' } });
  const total = res.headers.get('content-range')?.split('/')[1];
  if (!res.ok || !total || total === '*') throw new Error(`count ${path.split('?')[0]}: HTTP ${res.status}`);
  return Number(total);
}

async function rows(path: string): Promise<Record<string, unknown>[]> {
  const res = await fetch(`${url}/rest/v1/${path}`, { headers });
  if (!res.ok) throw new Error(`read ${path.split('?')[0]}: HTTP ${res.status}`);
  return await res.json();
}

/** Today's date in Central time, and Daily #1 was 2026-10-14 (src/daily.ts). */
function today(): { no: number; midnight: string } {
  const [y, m, d] = new Intl.DateTimeFormat('en-CA', { timeZone: 'America/Chicago', year: 'numeric', month: '2-digit', day: '2-digit' }).format(Date.now()).split('-').map(Number);
  const no = Math.round((Date.UTC(y, m - 1, d) - Date.UTC(2026, 9, 14)) / 86_400_000) + 1;
  // Central midnight as an instant: try both offsets (CST -6, CDT -5) and keep the one that is
  // still that date in Chicago.
  const fmt = new Intl.DateTimeFormat('en-CA', { timeZone: 'America/Chicago', hour: '2-digit', hourCycle: 'h23' });
  const at = [6, 5].map((h) => Date.UTC(y, m - 1, d, h)).find((t) => fmt.format(t) === '00') ?? Date.UTC(y, m - 1, d, 6);
  return { no, midnight: new Date(at).toISOString() };
}

Deno.serve(async (req) => {
  if (req.method !== 'GET') return new Response('no', { status: 405 });
  try {
    const { no, midnight } = today();
    const notMaker = `or=(name.is.null,name.neq.${MAKER})`;
    const maker = await rows(`profiles?select=id&name=eq.${MAKER}&limit=1`);
    const makerId = maker[0]?.id as string | undefined;
    const days = Array.from({ length: 7 }, (_, i) => no - 6 + i);
    const [live, week, top, endless] = await Promise.all([
      count(`presence?select=device&updated_at=gt.${encodeURIComponent(new Date(Date.now() - 120_000).toISOString())}`),
      Promise.all(days.map((d) => count(`leaderboard_daily?select=user_id&daily_no=eq.${d}&${notMaker}`))),
      rows(`leaderboard_daily?select=name,floor&daily_no=eq.${no}&${notMaker}&order=rank.asc,name.asc&limit=1`),
      count(`runs?select=id&mode=eq.endless&created_at=gte.${encodeURIComponent(midnight)}${makerId ? `&or=(user_id.is.null,user_id.neq.${makerId})` : ''}`),
    ]);
    const leader = top[0] ? { name: String(top[0].name ?? ''), floor: Number(top[0].floor ?? 0) } : null;
    const body = { daily: no, players: week[6], leader, endless, live, week: days.map((d, i) => ({ daily: d, players: week[i] })), at: new Date().toISOString() };
    return Response.json(body, { headers: { 'Cache-Control': 'public, max-age=60', 'Access-Control-Allow-Origin': '*' } });
  } catch (e) {
    return Response.json({ error: String((e as Error).message ?? e) }, { status: 502 });
  }
});

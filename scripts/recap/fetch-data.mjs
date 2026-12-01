// Fetches one Daily's recap data through the public daily_recap function (supabase/schema.sql)
// and saves it as <out>/raw.json, ready for build-data.mjs. Used by the nightly workflow.
//
//   VITE_SUPABASE_URL=… VITE_SUPABASE_ANON_KEY=… node scripts/recap/fetch-data.mjs [daily number]
// With no number: yesterday's Daily (Central time). Prints the folder it wrote.
import { mkdirSync, writeFileSync } from 'node:fs';

// the project address, tidied the way src/online.ts does (no trailing slash or /rest/v1)
const url = (process.env.VITE_SUPABASE_URL ?? '').trim().replace(/\/(rest|auth)\/v1\/?$/, '').replace(/\/+$/, '');
const key = (process.env.VITE_SUPABASE_ANON_KEY ?? '').trim();
if (!url || !key) throw new Error('VITE_SUPABASE_URL and VITE_SUPABASE_ANON_KEY are needed');
// Daily #1 was 2026-10-14, Central time (src/daily.ts).
const [y, m, d] = new Intl.DateTimeFormat('en-CA', { timeZone: 'America/Chicago', year: 'numeric', month: '2-digit', day: '2-digit' }).format(Date.now()).split('-').map(Number);
const today = Math.round((Date.UTC(y, m - 1, d) - Date.UTC(2026, 9, 14)) / 86_400_000) + 1;
const n = Number(process.argv[2]) || today - 1;
const res = await fetch(`${url}/rest/v1/rpc/daily_recap`, { method: 'POST', headers: { apikey: key, Authorization: `Bearer ${key}`, 'Content-Type': 'application/json' }, body: JSON.stringify({ n }) });
if (!res.ok) throw new Error(`daily_recap ${n}: HTTP ${res.status} ${await res.text()}`);
const recap = await res.json();
const dir = `out/recap/${n}`;
mkdirSync(dir, { recursive: true });
writeFileSync(`${dir}/raw.json`, JSON.stringify({ recap }));
console.error(`Daily #${n}: ${recap.runs.length} runs`);
console.log(dir);

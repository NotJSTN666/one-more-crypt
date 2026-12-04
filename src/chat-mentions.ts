// @mentions in the chat: "@Rowley" calls a player by their name. Names are 3 to 16 letters, digits
// and underscores (as the server allows them), matched without caring about capitals. The server
// notes each mention for the player named (see note_chat_mentions in schema.sql); these are the
// game's side of it: finding them, drawing them, and suggesting names as one is typed.
// (its own escaping, as ui.ts's, so this needs no page)
const esc = (s: string) => s.replace(/[&<>"']/g, (c) => `&#${c.charCodeAt(0)};`);

const AT = /@([A-Za-z0-9_]{3,16})(?![A-Za-z0-9_])/g;

/** Does this message call `name`? */
export function mentions(body: string, name: string): boolean {
  const want = name.toLowerCase();
  for (const m of body.matchAll(AT)) if (m[1].toLowerCase() === want) return true;
  return false;
}

/** The message as HTML, its @names picked out (yours more strongly). */
export function bodyHtml(body: string, me?: string | null): string {
  const mine = me?.toLowerCase();
  let out = '';
  let at = 0;
  for (const m of body.matchAll(AT)) {
    out += esc(body.slice(at, m.index));
    out += `<b class="chat-at${m[1].toLowerCase() === mine ? ' me' : ''}">${esc(m[0])}</b>`;
    at = m.index! + m[0].length;
  }
  return out + esc(body.slice(at));
}

/** The name being typed after an @, just before the caret ("hi @ro|" → "ro"), or null. */
export function atQuery(text: string, caret: number): { start: number; query: string } | null {
  const m = /(^|[^A-Za-z0-9_])@([A-Za-z0-9_]{0,16})$/.exec(text.slice(0, caret));
  return m ? { start: caret - m[2].length - 1, query: m[2] } : null;
}

/** Up to `max` names starting with what's typed (newest speakers first), never one already finished. */
export function suggest(query: string, names: string[], max = 5): string[] {
  const q = query.toLowerCase();
  const seen = new Set<string>();
  const out: string[] = [];
  for (const n of names) {
    const k = n.toLowerCase();
    if (seen.has(k) || !k.startsWith(q) || k === q) continue;
    seen.add(k);
    out.push(n);
    if (out.length >= max) break;
  }
  return out;
}

/** The text with the @name at `start` (and whatever was typed of it) swapped for the whole name. */
export function pickName(text: string, start: number, caret: number, name: string): { text: string; caret: number } {
  const before = text.slice(0, start) + `@${name} `;
  const after = text.slice(caret).replace(/^[A-Za-z0-9_]*\s?/, '');
  return { text: before + after, caret: before.length };
}

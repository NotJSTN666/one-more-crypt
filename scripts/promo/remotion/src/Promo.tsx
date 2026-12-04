// The promo, edited over a clean take of real play. The footage is drawn on a canvas, framed by
// the camera prep.mjs planned (zoom and centre), with the two neighbouring frames blended in slow
// motion, pixelated for the pixel cuts and dipped to black between clips. Over it: the words for
// each clip, brackets on the thing to look at, and the end card.
import { useEffect, useRef, useState } from 'react';
import { AbsoluteFill, continueRender, delayRender, Easing, interpolate, staticFile, useCurrentFrame } from 'remotion';

type Rect = [number, number, number, number];
type Track = { board?: Rect; hero?: [number, number]; reaper?: [number, number]; offer?: Rect; row?: Rect; rivals?: Rect; card?: Rect; ward?: Rect };
type Out = { s: number; c: number; k: number; cam: [number, number, number]; d: number; p: number };
type Clip = { key: string; kicker: string; caption: string; start: number; end: number };
export type PromoProps = { edit: { frames: number; clips: Clip[]; out: Out[] }; track: Track[] };

const W = 1920, H = 1080;
const GOLD = '#f2c14e';
const FONTS = `
@font-face { font-family: 'Pirata One'; src: url('${staticFile('fonts/PirataOne-400-latin.woff2')}') format('woff2'); font-display: block; }
@font-face { font-family: 'Pixelify Sans'; font-weight: 400 700; src: url('${staticFile('fonts/PixelifySans-600-latin.woff2')}') format('woff2'); font-display: block; }
@font-face { font-family: 'Silkscreen'; src: url('${staticFile('fonts/Silkscreen-400-latin.woff2')}') format('woff2'); font-display: block; }
@font-face { font-family: 'Silkscreen'; src: url('${staticFile('fonts/Silkscreen-400-latin-ext.woff2')}') format('woff2'); font-display: block; unicode-range: U+0100-024F, U+00C0-00FF; }`;

// ---- the footage ----
const cache = new Map<number, Promise<HTMLImageElement>>();
function frameImage(n: number): Promise<HTMLImageElement> {
  let hit = cache.get(n);
  if (!hit) {
    hit = new Promise((ok, no) => {
      const img = new Image();
      img.onload = () => ok(img);
      img.onerror = () => no(new Error(`frame ${n}`));
      img.src = staticFile(`frames/${String(n).padStart(5, '0')}.jpg`);
    });
    cache.set(n, hit);
    // only the last few stay decoded
    if (cache.size > 10) cache.delete(cache.keys().next().value!);
  }
  return hit;
}

const Footage = ({ f, last }: { f: Out; last: number }) => {
  const ref = useRef<HTMLCanvasElement>(null);
  const [handle] = useState(() => delayRender('footage'));
  useEffect(() => {
    const a = Math.min(last, Math.floor(f.s)), b = Math.min(last, a + 1), mix = f.s - a;
    Promise.all([frameImage(a), mix > 0.02 ? frameImage(b) : null]).then(([A, B]) => {
      const cv = ref.current!;
      const ctx = cv.getContext('2d')!;
      const [s, cx, cy] = f.cam;
      const pix = Math.max(1, f.p);
      const lw = Math.round(W / pix), lh = Math.round(H / pix);
      const low = pix === 1 ? cv : Object.assign(document.createElement('canvas'), { width: lw, height: lh });
      const g = low.getContext('2d')!;
      const k = s / pix;
      g.imageSmoothingEnabled = true;
      g.imageSmoothingQuality = 'high';
      g.setTransform(k, 0, 0, k, lw / 2 - cx * k, lh / 2 - cy * k);
      g.globalAlpha = 1;
      g.drawImage(A, 0, 0, W, H);
      if (B) { g.globalAlpha = mix; g.drawImage(B, 0, 0, W, H); g.globalAlpha = 1; }
      g.setTransform(1, 0, 0, 1, 0, 0);
      if (pix > 1) {
        ctx.imageSmoothingEnabled = false;
        ctx.drawImage(low, 0, 0, W, H);
      }
      if (f.d > 0) { ctx.fillStyle = `rgba(0,0,0,${f.d})`; ctx.fillRect(0, 0, W, H); }
      continueRender(handle);
    });
  }, [f, handle, last]);
  return <canvas ref={ref} width={W} height={H} style={{ position: 'absolute', inset: 0 }} />;
};

// ---- the words ----
const tokens = (html: string) => {
  const out: { w: string; b: boolean }[] = [];
  for (const [, bold, plain] of html.matchAll(/<b>(.*?)<\/b>|([^<]+)/g)) {
    for (const w of (bold ?? plain ?? '').split(/\s+/).filter(Boolean)) out.push({ w, b: bold != null });
  }
  return out;
};

const Caption = ({ clip, k, n, fade }: { clip: Clip; k: number; n: number; fade: number }) => {
  if (!clip.caption) return null;
  const words = tokens(clip.caption);
  const exit = interpolate(n - k, [2, 10], [0, 1], { extrapolateLeft: 'clamp', extrapolateRight: 'clamp' });
  const plate = interpolate(k, [3, 10], [0, 1], { extrapolateLeft: 'clamp', extrapolateRight: 'clamp', easing: Easing.out(Easing.cubic) });
  const kick = interpolate(k, [1, 14], [0, 1], { extrapolateLeft: 'clamp', extrapolateRight: 'clamp', easing: Easing.out(Easing.cubic) });
  return (
    <div style={{ position: 'absolute', left: 0, right: 0, bottom: 52, display: 'flex', flexDirection: 'column', alignItems: 'center', gap: 14, opacity: exit * (1 - fade) }}>
      <div
        style={{
          padding: '16px 38px', maxWidth: 1500, textAlign: 'center',
          background: 'rgba(8,4,12,0.84)', border: `3px solid rgba(242,193,78,${0.75 * plate})`,
          boxShadow: `0 10px 40px rgba(0,0,0,${0.7 * plate}), inset 0 0 0 3px rgba(0,0,0,0.6)`,
          transform: `scaleX(${0.9 + 0.1 * plate})`, opacity: plate,
          font: "600 46px/1.2 'Pixelify Sans', monospace", color: '#fff', textShadow: '3px 3px 0 #000',
        }}
      >
        {clip.kicker && (
          <span style={{ display: 'inline-block', marginRight: '0.6em', padding: '4px 12px 6px', verticalAlign: '0.18em', background: GOLD, color: '#1a0d06', textShadow: 'none',
            font: "24px 'Silkscreen', monospace", letterSpacing: 2 + 8 * (1 - kick), opacity: kick, boxShadow: '3px 3px 0 #000' }}>
            {clip.kicker.toUpperCase()}
          </span>
        )}
        {words.map((t, i) => {
          const a = interpolate(k, [6 + i * 1.6, 13 + i * 1.6], [0, 1], { extrapolateLeft: 'clamp', extrapolateRight: 'clamp', easing: Easing.out(Easing.back(1.6)) });
          return (
            <span key={i} style={{ display: 'inline-block', marginRight: '0.28em', opacity: a, transform: `translateY(${(1 - a) * 22}px)`, color: t.b ? GOLD : '#fff', textShadow: t.b ? '3px 3px 0 #000, 0 0 22px rgba(242,193,78,0.55)' : '3px 3px 0 #000' }}>
              {t.w}
            </span>
          );
        })}
      </div>
    </div>
  );
};

// ---- brackets on the thing to look at ----
const toScreen = (cam: Out['cam'], x: number, y: number): [number, number] => [(x - cam[1]) * cam[0] + W / 2, (y - cam[2]) * cam[0] + H / 2];

const Callout = ({ rect, label, k, cam, fade }: { rect: Rect; label: string; k: number; cam: Out['cam']; fade: number }) => {
  const a = interpolate(k, [0, 9], [0, 1], { extrapolateLeft: 'clamp', extrapolateRight: 'clamp', easing: Easing.out(Easing.cubic) });
  if (a <= 0) return null;
  const [x0, y0] = toScreen(cam, rect[0], rect[1]);
  const [x1, y1] = toScreen(cam, rect[0] + rect[2], rect[1] + rect[3]);
  const grow = 1 + 0.35 * (1 - a) + 0.025 * Math.sin(k / 5);
  const cx = (x0 + x1) / 2, cy = (y0 + y1) / 2;
  const w = ((x1 - x0) / 2 + 12) * grow, h = ((y1 - y0) / 2 + 12) * grow;
  const L = Math.min(34, w * 0.5, h * 0.7), T = 5;
  const corner = (sx: number, sy: number) => (
    <div style={{ position: 'absolute', left: cx + sx * w - (sx > 0 ? L : 0), top: cy + sy * h - (sy > 0 ? L : 0), width: L, height: L,
      borderLeft: sx < 0 ? `${T}px solid ${GOLD}` : undefined, borderRight: sx > 0 ? `${T}px solid ${GOLD}` : undefined,
      borderTop: sy < 0 ? `${T}px solid ${GOLD}` : undefined, borderBottom: sy > 0 ? `${T}px solid ${GOLD}` : undefined,
      filter: 'drop-shadow(0 0 8px rgba(242,193,78,0.8)) drop-shadow(2px 2px 0 #000)' }} />
  );
  const above = cy - h > 120;
  return (
    <div style={{ position: 'absolute', inset: 0, opacity: a * (1 - fade) }}>
      {corner(-1, -1)}{corner(1, -1)}{corner(-1, 1)}{corner(1, 1)}
      <div style={{ position: 'absolute', left: cx, top: above ? cy - h - 18 : cy + h + 18, transform: `translate(-50%, ${above ? '-100%' : '0'})`,
        padding: '6px 14px', background: GOLD, color: '#1a0d06', font: "20px 'Silkscreen', monospace", letterSpacing: 3, boxShadow: '3px 3px 0 #000', whiteSpace: 'nowrap' }}>
        {label}
      </div>
    </div>
  );
};

function calloutFor(clip: Clip, t: Track): { rect: Rect; label: string } | null {
  const tile = t.board ? t.board[2] / 7 : 0;
  if (clip.key === 'offer' && t.offer) return { rect: t.offer, label: 'PICK 1 OF 3' };
  if (clip.key === 'boards' && t.row) return { rect: t.row, label: "TODAY'S #1" };
  if (clip.key === 'race' && t.rivals) return { rect: t.rivals, label: 'LIVE RIVAL' };
  if (clip.key === 'reaper' && t.reaper && tile) return { rect: [t.reaper[0] - tile * 0.6, t.reaper[1] - tile * 0.6, tile * 1.2, tile * 1.2], label: 'DEATH' };
  return null;
}

// ---- the end card ----
const EndCard = ({ k }: { k: number }) => {
  const bg = interpolate(k, [0, 16], [0, 1], { extrapolateRight: 'clamp' });
  const title = 'One More Crypt';
  const line = (from: number) => interpolate(k, [from, from + 10], [0, 1], { extrapolateLeft: 'clamp', extrapolateRight: 'clamp', easing: Easing.out(Easing.cubic) });
  const glow = 0.6 + 0.25 * Math.sin(k / 7);
  return (
    <AbsoluteFill style={{ alignItems: 'center', justifyContent: 'center', flexDirection: 'column', gap: 18,
      background: `radial-gradient(circle at 50% 45%, rgba(40,10,20,${0.86 * bg}), rgba(5,2,8,${0.97 * bg}))` }}>
      <div style={{ font: "150px/1 'Pirata One', serif", color: '#d23a46', textShadow: `0 0 ${30 + 14 * glow}px rgba(255,60,80,${glow}), 4px 5px 0 #000` }}>
        {[...title].map((ch, i) => {
          const a = interpolate(k, [6 + i * 1.2, 14 + i * 1.2], [0, 1], { extrapolateLeft: 'clamp', extrapolateRight: 'clamp', easing: Easing.out(Easing.back(2)) });
          return <span key={i} style={{ display: 'inline-block', whiteSpace: 'pre', opacity: a, transform: `translateY(${(1 - a) * -40}px) scale(${0.6 + 0.4 * a})` }}>{ch}</span>;
        })}
      </div>
      <div style={{ font: "600 40px 'Pixelify Sans', monospace", color: '#e8dcc4', opacity: line(24), transform: `translateY(${(1 - line(24)) * 16}px)`, textShadow: '3px 3px 0 #000' }}>
        One crypt a day. How deep can you go?
      </div>
      <div style={{ marginTop: 14, padding: '14px 30px', border: `4px solid ${GOLD}`, color: GOLD, font: "44px 'Silkscreen', monospace", letterSpacing: 3,
        opacity: line(34), transform: `scale(${0.85 + 0.15 * line(34) + 0.015 * Math.sin(k / 6)})`, boxShadow: `0 0 ${26 * glow}px rgba(242,193,78,0.45)`, background: 'rgba(0,0,0,0.35)' }}>
        ONEMORECRYPT.COM
      </div>
      <div style={{ marginTop: 6, font: "22px 'Silkscreen', monospace", letterSpacing: 3, color: '#e8dcc4', opacity: line(44) }}>FREE · NO DOWNLOAD · PHONE AND DESKTOP</div>
      <div style={{ font: "20px 'Silkscreen', monospace", letterSpacing: 3, color: '#bdb0c8', opacity: line(52) }}>ENGLISH · ESPAÑOL · PORTUGUÊS · FRANÇAIS</div>
    </AbsoluteFill>
  );
};

// ---- the whole film ----
export const Promo = ({ edit, track }: PromoProps) => {
  const frame = useCurrentFrame();
  const f = edit.out[Math.min(frame, edit.out.length - 1)];
  const clip = edit.clips[f.c];
  const n = clip.end - clip.start;
  const t = track[Math.floor(f.s)] ?? {};
  const call = calloutFor(clip, t);
  const callK = f.k - 10;
  return (
    <AbsoluteFill style={{ background: '#000' }}>
      <style>{FONTS}</style>
      <Footage key={frame} f={f} last={track.length - 1} />
      {/* a soft vignette holds the eye in the middle */}
      <AbsoluteFill style={{ background: 'radial-gradient(ellipse at 50% 50%, rgba(0,0,0,0) 55%, rgba(0,0,0,0.42) 100%)' }} />
      {call && callK >= 0 && f.d < 0.9 && <Callout rect={call.rect} label={call.label} k={callK} cam={f.cam} fade={f.d} />}
      {clip.key === 'end' ? <EndCard k={f.k} /> : <Caption clip={clip} k={f.k} n={n} fade={f.d} />}
    </AbsoluteFill>
  );
};

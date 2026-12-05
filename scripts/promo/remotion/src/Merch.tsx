// The merch launch video: the Crypt Shop in the game's pixels, then each piece in the shop's own
// photos, the launch code (when `code` is on) and the shop's address. Vertical for TikTok, Shorts
// and Reels; `wide` lays the same film out 16:9 (for Discord and X), photo left and words right.
import { createContext, useContext } from 'react';
import { AbsoluteFill, Easing, Img, interpolate, staticFile, useCurrentFrame } from 'remotion';

export type MerchProps = { code: boolean; wide?: boolean };

/** Where things sit in each shape of the film. */
const TALL = {
  W: 1080, H: 1920, wide: false,
  photo: { cx: 540, top: 430, S: 1000 },
  studio: 'circle at 50% 48%',
  kick: { top: 250, left: 0, right: 0 },
  line: { top: 1450, left: 70, right: 70 },
  stickerTop: 520, stickerLine: 1260,
  couponTop: 560, codeLine: 1280,
};
const WIDE = {
  W: 1920, H: 1080, wide: true,
  photo: { cx: 620, top: 60, S: 960 },
  studio: 'circle at 32% 50%',
  kick: { top: 380, left: 1130, right: 80 },
  line: { top: 480, left: 1130, right: 80 },
  stickerTop: 260, stickerLine: 480,
  couponTop: 300, codeLine: 480,
};
type Layout = typeof TALL;
const Lay = createContext<Layout>(TALL);
const GOLD = '#f2c14e', BONE = '#e8dcc4', RED = '#d23a46', INK = '#0d0812';
/** The product photos' backdrop, so they sit in the frame without an edge. */
const STUDIO = '#161712';

const FONTS = `
@font-face { font-family: 'Pirata One'; src: url('${staticFile('fonts/PirataOne-400-latin.woff2')}') format('woff2'); font-display: block; }
@font-face { font-family: 'Pixelify Sans'; font-weight: 400 700; src: url('${staticFile('fonts/PixelifySans-600-latin.woff2')}') format('woff2'); font-display: block; }
@font-face { font-family: 'Silkscreen'; src: url('${staticFile('fonts/Silkscreen-400-latin.woff2')}') format('woff2'); font-display: block; }`;

// ---- the running order ----
export const scenes = (code: boolean) => {
  const s: { key: string; len: number }[] = [
    { key: 'shop', len: 96 },
    { key: 'tee', len: 72 },
    { key: 'hoodie', len: 102 },
    { key: 'cap', len: 96 },
    { key: 'beanie', len: 72 },
    { key: 'sticker', len: 66 },
  ];
  if (code) s.push({ key: 'code', len: 84 });
  s.push({ key: 'end', len: 96 });
  let at = 0;
  return s.map((x) => ({ ...x, from: (at += x.len) - x.len }));
};
export const merchFrames = (code: boolean) => scenes(code).reduce((n, s) => n + s.len, 0);

const clamp = { extrapolateLeft: 'clamp', extrapolateRight: 'clamp' } as const;
const ease = (k: number, a: number, b: number, e = Easing.out(Easing.cubic)) => interpolate(k, [a, b], [0, 1], { ...clamp, easing: e });

// ---- pixels ----
type Px = [number, number, number, number, string];
const Pix = ({ px, w, h, k, style }: { px: Px[]; w: number; h: number; k: number; style?: React.CSSProperties }) => (
  <svg width={w * k} height={h * k} viewBox={`0 0 ${w} ${h}`} shapeRendering="crispEdges" style={style}>
    {px.map(([x, y, ww, hh, c], i) => <rect key={i} x={x} y={y} width={ww} height={hh} fill={c} />)}
  </svg>
);
// the in-game Merch button's tee, for the end card
const ICON = ['....kkk..kkk....', '..kkTTTkkTTTkk..', '.kTTTTTTTTTTTTk.', 'kTTTTTTTTTTTTTTk', 'kTTTkTbbbbTkTTTk', '.kkkkTbkkbTkkkk.', '....kTbrbrTk....', '....kTbbbbTk....', '....kTTbbTTk....', '....kTTTTTTk....', '....kTTTTTTk....', '....kkkkkkkk....'];
const ICON_PX: Px[] = ICON.flatMap((r, y) => [...r].flatMap((ch, x): Px[] => (ch === '.' ? [] : [[x, y, 1, 1, { k: INK, T: '#4a5163', b: BONE, r: RED }[ch]!]])));

// ---- the room ----
/** A dark brick wall, two candles' glow, and embers drifting up. */
const Wall = ({ f }: { f: number }) => {
  const { W, H } = useContext(Lay);
  const embers = Array.from({ length: 34 }, (_, i) => {
    const r = (n: number) => ((Math.sin(i * 127.1 + n * 311.7) * 43758.5453) % 1 + 1) % 1;
    const speed = 1.2 + r(1) * 2.2;
    const y = H + 40 - ((f * speed + r(2) * H * 1.4) % (H * 1.4));
    const x = r(3) * W + Math.sin((f + i * 40) / 30) * 18;
    const s = r(4) < 0.3 ? 8 : 4;
    return <div key={i} style={{ position: 'absolute', left: x, top: y, width: s, height: s, background: r(5) < 0.5 ? '#ff8a2a' : GOLD, opacity: 0.35 + 0.45 * r(6), boxShadow: `0 0 10px ${GOLD}` }} />;
  });
  const flick = 0.85 + 0.15 * Math.sin(f / 3.1) * Math.sin(f / 7.3);
  return (
    <AbsoluteFill style={{ background: '#0d0a12' }}>
      <AbsoluteFill
        style={{
          backgroundImage: 'linear-gradient(#08060b 6px, transparent 6px), linear-gradient(90deg, #08060b 6px, transparent 6px), linear-gradient(90deg, #08060b 6px, transparent 6px)',
          backgroundSize: '120px 60px, 120px 120px, 120px 120px',
          backgroundPosition: '0 0, 0 0, 60px 60px',
          opacity: 0.9,
        }}
      />
      <AbsoluteFill style={{ background: 'repeating-linear-gradient(0deg, rgba(40,32,52,0.55) 0 60px, rgba(30,24,40,0.55) 60px 120px)', mixBlendMode: 'screen' }} />
      <AbsoluteFill style={{ background: `radial-gradient(circle at 50% 52%, rgba(255,170,70,${0.2 * flick}), rgba(255,140,50,0.05) 38%, rgba(0,0,0,0) 60%)` }} />
      <AbsoluteFill style={{ background: 'radial-gradient(ellipse at 50% 50%, rgba(0,0,0,0) 40%, rgba(0,0,0,0.75) 100%)' }} />
      {embers}
    </AbsoluteFill>
  );
};

// ---- the words ----
const Kicker = ({ k, text }: { k: number; text: string }) => {
  const { kick } = useContext(Lay);
  const a = ease(k, 2, 12, Easing.out(Easing.back(1.8)));
  return (
    <div style={{ position: 'absolute', top: kick.top, left: kick.left, right: kick.right, display: 'flex', justifyContent: 'center' }}>
      <div style={{ padding: '10px 26px 12px', background: GOLD, color: '#1a0d06', font: "40px 'Silkscreen', monospace", letterSpacing: 4, boxShadow: '6px 6px 0 #000', transform: `scale(${a}) rotate(${(1 - a) * -6}deg)`, opacity: a }}>
        {text}
      </div>
    </div>
  );
};
const Line = ({ k, text, top, size = 88, from = 6, color = '#fff' }: { k: number; text: string; top?: number; size?: number; from?: number; color?: string }) => {
  const { line } = useContext(Lay);
  return (
  <div style={{ position: 'absolute', top: top ?? line.top, left: line.left, right: line.right, textAlign: 'center', font: `${size}px/1.05 'Pirata One', serif`, color, textShadow: '5px 6px 0 #000, 0 0 30px rgba(0,0,0,0.8)' }}>
    {text.split(' ').map((w, i) => {
      const a = ease(k, from + i * 3, from + 9 + i * 3, Easing.out(Easing.back(1.7)));
      return <span key={i} style={{ display: 'inline-block', marginRight: '0.24em', opacity: a, transform: `translateY(${(1 - a) * 40}px)` }}>{w}</span>;
    })}
  </div>
  );
};

/** A product photo on the studio backdrop: it rises in, drifts closer, and slides off at the end.
 *  `zoom` pushes the camera onto a point of the photo (0 to 1 across, 0 to 1 down). */
const Photo = ({ k, len, src, zoom, flip }: { k: number; len: number; src: string; zoom?: { at: number; to: number; x: number; y: number }; flip?: { at: number; src: string } }) => {
  const { photo } = useContext(Lay);
  const enter = ease(k, 0, 14, Easing.out(Easing.back(1.1)));
  const leave = ease(k, len - 9, len, Easing.in(Easing.cubic));
  const z = zoom ? interpolate(k, [zoom.at, zoom.at + 16], [1, zoom.to], { ...clamp, easing: Easing.inOut(Easing.cubic) }) : 1;
  const turn = flip ? interpolate(k, [flip.at, flip.at + 16], [0, 1], { ...clamp, easing: Easing.inOut(Easing.cubic) }) : 0;
  const sx = Math.max(0.03, Math.abs(Math.cos(turn * Math.PI)));
  const S = photo.S * (1 + 0.05 * (k / len));
  // scaled about the middle, the point lands at d * z: walk it back to the middle as the zoom lands
  const t = zoom ? (z - 1) / (zoom.to - 1) : 0;
  const ox = zoom ? (0.5 - zoom.x) * S * z * t : 0, oy = zoom ? (0.5 - zoom.y) * S * z * t : 0;
  return (
    <div style={{ position: 'absolute', top: photo.top - (S - photo.S) / 2 + (1 - enter) * 260, left: photo.cx - S / 2 - leave * 1400, width: S, height: S, opacity: enter }}>
      <div style={{ width: S, height: S, overflow: 'hidden', WebkitMaskImage: 'radial-gradient(circle at 50% 50%, #000 58%, transparent 71%)' }}>
        <Img src={staticFile(turn > 0.5 && flip ? flip.src : src)} style={{ width: S, height: S, transform: `translate(${ox}px, ${oy}px) scale(${z}) scaleX(${sx})` }} />
      </div>
    </div>
  );
};

// ---- the scenes ----
const Shop = ({ k, len }: { k: number; len: number }) => {
  const { W, wide } = useContext(Lay);
  const z = 1 + 0.08 * (k / len);
  const out = ease(k, len - 8, len);
  if (wide) return (
    <AbsoluteFill>
      <div style={{ position: 'absolute', top: 0, left: -40, width: 1296, height: 1080, overflow: 'hidden', WebkitMaskImage: 'linear-gradient(90deg, #000 95%, transparent 100%)' }}>
        <Img src={staticFile('scene.jpg')} style={{ width: 1296, height: 1080, transform: `scale(${z})`, transformOrigin: '92% 45%', imageRendering: 'pixelated' }} />
      </div>
      <Lay.Provider value={{ ...WIDE, line: { ...WIDE.line, left: 1270, right: 40 } }}>
        <Line k={k} text="Death opened" top={330} size={104} from={4} />
        <Line k={k} text="a gift shop." top={442} size={104} from={14} color={GOLD} />
      </Lay.Provider>
      <div style={{ position: 'absolute', top: 640, left: 1270, right: 40, textAlign: 'center', font: "34px 'Silkscreen', monospace", letterSpacing: 4, color: BONE, opacity: ease(k, 36, 48) }}>
        ONE MORE CRYPT MERCH
      </div>
      <AbsoluteFill style={{ background: '#000', opacity: out }} />
    </AbsoluteFill>
  );
  return (
    <AbsoluteFill>
      <div style={{ position: 'absolute', top: 560, left: 0, width: W, height: 900, overflow: 'hidden', boxShadow: '0 0 0 6px #08060b' }}>
        <Img src={staticFile('scene.jpg')} style={{ width: W, height: 900, objectFit: 'cover', transform: `scale(${z})`, transformOrigin: '50% 40%', imageRendering: 'pixelated' }} />
      </div>
      <Line k={k} text="Death opened" top={250} size={112} from={4} />
      <Line k={k} text="a gift shop." top={370} size={112} from={14} color={GOLD} />
      <div style={{ position: 'absolute', top: 1530, left: 0, right: 0, textAlign: 'center', font: "40px 'Silkscreen', monospace", letterSpacing: 4, color: BONE, opacity: ease(k, 36, 48) }}>
        ONE MORE CRYPT MERCH
      </div>
      <AbsoluteFill style={{ background: '#000', opacity: out }} />
    </AbsoluteFill>
  );
};

const Tee = ({ k, len }: { k: number; len: number }) => (
  <AbsoluteFill>
    <Photo k={k} len={len} src="tee.jpg" />
    <Kicker k={k} text="EMBROIDERED TEE" />
    <Line k={k} text="The crypt, on your chest." size={80} from={10} />
  </AbsoluteFill>
);

const Hoodie = ({ k, len }: { k: number; len: number }) => {
  const cuff = k >= 50;
  return (
    <AbsoluteFill>
      <Photo k={k} len={len} src="hoodie.jpg" zoom={{ at: 46, to: 2.4, x: 0.26, y: 0.75 }} />
      <Kicker k={cuff ? k - 50 : k} text={cuff ? 'SKULL ON THE CUFF' : 'EMBROIDERED HOODIE'} />
      {cuff ? <Line k={k - 50} text="Look closer." size={80} from={4} color={GOLD} />
        : <Line k={k} text="Warm enough for the Long Night." size={74} from={10} />}
    </AbsoluteFill>
  );
};

const Cap = ({ k, len }: { k: number; len: number }) => {
  const back = k >= 56;
  return (
    <AbsoluteFill>
      <Photo k={k} len={len} src="cap.jpg" flip={{ at: 48, src: 'capback.jpg' }} />
      <Kicker k={back ? k - 56 : k} text={back ? 'NAME ON THE BACK' : 'SKULL DAD HAT'} />
      {back ? <Line k={k - 56} text="Both sides. No notes." size={80} from={4} />
        : <Line k={k} text="Pixel skull, stitched." size={80} from={10} />}
    </AbsoluteFill>
  );
};

const Beanie = ({ k, len }: { k: number; len: number }) => (
  <AbsoluteFill>
    <Photo k={k} len={len} src="beanie.jpg" />
    <Kicker k={k} text="EMBROIDERED BEANIE" />
    <Line k={k} text="For the Long Night." size={80} from={10} />
  </AbsoluteFill>
);

const Sticker = ({ k, len }: { k: number; len: number }) => {
  const slap = ease(k, 4, 12, Easing.in(Easing.quad));
  const settle = 1 + 0.06 * Math.sin(Math.max(0, k - 12) / 2.2) * Math.exp(-Math.max(0, k - 12) / 8);
  const leave = ease(k, len - 10, len, Easing.in(Easing.cubic));
  const s = interpolate(slap, [0, 1], [2.6, 1]) * settle;
  const shake = k >= 12 && k < 18 ? Math.sin(k * 3) * 10 : 0;
  const L = useContext(Lay);
  return (
    <AbsoluteFill style={{ transform: `translate(${shake}px, ${-shake / 2}px)` }}>
      <Kicker k={k} text="PIXEL SKULL STICKER" />
      <div style={{ position: 'absolute', top: L.stickerTop, left: L.wide ? L.photo.cx - 400 : 0, width: L.wide ? 800 : undefined, right: L.wide ? undefined : 0, display: 'flex', justifyContent: 'center', transform: `translateX(${-leave * 1400}px)` }}>
        <Img src={staticFile('sticker.png')} style={{ width: 560, height: 560, opacity: slap > 0 ? 1 : 0, transform: `scale(${s}) rotate(${-8 + 4 * slap}deg)`, filter: 'drop-shadow(14px 0 0 #fff) drop-shadow(-14px 0 0 #fff) drop-shadow(0 14px 0 #fff) drop-shadow(0 -14px 0 #fff) drop-shadow(0 22px 18px rgba(0,0,0,0.75))', imageRendering: 'pixelated' }} />
      </div>
      <Line k={k} text="Stick it on everything." top={L.stickerLine} size={76} from={16} />
    </AbsoluteFill>
  );
};

const Code = ({ k }: { k: number }) => {
  const stamp = ease(k, 6, 14, Easing.in(Easing.quad));
  const s = interpolate(stamp, [0, 1], [2.2, 1]) * (1 + 0.04 * Math.sin(Math.max(0, k - 14) / 2) * Math.exp(-Math.max(0, k - 14) / 8));
  const glow = 0.6 + 0.3 * Math.sin(k / 6);
  const L = useContext(Lay);
  return (
    <AbsoluteFill>
      <Kicker k={k} text="LAUNCH DAY" />
      <div style={{ position: 'absolute', top: L.couponTop, left: L.wide ? L.photo.cx - 500 : 0, width: L.wide ? 1000 : undefined, right: L.wide ? undefined : 0, display: 'flex', justifyContent: 'center' }}>
        <div style={{ width: 860, padding: '56px 40px 50px', border: `8px dashed ${GOLD}`, background: 'rgba(30,18,10,0.85)', textAlign: 'center', opacity: stamp > 0 ? 1 : 0,
          transform: `scale(${s}) rotate(-3deg)`, boxShadow: `0 0 ${50 * glow}px rgba(242,193,78,0.35), 12px 12px 0 #000` }}>
          <div style={{ font: "220px/0.9 'Pirata One', serif", color: '#ff5a66', textShadow: `6px 7px 0 #000, 0 0 ${30 * glow}px rgba(255,60,80,0.6)` }}>15% off</div>
          <div style={{ marginTop: 30, font: "44px 'Silkscreen', monospace", letterSpacing: 4, color: BONE }}>
            CODE <span style={{ color: GOLD, fontSize: 64 }}>FIRSTFLOOR</span>
          </div>
          <div style={{ marginTop: 22, font: "600 46px 'Pixelify Sans', monospace", fontVariantLigatures: 'none', color: BONE, opacity: ease(k, 22, 32) }}>The first 10 orders only</div>
        </div>
      </div>
      <Line k={k} text="Be one of the first ten." top={L.codeLine} size={76} from={30} />
    </AbsoluteFill>
  );
};

const End = ({ k, code }: { k: number; code: boolean }) => {
  const glow = 0.6 + 0.25 * Math.sin(k / 7);
  const line = (from: number) => ease(k, from, from + 10);
  const title = 'The Crypt Shop';
  return (
    <AbsoluteFill style={{ alignItems: 'center', justifyContent: 'center', flexDirection: 'column', gap: 30, background: 'radial-gradient(circle at 50% 45%, rgba(40,10,20,0.8), rgba(5,2,8,0.96))' }}>
      <div style={{ font: "150px/1 'Pirata One', serif", color: GOLD, textShadow: `0 0 ${30 + 14 * glow}px rgba(242,193,78,${glow * 0.7}), 5px 6px 0 #000`, whiteSpace: 'nowrap' }}>
        {[...title].map((ch, i) => {
          const a = ease(k, 2 + i * 1.2, 10 + i * 1.2, Easing.out(Easing.back(2)));
          return <span key={i} style={{ display: 'inline-block', whiteSpace: 'pre', opacity: a, transform: `translateY(${(1 - a) * -40}px) scale(${0.6 + 0.4 * a})` }}>{ch}</span>;
        })}
      </div>
      <div style={{ padding: '22px 34px', border: `6px solid ${GOLD}`, color: GOLD, font: "52px 'Silkscreen', monospace", letterSpacing: 2, background: 'rgba(0,0,0,0.45)',
        opacity: line(22), transform: `scale(${0.85 + 0.15 * line(22) + 0.015 * Math.sin(k / 6)})`, boxShadow: `0 0 ${26 * glow}px rgba(242,193,78,0.45), 8px 8px 0 #000` }}>
        SHOP.ONEMORECRYPT.COM
      </div>
      {code && <div style={{ font: "40px 'Silkscreen', monospace", letterSpacing: 3, color: '#ff5a66', opacity: line(32) }}>15% OFF · CODE FIRSTFLOOR</div>}
      <div style={{ display: 'flex', alignItems: 'center', gap: 22, marginTop: 30, opacity: line(42), font: "600 44px 'Pixelify Sans', monospace", color: BONE, textShadow: '3px 3px 0 #000' }}>
        <span>or tap</span>
        <Pix px={ICON_PX} w={16} h={12} k={6} />
        <span>in the game</span>
      </div>
      <div style={{ font: "32px 'Silkscreen', monospace", letterSpacing: 3, color: '#bdb0c8', opacity: line(50) }}>EMBROIDERED · MADE TO ORDER</div>
    </AbsoluteFill>
  );
};

export const Merch = ({ code, wide }: MerchProps) => {
  const frame = useCurrentFrame();
  const L = wide ? WIDE : TALL;
  const list = scenes(code);
  const s = list.find((x) => frame < x.from + x.len) ?? list[list.length - 1];
  const k = frame - s.from;
  const fadeIn = ease(k, 0, 6);
  return (
    <Lay.Provider value={L}>
    <AbsoluteFill style={{ background: '#000', fontVariantLigatures: 'none', fontFeatureSettings: '"liga" 0, "clig" 0, "calt" 0' }}>
      <style>{FONTS}</style>
      <Wall f={frame} />
      {['tee', 'hoodie', 'cap', 'beanie'].includes(s.key) && <AbsoluteFill style={{ background: `radial-gradient(${L.studio}, ${STUDIO} 0 ${L.wide ? 30 : 40}%, rgba(22,23,18,0.85) 58%, rgba(13,10,18,0) 80%)` }} />}
      <AbsoluteFill style={{ opacity: s.key === 'shop' ? 1 : fadeIn }}>
        {s.key === 'shop' && <Shop k={k} len={s.len} />}
        {s.key === 'tee' && <Tee k={k} len={s.len} />}
        {s.key === 'hoodie' && <Hoodie k={k} len={s.len} />}
        {s.key === 'cap' && <Cap k={k} len={s.len} />}
        {s.key === 'beanie' && <Beanie k={k} len={s.len} />}
        {s.key === 'sticker' && <Sticker k={k} len={s.len} />}
        {s.key === 'code' && <Code k={k} />}
        {s.key === 'end' && <End k={k} code={code} />}
      </AbsoluteFill>
      {/* a white flash on each cut */}
      {s.key !== 'shop' && <AbsoluteFill style={{ background: '#fff', opacity: 0.35 * (1 - ease(k, 0, 5)) }} />}
    </AbsoluteFill>
    </Lay.Provider>
  );
};

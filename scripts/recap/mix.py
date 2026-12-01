"""Sound for the Daily recap: the game's music under synthesized hits, timed to what's on screen.

    python3 scripts/recap/mix.py events.json music.wav out.wav [seconds] [game sounds dir]

events.json is a list of [seconds, kind] (kind: slam, slam2, boom, whoosh, tick, thud, pop, riser),
which scripts/recap/recap.html works out. The music ducks under the big hits.
"""
import json
import sys
import wave

import numpy as np

SR = 44100


def read_wav(path):
    with wave.open(path) as w:
        n, ch, width = w.getnframes(), w.getnchannels(), w.getsampwidth()
        raw = np.frombuffer(w.readframes(n), dtype=np.int16 if width == 2 else np.int32).astype(np.float32)
        raw /= 32768.0 if width == 2 else 2147483648.0
        x = raw.reshape(-1, ch)
        return x.mean(axis=1) if ch > 1 else x[:, 0]


def env(n, attack=0.002, decay=0.2):
    t = np.arange(n) / SR
    a = np.clip(t / attack, 0, 1)
    return a * np.exp(-t / decay)


rng = np.random.default_rng(7)


def noise(n):
    return rng.uniform(-1, 1, n).astype(np.float32)


def lowpass(x, k):
    # a cheap one-pole filter; k near 1 = darker
    y = np.empty_like(x)
    acc = 0.0
    for i, v in enumerate(x):
        acc = acc * k + v * (1 - k)
        y[i] = acc
    return y


def sweep(f0, f1, dur):
    t = np.arange(int(dur * SR)) / SR
    f = f0 * (f1 / f0) ** (t / dur)
    return np.sin(2 * np.pi * np.cumsum(f) / SR)


def make(kind):
    if kind in ('slam', 'slam2', 'boom'):
        dur = {'slam': 0.55, 'slam2': 0.5, 'boom': 1.4}[kind]
        n = int(dur * SR)
        body = sweep(120 if kind != 'boom' else 90, 38, dur) * env(n, 0.001, dur / 3)
        crack = lowpass(noise(n), 0.55) * env(n, 0.0005, 0.05)
        hi = 1.0 if kind == 'slam' else 0.7
        return (body * 0.9 + crack * 0.6 * hi) * (1.0 if kind != 'boom' else 1.2)
    if kind == 'whoosh':
        n = int(0.35 * SR)
        t = np.arange(n) / SR
        shape = np.sin(np.pi * t / 0.35) ** 2
        x = lowpass(noise(n), 0.82) * shape
        return x * 0.9
    if kind == 'tick':
        n = int(0.09 * SR)
        return np.sin(2 * np.pi * 1320 * np.arange(n) / SR) * env(n, 0.001, 0.025) * 0.35 + np.sin(2 * np.pi * 1980 * np.arange(n) / SR) * env(n, 0.001, 0.015) * 0.15
    if kind == 'thud':
        n = int(0.22 * SR)
        return sweep(95, 45, 0.22) * env(n, 0.001, 0.06) * 0.55
    if kind == 'pop':
        n = int(0.18 * SR)
        return (sweep(500, 900, 0.18) * env(n, 0.001, 0.05) * 0.4 + lowpass(noise(n), 0.4) * env(n, 0.0005, 0.02) * 0.25)
    if kind == 'riser':
        n = int(1.1 * SR)
        t = np.arange(n) / SR
        x = lowpass(noise(n), 0.7) * (t / 1.1) ** 2 + sweep(200, 900, 1.1) * (t / 1.1) ** 3 * 0.25
        return x * 0.6
    return np.zeros(1)


def main():
    events = json.load(open(sys.argv[1]))
    music = read_wav(sys.argv[2])
    out = sys.argv[3]
    seconds = float(sys.argv[4]) if len(sys.argv) > 4 else 21.0
    n = int(seconds * SR)
    reps = int(np.ceil(n / len(music)))
    bed = np.tile(music, reps)[:n]
    bed = bed / (np.max(np.abs(bed)) or 1) * 0.6
    sfx = np.zeros(n, dtype=np.float32)
    duck = np.ones(n, dtype=np.float32)
    cache = {}
    game = sys.argv[5] if len(sys.argv) > 5 else None
    # the game's own sounds layered on the synthesized ones
    layer = {'slam': ('crit', 0.5), 'boom': ('bossDown', 0.8), 'toll': ('toll', 0.9)}
    # how loud each kind sits against the music: hits are felt, the small ones barely
    gain = {'slam': 0.55, 'slam2': 0.4, 'boom': 0.7, 'whoosh': 0.35, 'tick': 0.25, 'thud': 0.25, 'pop': 0.3, 'riser': 0.35, 'toll': 0.6, 'death': 0.6}

    def sound(kind):
        if kind in cache:
            return cache[kind]
        s = make(kind).astype(np.float32) if kind not in ('toll', 'death') else np.zeros(1, dtype=np.float32)
        if game and kind in layer:
            name, level = layer[kind]
            g = read_wav(f'{game}/{name}.wav')
            g = g[: int(SR * 2.5)] * level
            m = max(len(s), len(g))
            s = np.pad(s, (0, m - len(s))) + np.pad(g, (0, m - len(g)))
        cache[kind] = s
        return s

    last = {}
    for at, kind in events:
        # a burst of the same small sound within a quarter second plays once
        if kind in ('tick', 'thud', 'pop') and at - last.get(kind, -1) < 0.25:
            continue
        last[kind] = at
        s = sound(kind) / (np.max(np.abs(sound(kind))) or 1) * gain.get(kind, 0.4)
        i = int(at * SR)
        if i >= n:
            continue
        j = min(n, i + len(s))
        sfx[i:j] += s[: j - i]
        if kind in ('slam', 'slam2', 'boom'):
            # the music dips under a big hit and comes back
            m = int(0.35 * SR)
            k = min(n, i + m)
            duck[i:k] = np.minimum(duck[i:k], 0.7 + 0.3 * np.linspace(0, 1, k - i))
    # fade the music out over the last two seconds
    fade = int(2 * SR)
    bed[-fade:] *= np.linspace(1, 0, fade)
    mix = bed * duck + sfx
    # a gentle ceiling, not a squash: only the very top of a big hit is rounded off
    mix = mix / max(1.0, np.max(np.abs(mix)) / 0.95)
    over = np.abs(mix) > 0.8
    mix[over] = np.sign(mix[over]) * (0.8 + 0.15 * np.tanh((np.abs(mix[over]) - 0.8) / 0.15))
    pcm = (mix * 32767).astype(np.int16)
    stereo = np.repeat(pcm[:, None], 2, axis=1)
    with wave.open(out, 'wb') as w:
        w.setnchannels(2)
        w.setsampwidth(2)
        w.setframerate(SR)
        w.writeframes(stereo.tobytes())


if __name__ == '__main__':
    main()

"""The Daily recap's score: dark and cinematic, written to the picture.

    python3 scripts/recap/score.py score.json out.wav [game sounds dir]

score.json comes from scripts/recap/recap.html (window.SCORE): the chapters and when each beat
lands. Everything is synthesized here in E minor (drones, strings, low brass, taiko, a choir on
the reveal, bells), with the game's own bell toll laid over the two tolls. Needs numpy and scipy.
"""
import json
import sys
import wave

import numpy as np
from scipy.signal import butter, fftconvolve, sosfilt

SR = 44100
rng = np.random.default_rng(48)


# the day's key, in semitones from E minor (window.SCORE.shift: each of the film's looks has its own)
SHIFT = 0


def hz(m):
    return 440.0 * 2 ** ((m + SHIFT - 69) / 12)


def lp(x, fc, order=2):
    return sosfilt(butter(order, min(fc, SR / 2 - 100), 'low', fs=SR, output='sos'), x)


def hp(x, fc, order=2):
    return sosfilt(butter(order, fc, 'high', fs=SR, output='sos'), x)


def bp(x, lo, hi, order=2):
    return sosfilt(butter(order, [lo, hi], 'band', fs=SR, output='sos'), x)


def secs(n):
    return np.arange(n) / SR


def saw(f, n, phase=0.0):
    f = np.broadcast_to(np.asarray(f, dtype=np.float64), (n,))
    ph = phase + np.cumsum(f) / SR
    return 2 * (ph % 1.0) - 1


def adsr(n, a, r, hold=None):
    """Rise over a seconds, hold, fall over the last r seconds."""
    t = secs(n)
    dur = n / SR
    e = np.clip(t / max(a, 1e-4), 0, 1)
    e *= np.clip((dur - t) / max(r, 1e-4), 0, 1)
    return e


def decay(n, d, a=0.003):
    t = secs(n)
    return np.clip(t / a, 0, 1) * np.exp(-t / d)


class Score:
    def __init__(self, seconds):
        self.n = int((seconds + 3) * SR)
        self.dry = np.zeros((2, self.n))
        self.wet = np.zeros((2, self.n))

    def add(self, sig, at, gain=1.0, pan=0.0, send=0.3):
        """A mono sound at `at` seconds, panned -1..1, with some of it sent to the hall."""
        i = int(at * SR)
        if i >= self.n or i + len(sig) <= 0:
            return
        if i < 0:
            sig, i = sig[-i:], 0
        j = min(self.n, i + len(sig))
        s = sig[: j - i] * gain
        lg, rg = np.cos((pan + 1) * np.pi / 4), np.sin((pan + 1) * np.pi / 4)
        self.dry[0, i:j] += s * lg * (1 - send * 0.5)
        self.dry[1, i:j] += s * rg * (1 - send * 0.5)
        self.wet[0, i:j] += s * lg * send
        self.wet[1, i:j] += s * rg * send

    # ---------- instruments ----------
    def strings(self, at, dur, notes, gain=0.1, bright=1400, attack=0.5, release=0.9, send=0.55):
        """A string section holding a chord: detuned saws, soft attack, spread wide."""
        n = int((dur + release) * SR)
        for k, m in enumerate(notes):
            for side, pan in ((0, -0.7), (1, 0.7)):
                v = sum(saw(hz(m) * 2 ** (d / 1200) * (1 + 0.002 * np.sin(2 * np.pi * (4.8 + side) * secs(n))), n, rng.random()) for d in ((-9, 4, 13) if side else (-12, -3, 8)))
                v = lp(v / 3, bright, 2) * adsr(n, attack, release)
                self.add(v, at, gain / len(notes) ** 0.5, pan * (0.6 + 0.4 * (k % 2)), send)

    def drone(self, at, dur, m, gain=0.12, open_to=500):
        n = int(dur * SR)
        v = saw(hz(m), n) + saw(hz(m) * 1.004, n, 0.3) + 0.6 * saw(hz(m + 7), n, 0.6)
        # the filter opens slowly across the drone, by blending a darker and a brighter take
        dark, light = lp(v, 120), lp(v, open_to)
        k = np.linspace(0, 1, n) ** 1.5
        self.add((dark * (1 - k) + light * k) * adsr(n, 1.2, 1.2), at, gain, 0, 0.4)

    def brass(self, at, notes, gain=0.22, dur=0.9):
        """A low brass stab: bright at the front, closing down."""
        n = int(dur * SR)
        for m in notes:
            v = saw(hz(m), n) + saw(hz(m) * 1.003, n, 0.5)
            body = lp(v, 700) * decay(n, dur * 0.45, 0.01)
            bite = lp(v, 2600) * decay(n, 0.09, 0.006)
            self.add(body + bite * 0.6, at, gain / len(notes) ** 0.5, 0, 0.45)

    def taiko(self, at, gain=0.6, pan=0.0):
        n = int(0.9 * SR)
        t = secs(n)
        f = 48 + 90 * np.exp(-t / 0.05)
        body = np.sin(2 * np.pi * np.cumsum(f) / SR) * decay(n, 0.28, 0.002)
        skin = lp(rng.uniform(-1, 1, n), 900) * decay(n, 0.035, 0.001)
        self.add(body + skin * 0.7, at, gain, pan, 0.35)

    def boom(self, at, gain=1.0):
        """The big hit: a sub drop, a taiko and a burst of dark noise."""
        n = int(2.6 * SR)
        t = secs(n)
        f = 26 + 60 * np.exp(-t / 0.12)
        sub = np.sin(2 * np.pi * np.cumsum(f) / SR) * decay(n, 0.9, 0.002)
        air = lp(rng.uniform(-1, 1, n), 300) * decay(n, 0.5, 0.004)
        self.add(sub * 0.9 + air * 0.8, at, gain, 0, 0.5)
        self.taiko(at, gain * 0.7)

    def pulse(self, at, gain=0.35):
        """A heartbeat: two low thumps."""
        for k, dt in enumerate((0, 0.17)):
            n = int(0.3 * SR)
            v = np.sin(2 * np.pi * 52 * secs(n)) * decay(n, 0.07, 0.004)
            self.add(v, at + dt, gain * (1 if k == 0 else 0.7), 0, 0.15)

    def pluck(self, at, m, gain=0.12, pan=0.0):
        """A short low string note for the ostinato."""
        n = int(0.32 * SR)
        v = saw(hz(m), n) + saw(hz(m) * 1.005, n, 0.4)
        v = lp(v, 1100) * decay(n, 0.11, 0.004)
        self.add(v, at, gain, pan, 0.3)

    def bell(self, at, m, gain=0.12, length=2.4, pan=0.0):
        n = int(length * SR)
        t = secs(n)
        v = sum(a * np.sin(2 * np.pi * hz(m) * r * t) * np.exp(-t / (length * d)) for r, a, d in ((1, 1, 0.5), (2.0, 0.5, 0.3), (2.76, 0.35, 0.22), (5.4, 0.18, 0.1), (0.5, 0.4, 0.6)))
        self.add(v * decay(n, 99, 0.002), at, gain, pan, 0.6)

    def choir(self, at, dur, notes, gain=0.16):
        """Voices on "ah": saws with vibrato through three vowel formants."""
        n = int((dur + 1.2) * SR)
        for k, m in enumerate(notes):
            for pan in (-0.5, 0.5):
                vib = 1 + 0.006 * np.sin(2 * np.pi * (5.2 + pan) * secs(n) + rng.random() * 6)
                src = saw(hz(m) * vib, n, rng.random())
                v = bp(src, 650, 900) + 0.6 * bp(src, 1050, 1300) + 0.25 * bp(src, 2500, 2900)
                self.add(v * adsr(n, 0.35, 1.2), at, gain / len(notes) ** 0.5, pan, 0.7)

    def riser(self, start, end, gain=0.35):
        n = int((end - start) * SR)
        u = np.linspace(0, 1, n)
        noise = rng.uniform(-1, 1, n)
        # brighter as it climbs: blend a low and a high band
        swell = bp(noise, 300, 1200) * (1 - u) + hp(noise, 2500) * u
        tone = np.sin(2 * np.pi * np.cumsum(90 * 2 ** (u * 3)) / SR) * 0.4
        self.add((swell + tone) * u ** 2.2, start, gain, 0, 0.5)

    def wind(self, start, end, gain=0.12):
        n = int((end - start) * SR)
        noise = rng.uniform(-1, 1, n)
        u = np.linspace(0, 1, n)
        v = lp(noise, 400) * (1 - u) + bp(noise, 600, 2200) * u
        self.add(v * adsr(n, 0.8, 0.6) * (0.6 + 0.4 * np.sin(2 * np.pi * 0.7 * secs(n)) ** 2), start, gain, 0, 0.5)

    def sample(self, path, at, gain=0.8, send=0.5):
        try:
            with wave.open(path) as w:
                ch, width = w.getnchannels(), w.getsampwidth()
                raw = np.frombuffer(w.readframes(w.getnframes()), dtype=np.int16 if width == 2 else np.int32).astype(np.float64)
                raw /= 32768.0 if width == 2 else 2147483648.0
                x = raw.reshape(-1, ch).mean(axis=1)
        except FileNotFoundError:
            return
        self.add(x / (np.max(np.abs(x)) or 1), at, gain, 0, send)

    # ---------- mixdown ----------
    def render(self, seconds, hush=None):
        # the hall: a long dark tail, different on each side
        tail = int(2.8 * SR)
        t = secs(tail)
        irs = [lp(rng.uniform(-1, 1, tail) * np.exp(-t / 0.75), 5000) for _ in range(2)]
        wet = np.stack([fftconvolve(self.wet[i], irs[i])[: self.n] for i in range(2)])
        wet /= np.max(np.abs(wet)) or 1
        dry = self.dry / (np.max(np.abs(self.dry)) or 1)
        mix = dry + wet * 0.45
        mix = np.stack([hp(mix[i], 28) for i in range(2)])
        if hush:
            # the held breath before the last reveal: almost nothing
            a, b = int(hush[0] * SR), int(hush[1] * SR)
            env = np.ones(self.n)
            env[a:b] = 0.08
            env[a : a + 1200] = np.linspace(1, 0.08, 1200)
            mix *= env
        n = int(seconds * SR)
        mix = mix[:, :n]
        fade = int(1.2 * SR)
        mix[:, -fade:] *= np.linspace(1, 0, fade)
        # loud enough for a phone, rounded off gently at the top
        mix /= np.percentile(np.abs(mix), 99.7) or 1
        mix = np.tanh(mix * 0.9)
        return mix / (np.max(np.abs(mix)) or 1) * 0.93


def main():
    S = json.load(open(sys.argv[1]))
    global SHIFT
    SHIFT = int(S.get('shift', 0))
    out = sys.argv[2]
    game = sys.argv[3] if len(sys.argv) > 3 else None
    C = S['chapters']
    total = S['total']
    sc = Score(total)
    E1, E2, E3 = 28, 40, 52
    # E minor and its neighbours, voiced low for strings
    Em, Cmaj, Am, Bmaj, Gmaj, Dmaj = [40, 47, 52, 55, 59], [36, 43, 48, 52, 55], [33, 45, 48, 52, 57], [35, 47, 51, 54, 59], [43, 50, 55, 59, 62], [38, 50, 54, 57, 62]
    Emaj = [40, 47, 52, 56, 59, 64]

    # --- the candle: a drone opens from nothing; the count lands on a hit ---
    o0, o1 = C['open']
    sc.drone(0, C['crypt'][1] + 0.5, E1, 0.16, 420)
    sc.strings(0.05, o1 - 0.05, [64, 71], 0.05, 2200, 1.0, 0.6, 0.7)
    sc.boom(S['words'], 0.8)
    sc.brass(S['words'], [E2, 47], 0.18, 1.4)

    # --- the crypt: a low ostinato and a heartbeat under the crowd ---
    a, b = C['crypt']
    if b - a > 0.5:  # left out of the ten-second cut
        sc.taiko(a, 0.7)
        sc.strings(a, 2.0, Em, 0.09, 900)
        sc.strings(a + 2.0, b - a - 2.0, Cmaj, 0.09, 1000)
        pattern = [E2, E2, E3, E2, E2, 47, E2, 50]
        step = 0.3
        k = 0
        while a + k * step < b - 0.05:
            t = a + k * step
            root = E2 if t < a + 2.0 else 36
            m = pattern[k % 8] - E2 + root
            sc.pluck(t, m, 0.11 + 0.05 * (k % 2 == 0), -0.3 if k % 2 else 0.3)
            k += 1
        for t in np.arange(a, b, 1.2):
            sc.pulse(t + 0.6, 0.45)
        for t in np.arange(a + 2.4, b, 0.6):
            sc.taiko(t, 0.25 + 0.15 * (t - a) / (b - a), 0.2 * np.sin(t * 5))

    # --- the fall: faster, wind rising, the bell at Death's line, a hit on the landing ---
    a, b = C['fall']
    land = S['land']
    sc.boom(a, 0.6)
    sc.wind(a, land + 0.2, 0.2)
    sc.strings(a, (land - a) / 2, Am, 0.11, 1400, 0.3)
    sc.strings(a + (land - a) / 2, (land - a) / 2, Bmaj, 0.12, 1800, 0.3, 0.5)
    k = 0
    while a + k * 0.15 < land - 0.05:
        t = a + k * 0.15
        root = 33 if t < a + (land - a) / 2 else 35
        sc.pluck(t, root + (12 if k % 4 == 2 else 0), 0.1 + 0.06 * (t - a) / (land - a), -0.25 if k % 2 else 0.25)
        k += 1
    for t in np.arange(a + 0.3, land, 0.3):
        sc.taiko(t, 0.2 + 0.4 * ((t - a) / (land - a)) ** 2, 0.3 * np.sin(t * 7))
    sc.bell(S['toll'], 28, 0.35, 4)
    if game:
        sc.sample(f'{game}/toll.wav', S['toll'], 0.5)
    sc.boom(land, 1.1)
    sc.brass(land, [E2, 47, 52], 0.28, 1.6)
    sc.choir(land, b - land, [64, 67, 71], 0.08)
    sc.drone(land, C['five'][1] - land, E1, 0.12, 300)

    # --- the deepest five: a stab on each card, then a held breath, then the reveal ---
    chords = [Em, Cmaj, Am, Bmaj]
    card = S['cards'][1] - S['cards'][0] if len(S['cards']) > 1 else 0.95
    for t, ch in zip(S['cards'], chords):
        sc.taiko(t, 0.75)
        sc.brass(t, ch[:3], 0.24, min(0.9, card * 1.4))
        sc.strings(t, card, ch, 0.08, 1200, 0.05, 0.3)
        sc.pulse(t + card / 2, 0.35)
    drop = S['drop']
    sc.riser(drop - 1.7, drop - 0.4, 0.5)
    sc.boom(drop, 1.3)
    sc.brass(drop, [E2, 47, 52, 56], 0.3, 2.2)
    sc.choir(drop, C['five'][1] - drop + 0.3, [64, 68, 71, 76], 0.2)
    sc.strings(drop, C['five'][1] - drop, Emaj, 0.12, 2600, 0.08, 0.6)
    for k, m in enumerate([76, 83, 88]):
        sc.bell(drop + 0.1 + k * 0.18, m, 0.06, 2.0, (-0.5, 0.5, 0)[k])

    # --- the faithful: quiet strings, a bell for each hero's candles ---
    a, b = C['faithful']
    if b - a > 0.5:  # left out of the ten-second cut
        third = (b - a) / 3
        sc.strings(a, third, Cmaj, 0.08, 1200, 0.4)
        sc.strings(a + third, third, Gmaj, 0.08, 1300, 0.3)
        sc.strings(a + 2 * third, third, Dmaj, 0.08, 1400, 0.3, 0.6)
        for k, t in enumerate(S['candles']):
            sc.bell(t, [76, 79, 81, 83, 86][k % 5], 0.09, 2.2, -0.6 + 0.3 * k)
        for t in np.arange(a + 0.2, b, 0.8):
            sc.pulse(t, 0.18)

    # --- the end: the bell tolls and it all comes to rest ---
    a, b = C['end']
    sc.boom(a + 0.05, 1.0)
    sc.bell(a + 0.1, 28, 0.4, 4.5)
    if game:
        sc.sample(f'{game}/toll.wav', a + 0.1, 0.55)
    sc.strings(a, b - a, Em, 0.1, 1100, 0.6, 1.5)
    sc.choir(a + 0.3, b - a - 0.5, [59, 64, 67], 0.1)
    sc.drone(a, b - a + 0.5, E1, 0.12, 260)

    mix = sc.render(total, hush=(drop - 0.4, drop))
    pcm = (np.clip(mix, -1, 1) * 32767).astype(np.int16).T
    with wave.open(out, 'wb') as w:
        w.setnchannels(2)
        w.setsampwidth(2)
        w.setframerate(SR)
        w.writeframes(pcm.tobytes())


if __name__ == '__main__':
    main()

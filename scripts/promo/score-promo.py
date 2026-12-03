"""The pixelfx promo's score, written to its beats with the recap's instruments (scripts/recap/score.py).

    python3 scripts/promo/score-promo.py score.json out.wav
"""
import json
import os
import sys
import wave

import numpy as np

sys.path.insert(0, os.path.join(os.path.dirname(os.path.abspath(__file__)), '..', 'recap'))
from score import Score  # noqa: E402


def main():
    S = json.load(open(sys.argv[1]))
    C, total = S['chapters'], S['total']
    sc = Score(total)
    E1, E2 = 28, 40
    Em, Cmaj, Am, Bmaj = [40, 47, 52, 55, 59], [36, 43, 48, 52, 55], [33, 45, 48, 52, 57], [35, 47, 51, 54, 59]
    Emaj = [40, 47, 52, 56, 59, 64]
    # the gate: a drone opens, a riser into the strike
    a, b = C['gate']
    sc.drone(0, C['run'][1], E1, 0.15, 420)
    sc.strings(0.05, b, [64, 71], 0.05, 2200, 0.8, 0.5)
    sc.riser(0.15, 0.85, 0.35)
    # the run: a driving ostinato and drums
    a, b = C['run']
    sc.strings(a, (b - a) / 2, Em, 0.09, 1000, 0.2)
    sc.strings(a + (b - a) / 2, (b - a) / 2, Cmaj, 0.09, 1100, 0.2)
    k = 0
    for t in np.arange(a, b, 0.15):
        sc.pluck(t, (E2 if t < a + (b - a) / 2 else 36) + (12 if k % 4 == 2 else 0), 0.1, -0.3 if k % 2 else 0.3)
        k += 1
    for t in np.arange(a, b, 0.6):
        sc.taiko(t, 0.35, 0.2 * np.sin(t * 3))
    # Death: tension, the bell, wind
    a, b = C['death']
    sc.strings(a, (b - a) / 2, Am, 0.11, 1400, 0.2)
    sc.strings(a + (b - a) / 2, (b - a) / 2, Bmaj, 0.12, 1800, 0.2, 0.4)
    sc.wind(a, b, 0.16)
    for t in np.arange(a + 0.3, b, 0.3):
        sc.taiko(t, 0.2 + 0.35 * ((t - a) / (b - a)) ** 2, 0.3 * np.sin(t * 7))
    # the end: resolution
    a, b = C['end']
    sc.strings(a, b - a, Emaj, 0.11, 2400, 0.3, 1.4)
    sc.choir(a + 0.2, b - a - 0.6, [64, 68, 71], 0.14)
    # the beats from the picture
    for beat in S['beats']:
        t, kind = beat[0], beat[1]
        if kind == 'strike':
            sc.boom(t, 1.2)
            sc.brass(t, [E2, 47, 52], 0.26, 1.6)
        elif kind == 'crit':
            sc.taiko(t, 0.8)
            sc.brass(t, [52, 59], 0.18, 0.6)
        elif kind == 'kill':
            chain = beat[2] if len(beat) > 2 else 1
            sc.bell(t, 76 + min(chain - 1, 7) * 2, 0.06, 1.2, 0.3)
            sc.taiko(t, 0.45)
        elif kind == 'hurt':
            sc.taiko(t, 0.6, -0.2)
        elif kind == 'death':
            sc.boom(t, 1.3)
        elif kind == 'toll':
            sc.bell(t, 28, 0.35, 3.5)
        elif kind == 'boom':
            sc.boom(t, 1.0)
        elif kind == 'chime':
            for i, m in enumerate([76, 83, 88]):
                sc.bell(t + i * 0.16, m, 0.07, 2.0, (-0.5, 0.5, 0)[i])
    mix = sc.render(total)
    pcm = (np.clip(mix, -1, 1) * 32767).astype(np.int16).T
    with wave.open(sys.argv[2], 'wb') as w:
        w.setnchannels(2)
        w.setsampwidth(2)
        w.setframerate(44100)
        w.writeframes(pcm.tobytes())


if __name__ == '__main__':
    main()

"""A calm score for the showcase trailer, in the recap's voice (scripts/recap/score.py's instruments).

    python3 scripts/promo/score-showcase.py marks.json out.wav

marks.json comes from scripts/tiktok/showcase.mjs: when each clip cuts in, when the end card
comes up, and how long it all is. In E minor throughout: a low drone, strings changing chord on
each cut, a soft plucked ostinato, a bell on every cut, and on the end card a choir and the toll.
No drums and no hits, so it sits quietly under the game's own sounds. SPARE=1 leaves out the
plucked ostinato and the heartbeat: just the drone, the strings and a bell on each cut. Needs numpy and scipy.
"""
import json
import os
import sys
import wave

import numpy as np

sys.path.insert(0, os.path.join(os.path.dirname(os.path.abspath(__file__)), '..', 'recap'))
from score import SR, Score  # noqa: E402

SPARE = bool(os.environ.get('SPARE'))


def main():
    M = json.load(open(sys.argv[1]))
    out = sys.argv[2]
    total = M['total']
    end = M.get('end', total - 3.6)
    cuts = [c for c in M['cuts'] if c < end - 0.1] + [end]
    sc = Score(total)
    E1, E2 = 28, 40
    # a slow, warm round of chords (i - VI - III - VII), voiced low for the strings
    Em, Cmaj, Gmaj, Dmaj, Am = [40, 47, 52, 55, 59], [36, 43, 48, 52, 55], [43, 50, 55, 59, 62], [38, 50, 54, 57, 62], [33, 45, 48, 52, 57]
    chords = [Em, Cmaj, Gmaj, Dmaj, Em, Am, Cmaj, Dmaj]
    roots = {id(Em): E2, id(Cmaj): 36, id(Gmaj): 43, id(Dmaj): 38, id(Am): 33}
    bells = [76, 79, 83, 81, 78, 76, 79, 74]

    # under it all: the drone, opening slowly
    sc.drone(0, end + 0.5, E1, 0.12, 380)

    for k in range(len(cuts) - 1):
        a, b = cuts[k], cuts[k + 1]
        ch = chords[k % len(chords)]
        # strings hold the clip's chord, swelling in softly and overlapping the next
        sc.strings(a, b - a + 0.2, ch, 0.075, 1100 + 60 * (k % 4), 0.45, 0.8)
        # a bell marks the cut
        sc.bell(a + 0.02, bells[k % len(bells)], 0.07, 2.6, -0.4 if k % 2 else 0.4)
        if SPARE:
            continue
        # the ostinato: root, fifth, octave, fifth, gently, a little busier as it goes on
        step = 0.4 if a < total * 0.35 else 0.3
        r = roots[id(ch)]
        pattern = [r, r + 7, r + 12, r + 7]
        t, n = a + 0.1, 0
        while t < b - 0.05:
            sc.pluck(t, pattern[n % 4] + 12, 0.07 + 0.02 * (n % 4 == 0), -0.35 if n % 2 else 0.35)
            t += step
            n += 1
        # a slow heartbeat, barely there
        for t in np.arange(a + 0.6, b, 1.6):
            sc.pulse(t, 0.12)

    # the end card: the toll, a choir and E major's warmth to rest on
    a, b = end, total
    sc.bell(a + 0.05, 28, 0.3, 4.5)
    sc.bell(a + 0.1, 64, 0.08, 3.0)
    sc.strings(a, b - a, [40, 47, 52, 56, 59], 0.09, 1300, 0.5, 1.2)
    sc.choir(a + 0.2, b - a - 0.4, [59, 64, 68], 0.09)
    sc.drone(a, b - a + 0.5, E1, 0.1, 260)

    mix = sc.render(total)
    pcm = (np.clip(mix, -1, 1) * 32767).astype(np.int16).T
    with wave.open(out, 'wb') as w:
        w.setnchannels(2)
        w.setsampwidth(2)
        w.setframerate(SR)
        w.writeframes(pcm.tobytes())


if __name__ == '__main__':
    main()
